import React, { useEffect, useState } from 'react';
import {
  Building2,
  FileText,
  Plus,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';
import { Avatar, RoleBadge, formatRelativeDate } from '../components/StatusBadges';

export default function AdminPage() {
  const { user, departments, loadDepartments, notify } = useApp();
  const isAdmin = user?.role === 'admin';
  const [tab, setTab] = useState(isAdmin ? 'users' : 'audit');
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [settings, setSettings] = useState([]);
  const [userModal, setUserModal] = useState(false);
  const [deptModal, setDeptModal] = useState(false);
  const [uForm, setUForm] = useState({ username: '', email: '', password: '', first_name: '', last_name: '', role: 'employee', department: '', job_title: '' });
  const [dForm, setDForm] = useState({ name: '', code: '', description: '', email: '', color: '#6366f1', is_support_team: true });

  const loadData = async () => {
    try {
      const reqs = [api.get('/auth/audit-logs/')];
      if (isAdmin) {
        reqs.push(api.get('/auth/users/'));
        reqs.push(api.get('/auth/settings/'));
      }
      const res = await Promise.all(reqs);
      setLogs(res[0]);
      if (isAdmin) {
        setUsers(res[1]);
        setSettings(res[2]);
      }
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const changeUserRole = async (id, role) => {
    try {
      await api.patch(`/auth/users/${id}/`, { role });
      notify('User role updated.', 'success');
      loadData();
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  const toggleUserActive = async (id, is_active) => {
    try {
      await api.patch(`/auth/users/${id}/`, { is_active: !is_active });
      notify(is_active ? 'User deactivated.' : 'User reactivated.', 'success');
      loadData();
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  const deleteUser = async (id, name) => {
    if (!window.confirm(`Delete user "${name}" permanently?`)) return;
    try {
      await api.delete(`/auth/users/${id}/`);
      notify('User deleted.', 'success');
      loadData();
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  const deleteDept = async (id, name) => {
    if (!window.confirm(`Delete department "${name}"?`)) return;
    try {
      await api.delete(`/auth/departments/${id}/`);
      notify('Department deleted.', 'success');
      loadDepartments();
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  const updateSettingField = (key, field, value) => {
    setSettings((prev) =>
      prev.map((s) => (s.key === key ? { ...s, value: { ...s.value, [field]: value } } : s))
    );
  };

  const saveSetting = async (setting) => {
    try {
      await api.put('/auth/settings/', {
        key: setting.key,
        value: setting.value,
        description: setting.description,
      });
      notify(`Saved '${setting.key}' setting.`, 'success');
      loadData();
    } catch (e) {
      notify(e.message, 'error');
    }
  };

  const createUser = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/users/', { ...uForm, department: uForm.department ? Number(uForm.department) : null });
      notify('User account created.', 'success');
      setUserModal(false);
      setUForm({ username: '', email: '', password: '', first_name: '', last_name: '', role: 'employee', department: '', job_title: '' });
      loadData();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const createDept = async (e) => {
    e.preventDefault();
    try {
      await api.post('/auth/departments/', dForm);
      notify('Department created.', 'success');
      setDeptModal(false);
      setDForm({ name: '', code: '', description: '', email: '', color: '#6366f1', is_support_team: true });
      loadDepartments();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isAdmin ? 'Admin Console & RBAC' : 'Audit & Governance Logs'}</h1>
          <p className="page-subtitle">
            Manage enterprise users, role-based permissions, support departments, system settings, and security audit trail.
          </p>
        </div>
        <div className="tabs">
          {isAdmin && (
            <>
              <button className={`tab-btn ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}><Users size={14} /> Users</button>
              <button className={`tab-btn ${tab === 'departments' ? 'active' : ''}`} onClick={() => setTab('departments')}><Building2 size={14} /> Departments</button>
              <button className={`tab-btn ${tab === 'settings' ? 'active' : ''}`} onClick={() => setTab('settings')}><Settings size={14} /> Settings</button>
            </>
          )}
          <button className={`tab-btn ${tab === 'audit' ? 'active' : ''}`} onClick={() => setTab('audit')}><FileText size={14} /> Audit Logs</button>
        </div>
      </div>

      {tab === 'users' && isAdmin && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="card-header" style={{ padding: '16px 20px', marginBottom: 0 }}>
            <h3 className="card-title">Users ({users.length})</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setUserModal(true)}><Plus size={14} /> Add User</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>User</th><th>Employee ID</th><th>Department</th><th>Role (RBAC)</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        <Avatar name={u.full_name} color={u.avatar_color} />
                        <div>
                          <div style={{ fontWeight: 600 }}>{u.full_name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="mono" style={{ fontSize: '0.78rem' }}>{u.employee_id}</td>
                    <td>{u.department_name || '—'}</td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto', padding: '5px 8px', fontSize: '0.78rem' }}
                        value={u.role}
                        onChange={(e) => changeUserRole(u.id, e.target.value)}
                        disabled={u.id === user.id}
                      >
                        <option value="employee">Employee</option>
                        <option value="it_support">IT Support</option>
                        <option value="manager">Manager</option>
                        <option value="admin">Super Admin</option>
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.is_active ? 'badge-sla-met' : 'badge-sla-breached'}`}>
                        {u.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      {u.id !== user.id && (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => toggleUserActive(u.id, u.is_active)}>
                            {u.is_active ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            className="icon-btn"
                            style={{ width: 30, height: 30, color: 'var(--danger)' }}
                            title="Delete user"
                            onClick={() => deleteUser(u.id, u.full_name)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'departments' && isAdmin && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 14 }}>
            <button className="btn btn-primary btn-sm" onClick={() => setDeptModal(true)}><Plus size={14} /> New Department</button>
          </div>
          <div className="grid-3">
            {departments.map((d) => (
              <div key={d.id} className="card" style={{ borderTop: `3px solid ${d.color}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <span style={{ fontWeight: 800 }}>{d.name}</span>
                  <span className="mono badge" style={{ background: 'var(--bg-subtle)' }}>{d.code}</span>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>{d.description}</p>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  <span>{d.member_count} members • {d.is_support_team ? 'Support Queue Enabled' : 'Business Unit'}</span>
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ color: 'var(--danger)', padding: '3px 7px' }}
                    onClick={() => deleteDept(d.id, d.name)}
                    title="Delete department"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'settings' && isAdmin && (
        <div className="grid-2">
          {settings.map((s) => (
            <div key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldCheck size={16} color="var(--primary)" />
                  <strong className="mono">{s.key}</strong>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => saveSetting(s)}>
                  <Save size={13} /> Save
                </button>
              </div>
              <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>{s.description}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--bg-subtle)', padding: 12, borderRadius: 10 }}>
                {Object.entries(s.value || {}).map(([fk, fv]) => (
                  <div key={fk} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, fontSize: '0.82rem' }}>
                    <label style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
                      {fk.replace(/_/g, ' ')}
                    </label>
                    {typeof fv === 'boolean' ? (
                      <input
                        type="checkbox"
                        checked={fv}
                        onChange={(e) => updateSettingField(s.key, fk, e.target.checked)}
                        style={{ width: 17, height: 17, accentColor: 'var(--primary)' }}
                      />
                    ) : typeof fv === 'number' ? (
                      <input
                        className="input mono"
                        type="number"
                        style={{ width: 110, padding: '5px 8px' }}
                        value={fv}
                        onChange={(e) => updateSettingField(s.key, fk, Number(e.target.value))}
                      />
                    ) : (
                      <input
                        className="input"
                        style={{ width: 200, padding: '5px 8px', fontSize: '0.8rem' }}
                        value={String(fv)}
                        onChange={(e) => updateSettingField(s.key, fk, e.target.value)}
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'audit' && (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Action</th><th>Actor</th><th>Role</th><th>Summary</th><th>Time</th></tr></thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td><span className="mono badge" style={{ background: 'var(--primary-soft)', color: 'var(--primary-text)', fontSize: '0.7rem' }}>{l.action}</span></td>
                    <td style={{ fontWeight: 600 }}>{l.actor_name}</td>
                    <td><RoleBadge role={l.actor_role} /></td>
                    <td style={{ color: 'var(--text-secondary)', fontSize: '0.82rem' }}>{l.summary}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem', whiteSpace: 'nowrap' }}>{formatRelativeDate(l.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create User Modal */}
      {userModal && (
        <div className="overlay" onClick={() => setUserModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Create Enterprise User</h3>
              <button className="icon-btn" onClick={() => setUserModal(false)} style={{ width: 32, height: 32 }}><X size={16} /></button>
            </div>
            <form onSubmit={createUser}>
              <div className="modal-body grid-2" style={{ gap: 12 }}>
                <div className="field"><label>First Name *</label><input className="input" value={uForm.first_name} onChange={(e) => setUForm({ ...uForm, first_name: e.target.value })} required /></div>
                <div className="field"><label>Last Name</label><input className="input" value={uForm.last_name} onChange={(e) => setUForm({ ...uForm, last_name: e.target.value })} /></div>
                <div className="field"><label>Username *</label><input className="input" value={uForm.username} onChange={(e) => setUForm({ ...uForm, username: e.target.value })} required /></div>
                <div className="field"><label>Email *</label><input className="input" type="email" value={uForm.email} onChange={(e) => setUForm({ ...uForm, email: e.target.value })} required /></div>
                <div className="field"><label>Password *</label><input className="input" type="password" value={uForm.password} onChange={(e) => setUForm({ ...uForm, password: e.target.value })} required minLength={6} /></div>
                <div className="field">
                  <label>Role</label>
                  <select className="select" value={uForm.role} onChange={(e) => setUForm({ ...uForm, role: e.target.value })}>
                    <option value="employee">Employee</option><option value="it_support">IT Support</option><option value="manager">Manager</option><option value="admin">Super Admin</option>
                  </select>
                </div>
                <div className="field">
                  <label>Department</label>
                  <select className="select" value={uForm.department} onChange={(e) => setUForm({ ...uForm, department: e.target.value })}>
                    <option value="">Select...</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="field"><label>Job Title</label><input className="input" value={uForm.job_title} onChange={(e) => setUForm({ ...uForm, job_title: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setUserModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create User</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Department Modal */}
      {deptModal && (
        <div className="overlay" onClick={() => setDeptModal(false)}>
          <div className="modal" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Create Department</h3>
              <button className="icon-btn" onClick={() => setDeptModal(false)} style={{ width: 32, height: 32 }}><X size={16} /></button>
            </div>
            <form onSubmit={createDept}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="field"><label>Name *</label><input className="input" value={dForm.name} onChange={(e) => setDForm({ ...dForm, name: e.target.value })} required /></div>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div className="field"><label>Code *</label><input className="input mono" placeholder="SEC" value={dForm.code} onChange={(e) => setDForm({ ...dForm, code: e.target.value.toUpperCase() })} required /></div>
                  <div className="field"><label>Color</label><input className="input" type="color" value={dForm.color} onChange={(e) => setDForm({ ...dForm, color: e.target.value })} /></div>
                </div>
                <div className="field"><label>Description</label><textarea className="textarea" value={dForm.description} onChange={(e) => setDForm({ ...dForm, description: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setDeptModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
