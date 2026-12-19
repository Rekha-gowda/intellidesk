import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  RefreshCw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { PriorityBadge, SLAPill, StatusBadge } from '../components/StatusBadges';

export default function SLAPage({ onOpenTicket }) {
  const { user, notify, refreshTick, bumpRefresh } = useApp();
  const [policies, setPolicies] = useState([]);
  const [breached, setBreached] = useState([]);
  const [atRisk, setAtRisk] = useState([]);
  const [scanning, setScanning] = useState(false);

  const isManager = ['manager', 'admin'].includes(user?.role);

  const load = async () => {
    try {
      const [pols, br, ar] = await Promise.all([
        api.get('/tickets/sla/policies/'),
        api.get('/tickets/?sla=breached'),
        api.get('/tickets/?sla=at_risk'),
      ]);
      setPolicies(pols);
      setBreached(br);
      setAtRisk(ar);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
  }, [refreshTick]);

  const handleScan = async () => {
    setScanning(true);
    try {
      const res = await api.post('/tickets/sla/scan/', {});
      notify(
        `Scanned ${res.scanned} active tickets: ${res.breached} breached, ${res.at_risk} at risk.`,
        res.breached > 0 ? 'warning' : 'success',
        'SLA Monitor Scan Complete'
      );
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setScanning(false);
    }
  };

  const updatePolicyLocal = (priority, field, value) => {
    setPolicies((prev) =>
      prev.map((p) => (p.priority === priority ? { ...p, [field]: Number(value) } : p))
    );
  };

  const savePolicy = async (p) => {
    try {
      await api.put('/tickets/sla/policies/', p);
      notify(`${p.priority.toUpperCase()} SLA policy saved.`, 'success');
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const prioColors = { critical: '#ef4444', high: '#f97316', medium: '#f59e0b', low: '#10b981' };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">SLA Monitoring & Escalations</h1>
          <p className="page-subtitle">
            Automated deadline enforcement backed by Celery scheduled checks and instant manager alerts.
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={handleScan} disabled={scanning}>
          <RefreshCw size={14} /> {scanning ? 'Scanning...' : 'Run SLA Breach Scan'}
        </button>
      </div>

      {/* SLA Policies */}
      <div className="grid-kpi" style={{ marginBottom: 22 }}>
        {policies.map((p) => (
          <div key={p.priority} className="card" style={{ borderTop: `3px solid ${prioColors[p.priority]}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <PriorityBadge priority={p.priority} />
              <span className="mono" style={{ fontWeight: 800, fontSize: '1.15rem' }}>
                {p.resolution_time_hours}h
              </span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.8rem' }}>
              <div className="field">
                <label>Resolution Target (hours)</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={p.resolution_time_hours}
                  disabled={!isManager}
                  onChange={(e) => updatePolicyLocal(p.priority, 'resolution_time_hours', e.target.value)}
                />
              </div>
              <div className="field">
                <label>First Response (minutes)</label>
                <input
                  className="input"
                  type="number"
                  min={5}
                  value={p.response_time_minutes}
                  disabled={!isManager}
                  onChange={(e) => updatePolicyLocal(p.priority, 'response_time_minutes', e.target.value)}
                />
              </div>
              {isManager && (
                <button className="btn btn-secondary btn-sm" onClick={() => savePolicy(p)} style={{ marginTop: 4 }}>
                  <Save size={13} /> Save Target
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Breached Queue */}
      <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 18 }}>
        <div className="card-header" style={{ padding: '16px 20px 12px', marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldAlert size={18} color="#ef4444" />
            <h3 className="card-title">Breached Tickets ({breached.length})</h3>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Ticket</th><th>Priority</th><th>Status</th><th>SLA Countdown</th><th>Assignee</th></tr>
            </thead>
            <tbody>
              {breached.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => onOpenTicket(t.id)}>
                  <td>
                    <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--primary-text)', fontWeight: 700 }}>{t.ticket_number}</span>
                    <div style={{ fontWeight: 600 }}>{t.title}</div>
                  </td>
                  <td><PriorityBadge priority={t.priority} /></td>
                  <td><StatusBadge status={t.status} /></td>
                  <td><SLAPill ticket={t} /></td>
                  <td>{t.assigned_to_name || 'Unassigned'}</td>
                </tr>
              ))}
              {breached.length === 0 && (
                <tr><td colSpan={5} className="empty-state">Zero breached tickets right now!</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* At Risk Queue */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '16px 20px 12px', marginBottom: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AlertTriangle size={18} color="#f59e0b" />
            <h3 className="card-title">At-Risk Queue (&gt;= 75% elapsed) ({atRisk.length})</h3>
          </div>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Ticket</th><th>Priority</th><th>Progress</th><th>Remaining</th><th>Assignee</th></tr>
            </thead>
            <tbody>
              {atRisk.map((t) => (
                <tr key={t.id} className="clickable" onClick={() => onOpenTicket(t.id)}>
                  <td>
                    <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--primary-text)', fontWeight: 700 }}>{t.ticket_number}</span>
                    <div style={{ fontWeight: 600 }}>{t.title}</div>
                  </td>
                  <td><PriorityBadge priority={t.priority} /></td>
                  <td style={{ minWidth: 140 }}>
                    <div className="progress"><div className="progress-fill" style={{ width: `${t.sla_progress_pct}%`, background: '#f59e0b' }} /></div>
                  </td>
                  <td><SLAPill ticket={t} /></td>
                  <td>{t.assigned_to_name || 'Unassigned'}</td>
                </tr>
              ))}
              {atRisk.length === 0 && (
                <tr><td colSpan={5} className="empty-state">No tickets approaching SLA deadline.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
