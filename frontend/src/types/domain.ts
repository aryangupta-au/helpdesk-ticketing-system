/** Domain types mirroring the API contract in openapi.yaml. */
export type Role = 'admin' | 'agent' | 'requester';
export type Priority = 'critical' | 'high' | 'medium' | 'low';
export type TicketStatus = 'new' | 'open' | 'in_progress' | 'waiting_on_requester' | 'resolved' | 'closed';
export type SlaState = 'on_track' | 'at_risk' | 'breached' | 'met';

export interface User { id: string; name: string; email: string; role: Role; department: string; active: boolean; createdAt: string; }
export interface Category { id: string; name: string; description: string; defaultPriority: Priority; ticketCount?: number; }
export interface Sla { state: SlaState; remainingMinutes: number; }
export interface Ticket {
  id: string; reference: string; title: string; description: string;
  status: TicketStatus; priority: Priority; categoryId: string;
  requesterId: string; assigneeId: string | null;
  categoryName: string | null; requesterName: string | null; assigneeName: string | null;
  commentCount: number; sla: Sla;
  createdAt: string; updatedAt: string; slaDueAt: string;
  firstResponseAt: string | null; resolvedAt: string | null; closedAt: string | null;
}
export interface TicketComment { id: string; ticketId: string; authorId: string; authorName: string | null; body: string; internal: boolean; createdAt: string; }
export interface AuditEntry { id: string; ticketId: string; actorId: string; action: string; detail: string; createdAt: string; }
export interface TicketDetail extends Ticket { comments: TicketComment[]; history: AuditEntry[]; }
export interface Article { id: string; slug: string; title: string; body: string; status: 'draft' | 'published'; categoryId: string | null; tags: string[]; authorId: string; createdAt: string; updatedAt: string; }
export interface Pagination { page: number; pageSize: number; total: number; totalPages: number; }
export interface Paged<T> { data: T[]; pagination: Pagination; }
export interface DashboardSummary {
  generatedAt: string; scope: 'all_tickets' | 'my_tickets';
  totals: { tickets: number; open: number; unassigned: number; resolved: number; closed: number };
  byStatus: Record<TicketStatus, number>; byPriority: Record<Priority, number>;
  byCategory: Array<{ categoryId: string; name: string; total: number; open: number }>;
  sla: { onTrack: number; atRisk: number; breached: number; met: number };
  averageResolutionHours: number | null;
  agentWorkload: Array<{ userId: string; name: string; role: Role; openAssigned: number; resolved: number }>;
  knowledgeBase: { published: number; drafts: number };
}
export interface TicketFilters { search?: string | undefined; status?: TicketStatus | undefined; priority?: Priority | undefined; categoryId?: string | undefined; assigneeId?: string | undefined; sla?: SlaState | undefined; sort?: 'newest' | 'oldest' | 'slaDue' | 'priority' | undefined; page?: number | undefined; pageSize?: number | undefined; }
