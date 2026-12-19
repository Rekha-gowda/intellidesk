import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Laptop,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  Users,
  Wand2,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { PriorityBadge } from '../components/StatusBadges';

const SAMPLE_PROMPTS = [
  'My laptop is connected to Wi-Fi, but the internet is not working.',
  'Suspected phishing email with malicious invoice clicked by finance staff.',
  'Production Kubernetes cluster pods are crash looping with 502 outage.',
  'Please install Visual Studio Code, Node.js, and Docker Desktop on my laptop.',
];

export default function LandingPage({ onLaunchAuth }) {
  const { theme, toggleTheme } = useApp();
  const [sandboxText, setSandboxText] = useState(SAMPLE_PROMPTS[0]);
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(false);

  const runSandbox = async (textOverride) => {
    const text = (textOverride ?? sandboxText).trim();
    if (!text) return;
    setLoading(true);
    try {
      const res = await api.post('/ai/predict/', { title: text, description: '' });
      setPrediction(res);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const modules = [
    { icon: Ticket, title: 'Ticket Lifecycle & Kanban', desc: 'Table & Kanban views, threaded replies, internal notes, activity timelines, and CSAT feedback.' },
    { icon: Sparkles, title: 'Scikit-learn AI Triage', desc: 'Live TF-IDF + LogisticRegression classifier predicts category, priority, team, and explainable keywords.' },
    { icon: Wand2, title: 'Smart Auto-Assignment', desc: 'Routes tickets by department expertise, agent availability (Online/Busy), and active workload ratio.' },
    { icon: Clock, title: 'SLA Monitoring Engine', desc: 'Live countdown timers (Critical 2h, High 4h, Medium 12h, Low 24h) with automatic breach escalation.' },
    { icon: Laptop, title: 'Asset & License Vault', desc: 'Track laptops, monitors, printers, software license seats, warranty health, and maintenance logs.' },
    { icon: BookOpen, title: 'Semantic Knowledge Base', desc: 'Cosine-similarity article search surfaces instant self-service fixes before tickets even hit IT.' },
    { icon: BarChart3, title: 'Executive Analytics', desc: 'Chart.js suite covering 14-day trends, dept SLA compliance, agent workload, CSAT, and CSV export.' },
    { icon: ShieldCheck, title: 'JWT Auth & Strict RBAC', desc: '4 distinct roles enforced on every API endpoint with refresh rotation, password reset, and audit logs.' },
  ];

  const roles = [
    { role: 'Employee', color: '#ec4899', perks: ['AI-assisted ticket creation', 'Live status & reply thread', 'Assigned assets overview', 'CSAT rating widget'] },
    { role: 'IT Support', color: '#10b981', perks: ['Department & personal queue', 'Internal troubleshooting notes', 'Smart auto-assign & SLA bars', 'Asset maintenance logging'] },
    { role: 'Manager', color: '#0ea5e9', perks: ['Team workload balancing', 'SLA breach escalation center', 'Interactive Chart.js analytics', 'CSV operational exports'] },
    { role: 'Super Admin', color: '#7c3aed', perks: ['Full user & RBAC console', 'Department & SLA policy editor', 'Live ML model retraining', 'System settings & audit trail'] },
  ];

  return (
    <div className="hero-mesh" style={{ minHeight: '100vh' }}>
      {/* Top Navbar */}
      <header
        style={{
          height: 68,
          maxWidth: 1240,
          margin: '0 auto',
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: '1.16rem' }}>
          <span className="brand-mark">
            <Cpu size={19} />
          </span>
          <span>IntelliDesk</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <button className="icon-btn" onClick={toggleTheme} title="Toggle Theme">
            {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={() => onLaunchAuth('login')}>
            Sign In
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => onLaunchAuth('demo')}>
            Launch Live Demo <ArrowRight size={14} />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '52px 24px 40px', textAlign: 'center' }}>
        <div
          className="badge"
          style={{
            background: 'var(--primary-soft)',
            color: 'var(--primary-text)',
            padding: '6px 14px',
            fontSize: '0.78rem',
            marginBottom: 20,
          }}
        >
          <Zap size={13} /> Full-Stack AI Enterprise Service Management • Django REST + React + Scikit-learn
        </div>
        <h1
          style={{
            margin: '0 auto 18px',
            maxWidth: 820,
            fontSize: 'clamp(2.2rem, 5vw, 3.65rem)',
            fontWeight: 800,
            lineHeight: 1.08,
            letterSpacing: '-0.035em',
          }}
        >
          Enterprise IT Support,{' '}
          <span
            style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #0ea5e9 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Triaged Automatically
          </span>
        </h1>
        <p
          style={{
            margin: '0 auto 30px',
            maxWidth: 660,
            fontSize: '1.06rem',
            lineHeight: 1.65,
            color: 'var(--text-secondary)',
          }}
        >
          Centralize IT tickets, hardware assets, SLA deadlines, and team analytics for a 500+ employee
          organization — powered by real-time machine learning classification and intelligent routing.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 46 }}>
          <button className="btn btn-primary" style={{ padding: '12px 24px', fontSize: '0.95rem' }} onClick={() => onLaunchAuth('demo')}>
            Try Interactive Demo <ArrowRight size={17} />
          </button>
          <button className="btn btn-secondary" style={{ padding: '12px 22px', fontSize: '0.95rem' }} onClick={() => onLaunchAuth('register')}>
            Create Employee Account
          </button>
        </div>

        {/* Live AI Triage Sandbox Card */}
        <div
          className="card"
          style={{
            maxWidth: 880,
            margin: '0 auto',
            textAlign: 'left',
            padding: 24,
            boxShadow: 'var(--shadow-lg)',
            borderColor: 'rgba(99,102,241,0.32)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <span className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                <Sparkles size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 800, fontSize: '0.98rem' }}>Live AI Ticket Triage Sandbox</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Powered by our real Scikit-learn TF-IDF + LogisticRegression backend API
                </div>
              </div>
            </div>
            <span className="badge badge-sla-met">
              <span className="pulse-dot" style={{ width: 6, height: 6 }} /> Model Online
            </span>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
            <input
              className="input"
              style={{ flex: 1, minWidth: 240 }}
              value={sandboxText}
              onChange={(e) => setSandboxText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && runSandbox()}
              placeholder="Describe any IT issue to classify it live..."
            />
            <button className="btn btn-primary" onClick={() => runSandbox()} disabled={loading}>
              {loading ? <span className="spinner" style={{ width: 15, height: 15 }} /> : <Cpu size={16} />}
              Classify Now
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: prediction ? 16 : 0 }}>
            {SAMPLE_PROMPTS.map((sample) => (
              <button
                key={sample}
                className="btn btn-ghost btn-sm"
                style={{
                  border: '1px solid var(--border)',
                  fontSize: '0.74rem',
                  padding: '5px 10px',
                  whiteSpace: 'normal',
                  textAlign: 'left',
                  maxWidth: '100%',
                }}
                onClick={() => {
                  setSandboxText(sample);
                  runSandbox(sample);
                }}
              >
                {sample.length > 48 ? `${sample.slice(0, 48)}…` : sample}
              </button>
            ))}
          </div>

          {prediction && (
            <div className="ai-box" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 14 }}>
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Predicted Category
                </div>
                <div style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: 3 }}>{prediction.category}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--primary-text)', fontWeight: 600 }}>
                  {prediction.confidence}% confidence
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Predicted Priority
                </div>
                <div style={{ marginTop: 5 }}>
                  <PriorityBadge priority={prediction.priority} />
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 3 }}>
                  {prediction.priority_confidence}% confidence
                </div>
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  Routed Team & Agent
                </div>
                <div style={{ fontWeight: 700, fontSize: '0.92rem', marginTop: 3 }}>{prediction.department_name}</div>
                <div style={{ fontSize: '0.75rem', color: '#059669' }}>
                  {prediction.recommended_agent ? `→ ${prediction.recommended_agent.full_name}` : 'Auto-queue ready'}
                </div>
              </div>
              <div style={{ gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                  <strong>Suggested Solution:</strong> {prediction.suggested_solution}
                </div>
                {prediction.recommended_articles?.[0] && (
                  <div style={{ marginTop: 7, fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 6, color: '#059669', fontWeight: 600 }}>
                    <BookOpen size={13} /> KB Match: {prediction.recommended_articles[0].title} ({prediction.recommended_articles[0].relevance}% match)
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Modules Grid */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '44px 24px' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.85rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
            All 10 Enterprise Modules, Built End-to-End
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Production-structured REST APIs, real relational models, and responsive React dashboards.
          </p>
        </div>
        <div className="grid-kpi" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))' }}>
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="card card-hover">
                <span className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)', marginBottom: 12 }}>
                  <Icon size={18} />
                </span>
                <h3 style={{ margin: '0 0 6px', fontSize: '0.98rem', fontWeight: 700 }}>{m.title}</h3>
                <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.55, color: 'var(--text-muted)' }}>{m.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Role Showcase */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '24px 24px 64px' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.75rem', fontWeight: 800 }}>
            Tailored Dashboards for Every Role
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            True backend RBAC enforcement across Employees, IT Support, Managers, and Super Admins.
          </p>
        </div>
        <div className="grid-kpi" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
          {roles.map((r) => (
            <div key={r.role} className="card" style={{ borderTop: `3px solid ${r.color}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <Users size={16} color={r.color} />
                <span style={{ fontWeight: 800, fontSize: '1rem' }}>{r.role}</span>
              </div>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {r.perks.map((p) => (
                  <li key={p} style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    <CheckCircle2 size={14} color={r.color} /> {p}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div style={{ textAlign: 'center', marginTop: 34, color: 'var(--text-muted)', fontSize: '0.82rem' }}>
          IntelliDesk Enterprise Service Management • Python, Django REST Framework, React.js, PostgreSQL, Redis/Celery, Scikit-learn, Chart.js & Docker
        </div>
      </section>
    </div>
  );
}
