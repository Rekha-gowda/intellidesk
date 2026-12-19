import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Clock,
  Eye,
  GitBranch,
  Plus,
  Search,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import MarkdownView from '../components/MarkdownView';
import {
  InteractiveFlowchart,
  SolutionGraphs,
  VideoWalkthroughPlayer,
} from '../components/VisualSolutions';

const CATEGORIES = ['All', 'Network', 'Hardware', 'Software', 'Access & Security', 'Email & Collaboration', 'Cloud & DevOps'];

export default function KnowledgeBasePage() {
  const { user, theme, notify, refreshTick, bumpRefresh } = useApp();
  const [articles, setArticles] = useState([]);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [aiResults, setAiResults] = useState(null);
  const [activeArticle, setActiveArticle] = useState(null);
  const [solutionTab, setSolutionTab] = useState('guide');
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ title: '', category: 'Network', summary: '', content: '', tags: '' });

  const isSupport = ['it_support', 'manager', 'admin'].includes(user?.role);
  const isManager = ['manager', 'admin'].includes(user?.role);

  const deleteArticle = async (id) => {
    if (!window.confirm('Delete this knowledge base article permanently?')) return;
    try {
      await api.delete(`/knowledge/${id}/`);
      notify('Article deleted.', 'success');
      setActiveArticle(null);
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (category !== 'All') params.set('category', category);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/knowledge/${qs}`);
      setArticles(data);
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 180);
    return () => clearTimeout(t);
  }, [category, search, refreshTick]);

  const handleSemanticSearch = async () => {
    if (!search.trim()) return;
    try {
      const res = await api.post('/ai/kb-search/', { query: search.trim() });
      setAiResults(res);
    } catch {
      /* ignore */
    }
  };

  const openArticle = async (id) => {
    try {
      const full = await api.get(`/knowledge/${id}/`);
      setSolutionTab('guide');
      setActiveArticle(full);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const vote = async (id, helpful) => {
    try {
      const updated = await api.post(`/knowledge/${id}/vote/`, { helpful });
      setActiveArticle(updated);
      notify('Thanks for your feedback!', 'success');
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/knowledge/', {
        ...form,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
      });
      notify('Article published to Knowledge Base!', 'success');
      setCreateOpen(false);
      setForm({ title: '', category: 'Network', summary: '', content: '', tags: '' });
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Knowledge Base</h1>
          <p className="page-subtitle">
            Self-service troubleshooting guides ranked by AI TF-IDF cosine similarity.
          </p>
        </div>
        {isSupport && (
          <button className="btn btn-primary btn-sm" onClick={() => setCreateOpen(true)}>
            <Plus size={15} /> Publish Article
          </button>
        )}
      </div>

      {/* Search Hero */}
      <div className="ai-box" style={{ marginBottom: 18, padding: 18 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', flex: 1, minWidth: 220 }}>
            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="input"
              style={{ paddingLeft: 38 }}
              placeholder="Ask a question like: Wi-Fi connected but no internet, VPN dropping, locked out..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (!e.target.value) setAiResults(null);
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleSemanticSearch()}
            />
          </div>
          <button className="btn btn-primary btn-sm" onClick={handleSemanticSearch}>
            <Sparkles size={14} /> AI Semantic Match
          </button>
        </div>

        {aiResults && aiResults.length > 0 && (
          <div style={{ marginTop: 12, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <span style={{ fontSize: '0.76rem', fontWeight: 700, color: 'var(--primary-text)', width: '100%' }}>
              Top AI Matches:
            </span>
            {aiResults.map((r) => (
              <button
                key={r.id}
                className="btn btn-secondary btn-sm"
                onClick={() => openArticle(r.id)}
              >
                <BookOpen size={12} color="#10b981" /> {r.title} ({r.relevance}%)
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Category Pills */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
        {CATEGORIES.map((c) => (
          <button
            key={c}
            className={`btn btn-sm ${category === c ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid-3">
        {articles.map((art) => (
          <div
            key={art.id}
            className="card card-hover"
            style={{ cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 10 }}
            onClick={() => openArticle(art.id)}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="badge badge-open">{art.category}</span>
              {art.is_featured && (
                <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}>
                  <Sparkles size={10} /> Featured
                </span>
              )}
            </div>
            <h3 style={{ margin: 0, fontSize: '0.98rem', fontWeight: 700, lineHeight: 1.35 }}>{art.title}</h3>
            <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5, flex: 1 }}>
              {art.summary}
            </p>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Clock size={12} /> {art.read_time_minutes} min</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Eye size={12} /> {art.views_count}</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#059669', fontWeight: 600 }}>
                <ThumbsUp size={12} /> {art.helpful_ratio}% helpful
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Article Reader Modal */}
      {activeArticle && (
        <div className="overlay" onClick={() => setActiveArticle(null)}>
          <div className="modal" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge badge-open">{activeArticle.category}</span>
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{activeArticle.read_time_minutes} min read</span>
              </div>
              <button className="icon-btn" onClick={() => setActiveArticle(null)} style={{ width: 32, height: 32 }}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <h2 style={{ margin: '0 0 8px', fontSize: '1.35rem', fontWeight: 800 }}>{activeArticle.title}</h2>
              <p style={{ margin: '0 0 14px', color: 'var(--text-muted)', fontSize: '0.9rem' }}>{activeArticle.summary}</p>

              <div className="tabs" style={{ marginBottom: 16, flexWrap: 'wrap' }}>
                <button className={`tab-btn ${solutionTab === 'guide' ? 'active' : ''}`} onClick={() => setSolutionTab('guide')}>
                  <BookOpen size={14} /> Written Guide
                </button>
                <button className={`tab-btn ${solutionTab === 'flowchart' ? 'active' : ''}`} onClick={() => setSolutionTab('flowchart')}>
                  <GitBranch size={14} /> Flowchart
                </button>
                <button className={`tab-btn ${solutionTab === 'graphs' ? 'active' : ''}`} onClick={() => setSolutionTab('graphs')}>
                  <BarChart3 size={14} /> Graphs
                </button>
                <button className={`tab-btn ${solutionTab === 'video' ? 'active' : ''}`} onClick={() => setSolutionTab('video')}>
                  <Video size={14} /> Video Walkthrough
                </button>
              </div>

              {solutionTab === 'guide' && <MarkdownView content={activeArticle.content} />}
              {solutionTab === 'flowchart' && <InteractiveFlowchart category={activeArticle.category} />}
              {solutionTab === 'graphs' && <SolutionGraphs category={activeArticle.category} theme={theme} />}
              {solutionTab === 'video' && (
                <VideoWalkthroughPlayer category={activeArticle.category} title={activeArticle.title} />
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 16 }}>
                {(activeArticle.tags || []).map((tag) => (
                  <span key={tag} className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-muted)' }}>#{tag}</span>
                ))}
              </div>
            </div>
            <div className="modal-footer" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Was this article helpful?</span>
                {isManager && (
                  <button className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => deleteArticle(activeArticle.id)}>
                    <Trash2 size={13} /> Delete
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => vote(activeArticle.id, true)}>
                  <ThumbsUp size={14} color="#10b981" /> Yes ({activeArticle.helpful_count})
                </button>
                <button className="btn btn-secondary btn-sm" onClick={() => vote(activeArticle.id, false)}>
                  <ThumbsDown size={14} color="#ef4444" /> No ({activeArticle.not_helpful_count})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Article Modal */}
      {createOpen && (
        <div className="overlay" onClick={() => setCreateOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Publish Knowledge Article</h3>
              <button className="icon-btn" onClick={() => setCreateOpen(false)} style={{ width: 32, height: 32 }}><X size={16} /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="field"><label>Title *</label><input className="input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></div>
                <div className="field">
                  <label>Category</label>
                  <select className="select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="field"><label>Short Summary *</label><input className="input" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} required /></div>
                <div className="field"><label>Troubleshooting Steps / Content *</label><textarea className="textarea" rows={6} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} required /></div>
                <div className="field"><label>Tags (comma separated)</label><input className="input" placeholder="wifi, vpn, dns" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Publish</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
