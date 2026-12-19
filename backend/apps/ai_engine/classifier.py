import json
import threading
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
from django.conf import settings
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.metrics.pairwise import cosine_similarity

from .training_data import (
    CATEGORY_TO_DEFAULT_SOLUTION,
    CATEGORY_TO_DEPARTMENT_CODE,
    TRAINING_CORPUS,
)

_LOCK = threading.Lock()
_CACHE = {"cat_model": None, "prio_model": None, "metadata": None}


def _model_dir() -> Path:
    d = Path(settings.ML_MODELS_DIR)
    d.mkdir(parents=True, exist_ok=True)
    return d


def _paths():
    d = _model_dir()
    return (
        d / "category_model.joblib",
        d / "priority_model.joblib",
        d / "metadata.json",
    )


def _build_pipeline():
    return Pipeline([
        (
            "tfidf",
            TfidfVectorizer(
                ngram_range=(1, 2),
                stop_words="english",
                sublinear_tf=True,
                max_features=4000,
                min_df=1,
            ),
        ),
        (
            "clf",
            LogisticRegression(
                C=4.0,
                max_iter=1000,
                class_weight="balanced",
            ),
        ),
    ])


def train_models(extra_samples=None) -> dict:
    """Train Category & Priority TF-IDF + LogisticRegression pipelines and persist them."""
    samples = list(TRAINING_CORPUS)
    if extra_samples:
        samples.extend(extra_samples)

    texts = [s[0] for s in samples]
    categories = [s[1] for s in samples]
    priorities = [s[2] for s in samples]

    # Category model evaluation & full fit
    X_tr, X_te, y_tr, y_te = train_test_split(
        texts, categories, test_size=0.2, random_state=42, stratify=categories
    )
    cat_eval = _build_pipeline()
    cat_eval.fit(X_tr, y_tr)
    cat_preds = cat_eval.predict(X_te)
    cat_acc = round(float(accuracy_score(y_te, cat_preds)), 4)
    cat_f1 = round(float(f1_score(y_te, cat_preds, average="macro")), 4)

    cat_model = _build_pipeline()
    cat_model.fit(texts, categories)

    # Priority model evaluation & full fit
    Xp_tr, Xp_te, yp_tr, yp_te = train_test_split(
        texts, priorities, test_size=0.2, random_state=42, stratify=priorities
    )
    prio_eval = _build_pipeline()
    prio_eval.fit(Xp_tr, yp_tr)
    prio_preds = prio_eval.predict(Xp_te)
    prio_acc = round(float(accuracy_score(yp_te, prio_preds)), 4)
    prio_f1 = round(float(f1_score(yp_te, prio_preds, average="macro")), 4)

    prio_model = _build_pipeline()
    prio_model.fit(texts, priorities)

    cat_counts = {}
    for c in categories:
        cat_counts[c] = cat_counts.get(c, 0) + 1
    prio_counts = {}
    for p in priorities:
        prio_counts[p] = prio_counts.get(p, 0) + 1

    metadata = {
        "algorithm": "TF-IDF (1-2 n-grams) + Balanced Logistic Regression",
        "version": "1.2.0",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "total_samples": len(samples),
        "base_corpus_samples": len(TRAINING_CORPUS),
        "db_feedback_samples": len(extra_samples or []),
        "category_metrics": {
            "accuracy": cat_acc,
            "macro_f1": cat_f1,
            "classes": list(cat_model.classes_),
            "distribution": cat_counts,
        },
        "priority_metrics": {
            "accuracy": prio_acc,
            "macro_f1": prio_f1,
            "classes": list(prio_model.classes_),
            "distribution": prio_counts,
        },
    }

    cat_path, prio_path, meta_path = _paths()
    with _LOCK:
        joblib.dump(cat_model, cat_path)
        joblib.dump(prio_model, prio_path)
        meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        _CACHE["cat_model"] = cat_model
        _CACHE["prio_model"] = prio_model
        _CACHE["metadata"] = metadata

    return metadata


def _ensure_loaded():
    cat_path, prio_path, meta_path = _paths()
    if _CACHE["cat_model"] is not None and _CACHE["prio_model"] is not None:
        return _CACHE["cat_model"], _CACHE["prio_model"], _CACHE["metadata"]

    if cat_path.exists() and prio_path.exists() and meta_path.exists():
        with _LOCK:
            _CACHE["cat_model"] = joblib.load(cat_path)
            _CACHE["prio_model"] = joblib.load(prio_path)
            _CACHE["metadata"] = json.loads(meta_path.read_text(encoding="utf-8"))
        return _CACHE["cat_model"], _CACHE["prio_model"], _CACHE["metadata"]

    train_models()
    return _CACHE["cat_model"], _CACHE["prio_model"], _CACHE["metadata"]


def get_metadata() -> dict:
    _, _, meta = _ensure_loaded()
    return meta


def _extract_keyword_drivers(pipeline: Pipeline, text: str, predicted_label: str, top_k: int = 5):
    vec = pipeline.named_steps["tfidf"]
    clf = pipeline.named_steps["clf"]
    features = vec.get_feature_names_out()
    classes = list(clf.classes_)
    if predicted_label not in classes:
        return []
    class_idx = classes.index(predicted_label)
    tfidf_row = vec.transform([text]).toarray()[0]
    nonzero = np.where(tfidf_row > 0)[0]
    scored = []
    for idx in nonzero:
        weight = float(tfidf_row[idx] * clf.coef_[class_idx][idx])
        if weight > 0:
            scored.append((str(features[idx]), round(weight, 3)))
    scored.sort(key=lambda x: x[1], reverse=True)
    return [{"term": t, "weight": w} for t, w in scored[:top_k]]


