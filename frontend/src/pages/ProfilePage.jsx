import React, { useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { api, saveTokens } from '../api/client';
import { useApp } from '../context/AppContext';
import { Avatar, RoleBadge } from '../components/StatusBadges';

export default function ProfilePage() {
  const { user, setUser, notify } = useApp();
  const [form, setForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    job_title: user?.job_title || '',
    availability: user?.availability || 'online',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      const updated = await api.patch('/auth/me/', form);
      setUser(updated);
      notify('Profile settings saved.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/change-password/', pwForm);
      if (res.tokens) saveTokens(res.tokens);
      setPwForm({ current_password: '', new_password: '' });
      notify('Password updated and JWT tokens rotated.', 'success');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Profile & Security</h1>
          <p className="page-subtitle">Manage your identity, availability status for auto-assignment, and account credentials.</p>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 20 }}>
            <Avatar name={user?.full_name} color={user?.avatar_color} size="avatar-xl" />
            <div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>{user?.full_name}</div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: 6 }}>{user?.email} • {user?.employee_id}</div>
              <RoleBadge role={user?.role} />
            </div>
          </div>

          <form onSubmit={saveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field"><label>First Name</label><input className="input" value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} /></div>
              <div className="field"><label>Last Name</label><input className="input" value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} /></div>
            </div>
            <div className="field"><label>Job Title</label><input className="input" value={form.job_title} onChange={(e) => setForm({ ...form, job_title: e.target.value })} /></div>
            <div className="grid-2" style={{ gap: 10 }}>
              <div className="field"><label>Location</label><input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
              <div className="field">
                <label>Availability</label>
                <select className="select" value={form.availability} onChange={(e) => setForm({ ...form, availability: e.target.value })}>
                  <option value="online">Online (Available)</option>
                  <option value="busy">Busy</option>
                  <option value="offline">Offline</option>
                </select>
              </div>
            </div>
            <div style={{ marginTop: 6 }}>
              <button type="submit" className="btn btn-primary btn-sm"><Save size={14} /> Save Changes</button>
            </div>
          </form>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <KeyRound size={18} color="var(--primary)" />
            <h3 className="card-title">Change Password & Rotate JWT Keys</h3>
          </div>
          <p style={{ margin: '0 0 16px', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Updating your password increments your server-side `token_version`, automatically revoking all previous JWT sessions.
          </p>
          <form onSubmit={changePassword} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="field"><label>Current Password</label><input className="input" type="password" value={pwForm.current_password} onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })} required /></div>
            <div className="field"><label>New Password (min 6 chars)</label><input className="input" type="password" value={pwForm.new_password} onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })} minLength={6} required /></div>
            <div style={{ marginTop: 6 }}>
              <button type="submit" className="btn btn-secondary btn-sm"><KeyRound size={14} /> Update Password</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
