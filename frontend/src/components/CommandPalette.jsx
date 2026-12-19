import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Clock,
  Laptop,
  Plus,
  Search,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

export default function CommandPalette({ open, onClose, onNavigate, onNewTicket, onOpenTicket }) {
  const { user } = useApp();
  const [query, setQuery] = useState('');
  const [tickets, setTickets] = useState([]);
  const [articles, setArticles] = useState([]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const load = async () => {
      try {
        const [t, k] = await Promise.all([api.get('/tickets/'), api.get('/knowledge/')]);
        setTickets(t.slice(0, 20));
        setArticles(k.slice(0, 12));
      } catch {
        /* ignore */
      }
    };
    load();
  }, [open]);

  if (!open) return null;

  const isSupport = ['it_support', 'manager', 'admin'].includes(user?.role);
  const isManager = ['manager', 'admin'].includes(user?.role);

  const actions = [
    { label: 'Create New Support Ticket (AI Triage)', icon: Plus, run: () => { onClose(); onNewTicket(); } },
    { label: 'Go to Overview Dashboard', icon: BarChart3, run: () => { onClose(); onNavigate('overview'); } },
    { label: 'Browse Knowledge Base', icon: BookOpen, run: () => { onClose(); onNavigate('knowledge'); } },
    { label: 'View Assets & Warranties', icon: Laptop, run: () => { onClose(); onNavigate('assets'); } },
    ...(isSupport
      ? [
          { label: 'Open SLA Monitor', icon: Clock, run: () => { onClose(); onNavigate('sla'); } },
          { label: 'Open AI Triage Studio', icon: Sparkles, run: () => { onClose(); onNavigate('ai-studio'); } },
          { label: 'View IT Teams & Workload', icon: Users, run: () => { onClose(); onNavigate('teams'); } },
        ]
      : []),
    ...(isManager
      ? [{ label: 'Open Analytics Suite', icon: BarChart3, run: () => { onClose(); onNavigate('analytics'); } }]
      : []),
  ];

  const q = query.trim().toLowerCase();
  const filteredActions = actions.filter((a) => !q || a.label.toLowerCase().includes(q));
  const filteredTickets = q
    ? tickets.filter(
        (t) =>
          t.ticket_number.toLowerCase().includes(q) ||
          t.title.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q)
      )
    : tickets.slice(0, 4);
  const filteredArticles = q
    ? articles.filter((a) => a.title.toLowerCase().includes(q) || a.category.toLowerCase().includes(q))
    : [];

  return (
    <div className="overlay" style={{ alignItems: 'flex-start', paddingTop: '11vh' }} onClick={onClose}>
      <div className="modal" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '14px 18px',
            borderBottom: '1px solid var(--border)',
          }}
        >
          <Search size={18} color="var(--text-muted)" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to tickets, actions, or knowledge articles..."
            style={{
              flex: 1,
              border: 'none',
              background: 'transparent',
              outline: 'none',
              fontSize: '0.96rem',
            }}
          />
          <span className="kbd">ESC</span>
        </div>

        <div style={{ maxHeight: 420, overflowY: 'auto', padding: 10 }}>
          {filteredActions.length > 0 && (
            <>
              <div className="nav-section-label">Quick Actions</div>
              {filteredActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button key={act.label} className="nav-item" onClick={act.run}>
                    <Icon size={16} color="var(--primary)" />
                    <span style={{ flex: 1 }}>{act.label}</span>
                    <ArrowRight size={14} color="var(--text-muted)" />
                  </button>
                );
              })}
            </>
          )}

          {filteredTickets.length > 0 && (
            <>
              <div className="nav-section-label">Tickets</div>
              {filteredTickets.map((t) => (
                <button
                  key={t.id}
                  className="nav-item"
                  onClick={() => {
                    onClose();
                    onOpenTicket(t.id);
                  }}
                >
                  <Ticket size={15} color="var(--text-muted)" />
                  <span className="mono" style={{ fontSize: '0.78rem', color: 'var(--primary-text)', fontWeight: 600 }}>
                    {t.ticket_number}
                  </span>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {t.title}
                  </span>
                </button>
              ))}
            </>
          )}

          {filteredArticles.length > 0 && (
            <>
              <div className="nav-section-label">Knowledge Base</div>
              {filteredArticles.map((a) => (
                <button
                  key={a.id}
                  className="nav-item"
                  onClick={() => {
                    onClose();
                    onNavigate('knowledge');
                  }}
                >
                  <BookOpen size={15} color="#10b981" />
                  <span style={{ flex: 1 }}>{a.title}</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
