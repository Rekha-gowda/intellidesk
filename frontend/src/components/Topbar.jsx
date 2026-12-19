import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatRelativeDate } from './StatusBadges';

export default function Topbar({ onMenuClick, onOpenSearch, onNewTicket, onNavigate }) {
  const { theme, toggleTheme, notifications, markNotificationRead } = useApp();
  const [notifOpen, setNotifOpen] = useState(false);
  const popRef = useRef(null);

  useEffect(() => {
    const handler = (e) => {
      if (popRef.current && !popRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const levelColor = {
    danger: '#ef4444',
    warning: '#f59e0b',
    success: '#10b981',
    info: '#4f46e5',
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button className="icon-btn mobile-only" onClick={onMenuClick} aria-label="Menu">
          <Menu size={18} />
        </button>
        <button className="search-trigger" onClick={onOpenSearch}>
          <Search size={15} />
          <span className="label">Search tickets, assets, KB...</span>
          <span className="kbd">Ctrl K</span>
        </button>
      </div>

      <div className="topbar-right">
        <button className="btn btn-primary btn-sm" onClick={onNewTicket}>
          <Plus size={15} />
          <span>New Ticket</span>
        </button>

        <button className="icon-btn" onClick={toggleTheme} title="Toggle Light/Dark theme">
          {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
        </button>

        <div ref={popRef} style={{ position: 'relative' }}>
          <button
            className="icon-btn"
            onClick={() => setNotifOpen((o) => !o)}
            title="Notifications"
          >
            <Bell size={17} />
            {notifications.unread_count > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: 4,
                  right: 4,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 99,
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: '0.62rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px',
                }}
              >
                {notifications.unread_count}
              </span>
            )}
          </button>

          {notifOpen && (
            <div
              className="card"
              style={{
                position: 'absolute',
                right: 0,
                top: 44,
                width: 340,
                maxWidth: '90vw',
                padding: 0,
                boxShadow: 'var(--shadow-lg)',
                zIndex: 55,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  padding: '12px 16px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                  Notifications ({notifications.unread_count} unread)
                </span>
                {notifications.unread_count > 0 && (
                  <button
                    className="btn btn-ghost btn-sm"
                    style={{ padding: '4px 8px' }}
                    onClick={() => markNotificationRead(null)}
                  >
                    <CheckCheck size={14} /> Read all
                  </button>
                )}
              </div>
              <div style={{ maxHeight: 340, overflowY: 'auto' }}>
                {notifications.items.length === 0 ? (
                  <div className="empty-state" style={{ padding: 28 }}>
                    All caught up! No notifications yet.
                  </div>
                ) : (
                  notifications.items.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        markNotificationRead(n.id);
                        setNotifOpen(false);
                        if (n.link?.startsWith('/tickets')) onNavigate('tickets');
                        if (n.link?.startsWith('/ai-studio')) onNavigate('ai-studio');
                      }}
                      style={{
                        padding: '11px 16px',
                        borderBottom: '1px solid var(--border)',
                        cursor: 'pointer',
                        background: n.is_read ? 'transparent' : 'var(--primary-soft)',
                        display: 'flex',
                        gap: 10,
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: 99,
                          background: levelColor[n.level] || '#4f46e5',
                          marginTop: 6,
                          flexShrink: 0,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.83rem' }}>{n.title}</div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {n.message}
                        </div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 4 }}>
                          {formatRelativeDate(n.created_at)}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
