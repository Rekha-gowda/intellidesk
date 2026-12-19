import React, { useEffect, useState } from 'react';
import { Bar, Doughnut, Line } from 'react-chartjs-2';
import {
  CheckCircle2,
  Clock,
  Download,
  Star,
  Ticket,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

export default function AnalyticsPage() {
  const { theme, notify, refreshTick } = useApp();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/analytics/overview/').then(setData).catch((e) => notify(e.message, 'error'));
  }, [refreshTick]);

  if (!data) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 70 }}>
        <span className="spinner" style={{ width: 28, height: 28 }} />
      </div>
    );
  }

  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';
  const k = data.kpis;

  const baseScales = {
    x: { grid: { display: false }, ticks: { color: tickColor } },
    y: { beginAtZero: true, grid: { color: gridColor }, ticks: { color: tickColor, precision: 0 } },
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Analytics & Performance Reporting</h1>
          <p className="page-subtitle">
            Executive service desk KPIs, SLA compliance, department efficiency, and agent workload metrics.
          </p>
        </div>
        <button
          className="btn btn-primary btn-sm"
          onClick={async () => {
            try {
              await api.downloadCSV('/tickets/export/csv/', 'intellidesk_analytics_tickets.csv');
              notify('CSV report downloaded.', 'success');
            } catch (e) {
              notify(e.message, 'error');
            }
          }}
        >
          <Download size={14} /> Export CSV Report
        </button>
      </div>

      <div className="grid-kpi">
        <div className="card kpi-card">
          <div className="kpi-top"><span>Total Tickets</span><Ticket size={16} color="#6366f1" /></div>
          <div className="kpi-value">{k.total_tickets}</div>
          <div className="kpi-foot">{k.resolved_tickets} resolved • {k.active_tickets} open</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-top"><span>SLA Compliance</span><CheckCircle2 size={16} color="#10b981" /></div>
          <div className="kpi-value">{k.sla_compliance_pct}%</div>
          <div className="kpi-foot">{k.sla_breached} breached • {k.sla_at_risk} at risk</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-top"><span>Mean Resolution Time</span><Clock size={16} color="#0ea5e9" /></div>
          <div className="kpi-value">{k.avg_resolution_hours}h</div>
          <div className="kpi-foot">Across all resolved tickets</div>
        </div>
        <div className="card kpi-card">
          <div className="kpi-top"><span>CSAT Score</span><Star size={16} color="#f59e0b" /></div>
          <div className="kpi-value">{k.avg_csat} / 5</div>
          <div className="kpi-foot">From {k.csat_responses} employee ratings</div>
        </div>
      </div>

      <div className="grid-2-1" style={{ marginBottom: 18 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>14-Day Ticket Creation vs Resolution</h3>
          <div style={{ height: 270 }}>
            <Line
              data={{
                labels: data.trends.labels,
                datasets: [
                  { label: 'Created', data: data.trends.created, borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.14)', fill: true, tension: 0.36 },
                  { label: 'Resolved', data: data.trends.resolved, borderColor: '#10b981', backgroundColor: 'rgba(16,185,129,0.1)', fill: true, tension: 0.36 },
                ],
              }}
              options={{ responsive: true, maintainAspectRatio: false, scales: baseScales, plugins: { legend: { position: 'bottom', labels: { color: tickColor } } } }}
            />
          </div>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Most Frequent Issues</h3>
          <div style={{ height: 270 }}>
            <Doughnut
              data={{
                labels: data.by_category.map((c) => c.category),
                datasets: [{ data: data.by_category.map((c) => c.count), backgroundColor: ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'], borderWidth: 0 }],
              }}
              options={{ responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom', labels: { color: tickColor, boxWidth: 10 } } } }}
            />
          </div>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 18 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Tickets by Priority</h3>
          <div style={{ height: 240 }}>
            <Bar
              data={{
                labels: data.by_priority.map((p) => p.priority.toUpperCase()),
                datasets: [{ label: 'Tickets', data: data.by_priority.map((p) => p.count), backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#10b981'], borderRadius: 8 }],
              }}
              options={{ responsive: true, maintainAspectRatio: false, scales: baseScales, plugins: { legend: { display: false } } }}
            />
          </div>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Department SLA Compliance (%)</h3>
          <div style={{ height: 240 }}>
            <Bar
              data={{
                labels: data.department_performance.map((d) => d.code),
                datasets: [{ label: 'SLA %', data: data.department_performance.map((d) => d.sla_compliance), backgroundColor: data.department_performance.map((d) => d.color), borderRadius: 8 }],
              }}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                  x: { grid: { display: false }, ticks: { color: tickColor } },
                  y: { beginAtZero: true, max: 100, grid: { color: gridColor }, ticks: { color: tickColor } },
                },
                plugins: { legend: { display: false } },
              }}
            />
          </div>
        </div>
      </div>

      {/* Department Performance Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="card-header" style={{ padding: '16px 20px 12px', marginBottom: 0 }}>
          <h3 className="card-title">Department Operational Breakdown</h3>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Department</th><th>Total</th><th>Open</th><th>Resolved</th><th>SLA Breached</th><th>SLA Compliance</th><th>Avg Resolution</th></tr>
            </thead>
            <tbody>
              {data.department_performance.map((d) => (
                <tr key={d.id}>
                  <td>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                      <span style={{ width: 9, height: 9, borderRadius: 99, background: d.color }} /> {d.name}
                    </span>
                  </td>
                  <td>{d.total}</td>
                  <td>{d.open}</td>
                  <td>{d.resolved}</td>
                  <td style={{ color: d.breached > 0 ? '#ef4444' : 'var(--text-muted)', fontWeight: d.breached > 0 ? 700 : 400 }}>{d.breached}</td>
                  <td><span className={`badge ${d.sla_compliance >= 85 ? 'badge-sla-met' : 'badge-sla-at_risk'}`}>{d.sla_compliance}%</span></td>
                  <td className="mono">{d.avg_resolution_hours}h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
