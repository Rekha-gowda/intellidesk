import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail, Shield, Users } from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { Avatar, RoleBadge } from '../components/StatusBadges';

export default function TeamsPage() {
  const { departments, refreshTick } = useApp();
  const [agents, setAgents] = useState([]);

  useEffect(() => {
    api.get('/auth/agents/').then(setAgents).catch(() => {});
  }, [refreshTick]);

  const availColor = {
    online: '#10b981',
    busy: '#f59e0b',
    offline: '#94a3b8',
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">IT Teams & Departments</h1>
          <p className="page-subtitle">
            Monitor specialist availability, active queue capacity, and skills powering auto-assignment.
          </p>
        </div>
      </div>

      {/* Department Cards */}
      <div className="grid-3" style={{ marginBottom: 24 }}>
        {departments.filter((d) => d.is_support_team).map((d) => (
          <div key={d.id} className="card card-hover" style={{ borderTop: `3px solid ${d.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontWeight: 800, fontSize: '1rem' }}>{d.name}</span>
              <span className="mono badge" style={{ background: 'var(--bg-subtle)', color: d.color }}>{d.code}</span>
            </div>
            <p style={{ margin: '0 0 12px', fontSize: '0.82rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              {d.description}
            </p>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: 'var(--text-secondary)' }}>
                <Users size={13} /> {d.support_count} specialists
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: d.open_ticket_count > 3 ? '#f59e0b' : '#10b981', fontWeight: 600 }}>
                <CheckCircle2 size={13} /> {d.open_ticket_count} active tickets
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Specialist Directory */}
      <h3 style={{ margin: '0 0 14px', fontSize: '1.08rem', fontWeight: 800 }}>IT Support Specialists & Live Workload</h3>
      <div className="grid-3">
        {agents.map((ag) => {
          const util = Math.min(Math.round((ag.active_ticket_count / Math.max(ag.max_concurrent_tickets, 1)) * 100), 100);
          return (
            <div key={ag.id} className="card card-hover" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ position: 'relative' }}>
                  <Avatar name={ag.full_name} color={ag.avatar_color} size="avatar-lg" />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 1,
                      right: 1,
                      width: 12,
                      height: 12,
                      borderRadius: 99,
                      background: availColor[ag.availability] || '#94a3b8',
                      border: '2px solid var(--bg-elevated)',
                    }}
                    title={ag.availability}
                  />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{ag.full_name}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{ag.job_title}</div>
                  <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <RoleBadge role={ag.role} />
                    {ag.department_name && (
                      <span className="badge" style={{ background: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}>
                        {ag.department_name}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.77rem', marginBottom: 4 }}>
                  <span style={{ color: 'var(--text-muted)' }}>Active Queue Capacity</span>
                  <strong className="mono">{ag.active_ticket_count} / {ag.max_concurrent_tickets} ({util}%)</strong>
                </div>
                <div className="progress">
                  <div className="progress-fill" style={{ width: `${util}%`, background: util > 80 ? '#ef4444' : util > 55 ? '#f59e0b' : '#10b981' }} />
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {(ag.skills || []).map((s) => (
                  <span key={s} className="badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)', fontSize: '0.69rem' }}>
                    {s}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', color: 'var(--text-muted)', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Mail size={12} /> {ag.email}</span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#059669', fontWeight: 600 }}>
                  <Shield size={12} /> {ag.resolved_ticket_count} resolved
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
