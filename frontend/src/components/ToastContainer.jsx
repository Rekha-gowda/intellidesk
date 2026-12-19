import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export default function ToastContainer() {
  const { toasts, dismissToast } = useApp();
  if (!toasts.length) return null;

  return (
    <div className="toast-container">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type}`}>
          <span style={{ marginTop: 1 }}>
            {t.type === 'success' ? (
              <CheckCircle2 size={17} color="#10b981" />
            ) : t.type === 'error' ? (
              <AlertCircle size={17} color="#ef4444" />
            ) : (
              <Info size={17} color="#4f46e5" />
            )}
          </span>
          <div style={{ flex: 1 }}>
            {t.title && <div style={{ fontWeight: 700, marginBottom: 2 }}>{t.title}</div>}
            <div style={{ color: 'var(--text-secondary)' }}>{t.message}</div>
          </div>
          <button
            onClick={() => dismissToast(t.id)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 0 }}
            aria-label="Dismiss"
          >
            <X size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}
