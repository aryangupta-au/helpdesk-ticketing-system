import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { StatCard } from '../components/StatCard';
import { StatusBadge } from '../components/Badges';
import type { TicketStatus } from '../types/domain';

export function DashboardPage() {
  const { data, loading, error } = useAsync(() => api.dashboard());
  if (loading) return <p>Loading dashboard…</p>;
  if (error || !data) return <div className="error">{error ?? 'No data'}</div>;
  return (
    <section>
      <h1>Dashboard</h1>
      <p className="sub">{data.scope === 'all_tickets' ? 'All tickets across the helpdesk.' : 'Your tickets at a glance.'}</p>
      <div className="grid stats">
        <StatCard label="Open tickets" value={data.totals.open} />
        <StatCard label="Unassigned" value={data.totals.unassigned} />
        <StatCard label="SLA at risk" value={data.sla.atRisk} />
        <StatCard label="SLA breached" value={data.sla.breached} />
        <StatCard label="Avg resolution (hrs)" value={data.averageResolutionHours ?? '—'} />
        <StatCard label="KB articles" value={data.knowledgeBase.published} />
      </div>
      <div className="split">
        <div className="card"><h2>By status</h2>
          <table><tbody>
            {(Object.entries(data.byStatus) as Array<[TicketStatus, number]>).map(([status, count]) => (
              <tr key={status}><td><StatusBadge status={status} /></td><td><strong>{count}</strong></td></tr>
            ))}
          </tbody></table>
        </div>
        <div className="card"><h2>By category</h2>
          <table><tbody>
            {data.byCategory.map((c) => <tr key={c.categoryId}><td>{c.name}</td><td>{c.open} open / {c.total} total</td></tr>)}
          </tbody></table>
        </div>
      </div>
      {data.agentWorkload.length > 0 && (
        <div className="card" style={{ marginTop: 16 }}><h2>Agent workload</h2>
          <table><thead><tr><th>Agent</th><th>Open assigned</th><th>Resolved</th></tr></thead>
            <tbody>{data.agentWorkload.map((a) => <tr key={a.userId}><td>{a.name}</td><td>{a.openAssigned}</td><td>{a.resolved}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </section>
  );
}
