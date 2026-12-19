import React, { useEffect, useState } from 'react';
import { api } from './api/client';
import { useApp } from './context/AppContext';
import CommandPalette from './components/CommandPalette';
import Sidebar from './components/Sidebar';
import TicketDrawer from './components/TicketDrawer';
import TicketModal from './components/TicketModal';
import ToastContainer from './components/ToastContainer';
import Topbar from './components/Topbar';
import AdminPage from './pages/AdminPage';
import AIStudioPage from './pages/AIStudioPage';
import AnalyticsPage from './pages/AnalyticsPage';
import AssetsPage from './pages/AssetsPage';
import AuthPage from './pages/AuthPage';
import KnowledgeBasePage from './pages/KnowledgeBasePage';
import LandingPage from './pages/LandingPage';
import OverviewDashboard from './pages/OverviewDashboard';
import ProfilePage from './pages/ProfilePage';
import SLAPage from './pages/SLAPage';
import TeamsPage from './pages/TeamsPage';
import TicketsPage from './pages/TicketsPage';

export default function App() {
  const { user, authLoading, refreshTick } = useApp();
  const [unauthView, setUnauthView] = useState('landing'); // 'landing' | 'login' | 'register' | 'demo'
  const [activePage, setActivePage] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [ticketModalOpen, setTicketModalOpen] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState(null);
  const [badges, setBadges] = useState({});

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (user) setCmdOpen((o) => !o);
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api
      .get('/analytics/overview/')
      .then((d) => {
        setBadges({
          activeTickets: d.kpis.active_tickets,
          breached: d.kpis.sla_breached,
        });
      })
      .catch(() => {});
  }, [user, refreshTick]);

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12 }}>
        <span className="spinner" style={{ width: 24, height: 24 }} />
        <span style={{ fontWeight: 600, color: 'var(--text-muted)' }}>Loading IntelliDesk...</span>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        {unauthView === 'landing' ? (
          <LandingPage onLaunchAuth={(mode) => setUnauthView(mode)} />
        ) : (
          <AuthPage initialMode={unauthView} onBack={() => setUnauthView('landing')} />
        )}
        <ToastContainer />
      </>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'overview':
        return (
          <OverviewDashboard
            onOpenTicket={setSelectedTicketId}
            onNewTicket={() => setTicketModalOpen(true)}
            onNavigate={setActivePage}
          />
        );
      case 'tickets':
        return (
          <TicketsPage
            onOpenTicket={setSelectedTicketId}
            onNewTicket={() => setTicketModalOpen(true)}
          />
        );
      case 'assets':
        return <AssetsPage />;
      case 'knowledge':
        return <KnowledgeBasePage />;
      case 'teams':
        return <TeamsPage />;
      case 'sla':
        return <SLAPage onOpenTicket={setSelectedTicketId} />;
      case 'analytics':
        return <AnalyticsPage />;
      case 'ai-studio':
        return <AIStudioPage />;
      case 'admin':
        return <AdminPage />;
      case 'profile':
        return <ProfilePage />;
      default:
        return (
          <OverviewDashboard
            onOpenTicket={setSelectedTicketId}
            onNewTicket={() => setTicketModalOpen(true)}
            onNavigate={setActivePage}
          />
        );
    }
  };

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        badges={badges}
      />

      <div className="main-area">
        <Topbar
          onMenuClick={() => setSidebarOpen(true)}
          onOpenSearch={() => setCmdOpen(true)}
          onNewTicket={() => setTicketModalOpen(true)}
          onNavigate={setActivePage}
        />

        <main className="page-content">{renderPage()}</main>
      </div>

      <TicketModal
        open={ticketModalOpen}
        onClose={() => setTicketModalOpen(false)}
        onCreated={(t) => setSelectedTicketId(t.id)}
      />

      <TicketDrawer
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />

      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        onNavigate={setActivePage}
        onNewTicket={() => setTicketModalOpen(true)}
        onOpenTicket={setSelectedTicketId}
      />

      <ToastContainer />
    </div>
  );
}
