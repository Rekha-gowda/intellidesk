import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  History,
  Key,
  Laptop,
  Monitor,
  Plus,
  Printer,
  Save,
  Search,
  Smartphone,
  Trash2,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useApp } from '../context/AppContext';

const TYPE_ICONS = {
  laptop: Laptop,
  desktop: Cpu,
  monitor: Monitor,
  printer: Printer,
  network: Wifi,
  license: Key,
  mobile: Smartphone,
};

export default function AssetsPage() {
  const { user, departments, notify, refreshTick, bumpRefresh } = useApp();
  const [assets, setAssets] = useState([]);
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [maintAsset, setMaintAsset] = useState(null);
  const [detailAsset, setDetailAsset] = useState(null);
  const [editForm, setEditForm] = useState({ status: 'available', assigned_to: '', department: '', warranty_expiry: '', notes: '' });
  const [maintForm, setMaintForm] = useState({ title: '', description: '', cost: 0 });
  const [form, setForm] = useState({
    asset_tag: '',
    name: '',
    asset_type: 'laptop',
    brand: '',
    serial_number: '',
    status: 'available',
    assigned_to: '',
    department: '',
    purchase_cost: 0,
    warranty_expiry: '',
    specs: '',
    license_seats_total: 0,
    license_seats_used: 0,
  });

  const isManager = ['manager', 'admin'].includes(user?.role);
  const isAdmin = user?.role === 'admin';
  const isSupport = ['it_support', 'manager', 'admin'].includes(user?.role);

  const openDetail = (a) => {
    setDetailAsset(a);
    setEditForm({
      status: a.status,
      assigned_to: a.assigned_to || '',
      department: a.department || '',
      warranty_expiry: a.warranty_expiry || '',
      notes: a.notes || '',
    });
  };

  const handleUpdateAsset = async (e) => {
    e.preventDefault();
    try {
      const updated = await api.patch(`/assets/${detailAsset.id}/`, {
        ...editForm,
        assigned_to: editForm.assigned_to ? Number(editForm.assigned_to) : null,
        department: editForm.department ? Number(editForm.department) : null,
        warranty_expiry: editForm.warranty_expiry || null,
      });
      setDetailAsset(updated);
      notify('Asset updated.', 'success');
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteAsset = async (id) => {
    if (!window.confirm('Delete this asset permanently?')) return;
    try {
      await api.delete(`/assets/${id}/`);
      setDetailAsset(null);
      notify('Asset deleted.', 'success');
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const load = async () => {
    try {
      const params = new URLSearchParams();
      if (typeFilter) params.set('asset_type', typeFilter);
      if (statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const qs = params.toString() ? `?${params.toString()}` : '';
      const [list, sum] = await Promise.all([api.get(`/assets/${qs}`), api.get('/assets/summary/')]);
      setAssets(list);
      setSummary(sum);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  useEffect(() => {
    load();
    if (isSupport) {
      api.get('/auth/users/').then(setUsers).catch(() => {});
    }
  }, [typeFilter, statusFilter, search, refreshTick]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/assets/', {
        ...form,
        assigned_to: form.assigned_to ? Number(form.assigned_to) : null,
        department: form.department ? Number(form.department) : null,
        warranty_expiry: form.warranty_expiry || null,
      });
      notify('Asset registered successfully.', 'success');
      setModalOpen(false);
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAddMaintenance = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/assets/${maintAsset.id}/maintenance/`, maintForm);
      notify('Maintenance log saved.', 'success');
      if (detailAsset && detailAsset.id === maintAsset.id) {
        const refreshed = await api.get(`/assets/${maintAsset.id}/`);
        setDetailAsset(refreshed);
      }
      setMaintAsset(null);
      setMaintForm({ title: '', description: '', cost: 0 });
      bumpRefresh();
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const warrantyBadge = (st, days) => {
    if (st === 'expired') return <span className="badge badge-sla-breached"><AlertTriangle size={11} /> Expired</span>;
    if (st === 'expiring_soon') return <span className="badge badge-sla-at_risk">{days}d left</span>;
    if (st === 'active') return <span className="badge badge-sla-met"><CheckCircle2 size={11} /> Active</span>;
    return <span className="badge badge-closed">N/A</span>;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{isSupport ? 'Asset & License Management' : 'My Assigned Hardware'}</h1>
          <p className="page-subtitle">
            Track company laptops, servers, printers, software license seats, warranties, and maintenance logs.
          </p>
        </div>
        {isManager && (
          <button className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
            <Plus size={15} /> Register Asset
          </button>
        )}
      </div>

      {summary && (
        <div className="grid-kpi">
          <div className="card kpi-card">
            <div className="kpi-top"><span>Total Assets</span><Laptop size={16} color="var(--primary)" /></div>
            <div className="kpi-value">{summary.total}</div>
            <div className="kpi-foot">{summary.assigned} assigned • {summary.available} in vault</div>
          </div>
          <div className="card kpi-card">
            <div className="kpi-top"><span>In Maintenance</span><Wrench size={16} color="#f59e0b" /></div>
            <div className="kpi-value">{summary.maintenance}</div>
            <div className="kpi-foot">Under active IT repair</div>
          </div>
          <div className="card kpi-card">
            <div className="kpi-top"><span>Warranty Alerts</span><AlertTriangle size={16} color="#ef4444" /></div>
            <div className="kpi-value">{summary.expiring_soon + summary.warranty_expired}</div>
            <div className="kpi-foot">{summary.expiring_soon} expiring soon • {summary.warranty_expired} expired</div>
          </div>
          <div className="card kpi-card">
            <div className="kpi-top"><span>Fleet Value</span><Key size={16} color="#10b981" /></div>
            <div className="kpi-value">${Math.round(summary.total_value).toLocaleString()}</div>
            <div className="kpi-foot">Hardware + software licenses</div>
          </div>
        </div>
      )}

      <div className="card" style={{ padding: 14, marginBottom: 18, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', flex: '1 1 240px' }}>
          <Search size={15} style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input className="input" style={{ paddingLeft: 34 }} placeholder="Search tag, model, serial, owner..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="select" style={{ width: 'auto' }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          <option value="laptop">Laptop</option>
          <option value="desktop">Desktop</option>
          <option value="monitor">Monitor</option>
          <option value="printer">Printer</option>
          <option value="network">Network Hardware</option>
          <option value="license">Software License</option>
          <option value="mobile">Mobile Device</option>
        </select>
        <select className="select" style={{ width: 'auto' }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="assigned">Assigned</option>
          <option value="available">Available</option>
          <option value="maintenance">Maintenance</option>
          <option value="retired">Retired</option>
        </select>
      </div>

      <div className="grid-3">
        {assets.map((a) => {
          const Icon = TYPE_ICONS[a.asset_type] || Laptop;
          const isLic = a.asset_type === 'license' && a.license_seats_total > 0;
          const seatPct = isLic ? Math.round((a.license_seats_used / a.license_seats_total) * 100) : 0;
          return (
            <div
              key={a.id}
              className="card card-hover"
              style={{ display: 'flex', flexDirection: 'column', gap: 11, cursor: 'pointer' }}
              onClick={() => openDetail(a)}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="kpi-icon" style={{ background: 'var(--primary-soft)', color: 'var(--primary)' }}>
                    <Icon size={18} />
                  </span>
                  <div>
                    <div className="mono" style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary-text)' }}>
                      {a.asset_tag}
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.94rem' }}>{a.name}</div>
                  </div>
                </div>
                <span className={`badge badge-${a.status === 'assigned' ? 'resolved' : a.status === 'maintenance' ? 'pending' : 'open'}`}>
                  {a.status}
                </span>
              </div>

              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                {a.specs || `${a.brand} ${a.model_name}`}
              </div>

              {isLic && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: 4 }}>
                    <span>License Seats Used</span>
                    <strong className="mono">{a.license_seats_used}/{a.license_seats_total} ({seatPct}%)</strong>
                  </div>
                  <div className="progress">
                    <div className="progress-fill" style={{ width: `${seatPct}%`, background: seatPct > 90 ? '#ef4444' : '#6366f1' }} />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.8rem', color: 'var(--text-secondary)', paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Assigned To</span>
                  <strong>{a.assigned_to_name || a.department_name || 'Unassigned'}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Serial / ID</span>
                  <span className="mono" style={{ fontSize: '0.75rem' }}>{a.serial_number || '—'}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Warranty</span>
                  {warrantyBadge(a.warranty_status, a.warranty_days_left)}
                </div>
              </div>

              {isSupport && (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                  <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    {a.linked_ticket_count} linked tickets • {a.maintenance_logs?.length || 0} service logs
                  </span>
                  <button className="btn btn-secondary btn-sm" onClick={(e) => { e.stopPropagation(); setMaintAsset(a); }}>
                    <Wrench size={12} /> Log Service
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Register Asset Modal */}
      {modalOpen && (
        <div className="overlay" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Register Enterprise Asset</h3>
              <button className="icon-btn" onClick={() => setModalOpen(false)} style={{ width: 32, height: 32 }}><X size={16} /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="modal-body grid-2" style={{ gap: 12 }}>
                <div className="field"><label>Asset Tag *</label><input className="input mono" placeholder="AST-LAP-110" value={form.asset_tag} onChange={(e) => setForm({ ...form, asset_tag: e.target.value })} required /></div>
                <div className="field"><label>Name *</label><input className="input" placeholder="MacBook Pro 16" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
                <div className="field">
                  <label>Asset Type</label>
                  <select className="select" value={form.asset_type} onChange={(e) => setForm({ ...form, asset_type: e.target.value })}>
                    <option value="laptop">Laptop</option><option value="desktop">Desktop</option><option value="monitor">Monitor</option><option value="printer">Printer</option><option value="network">Network</option><option value="license">Software License</option><option value="mobile">Mobile</option>
                  </select>
                </div>
                <div className="field"><label>Brand</label><input className="input" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} /></div>
                <div className="field"><label>Serial Number</label><input className="input mono" value={form.serial_number} onChange={(e) => setForm({ ...form, serial_number: e.target.value })} /></div>
                <div className="field"><label>Purchase Cost ($)</label><input className="input" type="number" value={form.purchase_cost} onChange={(e) => setForm({ ...form, purchase_cost: e.target.value })} /></div>
                <div className="field"><label>Warranty Expiry</label><input className="input" type="date" value={form.warranty_expiry} onChange={(e) => setForm({ ...form, warranty_expiry: e.target.value })} /></div>
                <div className="field">
                  <label>Department</label>
                  <select className="select" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}>
                    <option value="">None</option>
                    {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label>Assign to Employee</label>
                  <select className="select" value={form.assigned_to} onChange={(e) => setForm({ ...form, assigned_to: e.target.value })}>
                    <option value="">Unassigned (Vault)</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.full_name} ({u.role})</option>)}
                  </select>
                </div>
                <div className="field"><label>Specs</label><input className="input" placeholder="32GB RAM • 1TB SSD" value={form.specs} onChange={(e) => setForm({ ...form, specs: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Register Asset</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Asset Detail & Service History Modal */}
      {detailAsset && (
        <div className="overlay" onClick={() => setDetailAsset(null)}>
          <div className="modal" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <div className="mono" style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary-text)' }}>
                  {detailAsset.asset_tag}
                </div>
                <h3 style={{ margin: 0, fontWeight: 800 }}>{detailAsset.name}</h3>
              </div>
              <button className="icon-btn" onClick={() => setDetailAsset(null)} style={{ width: 32, height: 32 }}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="grid-2" style={{ gap: 10, fontSize: '0.84rem', background: 'var(--bg-subtle)', padding: 14, borderRadius: 12 }}>
                <div><strong style={{ color: 'var(--text-muted)' }}>Brand / Model:</strong> {detailAsset.brand} {detailAsset.model_name}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Serial:</strong> <span className="mono">{detailAsset.serial_number || '—'}</span></div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Purchase Cost:</strong> ${Number(detailAsset.purchase_cost || 0).toLocaleString()}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Location:</strong> {detailAsset.location}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Specs:</strong> {detailAsset.specs || '—'}</div>
                <div><strong style={{ color: 'var(--text-muted)' }}>Warranty:</strong> {warrantyBadge(detailAsset.warranty_status, detailAsset.warranty_days_left)}</div>
              </div>

              {isSupport && (
                <form onSubmit={handleUpdateAsset} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.88rem' }}>Update Assignment & Lifecycle</div>
                  <div className="grid-2" style={{ gap: 10 }}>
                    <div className="field">
                      <label>Status</label>
                      <select className="select" value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                        <option value="available">Available</option>
                        <option value="assigned">Assigned</option>
                        <option value="maintenance">In Maintenance</option>
                        <option value="retired">Retired</option>
                      </select>
                    </div>
                    <div className="field">
                      <label>Assigned User</label>
                      <select className="select" value={editForm.assigned_to} onChange={(e) => setEditForm({ ...editForm, assigned_to: e.target.value })}>
                        <option value="">Unassigned (Vault)</option>
                        {users.map((u) => <option key={u.id} value={u.id}>{u.full_name}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Department</label>
                      <select className="select" value={editForm.department} onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}>
                        <option value="">None</option>
                        {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label>Warranty Expiry</label>
                      <input className="input" type="date" value={editForm.warranty_expiry} onChange={(e) => setEditForm({ ...editForm, warranty_expiry: e.target.value })} />
                    </div>
                  </div>
                  <div className="field">
                    <label>Notes</label>
                    <input className="input" value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} placeholder="Asset notes..." />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                    {isAdmin ? (
                      <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => handleDeleteAsset(detailAsset.id)}>
                        <Trash2 size={13} /> Delete Asset
                      </button>
                    ) : <span />}
                    <button type="submit" className="btn btn-primary btn-sm"><Save size={13} /> Save Changes</button>
                  </div>
                </form>
              )}

              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 700, fontSize: '0.88rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <History size={15} color="var(--primary)" /> Maintenance History ({detailAsset.maintenance_logs?.length || 0})
                  </span>
                  {isSupport && (
                    <button className="btn btn-secondary btn-sm" onClick={() => setMaintAsset(detailAsset)}>
                      <Wrench size={12} /> Log Service
                    </button>
                  )}
                </div>
                {(detailAsset.maintenance_logs || []).length === 0 ? (
                  <div className="empty-state" style={{ padding: 18 }}>No maintenance logs recorded yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {detailAsset.maintenance_logs.map((log) => (
                      <div key={log.id} style={{ padding: '10px 12px', borderRadius: 10, background: 'var(--bg-subtle)', fontSize: '0.82rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                          <span>{log.title}</span>
                          <span className="mono" style={{ color: '#059669' }}>${Number(log.cost || 0).toFixed(2)}</span>
                        </div>
                        {log.description && <div style={{ color: 'var(--text-secondary)', marginTop: 3 }}>{log.description}</div>}
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 4 }}>
                          {log.performed_by_name} • {log.performed_at}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Maintenance Log Modal */}
      {maintAsset && (
        <div className="overlay" onClick={() => setMaintAsset(null)}>
          <div className="modal" style={{ maxWidth: 520 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontWeight: 800 }}>Log Maintenance — {maintAsset.asset_tag}</h3>
              <button className="icon-btn" onClick={() => setMaintAsset(null)} style={{ width: 32, height: 32 }}><X size={16} /></button>
            </div>
            <form onSubmit={handleAddMaintenance}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="field"><label>Service Title *</label><input className="input" value={maintForm.title} onChange={(e) => setMaintForm({ ...maintForm, title: e.target.value })} required /></div>
                <div className="field"><label>Details</label><textarea className="textarea" value={maintForm.description} onChange={(e) => setMaintForm({ ...maintForm, description: e.target.value })} /></div>
                <div className="field"><label>Cost ($)</label><input className="input" type="number" step="0.01" value={maintForm.cost} onChange={(e) => setMaintForm({ ...maintForm, cost: e.target.value })} /></div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setMaintAsset(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Log</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
