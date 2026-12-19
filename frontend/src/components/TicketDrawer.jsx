import React, { useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Cpu,
  GitBranch,
  Laptop,
  Lock,
  MessageSquare,
  Send,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import {
  AIConfidencePill,
  Avatar,
  PriorityBadge,
  SLAPill,
  StatusBadge,
  formatRelativeDate,
} from './StatusBadges';
import {
  InteractiveFlowchart,
  SolutionGraphs,
  VideoWalkthroughPlayer,
} from './VisualSolutions';

const CATEGORIES = [
  'Network',
  'Hardware',
  'Software',
  'Access & Security',
  'Email & Collaboration',
  'Cloud & DevOps',
];

export default function TicketDrawer({ ticketId, onClose, onUpdated }) {
  const { user, theme, departments, notify, bumpRefresh } = useApp();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(false);
  const [agents, setAgents] = useState([]);
  const [tab, setTab] = useState('comments');
  const [visualMode, setVisualMode] = useState(null);
  const [commentBody, setCommentBody] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [resolutionNotes, setResolutionNotes] = useState('');

  const isSupport = ['it_support', 'manager', 'admin'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  const loadTicket = async () => {
    if (!ticketId) return;
    setLoading(true);
    try {
      const data = await api.get(`/tickets/${ticketId}/`);
      setTicket(data);
      setRating(data.csat_rating || 0);
      setResolutionNotes(data.resolution_notes || '');
    } catch (err) {
      notify(err.message, 'error');
      onClose();
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!ticket || !window.confirm(`Delete ${ticket.ticket_number} permanently?`)) return;
    try {
      await api.delete(`/tickets/${ticket.id}/`);
      notify(`${ticket.ticket_number} deleted.`, 'success');
      bumpRefresh();
      onClose();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    if (!ticketId) return;
    setTab('comments');
    setCommentBody('');
    setIsInternal(false);
    loadTicket();
    if (isSupport) {
      api.get('/auth/agents/').then(setAgents).catch(() => {});
    }
  }, [ticketId]);

  if (!ticketId) return null;

  const updateField = async (patch) => {
    try {
      const updated = await api.patch(`/tickets/${ticket.id}/`, patch);
      setTicket(updated);
      bumpRefresh();
      onUpdated?.(updated);
      notify('Ticket updated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAutoAssign = async () => {
    try {
      const res = await api.post(`/tickets/${ticket.id}/auto-assign/`, {});
      setTicket(res.ticket);
      bumpRefresh();
      onUpdated?.(res.ticket);
      notify(res.detail, 'success', 'Auto-Assigned');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    setSending(true);
    try {
      await api.post(`/tickets/${ticket.id}/comments/`, {
        body: commentBody.trim(),
        is_internal: isSupport && isInternal,
      });
      setCommentBody('');
      loadTicket();
      bumpRefresh();
      notify(isInternal ? 'Internal troubleshooting note added.' : 'Reply posted.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleCSAT = async () => {
    if (!rating) return;
    try {
      await api.post(`/tickets/${ticket.id}/rate/`, { rating, feedback });
      notify('Thank you for rating your support experience!', 'success');
      loadTicket();
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const slaBarColor =
    ticket?.sla_status === 'breached'
      ? '#ef4444'
      : ticket?.sla_status === 'at_risk'
      ? '#f59e0b'
      : ticket?.sla_status === 'met'
      ? '#10b981'
      : '#0ea5e9';

  return (
    <div className="drawer-overlay" onClick={onClose}>
      <div className="drawer" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ padding: '16px 22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            {ticket ? (
              <>
                <span className="mono" style={{ fontWeight: 700, fontSize: '0.86rem', color: 'var(--primary-text)' }}>
                  {ticket.ticket_number}
                </span>
                <StatusBadge status={ticket.status} />
                <PriorityBadge priority={ticket.priority} />
                <AIConfidencePill confidence={ticket.ai_confidence} />
              </>
            ) : (
              <span className="spinner" />
            )}
          </div>
          <button className="icon-btn" onClick={onClose} style={{ width: 32, height: 32 }}>
            <X size={16} />
          </button>
        </div>

        {loading || !ticket ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <span className="spinner" />
          </div>
        ) : (
          <div style={{ flex: 1, overflowY: 'auto', padding: '20px 22px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* Header & Description */}
            <div>
              <h2 style={{ margin: '0 0 8px', fontSize: '1.22rem', fontWeight: 800, lineHeight: 1.3 }}>
                {ticket.title}
              </h2>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <Avatar name={ticket.requester_name} color={ticket.requester_avatar_color} size="" />
                  <strong style={{ color: 'var(--text)' }}>{ticket.requester_name}</strong>
                </span>
                <span>• Opened {formatRelativeDate(ticket.created_at)}</span>
                {ticket.department_name && <span>• {ticket.department_name}</span>}
                {ticket.asset_tag && (
                  <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                    <Laptop size={12} /> {ticket.asset_tag} ({ticket.asset_name})
                  </span>
                )}
              </div>
              <div
                style={{
                  background: 'var(--bg-subtle)',
                  padding: '13px 15px',
                  borderRadius: 12,
                  fontSize: '0.9rem',
                  lineHeight: 1.6,
                  color: 'var(--text-secondary)',
                  whiteSpace: 'pre-wrap',
                }}
              >
                {ticket.description}
              </div>
            </div>

            {/* SLA Monitor Bar */}
            <div className="card" style={{ padding: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  SLA Resolution Window
                </span>
                <SLAPill ticket={ticket} />
              </div>
              <div className="progress">
                <div
                  className="progress-fill"
                  style={{ width: `${ticket.sla_progress_pct || 0}%`, background: slaBarColor }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                <span>Created {new Date(ticket.created_at).toLocaleString()}</span>
                <span>Target: {ticket.sla_due_at ? new Date(ticket.sla_due_at).toLocaleString() : '—'}</span>
              </div>
            </div>

            {/* Controls for IT Support / Manager / Admin */}
            {isSupport ? (
              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="field">
                    <label>Status</label>
                    <select
                      className="select"
                      value={ticket.status}
                      onChange={(e) => updateField({ status: e.target.value })}
                    >
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="pending">Pending User</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Priority</label>
                    <select
                      className="select"
                      value={ticket.priority}
                      onChange={(e) => updateField({ priority: e.target.value })}
                    >
                      <option value="critical">Critical (2h SLA)</option>
                      <option value="high">High (4h SLA)</option>
                      <option value="medium">Medium (12h SLA)</option>
                      <option value="low">Low (24h SLA)</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>Category</label>
                    <select
                      className="select"
                      value={ticket.category}
                      onChange={(e) => updateField({ category: e.target.value })}
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>Department</label>
                    <select
                      className="select"
                      value={ticket.department || ''}
                      onChange={(e) => updateField({ department: e.target.value || null })}
                    >
                      <option value="">Unassigned</option>
                      {departments.filter((d) => d.is_support_team).map((d) => (
                        <option key={d.id} value={d.id}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div className="field" style={{ flex: 1, minWidth: 200 }}>
                    <label>Assigned Specialist</label>
                    <select
                      className="select"
                      value={ticket.assigned_to || ''}
                      onChange={(e) => updateField({ assigned_to: e.target.value || null })}
                    >
                      <option value="">— Unassigned —</option>
                      {agents.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.full_name} ({a.department_name || 'IT'}) • {a.active_ticket_count} active
                        </option>
                      ))}
                    </select>
                  </div>
                  <button className="btn btn-secondary" onClick={handleAutoAssign}>
                    <Wand2 size={15} color="var(--primary)" /> Smart Auto-Assign
                  </button>
                  {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => updateField({ status: 'resolved', resolution_notes: resolutionNotes })}
                    >
                      <CheckCircle2 size={15} /> Mark Resolved
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      className="icon-btn"
                      onClick={handleDelete}
                      title="Delete ticket"
                      style={{ color: 'var(--danger)' }}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                <div className="field" style={{ marginTop: 4 }}>
                  <label>Resolution Summary / Closure Notes</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="Summarize the root cause and fix applied..."
                      value={resolutionNotes}
                      onChange={(e) => setResolutionNotes(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => updateField({ resolution_notes: resolutionNotes })}
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <UserCheck size={15} color="#10b981" />
                  Assigned to: <strong style={{ color: 'var(--text)' }}>{ticket.assigned_to_name || 'Pending auto-assignment'}</strong>
                </div>
                {ticket.status === 'resolved' && (
                  <button className="btn btn-secondary btn-sm" onClick={() => updateField({ status: 'closed' })}>
                    Confirm & Close Ticket
                  </button>
                )}
              </div>
            )}

            {/* AI Insights Panel */}
            <div className="ai-box">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 700, fontSize: '0.84rem', color: 'var(--primary-text)' }}>
                  <Cpu size={15} /> IntelliDesk AI Diagnostics
                </span>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Predicted: <strong>{ticket.ai_predicted_category}</strong> / <strong>{ticket.ai_predicted_priority?.toUpperCase()}</strong>
                </span>
              </div>
              {ticket.ai_suggested_solution && (
                <div style={{ fontSize: '0.83rem', color: 'var(--text-secondary)', lineHeight: 1.55, marginBottom: 8 }}>
                  <strong>Suggested Solution:</strong> {ticket.ai_suggested_solution}
                </div>
              )}
              {ticket.ai_recommended_articles?.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {ticket.ai_recommended_articles.map((art) => (
                    <span
                      key={art.id}
                      className="badge"
                      style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text)' }}
                    >
                      <BookOpen size={11} color="#10b981" /> {art.title}
                    </span>
                  ))}
                </div>
              )}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 12 }}>
                <button
                  type="button"
                  className={`btn btn-sm ${visualMode === 'flowchart' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setVisualMode((m) => (m === 'flowchart' ? null : 'flowchart'))}
                >
                  <GitBranch size={13} /> Flowchart
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${visualMode === 'graphs' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setVisualMode((m) => (m === 'graphs' ? null : 'graphs'))}
                >
                  <BarChart3 size={13} /> Fix Graphs
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${visualMode === 'video' ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setVisualMode((m) => (m === 'video' ? null : 'video'))}
                >
                  <Video size={13} /> Video Guide
                </button>
              </div>
              {visualMode === 'flowchart' && (
                <div style={{ marginTop: 12 }}>
                  <InteractiveFlowchart category={ticket.category} />
                </div>
              )}
              {visualMode === 'graphs' && (
                <div style={{ marginTop: 12 }}>
                  <SolutionGraphs category={ticket.category} theme={theme} />
                </div>
              )}
              {visualMode === 'video' && (
                <div style={{ marginTop: 12 }}>
                  <VideoWalkthroughPlayer category={ticket.category} title={ticket.title} />
                </div>
              )}
            </div>

            {/* CSAT Rating Widget (for Requester after resolution) */}
            {['resolved', 'closed'].includes(ticket.status) && user?.id === ticket.requester && (
              <div className="card" style={{ padding: 15, borderColor: 'rgba(16,185,129,0.35)' }}>
                <div style={{ fontWeight: 700, fontSize: '0.9rem', marginBottom: 6 }}>
                  {ticket.csat_rating ? 'Your Support Satisfaction Rating' : 'How was your support experience?'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10 }}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
                    >
                      <Star
                        size={24}
                        fill={star <= rating ? '#f59e0b' : 'none'}
                        color={star <= rating ? '#f59e0b' : 'var(--border-strong)'}
                      />
                    </button>
                  ))}
                </div>
                {!ticket.csat_rating && (
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="input"
                      placeholder="Optional feedback..."
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                    />
                    <button className="btn btn-primary btn-sm" onClick={handleCSAT} disabled={!rating}>
                      Submit
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Comments / Activity Tabs */}
            <div>
              <div className="tabs" style={{ marginBottom: 14 }}>
                <button className={`tab-btn ${tab === 'comments' ? 'active' : ''}`} onClick={() => setTab('comments')}>
                  <MessageSquare size={14} /> Conversation ({ticket.comments?.length || 0})
                </button>
                <button className={`tab-btn ${tab === 'activity' ? 'active' : ''}`} onClick={() => setTab('activity')}>
                  <Activity size={14} /> Activity Log ({ticket.activities?.length || 0})
                </button>
              </div>

              {tab === 'comments' ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  {(ticket.comments || []).length === 0 ? (
                    <div className="empty-state" style={{ padding: 22 }}>
                      No messages yet. Start the conversation below.
                    </div>
                  ) : (
                    ticket.comments.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          padding: 13,
                          borderRadius: 12,
                          border: c.is_internal ? '1px dashed #f59e0b' : '1px solid var(--border)',
                          background: c.is_internal ? 'rgba(245,158,11,0.08)' : 'var(--bg-elevated)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <Avatar name={c.author_name} color={c.author_avatar_color} />
                            <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{c.author_name}</span>
                            {c.is_internal && (
                              <span className="badge badge-medium">
                                <Lock size={10} /> Internal Note
                              </span>
                            )}
                          </div>
                          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                            {formatRelativeDate(c.created_at)}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.88rem', lineHeight: 1.55, color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
                          {c.body}
                        </div>
                      </div>
                    ))
                  )}

                  <form onSubmit={handleComment} style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <textarea
                      className="textarea"
                      rows={3}
                      placeholder={isInternal ? 'Write an internal troubleshooting note (hidden from employee)...' : 'Write a reply...'}
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      {isSupport ? (
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.82rem', cursor: 'pointer', color: isInternal ? '#b45309' : 'var(--text-muted)' }}>
                          <input
                            type="checkbox"
                            checked={isInternal}
                            onChange={(e) => setIsInternal(e.target.checked)}
                            style={{ accentColor: '#f59e0b' }}
                          />
                          <Lock size={13} /> Internal Troubleshooting Note
                        </label>
                      ) : (
                        <span />
                      )}
                      <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !commentBody.trim()}>
                        <Send size={14} /> {isInternal ? 'Add Note' : 'Send Reply'}
                      </button>
                    </div>
                  </form>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(ticket.activities || []).map((act) => (
                    <div
                      key={act.id}
                      style={{
                        display: 'flex',
                        gap: 10,
                        padding: '9px 12px',
                        borderRadius: 10,
                        background: 'var(--bg-subtle)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <Sparkles size={14} color="var(--primary)" style={{ marginTop: 2, flexShrink: 0 }} />
                      <div style={{ flex: 1 }}>
                        <div style={{ color: 'var(--text)' }}>{act.description}</div>
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {act.actor_name} • {formatRelativeDate(act.created_at)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
