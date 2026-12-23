import { useEffect, useState } from 'react';
import { api, setToken } from './api/client';
import type { User } from './types/domain';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TicketsPage } from './pages/TicketsPage';
import { TicketDetailPage } from './pages/TicketDetailPage';
import { NewTicketPage } from './pages/NewTicketPage';
import { KnowledgeBasePage } from './pages/KnowledgeBasePage';

type View = 'dashboard' | 'tickets' | 'new' | 'knowledge' | 'detail';
const TABS: Array<{ id: View; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'new', label: 'New ticket' },
  { id: 'knowledge', label: 'Knowledge base' },
];

export default function App() {
  const [me, setMe] = useState<User | null>(null);
  const [view, setView] = useState<View>('dashboard');
  const [selectedTicket, setSelectedTicket] = useState<string | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    api.me().then(({ user }) => setMe(user)).catch(() => setToken(null)).finally(() => setBooting(false));
  }, []);

  if (booting) return <main className="layout"><p>Loading…</p></main>;
  if (!me) return <main className="layout"><LoginPage onSignedIn={setMe} /></main>;

  const openTicket = (id: string) => { setSelectedTicket(id); setView('detail'); };
  return (
    <>
      <header className="topbar">
        <div className="brand"><span className="logo">HD</span><div><strong>Helpdesk</strong><small>IT support ticketing</small></div></div>
        <div className="session">
          <span>{me.name} · {me.role}</span>
          <button className="btn small secondary" onClick={() => { setToken(null); setMe(null); }}>Sign out</button>
        </div>
      </header>
      <main className="layout">
        <div className="tabs">
          {TABS.map((tab) => (
            <button key={tab.id} className={`tab ${view === tab.id || (view === 'detail' && tab.id === 'tickets') ? 'active' : ''}`} onClick={() => setView(tab.id)}>
              {tab.label}
            </button>
          ))}
        </div>
        {view === 'dashboard' && <DashboardPage />}
        {view === 'tickets' && <TicketsPage onSelect={openTicket} />}
        {view === 'new' && <NewTicketPage onCreated={openTicket} />}
        {view === 'knowledge' && <KnowledgeBasePage />}
        {view === 'detail' && selectedTicket && <TicketDetailPage ticketId={selectedTicket} me={me} onBack={() => setView('tickets')} />}
      </main>
      <footer className="footer">Portfolio project by Aryan Gupta · All seed data is fictional</footer>
    </>
  );
}
