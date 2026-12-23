import { useState } from 'react';
import { api } from '../api/client';
import { useAsync } from '../hooks/useAsync';

export function KnowledgeBasePage() {
  const [search, setSearch] = useState('');
  const { data, loading, error } = useAsync(() => api.articles(search), [search]);
  return (
    <section>
      <h1>Knowledge base</h1>
      <p className="sub">Self-help guides from the support team.</p>
      <input placeholder="Search articles, e.g. password or VPN" value={search} onChange={(e) => setSearch(e.target.value)} style={{ marginBottom: 16 }} />
      {error && <div className="error">{error}</div>}
      {loading ? <p>Loading articles…</p> : (
        <div className="grid">
          {(data?.data ?? []).map((article) => (
            <article className="card" key={article.id}>
              <h2>{article.title}{article.status === 'draft' ? ' (draft)' : ''}</h2>
              <p>{article.body}</p>
              <small>{article.tags.map((tag) => `#${tag}`).join(' ')}</small>
            </article>
          ))}
          {data && data.data.length === 0 && <div className="card">No articles match your search.</div>}
        </div>
      )}
    </section>
  );
}
