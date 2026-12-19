import React, { useEffect, useState } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Laptop,
  Plus,
  ShieldAlert,
  Sparkles,
  Star,
  Ticket,
  TrendingUp,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import {
  Avatar,
  PriorityBadge,
  SLAPill,
  StatusBadge,
  formatRelativeDate,
} from '../components/StatusBadges';

export default function OverviewDashboard({ onOpenTicket, onNewTicket, onNavigate }) {
  const { user, theme, refreshTick } = useApp();
  const [data, setData] = useState(null);
  const [recentTickets, setRecentTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [ov, tks] = await Promise.all([api.get('/analytics/overview/'), api.get('/tickets/')]);
        setData(ov);
        setRecentTickets(tks.slice(0, 7));
      } catch {
        /* ignore */
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [refreshTick]);

  if (loading || !data) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 80 }}>
        <span className="spinner" style={{ width: 28, height: 28 }} />
      </div>
    );
  }

  const k = data.kpis;
  const isEmployee = user.role === 'employee';
  const isSupport = user.role === 'it_support';
  const isManager = ['manager', 'admin'].includes(user.role);

  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';

  const trendData = {
    labels: data.trends.labels,
    datasets: [
      {
        label: 'Tickets Created',
        data: data.trends.created,
        borderColor: '#6366f1',
        backgroundColor: 'rgba(99, 102, 241, 0.14)',
        fill: true,
        tension: 0.38,
        pointRadius: 3,
      },
      {
        label: 'Tickets Resolved',
        data: data.trends.resolved,
        borderColor: '#10b981',
        backgroundColor: 'rgba(16, 185, 129, 0.1)',
        fill: true,
        tension: 0.38,
        pointRadius: 3,
      },
    ],
  };

  const trendOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 10, usePointStyle: true } } },
    scales: {
      x: { grid: { display: false }, ticks: { color: tickColor, font: { size: 11 } } },
      y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor, precision: 0 } },
    },
  };

  const catColors = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
  const catData = {
    labels: data.by_category.map((c) => c.category),
    datasets: [
      {
        data: data.by_category.map((c) => c.count),
        backgroundColor: catColors,
        borderWidth: 0,
      },
    ],
  };

  const deptBarData = {
    labels: data.department_performance.map((d) => d.code),
    datasets: [
      {
        label: 'Open',
        data: data.department_performance.map((d) => d.open),
        backgroundColor: '#f59e0b',
        borderRadius: 6,
      },
      {
        label: 'Resolved',
        data: data.department_performance.map((d) => d.resolved),
        backgroundColor: '#10b981',
        borderRadius: 6,
      },
    ],
  };

  const greetingTitle = isEmployee
    ? `Welcome back, ${user.first_name || user.full_name}`
    : isSupport
    ? `IT Support Workbench — ${user.department_name || 'Operations'}`
    : user.role === 'manager'
    ? 'Operations & SLA Command Center'
    : 'Super Administrator Command Center';

  const kpiCards = isEmployee
    ? [
        { label: 'Active Requests', value: k.active_tickets, foot: `${k.open_tickets} open • ${k.in_progress_tickets} in progress`, icon: Ticket, color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
        { label: 'Resolved Requests', value: k.resolved_tickets, foot: `Avg resolution ${k.avg_resolution_hours}h`, icon: CheckCircle2, color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
        { label: 'Assigned Assets', value: data.assets.total, foot: `${data.assets.expiring_soon} warranty expiring soon`, icon: Laptop, color: '#0ea5e9', bg: 'rgba(14,165,233,0.12)' },
        { label: 'Self-Service KB Guides', value: k.total_kb_articles, foot: 'Search solutions anytime', icon: BookOpen, color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
      ]
    : isSupport
    ? [
        { label: 'My Active Queue', value: k.my_assigned_active, foot: `${k.my_assigned_resolved} resolved by you`, icon: Ticket, color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
        { label: 'SLA Breached', value: k.sla_breached, foot: `${k.sla_at_risk} at risk right now`, icon: ShieldAlert, color: '#ef4444', bg: 'rgba(239,68,68,0.12)' },
        { label: 'SLA Compliance', value: `${k.sla_compliance_pct}%`, foot: `Avg resolution ${k.avg_resolution_hours}h`, icon: Clock, color: '#10b981', bg: 'rgba(16,185,129,0.12)' },
        { label: 'AI Auto-Triaged', value: `${k.avg_ai_confidence}%`, foot: `${k.auto_assigned_count} tickets auto-routed`, icon: Sparkles, color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
      ]
    : [
        { label: 'Total Tickets', value: k.total_tickets, foot: `${k.active_tickets} active • ${k.resolved_tickets} resolved`, icon: Ticket, color: '#6366f1', bg: 'rgba(99,102,241,0.12)' },
        { label: 'SLA Compliance', value: `${k.sla_compliance_pct}%`, foot: `${k.sla_breached} breached • ${k.sla_at_risk} at risk`, icon: ShieldAlert, color: k.sla_breached > 0 ? '#ef4444' : '#10b981', bg: k.sla_breached > 0 ? 'rgba(239,68,68,0.12)' : 'rgba(16,185,129,0.12)' },
        { label: 'Avg Resolution Time', value: `${k.avg_resolution_hours}h`, foot: `CSAT ${k.avg_csat}/5 (${k.csat_responses} ratings)`, icon: TrendingUp, color: '#0ea5e9', bg: 'rgba(14,165,233,0.12)' },
        { label: 'Managed Assets', value: data.assets.total, foot: `${k.total_users || 0} enterprise users`, icon: Users, color: '#8b5cf6', bg: 'rgba(139,92,246,0.12)' },
      ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{greetingTitle}</h1>
          <p className="page-subtitle">
            {isEmployee
              ? 'Submit support requests with AI triage, track SLA timelines, and view your assigned company hardware.'
              : 'Live operational intelligence across tickets, SLAs, IT specialists, assets, and machine learning triage.'}
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {isManager && (
            <button className="btn btn-secondary" onClick={() => onNavigate('analytics')}>
              Full Analytics <ArrowRight size={15} />
            </button>
          )}
          <button className="btn btn-primary" onClick={onNewTicket}>
            <Plus size={16} /> New Support Ticket
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid-kpi">
        {kpiCards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="card kpi-card card-hover">
              <div className="kpi-top">
                <span>{c.label}</span>
                <span className="kpi-icon" style={{ background: c.bg, color: c.color }}>
                  <Icon size={18} />
                </span>
              </div>
              <div className="kpi-value">{c.value}</div>
              <div className="kpi-foot">{c.foot}</div>
            </div>
          );
        })}
      </div>

      {/* Employee Quick Action Banner */}
      {isEmployee && (
        <div
          className="ai-box"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
            marginBottom: 20,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span className="kpi-icon" style={{ background: 'var(--primary)', color: '#fff' }}>
              <Sparkles size={18} />
            </span>
            <div>
              <div style={{ fontWeight: 800, fontSize: '0.96rem' }}>Need instant IT help?</div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Type your issue and our AI suggests Knowledge Base fixes immediately — or auto-routes to the right engineer.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => onNavigate('knowledge')}>
              Browse KB
            </button>
            <button className="btn btn-primary btn-sm" onClick={onNewTicket}>
              Submit Request
            </button>
          </div>
        </div>
      )}

      {/* Charts Section */}
      {!isEmployee && (
        <div className="grid-2-1" style={{ marginBottom: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">14-Day Ticket Volume & Resolution Trend</h3>
              <span className="badge badge-open">Live DB Data</span>
            </div>
            <div style={{ height: 255 }}>
              <Line data={trendData} options={trendOptions} />
            </div>
          </div>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Issues by Category</h3>
            </div>
            <div style={{ height: 255, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Doughnut
                data={catData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  cutout: '64%',
                  plugins: { legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 10, font: { size: 11 } } } },
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Secondary Row for Managers */}
      {isManager && (
        <div className="grid-2" style={{ marginBottom: 20 }}>
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Department Ticket Resolution</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('teams')}>
                View Teams <ArrowRight size={13} />
              </button>
            </div>
            <div style={{ height: 230 }}>
              <Bar
                data={deptBarData}
                options={{
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 10 } } },
                  scales: {
                    x: { stacked: true, grid: { display: false }, ticks: { color: tickColor } },
                    y: { stacked: true, grid: { color: gridColor }, ticks: { color: tickColor, precision: 0 } },
                  },
                }}
              />
            </div>
          </div>

          <div className="card">
            <div className="card-header">
              <h3 className="card-title">IT Specialist Workload Balance</h3>
              <span className="badge badge-sla-met">Auto-Assign Active</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {data.agent_workload.slice(0, 5).map((ag) => (
                <div key={ag.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar name={ag.name} color={ag.avatar_color} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', marginBottom: 4 }}>
                      <span style={{ fontWeight: 600 }}>
                        {ag.name}{' '}
                        <span style={{ color: 'var(--text-muted)', fontWeight: 400 }}>• {ag.department}</span>
                      </span>
                      <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {ag.active_tickets}/{ag.max_capacity}
                      </span>
                    </div>
                    <div className="progress">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${ag.utilization_pct}%`,
                          background: ag.utilization_pct > 80 ? '#ef4444' : ag.utilization_pct > 55 ? '#f59e0b' : '#10b981',
                        }}
                      />
                    </div>
                  </div>
                  {ag.csat && (
                    <span className="badge badge-medium" style={{ fontSize: '0.7rem' }}>
                      <Star size={10} fill="currentColor" /> {ag.csat}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Recent Tickets Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '18px 20px 14px', marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <h3 className="card-title">{isEmployee ? 'My Recent Support Requests' : 'Recent Enterprise Tickets'}</h3>
            {k.sla_breached > 0 && !isEmployee && (
              <span className="badge badge-sla-breached">
                <AlertTriangle size={11} /> {k.sla_breached} SLA Breached
              </span>
            )}
          </div>
          <button className="btn btn-ghost btn-sm" onClick={() => onNavigate('tickets')}>
            View all <ArrowRight size={14} />
          </button>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Ticket</th>
                <th>Category</th>
                <th>Priority</th>
                <th>Status</th>
                <th>SLA</th>
                <th>Assignee</th>
                <th>Updated</th>
              </tr>
            </thead>
            <tbody>
              {recentTickets.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => onOpenTicket(t.id)}>
                  <td>
                    <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--primary-text)', fontWeight: 700 }}>
                      {t.ticket_number}
                    </div>
                    <div style={{ fontWeight: 600, maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {t.title}
                    </div>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{t.category}</td>
                  <td><PriorityBadge priority={t.priority} /></td>
                  <td><StatusBadge status={t.status} /></td>
                  <td><SLAPill ticket={t} /></td>
                  <td>
                    {t.assigned_to_name ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <Avatar name={t.assigned_to_name} color={t.assigned_to_avatar_color} />
                        <span style={{ fontSize: '0.82rem' }}>{t.assigned_to_name}</span>
                      </div>
                    ) : (
                      <span className="badge badge-pending">Unassigned</span>
                    )}
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{formatRelativeDate(t.updated_at)}</td>
                </tr>
              ))}
              {recentTickets.length === 0 && (
                <tr>
                  <td colSpan={7} className="empty-state">
                    No tickets yet. Click <strong>New Support Ticket</strong> to get started!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
