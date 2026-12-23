import type { Priority, SlaState, TicketStatus } from '../types/domain';

const label = (value: string): string => value.replaceAll('_', ' ');
export function StatusBadge({ status }: { status: TicketStatus }) {
  return <span className={`badge ${status}`}>{label(status)}</span>;
}
export function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`badge ${priority}`}>{priority}</span>;
}
export function SlaBadge({ state, remainingMinutes }: { state: SlaState; remainingMinutes: number }) {
  const suffix = state === 'breached' ? ` (${Math.abs(remainingMinutes)}m over)` : ` (${remainingMinutes}m left)`;
  return <span className={`badge ${state}`}>{label(state)}{suffix}</span>;
}
