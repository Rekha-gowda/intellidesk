import React, { useEffect, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  BookOpen,
  Cpu,
  RefreshCw,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { PriorityBadge } from '../components/StatusBadges';

export default function AIStudioPage() {
  const { user, theme, notify } = useApp();
  const [metrics, setMetrics] = useState(null);
  const [title, setTitle] = useState('My laptop is connected to Wi-Fi, but the internet is not working.');
  const [desc, setDesc] = useState('Full signal bars shown on Corp-Secure-5G but browser reports DNS error.');
  const [result, setResult] = useState(null);
  const [testing, setTesting] = useState(false);
  const [retraining, setRetraining] = useState(false);

  const isAdmin = user?.role === 'admin';
  const tickColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor = theme === 'dark' ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.06)';

  const loadMetrics = () => api.get('/ai/metrics/').then(setMetrics).catch(() => {});

  useEffect(() => {
    loadMetrics();
    runTest();
  }, []);

  const runTest = async () => {
    if (!title.trim() && !desc.trim()) return;
    setTesting(true);
    try {
      const res = await api.post('/ai/predict/', { title, description: desc });
      setResult(res);
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setTesting(false);
    }
  };

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      const res = await api.post('/ai/retrain/', {});
      setMetrics(res.metrics);
      notify(
        `Model retrained on ${res.metrics.total_samples} samples (Cat Acc: ${(res.metrics.category_metrics.accuracy * 100).toFixed(1)}%).`,
        'success',
        'ML Pipeline Retrained'
      );
    } catch (e) {
      notify(e.message, 'error');
    } finally {
      setRetraining(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">AI Triage Studio</h1>
          <p className="page-subtitle">
            Inspect Scikit-learn NLP classification metrics, probability distributions, keyword drivers, and retrain live.
          </p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary btn-sm" onClick={handleRetrain} disabled={retraining}>
            <RefreshCw size={14} /> {retraining ? 'Retraining...' : 'Retrain with DB Tickets'}
          </button>
        )}
      </div>

      {metrics && (
        <div className="grid-kpi">
          <div className="card kpi-card">
            <div className="kpi-top"><span>Category Accuracy</span><Sparkles size={16} color="#6366f1" /></div>
            <div className="kpi-value">{(metrics.category_metrics.accuracy * 100).toFixed(1)}%</div>
            <div className="kpi-foot">Macro F1: {(metrics.category_metrics.macro_f1 * 100).toFixed(1)}%</div>
          </div>
          <div className="card kpi-card">
            <div className="kpi-top"><span>Priority Accuracy</span><Cpu size={16} color="#0ea5e9" /></div>
            <div className="kpi-value">{(metrics.priority_metrics.accuracy * 100).toFixed(1)}%</div>
            <div className="kpi-foot">Macro F1: {(metrics.priority_metrics.macro_f1 * 100).toFixed(1)}%</div>
          </div>
          <div className="card kpi-card">
            <div className="kpi-top"><span>Training Samples</span><BookOpen size={16} color="#10b981" /></div>
            <div className="kpi-value">{metrics.total_samples}</div>
            <div className="kpi-foot">{metrics.db_feedback_samples} from resolved DB tickets</div>
          </div>
          <div className="card kpi-card">
            <div className="kpi-top"><span>Pipeline Version</span><Cpu size={16} color="#8b5cf6" /></div>
            <div className="kpi-value mono" style={{ fontSize: '1.5rem' }}>v{metrics.version}</div>
            <div className="kpi-foot">TF-IDF + LogisticRegression</div>
          </div>
        </div>
      )}

      <div className="grid-2-1" style={{ marginBottom: 18 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Interactive Ticket Classifier Tester</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field">
              <label>Ticket Subject</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="field">
              <label>Ticket Description</label>
              <textarea className="textarea" rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} />
            </div>
            <div>
              <button className="btn btn-primary btn-sm" onClick={runTest} disabled={testing}>
                <Sparkles size={14} /> {testing ? 'Classifying...' : 'Run ML Inference'}
              </button>
            </div>

            {result && (
              <div className="ai-box" style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' }}>
                  <div><strong style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>CATEGORY</strong><div style={{ fontWeight: 800, fontSize: '1.05rem' }}>{result.category} ({result.confidence}%)</div></div>
                  <div><strong style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>PRIORITY</strong><div style={{ marginTop: 3 }}><PriorityBadge priority={result.priority} /></div></div>
                  <div><strong style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>TEAM</strong><div style={{ fontWeight: 700 }}>{result.department_name}</div></div>
                  {result.recommended_agent && (
                    <div>
                      <strong style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>AUTO-AGENT</strong>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: '#059669', fontWeight: 600 }}>
                        <UserCheck size={14} /> {result.recommended_agent.full_name}
                      </div>
                    </div>
                  )}
                </div>

                {result.keyword_drivers?.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--text-muted)', marginBottom: 6 }}>EXPLAINABLE KEYWORD DRIVERS (TF-IDF × COEF)</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {result.keyword_drivers.map((d) => (
                        <span key={d.term} className="badge mono" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border)', color: 'var(--text)' }}>
                          {d.term} (+{d.weight})
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                  <strong>Suggested Solution:</strong> {result.suggested_solution}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Category Probability Distribution</h3>
          {result?.category_probabilities ? (
            <div style={{ height: 290 }}>
              <Bar
                data={{
                  labels: Object.keys(result.category_probabilities),
                  datasets: [
                    {
                      label: 'Probability %',
                      data: Object.values(result.category_probabilities),
                      backgroundColor: '#6366f1',
                      borderRadius: 7,
                    },
                  ],
                }}
                options={{
                  indexAxis: 'y',
                  responsive: true,
                  maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    x: { beginAtZero: true, max: 100, grid: { color: gridColor }, ticks: { color: tickColor } },
                    y: { grid: { display: false }, ticks: { color: tickColor, font: { size: 11 } } },
                  },
                }}
              />
            </div>
          ) : (
            <div className="empty-state">Run inference to inspect class probabilities.</div>
          )}
        </div>
      </div>
    </div>
  );
}
