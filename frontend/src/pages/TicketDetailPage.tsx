import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';
import { PriorityBadge, SlaBadge, StatusBadge } from '../components/Badges';
import type { Priority, TicketStatus, User } from '../types/domain';

interface Props { ticketId: string; me: User; onBack: () => void; }
const STATUSES: TicketStatus[] = ['new', 'open', 'in_progress', 'waiting_on_requester', 'resolved', 'closed'];
const PRIORITIES: Priority[] = ['critical', 'high', 'medium', 'low'];

export function TicketDetailPage({ ticketId, me, onBack }: Props) {
  const { data: ticket, loading, error, reload } = useAsync(() => api.ticket(ticketId), [ticketId]);
  const { data: users } = useAsync(() => (me.role === 'requester' ? Promise.resolve({ data: [] as User[] }) : api.users()), [me.role]);
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const isStaff = me.role !== 'requester';

  if (loading) return <p>Loading ticket…</p>;
  if (error || !ticket) return <div className="error">{error ?? 'Ticket not found'}</div>;

  const patch = async (input: Parameters<typeof api.updateTicket>[1]) => {
    try { await api.updateTicket(ticketId, input); reload(); }
    catch (err) { setActionError(err instanceof Error ? err.message : 'Update failed'); }
  };
  const submitReply = async (event: FormEvent) => {
    event.preventDefault();
    try { await api.addComment(ticketId, reply, internal); setReply(''); setInternal(false); reload(); }
    catch (err) { setActionError(err instanceof Error ? err.message : 'Could not post reply'); }
  };

  return (
    <section>
      <button className="btn secondary small" onClick={onBack}>← All tickets</button>
      <div className="card" style={{ marginTop: 14 }}>
        <h1>{ticket.reference} · {ticket.title}</h1>
        <p className="sub">
          <StatusBadge status={ticket.status} /> <PriorityBadge priority={ticket.priority} />{' '}
          <SlaBadge state={ticket.sla.state} remainingMinutes={ticket.sla.remainingMinutes} /> · {ticket.categoryName} ·
          requested by {ticket.requesterName} · assigned to {ticket.assigneeName ?? 'nobody yet'}
        </p>
        <p>{ticket.description}</p>
        {actionError && <div className="error">{actionError}</div>}
        {isStaff && (
          <div className="split">
            <div><label>Status</label>
              <select value={ticket.status} onChange={(e) => void patch({ status: e.target.value as TicketStatus })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select></div>
            <div><label>Priority</label>
              <select value={ticket.priority} onChange={(e) => void patch({ priority: e.target.value as Priority })}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select></div>
            <div><label>Assignee</label>
              <select value={ticket.assigneeId ?? ''} onChange={(e) => void patch({ assigneeId: e.target.value || null })}>
                <option value="">Unassigned</option>
                {(users?.data ?? []).filter((u) => u.role !== 'requester').map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select></div>
          </div>
        )}
        <h2 style={{ marginTop: 24 }}>Conversation</h2>
        {ticket.comments.map((comment) => (
          <div key={comment.id} className={`comment ${comment.internal ? 'internal' : ''}`}>
            <strong>{comment.authorName}</strong>{comment.internal ? ' · internal note' : ''}<br />
            {comment.body}<br /><small>{new Date(comment.createdAt).toLocaleString('en-AU')}</small>
          </div>
        ))}
        <form onSubmit={(e) => void submitReply(e)}>
          <label>Add a reply</label>
          <textarea value={reply} onChange={(e) => setReply(e.target.value)} required />
          {isStaff && <label><input type="checkbox" style={{ width: 'auto' }} checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal note (staff only)</label>}
          <p><button className="btn">Post reply</button></p>
        </form>
      </div>
    </section>
  );
}
