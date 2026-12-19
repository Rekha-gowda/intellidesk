from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import AuditLog
from apps.accounts.permissions import IsAdminRole
from .classifier import get_metadata, predict_ticket, recommend_kb_articles, train_models


class PredictTicketView(APIView):
    """Live ML triage endpoint (available for sandbox preview & ticket creation)."""
    permission_classes = [AllowAny]

    def post(self, request):
        title = (request.data.get("title") or "").strip()
        description = (request.data.get("description") or "").strip()
        if not title and not description:
            return Response(
                {"detail": "Please provide a title or description to analyze."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        result = predict_ticket(title, description)
        return Response(result)


class SemanticKBSearchView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        query = (request.data.get("query") or "").strip()
        category = request.data.get("category") or None
        if not query:
            return Response([])
        return Response(recommend_kb_articles(query, category=category, top_k=5))


class ModelMetricsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(get_metadata())


class RetrainModelView(APIView):
    permission_classes = [IsAdminRole]

    def post(self, request):
        from apps.tickets.models import Ticket

        # Incorporate resolved/closed tickets from the database as feedback samples
        db_tickets = Ticket.objects.filter(status__in=["resolved", "closed"]).values_list(
            "title", "description", "category", "priority"
        )
        valid_categories = {"Network", "Hardware", "Software", "Access & Security", "Email & Collaboration", "Cloud & DevOps"}
        extra = []
        for title, desc, cat, prio in db_tickets:
            if cat in valid_categories and prio in {"critical", "high", "medium", "low"}:
                extra.append((f"{title}. {desc}", cat, prio))

        meta = train_models(extra_samples=extra)
        AuditLog.record(
            actor=request.user,
            action="AI_MODEL_RETRAINED",
            entity_type="AIModel",
            entity_id=meta["version"],
            summary=f"Retrained ML classifier on {meta['total_samples']} samples (Cat Acc: {meta['category_metrics']['accuracy']*100:.1f}%).",
            metadata=meta,
            request=request,
        )
        return Response({"detail": "Model retrained successfully.", "metrics": meta})
