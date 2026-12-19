import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flame,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';

export function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export function Avatar({ name, color = '#4f46e5', size = '' }) {
  return (
    <span className={`avatar ${size}`} style={{ background: color }} title={name}>
      {initials(name)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const labels = {
    critical: 'Critical',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
  };
  return (
    <span className={`badge badge-${priority}`}>
      {priority === 'critical' ? <Flame size={12} /> : priority === 'high' ? <AlertTriangle size={12} /> : null}
      {labels[priority] || priority}
    </span>
  );
}

export function StatusBadge({ status }) {
  const labels = {
    open: 'Open',
    in_progress: 'In Progress',
    pending: 'Pending',
    resolved: 'Resolved',
    closed: 'Closed',
  };
  return <span className={`badge badge-${status}`}>{labels[status] || status}</span>;
}

export function RoleBadge({ role }) {
  const map = {
    admin: { label: 'Super Admin', bg: 'rgba(124,58,237,0.14)', color: '#7c3aed' },
    manager: { label: 'Manager', bg: 'rgba(14,165,233,0.14)', color: '#0284c7' },
    it_support: { label: 'IT Support', bg: 'rgba(16,185,129,0.14)', color: '#059669' },
    employee: { label: 'Employee', bg: 'rgba(100,116,139,0.15)', color: '#475569' },
  };
  const cfg = map[role] || map.employee;
  return (
    <span className="badge" style={{ background: cfg.bg, color: cfg.color }}>
      {cfg.label}
    </span>
  );
}

export function formatTimeDiff(dueIso) {
  if (!dueIso) return '';
  const diffMs = new Date(dueIso).getTime() - Date.now();
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  const h = Math.floor(absSec / 3600);
  const m = Math.floor((absSec % 3600) / 60);
  const s = absSec % 60;
  if (h >= 24) {
    const d = Math.floor(h / 24);
    return diffMs >= 0 ? `${d}d ${h % 24}h left` : `${d}d ${h % 24}h late`;
  }
  if (h > 0) {
    return diffMs >= 0 ? `${h}h ${m}m left` : `${h}h ${m}m late`;
  }
  return diffMs >= 0 ? `${m}m ${s}s left` : `${m}m ${s}s late`;
}

export function SLAPill({ ticket }) {
  const [tick, setTick] = useState(0);
  const isActive = !['resolved', 'closed'].includes(ticket.status);

  useEffect(() => {
    if (!isActive || !ticket.sla_due_at) return;
    const iv = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(iv);
  }, [isActive, ticket.sla_due_at]);

  void tick;
  const st = ticket.sla_status;

  if (st === 'met') {
    return (
      <span className="badge badge-sla-met">
        <CheckCircle2 size={12} /> SLA Met
      </span>
    );
  }
  if (st === 'resolved_late') {
    return (
      <span className="badge badge-sla-resolved_late">
        <AlertTriangle size={12} /> Resolved Late
      </span>
    );
  }
  if (st === 'breached') {
    return (
      <span className="badge badge-sla-breached mono" style={{ fontSize: '0.7rem' }}>
        <ShieldAlert size={12} /> {formatTimeDiff(ticket.sla_due_at) || 'Breached'}
      </span>
    );
  }
  if (st === 'at_risk') {
    return (
      <span className="badge badge-sla-at_risk mono" style={{ fontSize: '0.7rem' }}>
        <Clock size={12} /> {formatTimeDiff(ticket.sla_due_at)}
      </span>
    );
  }
  return (
    <span className="badge badge-sla-on_track mono" style={{ fontSize: '0.7rem' }}>
      <Clock size={12} /> {formatTimeDiff(ticket.sla_due_at)}
    </span>
  );
}

export function AIConfidencePill({ confidence }) {
  if (!confidence) return null;
  return (
    <span
      className="badge"
      style={{
        background: 'linear-gradient(135deg, rgba(79,70,229,0.12), rgba(124,58,237,0.12))',
        color: 'var(--primary-text)',
      }}
      title="AI Classification Confidence"
    >
      <Sparkles size={11} /> {Math.round(confidence)}% AI
    </span>
  );
}

export function formatRelativeDate(iso) {
  if (!iso) return '—';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 14) return `${diffDay}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
