import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Laptop,
  Send,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { PriorityBadge } from './StatusBadges';

const CATEGORIES = [
  'Network',
  'Hardware',
  'Software',
  'Access & Security',
  'Email & Collaboration',
  'Cloud & DevOps',
];

export default function TicketModal({ open, onClose, onCreated }) {
  const { notify, bumpRefresh } = useApp();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [priority, setPriority] = useState('');
  const [linkedAsset, setLinkedAsset] = useState('');
  const [autoAssign, setAutoAssign] = useState(true);
  const [assets, setAssets] = useState([]);
  const [aiPreview, setAiPreview] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setDescription('');
    setCategory('');
    setPriority('');
    setLinkedAsset('');
    setAutoAssign(true);
    setAiPreview(null);
    api.get('/assets/').then(setAssets).catch(() => {});
  }, [open]);

  // Real-time debounced ML triage preview
  useEffect(() => {
    if (!open) return;
    const text = `${title} ${description}`.trim();
    if (text.length < 10) {
      setAiPreview(null);
      return;
    }
    const timer = setTimeout(async () => {
      setAiLoading(true);
      try {
        const res = await api.post('/ai/predict/', { title, description });
        setAiPreview(res);
      } catch {
        /* ignore */
      } finally {
        setAiLoading(false);
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [open, title, description]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      notify('Please provide both a subject and a detailed description.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        use_ai: true,
        auto_assign: autoAssign,
        ...(category ? { category } : {}),
        ...(priority ? { priority } : {}),
        ...(linkedAsset ? { linked_asset: Number(linkedAsset) } : {}),
      };
      const created = await api.post('/tickets/', payload);
      notify(
        `${created.ticket_number} created and routed to ${created.assigned_to_name || created.department_name || 'IT queue'}.`,
        'success',
        'Ticket Submitted'
      );
      bumpRefresh();
      onCreated?.(created);
      onClose();
    } catch (err) {
      notify(err.message, 'error', 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" style={{ maxWidth: 800 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
              <Sparkles size={18} />
            </span>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.08rem', fontWeight: 800 }}>Submit Support Request</h3>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                IntelliDesk AI automatically classifies, prioritizes, and suggests instant solutions
              </div>
            </div>
          </div>
          <button className="icon-btn" onClick={onClose} style={{ width: 32, height: 32 }}>
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden' }}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="field">
              <label>Issue Summary *</label>
              <input
                className="input"
                placeholder="e.g., My laptop is connected to Wi-Fi, but the internet is not working"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                autoFocus
              />
            </div>

            <div className="field">
              <label>Description & Context *</label>
              <textarea
                className="textarea"
                rows={4}
                placeholder="Describe what happened, any error messages, when it started, and what you've already tried..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            {/* Live AI Triage Card */}
            {(aiLoading || aiPreview) && (
              <div className="ai-box">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary-text)' }}>
                    <Cpu size={15} />
                    <span>{aiLoading ? 'Analyzing with Scikit-learn NLP...' : 'Live AI Triage Prediction'}</span>
                  </div>
                  {aiPreview && !aiLoading && (
                    <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)' }}>
                      {aiPreview.confidence}% Confidence
                    </span>
                  )}
                </div>

                {aiPreview && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'center', fontSize: '0.84rem' }}>
                      <span>
                        <strong style={{ color: 'var(--text-muted)' }}>Category:</strong>{' '}
                        <span style={{ fontWeight: 700 }}>{aiPreview.category}</span>
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                        <strong style={{ color: 'var(--text-muted)' }}>Priority:</strong>{' '}
                        <PriorityBadge priority={aiPreview.priority} />
                      </span>
                      <span>
                        <strong style={{ color: 'var(--text-muted)' }}>Team:</strong>{' '}
                        <span style={{ fontWeight: 600 }}>{aiPreview.department_name}</span>
                      </span>
                      {aiPreview.recommended_agent && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <UserCheck size={13} color="#10b981" />
                          <span>{aiPreview.recommended_agent.full_name}</span>
                        </span>
                      )}
                    </div>

                    {aiPreview.suggested_solution && (
                      <div
                        style={{
                          fontSize: '0.8rem',
                          background: 'var(--bg-elevated)',
                          padding: '9px 12px',
                          borderRadius: 10,
                          border: '1px solid var(--border)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <strong style={{ color: 'var(--text)' }}>Instant Troubleshooting Tip:</strong>{' '}
                        {aiPreview.suggested_solution}
                      </div>
                    )}

                    {aiPreview.recommended_articles?.length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                        <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                          Matching Knowledge Base Articles
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {aiPreview.recommended_articles.map((art) => (
                            <span
                              key={art.id}
                              className="badge"
                              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text)' }}
                            >
                              <BookOpen size={11} color="#10b981" /> {art.title} ({art.relevance}%)
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {aiPreview.keyword_drivers?.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5, fontSize: '0.72rem' }}>
                        <span style={{ color: 'var(--text-muted)', fontWeight: 600 }}>ML Drivers:</span>
                        {aiPreview.keyword_drivers.map((d) => (
                          <span key={d.term} className="mono" style={{ background: 'var(--bg-elevated)', padding: '2px 7px', borderRadius: 6, border: '1px solid var(--border)' }}>
                            {d.term}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid-3" style={{ gap: 12 }}>
              <div className="field">
                <label>Category (Optional override)</label>
                <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  <option value="">✨ Auto-detect via AI ({aiPreview?.category || 'Auto'})</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Priority (Optional override)</label>
                <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="">✨ Auto-predict via AI ({aiPreview?.priority || 'Auto'})</option>
                  <option value="critical">Critical (2h SLA)</option>
                  <option value="high">High (4h SLA)</option>
                  <option value="medium">Medium (12h SLA)</option>
                  <option value="low">Low (24h SLA)</option>
                </select>
              </div>
              <div className="field">
                <label>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Laptop size={12} /> Related Asset
                  </span>
                </label>
                <select className="select" value={linkedAsset} onChange={(e) => setLinkedAsset(e.target.value)}>
                  <option value="">None / General</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.asset_tag} — {a.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.84rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={autoAssign}
                onChange={(e) => setAutoAssign(e.target.checked)}
                style={{ width: 16, height: 16, accentColor: 'var(--primary)' }}
              />
              <CheckCircle2 size={15} color="#10b981" />
              Automatically assign to the best available specialist in the predicted department
            </label>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Send size={15} />}
              {submitting ? 'Submitting...' : 'Submit Ticket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
