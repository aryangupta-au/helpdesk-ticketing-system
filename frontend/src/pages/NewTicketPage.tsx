import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';

interface Props { onCreated: (id: string) => void; }

export function NewTicketPage({ onCreated }: Props) {
  const { data: categories } = useAsync(() => api.categories());
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    try {
      const ticket = await api.createTicket({ title, description, categoryId: categoryId || (categories?.data[0]?.id ?? ''), ...(priority ? { priority } : {}) });
      onCreated(ticket.id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create ticket'); }
  };

  return (
    <section>
      <h1>New ticket</h1>
      <p className="sub">Describe the issue and the support team will pick it up.</p>
      <div className="card">
        {error && <div className="error">{error}</div>}
        <form onSubmit={(e) => void submit(e)}>
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={5} maxLength={140} />
          <label>Category</label>
          <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {(categories?.data ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} — {c.description}</option>)}
          </select>
          <label>Priority</label>
          <select value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="">Category default</option><option>critical</option><option>high</option><option>medium</option><option>low</option>
          </select>
          <label>Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} required minLength={10} />
          <p><button className="btn">Submit ticket</button></p>
        </form>
      </div>
    </section>
  );
}
