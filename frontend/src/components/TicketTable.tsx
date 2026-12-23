import type { Ticket } from '../types/domain';
import { PriorityBadge, SlaBadge, StatusBadge } from './Badges';

interface Props { tickets: Ticket[]; onSelect: (id: string) => void; }

export function TicketTable({ tickets, onSelect }: Props) {
  if (!tickets.length) return <div className="card">No tickets match the current filters.</div>;
  return (
    <div className="card">
      <table>
        <thead><tr><th>Ref</th><th>Title</th><th>Status</th><th>Priority</th><th>SLA</th><th>Assignee</th></tr></thead>
        <tbody>
          {tickets.map((ticket) => (
            <tr key={ticket.id} className="clickable" onClick={() => onSelect(ticket.id)}>
              <td>{ticket.reference}</td>
              <td><strong>{ticket.title}</strong><br /><small>{ticket.categoryName ?? ''} · {ticket.requesterName ?? ''}</small></td>
              <td><StatusBadge status={ticket.status} /></td>
              <td><PriorityBadge priority={ticket.priority} /></td>
              <td><SlaBadge state={ticket.sla.state} remainingMinutes={ticket.sla.remainingMinutes} /></td>
              <td>{ticket.assigneeName ?? 'Unassigned'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
