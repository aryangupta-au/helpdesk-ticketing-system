import { useState } from 'react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { TicketTable } from '../components/TicketTable';
import type { Priority, TicketFilters, TicketStatus } from '../types/domain';

interface Props { onSelect: (id: string) => void; }

export function TicketsPage({ onSelect }: Props) {
  const [filters, setFilters] = useState<TicketFilters>({ pageSize: 50, sort: 'newest' });
  const { data, loading, error } = useAsync(() => api.tickets(filters), [JSON.stringify(filters)]);
  const set = (patch: Partial<TicketFilters>) => setFilters((f) => ({ ...f, ...patch }));
  return (
    <section>
      <h1>Tickets</h1>
      <p className="sub">{data ? `${data.pagination.total} ticket(s) found.` : 'Loading…'}</p>
      <div className="filters">
        <input placeholder="Search title, description or HD- reference" onChange={(e) => set({ search: e.target.value })} />
        <select onChange={(e) => set({ status: (e.target.value || undefined) as TicketStatus | undefined })}>
          <option value="">Any status</option>
          {(['new', 'open', 'in_progress', 'waiting_on_requester', 'resolved', 'closed'] as TicketStatus[]).map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select onChange={(e) => set({ priority: (e.target.value || undefined) as Priority | undefined })}>
          <option value="">Any priority</option>
          {(['critical', 'high', 'medium', 'low'] as Priority[]).map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select onChange={(e) => set({ sort: e.target.value as TicketFilters['sort'] })}>
          <option value="newest">Newest first</option>
          <option value="slaDue">SLA due soonest</option>
          <option value="priority">Priority</option>
        </select>
      </div>
      {error && <div className="error">{error}</div>}
      {loading ? <p>Loading tickets…</p> : <TicketTable tickets={data?.data ?? []} onSelect={onSelect} />}
    </section>
  );
}
