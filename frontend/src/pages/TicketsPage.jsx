import React, { useEffect, useState } from 'react';
import {
  Download,
  Kanban,
  List,
  Plus,
  Search,
  Sparkles,
  Trash2,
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
} from '../components/StatusBadges';

const CATEGORIES = ['All', 'Network', 'Hardware', 'Software', 'Access & Security', 'Email & Collaboration', 'Cloud & DevOps'];

export default function TicketsPage({ onOpenTicket, onNewTicket }) {
  const { user, notify, refreshTick, bumpRefresh } = useApp();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('table');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [slaFilter, setSlaFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [draggingId, setDraggingId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const isSupport = ['it_support', 'manager', 'admin'].includes(user?.role);
  const isAdmin = user?.role === 'admin';

  const loadTickets = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (priorityFilter !== 'all') params.set('priority', priorityFilter);
      if (categoryFilter !== 'All') params.set('category', categoryFilter);
      if (slaFilter !== 'all') params.set('sla', slaFilter);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/tickets/${qs}`);
      setTickets(data);
      setSelectedIds((prev) => prev.filter((id) => data.some((t) => t.id === id)));
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadTickets, 180);
    return () => clearTimeout(t);
  }, [statusFilter, priorityFilter, categoryFilter, slaFilter, search, refreshTick]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === tickets.length && tickets.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(tickets.map((t) => t.id));
    }
  };

  const runBulkAction = async (action, value = null) => {
    if (!selectedIds.length) return;
    if (action === 'delete' && !window.confirm(`Delete ${selectedIds.length} selected ticket(s) permanently?`)) {
      return;
    }
    try {
      const res = await api.post('/tickets/bulk-action/', {
        ticket_ids: selectedIds,
        action,
        value,
      });
      notify(res.detail, 'success', 'Bulk Action Complete');
      setSelectedIds([]);
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAutoAssign = async (e, ticketId) => {
    e.stopPropagation();
    try {
      const res = await api.post(`/tickets/${ticketId}/auto-assign/`, {});
      notify(res.detail, 'success', 'Auto-Assigned');
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleQuickStatus = async (ticketId, newStatus) => {
    const existing = tickets.find((t) => t.id === ticketId);
    if (!existing || existing.status === newStatus) return;
    // Optimistically update board column before persisting
    setTickets((prev) => prev.map((t) => (t.id === ticketId ? { ...t, status: newStatus } : t)));
    try {
      await api.patch(`/tickets/${ticketId}/`, { status: newStatus });
      notify(`Moved ${existing.ticket_number} to ${newStatus.replace('_', ' ')}.`, 'success');
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
      loadTickets();
    }
  };

  const handleDropOnColumn = (e, colId) => {
    e.preventDefault();
    setDragOverCol(null);
    const idStr = e.dataTransfer.getData('text/plain');
    const tid = Number(idStr || draggingId);
    setDraggingId(null);
    if (!isSupport || !tid) return;
    handleQuickStatus(tid, colId);
  };

  const handleExport = async () => {
    try {
      await api.downloadCSV('/tickets/export/csv/', 'intellidesk_tickets_export.csv');
      notify('Tickets exported to CSV.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const kanbanCols = [
    { id: 'open', label: 'Open', color: '#0ea5e9' },
    { id: 'in_progress', label: 'In Progress', color: '#6366f1' },
    { id: 'pending', label: 'Pending User', color: '#f59e0b' },
    { id: 'resolved', label: 'Resolved', color: '#10b981' },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{user?.role === 'employee' ? 'My Support Requests' : 'Ticket Management'}</h1>
          <p className="page-subtitle">
            {tickets.length} ticket{tickets.length === 1 ? '' : 's'} shown •{' '}
            {view === 'kanban' && isSupport ? 'Drag & drop cards between columns to update status' : 'Live SLA countdowns & AI classification'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="tabs">
            <button className={`tab-btn ${view === 'table' ? 'active' : ''}`} onClick={() => setView('table')}>
              <List size={14} /> Table
            </button>
            <button className={`tab-btn ${view === 'kanban' ? 'active' : ''}`} onClick={() => setView('kanban')}>
              <Kanban size={14} /> Board
            </button>
          </div>
          {isSupport && (
            <button className="btn btn-secondary btn-sm" onClick={handleExport}>
              <Download size={14} /> Export CSV
            </button>
          )}
          <button className="btn btn-primary btn-sm" onClick={onNewTicket}>
            <Plus size={15} /> New Ticket
          </button>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="card" style={{ padding: 14, marginBottom: 18, display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="input"
            style={{ paddingLeft: 34 }}
            placeholder="Search ticket #, title, requester..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="select" style={{ width: 'auto', minWidth: 130 }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="active">Active Only</option>
          <option value="open">Open</option>
          <option value="in_progress">In Progress</option>
          <option value="pending">Pending</option>
          <option value="resolved">Resolved</option>
          <option value="closed">Closed</option>
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 125 }} value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
          <option value="all">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 150 }} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>
          ))}
        </select>
        <select className="select" style={{ width: 'auto', minWidth: 130 }} value={slaFilter} onChange={(e) => setSlaFilter(e.target.value)}>
          <option value="all">All SLA States</option>
          <option value="breached">SLA Breached</option>
          <option value="at_risk">SLA At Risk</option>
        </select>
      </div>

      {/* Bulk Action Bar */}
      {isSupport && view === 'table' && selectedIds.length > 0 && (
        <div className="bulk-bar">
          <strong style={{ fontSize: '0.84rem', color: 'var(--primary-text)' }}>
            {selectedIds.length} selected
          </strong>
          <select
            className="select"
            style={{ width: 'auto', padding: '5px 10px', fontSize: '0.8rem' }}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) runBulkAction('status', e.target.value);
              e.target.value = '';
            }}
          >
            <option value="">Set Status...</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="pending">Pending User</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>
          <select
            className="select"
            style={{ width: 'auto', padding: '5px 10px', fontSize: '0.8rem' }}
            defaultValue=""
            onChange={(e) => {
              if (e.target.value) runBulkAction('priority', e.target.value);
              e.target.value = '';
            }}
          >
            <option value="">Set Priority...</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <button className="btn btn-secondary btn-sm" onClick={() => runBulkAction('auto_assign')}>
            <Wand2 size={13} color="var(--primary)" /> Auto-Assign
          </button>
          {isAdmin && (
            <button className="btn btn-danger btn-sm" onClick={() => runBulkAction('delete')}>
              <Trash2 size={13} /> Delete
            </button>
          )}
          <button className="btn btn-ghost btn-sm" style={{ marginLeft: 'auto' }} onClick={() => setSelectedIds([])}>
            <X size={14} /> Clear
          </button>
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <span className="spinner" style={{ width: 26, height: 26 }} />
        </div>
      ) : view === 'table' ? (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {isSupport && (
                    <th style={{ width: 38 }}>
                      <input
                        type="checkbox"
                        checked={tickets.length > 0 && selectedIds.length === tickets.length}
                        onChange={toggleSelectAll}
                        aria-label="Select all tickets"
                      />
                    </th>
                  )}
                  <th>Ticket</th>
                  <th>Category & AI</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>SLA Timer</th>
                  <th>Requester</th>
                  <th>Assignee</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr key={t.id} className="clickable" onClick={() => onOpenTicket(t.id)}>
                    {isSupport && (
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(t.id)}
                          onChange={() => toggleSelect(t.id)}
                          aria-label={`Select ${t.ticket_number}`}
                        />
                      </td>
                    )}
                    <td>
                      <div className="mono" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary-text)' }}>
                        {t.ticket_number}
                      </div>
                      <div style={{ fontWeight: 600, maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {t.title}
                      </div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.83rem', fontWeight: 500 }}>{t.category}</div>
                      <div style={{ marginTop: 3 }}>
                        <AIConfidencePill confidence={t.ai_confidence} />
                      </div>
                    </td>
                    <td><PriorityBadge priority={t.priority} /></td>
                    <td><StatusBadge status={t.status} /></td>
                    <td><SLAPill ticket={t} /></td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <Avatar name={t.requester_name} color={t.requester_avatar_color} />
                        <span style={{ fontSize: '0.82rem' }}>{t.requester_name}</span>
                      </div>
                    </td>
                    <td>
                      {t.assigned_to_name ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <Avatar name={t.assigned_to_name} color={t.assigned_to_avatar_color} />
                          <span style={{ fontSize: '0.82rem' }}>{t.assigned_to_name}</span>
                        </div>
                      ) : isSupport ? (
                        <button className="btn btn-secondary btn-sm" onClick={(e) => handleAutoAssign(e, t.id)}>
                          <Wand2 size={12} color="var(--primary)" /> Auto-Assign
                        </button>
                      ) : (
                        <span className="badge badge-pending">Pending</span>
                      )}
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.79rem' }}>
                      {formatRelativeDate(t.updated_at)}
                    </td>
                  </tr>
                ))}
                {tickets.length === 0 && (
                  <tr>
                    <td colSpan={isSupport ? 9 : 8} className="empty-state">
                      No tickets match your filters. Try adjusting search criteria.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="kanban-grid">
          {kanbanCols.map((col) => {
            const colItems = tickets.filter((t) =>
              col.id === 'resolved' ? ['resolved', 'closed'].includes(t.status) : t.status === col.id
            );
            return (
              <div
                key={col.id}
                className={`kanban-col ${dragOverCol === col.id ? 'drag-over' : ''}`}
                onDragOver={(e) => {
                  if (!isSupport) return;
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() => setDragOverCol((cur) => (cur === col.id ? null : cur))}
                onDrop={(e) => handleDropOnColumn(e, col.id)}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '2px 4px 6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: '0.86rem' }}>
                    <span style={{ width: 9, height: 9, borderRadius: 99, background: col.color }} />
                    {col.label}
                  </div>
                  <span className="badge" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
                    {colItems.length}
                  </span>
                </div>
                {colItems.map((t) => (
                  <div
                    key={t.id}
                    draggable={isSupport}
                    onDragStart={(e) => {
                      setDraggingId(t.id);
                      e.dataTransfer.setData('text/plain', String(t.id));
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDraggingId(null);
                      setDragOverCol(null);
                    }}
                    className={`kanban-card ${draggingId === t.id ? 'dragging' : ''}`}
                    onClick={() => onOpenTicket(t.id)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span className="mono" style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--primary-text)' }}>
                        {t.ticket_number}
                      </span>
                      <PriorityBadge priority={t.priority} />
                    </div>
                    <div style={{ fontWeight: 600, fontSize: '0.86rem', lineHeight: 1.35 }}>{t.title}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)', fontSize: '0.7rem' }}>
                        {t.category}
                      </span>
                      {t.ai_confidence > 0 && (
                        <span className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)', fontSize: '0.68rem' }}>
                          <Sparkles size={9} /> {Math.round(t.ai_confidence)}%
                        </span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                      <SLAPill ticket={t} />
                      {t.assigned_to_name && <Avatar name={t.assigned_to_name} color={t.assigned_to_avatar_color} />}
                    </div>
                    {isSupport && col.id !== 'resolved' && (
                      <button
                        className="btn btn-ghost btn-sm"
                        style={{ justifyContent: 'center', border: '1px solid var(--border)', padding: '4px 8px', fontSize: '0.72rem' }}
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = col.id === 'open' ? 'in_progress' : 'resolved';
                          handleQuickStatus(t.id, next);
                        }}
                      >
                        Move to {col.id === 'open' ? 'In Progress →' : 'Resolved ✓'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