def recommend_kb_articles(text: str, category: str = None, top_k: int = 3):
    """Find most relevant Knowledge Base articles using TF-IDF cosine similarity."""
    try:
        from apps.knowledge.models import KnowledgeArticle

        articles = list(KnowledgeArticle.objects.filter(is_published=True))
        if not articles:
            return []

        docs = [
            f"{a.title} {a.summary} {' '.join(a.tags or [])} {a.category} {a.content[:500]}"
            for a in articles
        ]
        vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2), sublinear_tf=True)
        matrix = vectorizer.fit_transform(docs + [text])
        sims = cosine_similarity(matrix[-1], matrix[:-1]).flatten()

        scored = []
        for idx, art in enumerate(articles):
            score = float(sims[idx])
            if category and art.category == category:
                score += 0.14  # gentle category alignment boost
            scored.append((art, min(score, 0.99)))

        scored.sort(key=lambda x: x[1], reverse=True)
        results = []
        for art, sc in scored[:top_k]:
            if sc > 0.05:
                results.append({
                    "id": art.id,
                    "title": art.title,
                    "category": art.category,
                    "summary": art.summary,
                    "read_time_minutes": art.read_time_minutes,
                    "relevance": round(sc * 100),
                })
        return results
    except Exception:
        return []


def predict_ticket(title: str, description: str = "") -> dict:
    """Run full AI triage: Category, Priority, Department, Confidence, Drivers, KB & Agent suggestion."""
    text = f"{title}. {description}".strip()
    if not text:
        return {
            "category": "Software",
            "priority": "medium",
            "confidence": 0.0,
            "priority_confidence": 0.0,
            "department_code": "SW",
            "department_name": "Software Support",
            "suggested_solution": CATEGORY_TO_DEFAULT_SOLUTION["Software"],
            "keyword_drivers": [],
            "category_probabilities": {},
            "priority_probabilities": {},
            "recommended_articles": [],
            "recommended_agent": None,
        }

    cat_model, prio_model, _ = _ensure_loaded()

    cat_probs_raw = cat_model.predict_proba([text])[0]
    cat_classes = list(cat_model.classes_)
    cat_idx = int(np.argmax(cat_probs_raw))
    category = str(cat_classes[cat_idx])
    cat_confidence = float(cat_probs_raw[cat_idx])

    prio_probs_raw = prio_model.predict_proba([text])[0]
    prio_classes = list(prio_model.classes_)
    prio_idx = int(np.argmax(prio_probs_raw))
    priority = str(prio_classes[prio_idx])
    prio_confidence = float(prio_probs_raw[prio_idx])

    # Safety heuristic boost for unambiguous critical security/outage keywords
    lower_t = text.lower()
    if any(k in lower_t for k in ("ransomware", "outage", "entire office", "production down", "data breach", "phishing clicked", "burning smell", "sparking")):
        priority = "critical"
        prio_confidence = max(prio_confidence, 0.91)
    elif any(k in lower_t for k in ("locked out", "cannot work", "urgent", "client demo", "crash looping", "502", "504")) and priority == "low":
        priority = "high"
        prio_confidence = max(prio_confidence, 0.78)

    dept_code = CATEGORY_TO_DEPARTMENT_CODE.get(category, "SW")
    dept_id = None
    dept_name = f"{category} Support"
    recommended_agent = None

    try:
        from apps.accounts.models import Department, User
        from django.db.models import Count, Q

        dept = Department.objects.filter(code=dept_code).first()
        if dept:
            dept_id = dept.id
            dept_name = dept.name

        agents = (
            User.objects.filter(role="it_support", is_active=True)
            .exclude(availability="offline")
            .annotate(
                open_load=Count(
                    "assigned_tickets",
                    filter=Q(assigned_tickets__status__in=["open", "in_progress", "pending"]),
                )
            )
            .select_related("department")
        )
        dept_agents = [a for a in agents if dept and a.department_id == dept.id]
        pool = dept_agents if dept_agents else list(agents)
        if pool:
            # Prefer online over busy, then lowest workload ratio
            pool.sort(key=lambda a: (0 if a.availability == "online" else 1, a.open_load / max(a.max_concurrent_tickets, 1)))
            top = pool[0]
            recommended_agent = {
                "id": top.id,
                "full_name": top.full_name,
                "department_name": top.department.name if top.department else dept_name,
                "availability": top.availability,
                "active_ticket_count": top.open_load,
                "max_concurrent_tickets": top.max_concurrent_tickets,
            }
    except Exception:
        pass

    cat_prob_map = {
        str(cat_classes[i]): round(float(cat_probs_raw[i]) * 100, 1)
        for i in range(len(cat_classes))
    }
    prio_prob_map = {
        str(prio_classes[i]): round(float(prio_probs_raw[i]) * 100, 1)
        for i in range(len(prio_classes))
    }

    drivers = _extract_keyword_drivers(cat_model, text, category, top_k=6)
    kb_recs = recommend_kb_articles(text, category=category, top_k=3)

    return {
        "category": category,
        "priority": priority,
        "confidence": round(cat_confidence * 100, 1),
        "priority_confidence": round(prio_confidence * 100, 1),
        "department_id": dept_id,
        "department_code": dept_code,
        "department_name": dept_name,
        "suggested_solution": CATEGORY_TO_DEFAULT_SOLUTION.get(category, ""),
        "keyword_drivers": drivers,
        "category_probabilities": dict(sorted(cat_prob_map.items(), key=lambda kv: kv[1], reverse=True)),
        "priority_probabilities": dict(sorted(prio_prob_map.items(), key=lambda kv: kv[1], reverse=True)),
        "recommended_articles": kb_recs,
        "recommended_agent": recommended_agent,
    }
