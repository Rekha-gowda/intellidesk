import React from 'react';
import {
  BarChart3,
  BookOpen,
  Clock,
  Cpu,
  Laptop,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Avatar, RoleBadge } from './StatusBadges';

export default function Sidebar({ activePage, onNavigate, open, onClose, badges = {} }) {
  const { user, logout } = useApp();
  if (!user) return null;

  const isSupport = ['it_support', 'manager', 'admin'].includes(user.role);
  const isManager = ['manager', 'admin'].includes(user.role);
  const isAdmin = user.role === 'admin';

  const sections = [
    {
      label: 'Workspace',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'tickets', label: user.role === 'employee' ? 'My Requests' : 'Tickets', icon: Ticket, badge: badges.activeTickets, badgeType: 'primary' },
        { id: 'assets', label: user.role === 'employee' ? 'My Assets' : 'Assets', icon: Laptop },
        { id: 'knowledge', label: 'Knowledge Base', icon: BookOpen },
      ],
    },
    ...(isSupport
      ? [
          {
            label: 'Operations',
            items: [
              { id: 'sla', label: 'SLA Monitor', icon: Clock, badge: badges.breached || null },
              { id: 'teams', label: 'IT Teams', icon: Users },
              { id: 'ai-studio', label: 'AI Triage Studio', icon: Sparkles },
            ],
          },
        ]
      : []),
    ...(isManager
      ? [
          {
            label: 'Intelligence',
            items: [
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'admin', label: isAdmin ? 'Admin Console' : 'Audit Logs', icon: ShieldCheck },
            ],
          },
        ]
      : []),
    {
      label: 'Account',
      items: [{ id: 'profile', label: 'Profile & Settings', icon: Settings }],
    },
  ];

  const handleNav = (id) => {
    onNavigate(id);
    onClose?.();
  };

  return (
    <>
      {open && (
        <div
          className="overlay mobile-only"
          style={{ zIndex: 35, background: 'rgba(0,0,0,0.4)' }}
          onClick={onClose}
        />
      )}
      <aside className={`sidebar ${open ? 'open' : ''}`}>
        <div className="sidebar-brand">
          <span className="brand-mark">
            <Cpu size={19} />
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div>IntelliDesk</div>
            <div style={{ fontSize: '0.67rem', fontWeight: 600, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
              ENTERPRISE AI ITSM
            </div>
          </div>
          <button className="icon-btn mobile-only" onClick={onClose} style={{ width: 30, height: 30 }}>
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <div key={section.label}>
              <div className="nav-section-label">{section.label}</div>
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${active ? 'active' : ''}`}
                    onClick={() => handleNav(item.id)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                    {item.badge > 0 && (
                      <span className={`nav-badge ${item.badgeType || ''}`}>{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              padding: '8px 10px',
              borderRadius: 12,
              background: 'var(--bg-subtle)',
              marginBottom: 8,
            }}
          >
            <Avatar name={user.full_name} color={user.avatar_color} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: '0.84rem',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {user.full_name}
              </div>
              <div style={{ marginTop: 2 }}>
                <RoleBadge role={user.role} />
              </div>
            </div>
          </div>
          <button className="nav-item" onClick={logout} style={{ color: 'var(--danger)' }}>
            <LogOut size={16} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
