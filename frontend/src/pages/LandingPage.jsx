import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  GitBranch,
  Layers,
  Laptop,
  Moon,
  Server,
  ShieldCheck,
  Sparkles,
  Sun,
  Ticket,
  Users,
  Video,
  Wand2,
  Zap,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { PriorityBadge } from '../components/StatusBadges';
import {
  InteractiveFlowchart,
  SolutionGraphs,
  VideoWalkthroughPlayer,
} from '../components/VisualSolutions';

const SAMPLE_PROMPTS = [
  'My laptop is connected to Wi-Fi, but the internet is not working.',
  'Suspected phishing email with malicious invoice clicked by finance staff.',
  'Production Kubernetes cluster pods are crash looping with 502 outage.',
  'Please install Visual Studio Code, Node.js, and Docker Desktop on my laptop.',
];

const SHOWCASE_CATEGORIES = ['Network', 'Hardware', 'Software', 'Access & Security', 'Email & Collaboration', 'Cloud & DevOps'];

export default function LandingPage({ onLaunchAuth }) {
  const { theme, toggleTheme } = useApp();
  const [sandboxTab, setSandboxTab] = useState('classifier');
  const [visualCat, setVisualCat] = useState('Network');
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
      if (res.category) setVisualCat(res.category);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  const modules = [
    { icon: Ticket, title: 'Ticket Lifecycle & Kanban', desc: 'Table & drag-and-drop Kanban board, bulk actions, threaded replies, internal notes, and CSAT feedback.' },
    { icon: Sparkles, title: 'ML Ticket Classification', desc: 'TF-IDF + LogisticRegression classifier predicts category, priority, team, and explainable keyword drivers.' },
    { icon: Wand2, title: 'Workload Auto-Assignment', desc: 'Routes tickets by department skill, availability (Online/Busy), and active specialist queue ratio.' },
    { icon: Clock, title: 'SLA Monitoring Engine', desc: 'Live countdown timers (Critical 2h, High 4h, Medium 12h, Low 24h) with automatic breach escalation.' },
    { icon: Laptop, title: 'Asset & License Vault', desc: 'Track laptops, desktops, printers, software seats, warranty health, and service history logs.' },
    { icon: GitBranch, title: 'Visual Troubleshooting', desc: 'Interactive SVG flowcharts, fix-success Chart.js graphs, and guided video-style walkthroughs.' },
    { icon: BarChart3, title: 'Executive Analytics', desc: '14-day ticket trends, category & priority breakdowns, department SLA compliance, and CSV exports.' },
    { icon: ShieldCheck, title: 'JWT Auth & Strict RBAC', desc: '4 roles enforced server-side with token rotation, password recovery, and security audit trail.' },
  ];

  const roles = [
    { role: 'Employee', color: '#ec4899', perks: ['Guided ticket submission', 'Live status & reply thread', 'Assigned hardware overview', '5-star CSAT feedback'] },
    { role: 'IT Support', color: '#10b981', perks: ['Drag-and-drop ticket board', 'Internal troubleshooting notes', 'Smart auto-assign & SLA bars', 'Asset maintenance logging'] },
    { role: 'Manager', color: '#0ea5e9', perks: ['Team workload balancing', 'SLA breach escalation center', 'Interactive Chart.js analytics', 'CSV operational exports'] },
    { role: 'Super Admin', color: '#7c3aed', perks: ['Rekha Gowda — full platform control', 'User, role & dept management', 'Live ML model retraining', 'System settings & audit trail'] },
  ];

  const architecture = [
    { icon: Layers, title: 'Frontend SPA', stack: 'React 18 • Vite • Chart.js', color: '#0ea5e9' },
    { icon: ShieldCheck, title: 'Auth & Security', stack: 'PyJWT • Refresh Rotation • RBAC', color: '#7c3aed' },
    { icon: Server, title: 'REST API & ML', stack: 'Django 5 • DRF • Scikit-learn', color: '#6366f1' },
    { icon: Database, title: 'Data & Async', stack: 'PostgreSQL • Redis • Celery', color: '#10b981' },
  ];

  return (
    <div className="hero-mesh" style={{ minHeight: '100vh' }}>
      {/* Sticky Glass Navbar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          background: 'var(--bg-glass)',
          backdropFilter: 'blur(14px)',
          borderBottom: '1px solid var(--border)',
        }}
      >
        <div
          style={{
            height: 66,
            maxWidth: 1240,
            margin: '0 auto',
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: '1.15rem' }}>
            <span className="brand-mark">
              <Cpu size={19} />
            </span>
            <div>
              <div style={{ lineHeight: 1.1 }}>IntelliDesk</div>
              <div style={{ fontSize: '0.62rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.06em' }}>
                BY REKHA GOWDA
              </div>
            </div>
          </div>

          <nav style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: '0.86rem', fontWeight: 600, color: 'var(--text-secondary)' }} className="hide-sm">
            <a href="#studio">Live Studio</a>
            <a href="#features">Modules</a>
            <a href="#architecture">Architecture</a>
            <a href="#roles">Roles</a>
          </nav>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="icon-btn" onClick={toggleTheme} title="Toggle Theme">
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => onLaunchAuth('login')}>
              Sign In
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => onLaunchAuth('demo')}>
              Open App <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section style={{ maxWidth: 1240, margin: '0 auto', padding: '56px 24px 36px', textAlign: 'center' }}>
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
          <Zap size={13} /> Enterprise IT Service Management • Engineered by Rekha Gowda
        </div>
        <h1
          style={{
            margin: '0 auto 18px',
            maxWidth: 860,
            fontSize: 'clamp(2.2rem, 5vw, 3.75rem)',
            fontWeight: 800,
            lineHeight: 1.07,
            letterSpacing: '-0.035em',
          }}
        >
          Smart IT Operations &{' '}
          <span
            style={{
              background: 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 48%, #0ea5e9 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Visual Service Resolution
          </span>
        </h1>
        <p
          style={{
            margin: '0 auto 28px',
            maxWidth: 680,
            fontSize: '1.05rem',
            lineHeight: 1.65,
            color: 'var(--text-secondary)',
          }}
        >
          A centralized platform built to manage enterprise support tickets, SLA deadlines, company hardware,
          and IT team workload — enhanced with ML triage, interactive flowcharts, resolution graphs, and guided video walkthroughs.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 34 }}>
          <button className="btn btn-primary" style={{ padding: '12px 26px', fontSize: '0.96rem' }} onClick={() => onLaunchAuth('demo')}>
            Launch Workspace <ArrowRight size={17} />
          </button>
          <button className="btn btn-secondary" style={{ padding: '12px 22px', fontSize: '0.96rem' }} onClick={() => onLaunchAuth('register')}>
            Register as Employee
          </button>
        </div>

        {/* Highlight Stats Strip */}
        <div
          style={{
            maxWidth: 860,
            margin: '0 auto 42px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
            gap: 12,
          }}
        >
          {[
            { value: '10', label: 'Integrated Modules', color: '#6366f1' },
            { value: '85.7%', label: 'ML Category Accuracy', color: '#10b981' },
            { value: '4', label: 'RBAC User Roles', color: '#0ea5e9' },
            { value: '3 Modes', label: 'Flow • Graph • Video', color: '#7c3aed' },
          ].map((stat) => (
            <div key={stat.label} className="card" style={{ padding: '14px 16px', textAlign: 'center' }}>
              <div style={{ fontSize: '1.55rem', fontWeight: 800, color: stat.color, letterSpacing: '-0.02em' }}>
                {stat.value}
              </div>
              <div style={{ fontSize: '0.77rem', color: 'var(--text-muted)', fontWeight: 600, marginTop: 2 }}>
                {stat.label}
              </div>
            </div>
          ))}
        </div>

        {/* Interactive Multi-Tab Showcase Studio */}
        <div
          id="studio"
          className="card"
          style={{
            maxWidth: 960,
            margin: '0 auto',
            textAlign: 'left',
            padding: 24,
            boxShadow: 'var(--shadow-lg)',
            borderColor: 'rgba(99,102,241,0.32)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, marginBottom: 18 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                <Sparkles size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1rem' }}>Interactive Resolution Studio</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  Test live ML classification, clickable troubleshooting flowcharts, graphs & guided walkthroughs
                </div>
              </div>
            </div>
            <span className="badge badge-sla-met">
              <span className="pulse-dot" style={{ width: 6, height: 6 }} /> Live Backend
            </span>
          </div>

          <div className="tabs" style={{ marginBottom: 18, flexWrap: 'wrap' }}>
            <button className={`tab-btn ${sandboxTab === 'classifier' ? 'active' : ''}`} onClick={() => setSandboxTab('classifier')}>
              <Cpu size={14} /> Ticket Classifier
            </button>
            <button className={`tab-btn ${sandboxTab === 'flowchart' ? 'active' : ''}`} onClick={() => setSandboxTab('flowchart')}>
              <GitBranch size={14} /> Visual Flowchart
            </button>
            <button className={`tab-btn ${sandboxTab === 'graphs' ? 'active' : ''}`} onClick={() => setSandboxTab('graphs')}>
              <BarChart3 size={14} /> Fix-Rate Graphs
            </button>
            <button className={`tab-btn ${sandboxTab === 'video' ? 'active' : ''}`} onClick={() => setSandboxTab('video')}>
              <Video size={14} /> Video Walkthrough
            </button>
          </div>

          {sandboxTab !== 'classifier' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 }}>
              {SHOWCASE_CATEGORIES.map((c) => (
                <button
                  key={c}
                  className={`btn btn-sm ${visualCat === c ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.75rem', padding: '5px 10px' }}
                  onClick={() => setVisualCat(c)}
                >
                  {c}
                </button>
              ))}
            </div>
          )}

          {sandboxTab === 'classifier' && (
            <>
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
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
                      <strong>Suggested Solution:</strong> {prediction.suggested_solution}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 9 }}>
                      {prediction.recommended_articles?.[0] ? (
                        <div style={{ fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: 6, color: '#059669', fontWeight: 600 }}>
                          <BookOpen size={13} /> KB Match: {prediction.recommended_articles[0].title} ({prediction.recommended_articles[0].relevance}% match)
                        </div>
                      ) : <span />}
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setSandboxTab('flowchart')}>
                          <GitBranch size={12} /> View Flowchart
                        </button>
                        <button className="btn btn-secondary btn-sm" onClick={() => setSandboxTab('video')}>
                          <Video size={12} /> Watch Guide
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {sandboxTab === 'flowchart' && <InteractiveFlowchart category={visualCat} />}
          {sandboxTab === 'graphs' && <SolutionGraphs category={visualCat} theme={theme} />}
          {sandboxTab === 'video' && (
            <VideoWalkthroughPlayer category={visualCat} title={`${visualCat} Support — Interactive Visual Guide`} />
          )}
        </div>
      </section>

      {/* Modules Grid */}
      <section id="features" style={{ maxWidth: 1240, margin: '0 auto', padding: '52px 24px 36px' }}>
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.9rem', fontWeight: 800, letterSpacing: '-0.025em' }}>
            Complete Enterprise Service Modules
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Real relational database models, REST APIs, ML pipelines, and responsive dashboards.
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

      {/* Architecture Strip */}
      <section id="architecture" style={{ maxWidth: 1240, margin: '0 auto', padding: '24px 24px 36px' }}>
        <div className="card" style={{ padding: 26 }}>
          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <h2 style={{ margin: '0 0 6px', fontSize: '1.55rem', fontWeight: 800 }}>System Architecture</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              Containerized full-stack architecture ready for local development or Docker production deployment.
            </p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
            {architecture.map((layer, idx) => {
              const Icon = layer.icon;
              return (
                <div
                  key={layer.title}
                  style={{
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border)',
                    borderRadius: 14,
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className="kpi-icon" style={{ background: 'var(--bg-elevated)', color: layer.color }}>
                      <Icon size={18} />
                    </span>
                    <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>0{idx + 1}</span>
                  </div>
                  <div style={{ fontWeight: 700, fontSize: '0.96rem' }}>{layer.title}</div>
                  <div style={{ fontSize: '0.79rem', color: 'var(--text-muted)' }}>{layer.stack}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Role Showcase */}
      <section id="roles" style={{ maxWidth: 1240, margin: '0 auto', padding: '24px 24px 56px' }}>
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <h2 style={{ margin: '0 0 8px', fontSize: '1.75rem', fontWeight: 800 }}>
            Dedicated Workspaces for Every Role
          </h2>
          <p style={{ margin: 0, color: 'var(--text-muted)' }}>
            Strict backend RBAC enforcement across Employees, IT Support, Managers, and Super Admin.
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
      </section>

      {/* Portfolio Footer */}
      <footer style={{ borderTop: '1px solid var(--border)', background: 'var(--bg-elevated)', padding: '24px' }}>
        <div
          style={{
            maxWidth: 1240,
            margin: '0 auto',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            fontSize: '0.84rem',
            color: 'var(--text-muted)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <strong style={{ color: 'var(--text)' }}>IntelliDesk</strong>
            <span>• Developed by</span>
            <strong style={{ color: 'var(--primary-text)' }}>Rekha Gowda</strong>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <a href="https://github.com/Rekha-gowda" target="_blank" rel="noreferrer" style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
              GitHub (@Rekha-gowda)
            </a>
            <span>Django REST • React • Scikit-learn • Docker</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
