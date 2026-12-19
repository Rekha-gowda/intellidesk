import React, { useState } from 'react';
import {
  ArrowLeft,
  Cpu,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

const DEMO_ACCOUNTS = [
  { role: 'Super Administrator', name: 'Rekha Gowda', email: 'admin@intellidesk.io', pass: 'Admin@123', color: '#7c3aed', desc: 'Project owner — full RBAC, settings & ML' },
  { role: 'IT Manager', name: 'Divya Menon', email: 'manager@intellidesk.io', pass: 'Manager@123', color: '#0ea5e9', desc: 'Analytics, SLA breaches, team ops' },
  { role: 'IT Support Agent', name: 'Rohan Sharma', email: 'support@intellidesk.io', pass: 'Support@123', color: '#10b981', desc: 'Network queue, notes, resolution' },
  { role: 'Employee', name: 'Ananya Verma', email: 'employee@intellidesk.io', pass: 'Employee@123', color: '#ec4899', desc: 'Submit tickets, track status & assets' },
];

export default function AuthPage({ initialMode = 'login', onBack }) {
  const { login, register, departments, notify } = useApp();
  const [mode, setMode] = useState(initialMode === 'demo' ? 'login' : initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [deptId, setDeptId] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedToken, setIssuedToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      notify(err.message, 'error', 'Sign-in failed');
    } finally {
      setLoading(false);
    }
  };

  const quickDemoLogin = async (acct) => {
    setLoading(true);
    try {
      await login(acct.email, acct.pass);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await register({
        email,
        password,
        first_name: firstName,
        last_name: lastName,
        department: deptId ? Number(deptId) : null,
      });
    } catch (err) {
      notify(err.message, 'error', 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/password-reset/', { email });
      if (res.demo_reset_token) {
        setIssuedToken(res.demo_reset_token);
        setResetToken(res.demo_reset_token);
      }
      notify(res.detail, 'success', 'Recovery token generated');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/auth/password-reset/confirm/', {
        token: resetToken,
        new_password: newPassword,
      });
      notify(res.detail, 'success', 'Password Updated');
      setMode('login');
      setIssuedToken('');
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="hero-mesh"
      style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div style={{ width: '100%', maxWidth: 960 }}>
        <button className="btn btn-ghost btn-sm" onClick={onBack} style={{ marginBottom: 14 }}>
          <ArrowLeft size={15} /> Back to Home
        </button>

        <div className="grid-2" style={{ gap: 20, alignItems: 'stretch' }}>
          {/* Auth Form Card */}
          <div className="card" style={{ padding: 28, boxShadow: 'var(--shadow-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
              <span className="brand-mark">
                <Cpu size={18} />
              </span>
              <div>
                <div style={{ fontWeight: 800, fontSize: '1.15rem' }}>IntelliDesk</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Secure JWT Enterprise Authentication
                </div>
              </div>
            </div>

            <div className="tabs" style={{ width: '100%', marginBottom: 20 }}>
              <button
                type="button"
                className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setMode('login')}
              >
                <LogIn size={14} /> Sign In
              </button>
              <button
                type="button"
                className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setMode('register')}
              >
                <UserPlus size={14} /> Register
              </button>
              <button
                type="button"
                className={`tab-btn ${mode === 'reset' ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => setMode('reset')}
              >
                <KeyRound size={14} /> Recover
              </button>
            </div>

            {mode === 'login' && (
              <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div className="field">
                  <label>Work Email or Username</label>
                  <input
                    className="input"
                    type="text"
                    placeholder="you@intellidesk.io"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Password</label>
                  <input
                    className="input"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <button className="btn btn-primary" type="submit" disabled={loading} style={{ marginTop: 4 }}>
                  {loading ? <span className="spinner" style={{ width: 15, height: 15 }} /> : <LogIn size={16} />}
                  Sign In to Workspace
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="field">
                    <label>First Name</label>
                    <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                  </div>
                  <div className="field">
                    <label>Last Name</label>
                    <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} />
                  </div>
                </div>
                <div className="field">
                  <label>Work Email</label>
                  <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
                <div className="field">
                  <label>Department</label>
                  <select className="select" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Password (min 6 chars)</label>
                  <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
                </div>
                <button className="btn btn-primary" type="submit" disabled={loading}>
                  <UserPlus size={16} /> Create Employee Account
                </button>
              </form>
            )}

            {mode === 'reset' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <form onSubmit={handleRequestReset} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div className="field">
                    <label>Account Email</label>
                    <input className="input" type="email" placeholder="employee@intellidesk.io" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <button className="btn btn-secondary" type="submit" disabled={loading}>
                    Generate Recovery Token
                  </button>
                </form>

                {issuedToken && (
                  <div className="ai-box" style={{ fontSize: '0.78rem' }}>
                    <div style={{ fontWeight: 700, marginBottom: 4 }}>Demo Mode — Recovery Token Ready:</div>
                    <div className="mono" style={{ wordBreak: 'break-all', fontSize: '0.72rem' }}>{issuedToken}</div>
                  </div>
                )}

                <form onSubmit={handleConfirmReset} style={{ display: 'flex', flexDirection: 'column', gap: 10, borderTop: '1px solid var(--border)', paddingTop: 12 }}>
                  <div className="field">
                    <label>Reset Token</label>
                    <input className="input mono" value={resetToken} onChange={(e) => setResetToken(e.target.value)} required />
                  </div>
                  <div className="field">
                    <label>New Password</label>
                    <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} minLength={6} required />
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={loading}>
                    Reset Password
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* 1-Click Role Demo Panel */}
          <div className="card" style={{ padding: 28, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', boxShadow: 'var(--shadow-lg)' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <ShieldCheck size={18} color="var(--primary)" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>One-Click Role Switcher</h3>
              </div>
              <p style={{ margin: '0 0 18px', fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                Explore IntelliDesk from every enterprise perspective. Each role loads its own backend-enforced permissions and dedicated dashboard.
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {DEMO_ACCOUNTS.map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    disabled={loading}
                    onClick={() => quickDemoLogin(acct)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 12,
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border)',
                      background: 'var(--bg-subtle)',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => { e.currentTarget.style.borderColor = acct.color; }}
                    onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)'; }}
                  >
                    <span
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 10,
                        background: acct.color,
                        color: '#fff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <Users size={17} />
                    </span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span style={{ fontWeight: 700, fontSize: '0.89rem' }}>{acct.role}</span>
                        <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                          {acct.pass}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                        {acct.name} • {acct.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div
              style={{
                marginTop: 18,
                padding: '10px 12px',
                borderRadius: 10,
                background: 'var(--primary-soft)',
                fontSize: '0.76rem',
                color: 'var(--primary-text)',
                fontWeight: 500,
              }}
            >
              JWT Access & Refresh tokens with server-side `token_version` revocation and role verification on every API request.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
