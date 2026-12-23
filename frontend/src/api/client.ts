import type { Article, Category, DashboardSummary, Paged, Ticket, TicketDetail, TicketFilters, User } from '../types/domain';

/** Typed API client. Token is kept in memory + localStorage for the demo. */
const TOKEN_KEY = 'hd_token';
let token: string | null = localStorage.getItem(TOKEN_KEY);

export function setToken(next: string | null): void {
  token = next;
  if (next) localStorage.setItem(TOKEN_KEY, next); else localStorage.removeItem(TOKEN_KEY);
}
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers },
  });
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data as { error?: { message?: string } }).error?.message ?? `Request failed (${response.status})`;
    throw new ApiError(response.status, message);
  }
  return data as T;
}
const post = <T>(path: string, body: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body) });
const patch = <T>(path: string, body: unknown) => request<T>(path, { method: 'PATCH', body: JSON.stringify(body) });

export const api = {
  login: (email: string, password: string) => post<{ user: User; token: string }>('/api/auth/login', { email, password }),
  register: (name: string, email: string, password: string) => post<{ user: User; token: string }>('/api/auth/register', { name, email, password }),
  me: () => request<{ user: User }>('/api/auth/me'),
  dashboard: () => request<DashboardSummary>('/api/dashboard'),
  categories: () => request<{ data: Category[] }>('/api/categories'),
  users: () => request<{ data: User[] }>('/api/users'),
  tickets: (filters: TicketFilters = {}) => {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
    return request<Paged<Ticket>>(`/api/tickets?${params.toString()}`);
  },
  ticket: (id: string) => request<TicketDetail>(`/api/tickets/${encodeURIComponent(id)}`),
  createTicket: (input: { title: string; description: string; categoryId: string; priority?: string }) => post<Ticket>('/api/tickets', input),
  updateTicket: (id: string, input: Partial<Pick<Ticket, 'status' | 'priority' | 'assigneeId' | 'title' | 'description'>>) => patch<Ticket>(`/api/tickets/${id}`, input),
  addComment: (id: string, body: string, internal = false) => post(`/api/tickets/${id}/comments`, { body, internal }),
  articles: (search = '') => request<Paged<Article>>(`/api/articles?pageSize=50${search ? `&search=${encodeURIComponent(search)}` : ''}`),
};
