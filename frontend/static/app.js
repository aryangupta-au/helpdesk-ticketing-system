'use strict';
/* Runnable zero-build frontend served by the Node backend.
   The TypeScript sources in frontend/src mirror this UI for a Vite/React build. */
const app = document.getElementById('app');
const sessionEl = document.getElementById('session');
let token = localStorage.getItem('hd_token') || '';
let me = null;
let categories = [];
let agents = [];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const badge = (v) => `<span class="badge ${esc(v)}">${esc(String(v).replaceAll('_', ' '))}</span>`;
const fmtDate = (iso) => iso ? new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : '—';
const isStaff = () => me && (me.role === 'admin' || me.role === 'agent');

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || `Request failed (${res.status})`);
  return data;
}
function showError(err) { app.insertAdjacentHTML('afterbegin', `<div class="error">${esc(err.message)}</div>`); }

function renderSession() {
  sessionEl.innerHTML = me
    ? `<span>${esc(me.name)} · ${badge(me.role)}</span><button class="btn small secondary" id="logout">Sign out</button>`
    : '';
  const btn = document.getElementById('logout');
  if (btn) btn.onclick = () => { token = ''; me = null; localStorage.removeItem('hd_token'); renderLogin(); renderSession(); };
}

function renderLogin(mode = 'login') {
  app.innerHTML = `<div class="login-wrap"><div class="card">
    <h1>${mode === 'login' ? 'Sign in' : 'Create account'}</h1>
    <p class="sub">Demo accounts (fictional): admin@helpdesk.example / AdminDemo123! · agent@helpdesk.example / AgentDemo123! · requester@helpdesk.example / RequesterDemo123!</p>
    <form id="auth-form">
      ${mode === 'register' ? '<label>Full name</label><input name="name" required>' : ''}
      <label>Email</label><input name="email" type="email" required>
      <label>Password</label><input name="password" type="password" required minlength="10">
      <p><button class="btn" style="width:100%">${mode === 'login' ? 'Sign in' : 'Create requester account'}</button></p>
    </form>
    <button class="btn secondary small" id="toggle">${mode === 'login' ? 'Need an account? Register' : 'Already registered? Sign in'}</button>
  </div></div>`;
  document.getElementById('toggle').onclick = () => renderLogin(mode === 'login' ? 'register' : 'login');
  document.getElementById('auth-form').onsubmit = async (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target).entries());
    try {
      const data = await api(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: JSON.stringify(form) });
      token = data.token; me = data.user; localStorage.setItem('hd_token', token);
      renderSession(); await loadShell();
    } catch (err) { showError(err); }
  };
}

async function loadShell() {
  categories = (await api('/api/categories')).data;
  agents = isStaff() ? (await api('/api/users')).data.filter((u) => u.role !== 'requester') : [];
  renderDashboard();
}
function tabs(active) {
  return `<div class="tabs">${['dashboard', 'tickets', 'new', 'knowledge'].map((t) =>
    `<button class="tab ${t === active ? 'active' : ''}" data-tab="${t}">${{ dashboard: 'Dashboard', tickets: 'Tickets', new: 'New ticket', knowledge: 'Knowledge base' }[t]}</button>`).join('')}</div>`;
}
function bindTabs() {
  document.querySelectorAll('[data-tab]').forEach((b) => b.onclick = () => ({
    dashboard: renderDashboard, tickets: () => renderTickets(), new: renderNewTicket, knowledge: renderKnowledge,
  }[b.dataset.tab]()));
}

async function renderDashboard() {
  try {
    const d = await api('/api/dashboard');
    app.innerHTML = `${tabs('dashboard')}<h1>Dashboard</h1><p class="sub">${d.scope === 'all_tickets' ? 'All tickets across the helpdesk.' : 'Your tickets at a glance.'}</p>
    <div class="grid stats">
      <div class="card stat"><span>Open tickets</span><b>${d.totals.open}</b></div>
      <div class="card stat"><span>Unassigned</span><b>${d.totals.unassigned}</b></div>
      <div class="card stat"><span>SLA at risk</span><b>${d.sla.atRisk}</b></div>
      <div class="card stat"><span>SLA breached</span><b>${d.sla.breached}</b></div>
      <div class="card stat"><span>Avg resolution (hrs)</span><b>${d.averageResolutionHours ?? '—'}</b></div>
      <div class="card stat"><span>KB articles</span><b>${d.knowledgeBase.published}</b></div>
    </div>
    <div class="split">
      <div class="card"><h2>By status</h2><table>${Object.entries(d.byStatus).map(([k, v]) => `<tr><td>${badge(k)}</td><td><strong>${v}</strong></td></tr>`).join('')}</table></div>
      <div class="card"><h2>By category</h2><table>${d.byCategory.map((c) => `<tr><td>${esc(c.name)}</td><td>${c.open} open / ${c.total} total</td></tr>`).join('')}</table></div>
    </div>
    ${d.agentWorkload.length ? `<div class="card" style="margin-top:16px"><h2>Agent workload</h2><table><tr><th>Agent</th><th>Role</th><th>Open assigned</th><th>Resolved</th></tr>${d.agentWorkload.map((a) => `<tr><td>${esc(a.name)}</td><td>${badge(a.role)}</td><td>${a.openAssigned}</td><td>${a.resolved}</td></tr>`).join('')}</table></div>` : ''}`;
    bindTabs();
  } catch (err) { showError(err); }
}

async function renderTickets(filters = {}) {
  const params = new URLSearchParams({ pageSize: '50', ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) });
  try {
    const { data, pagination } = await api(`/api/tickets?${params}`);
    app.innerHTML = `${tabs('tickets')}<h1>Tickets</h1><p class="sub">${pagination.total} ticket(s) found.</p>
    <form id="filters" class="filters">
      <input name="search" placeholder="Search title, description or HD- reference" value="${esc(filters.search || '')}">
      <select name="status"><option value="">Any status</option>${['new', 'open', 'in_progress', 'waiting_on_requester', 'resolved', 'closed'].map((s) => `<option ${filters.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select name="priority"><option value="">Any priority</option>${['critical', 'high', 'medium', 'low'].map((s) => `<option ${filters.priority === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select name="sort"><option value="newest">Newest first</option><option value="slaDue" ${filters.sort === 'slaDue' ? 'selected' : ''}>SLA due soonest</option><option value="priority" ${filters.sort === 'priority' ? 'selected' : ''}>Priority</option></select>
      <button class="btn">Filter</button>
    </form>
    <div class="card"><table><tr><th>Ref</th><th>Title</th><th>Status</th><th>Priority</th><th>SLA</th><th>Assignee</th><th>Created</th></tr>
    ${data.map((t) => `<tr class="clickable" data-id="${t.id}"><td>${esc(t.reference)}</td><td><strong>${esc(t.title)}</strong><br><small>${esc(t.categoryName || '')} · ${esc(t.requesterName || '')}</small></td><td>${badge(t.status)}</td><td>${badge(t.priority)}</td><td>${badge(t.sla.state)}<br><small>due ${fmtDate(t.slaDueAt)}</small></td><td>${esc(t.assigneeName || 'Unassigned')}</td><td>${fmtDate(t.createdAt)}</td></tr>`).join('') || '<tr><td colspan="7">No tickets match.</td></tr>'}
    </table></div>`;
    bindTabs();
    document.getElementById('filters').onsubmit = (e) => { e.preventDefault(); renderTickets(Object.fromEntries(new FormData(e.target).entries())); };
    document.querySelectorAll('tr[data-id]').forEach((row) => row.onclick = () => renderTicketDetail(row.dataset.id));
  } catch (err) { showError(err); }
}

async function renderTicketDetail(id) {
  try {
    const t = await api(`/api/tickets/${id}`);
    app.innerHTML = `${tabs('tickets')}<button class="btn secondary small" id="back">← All tickets</button>
    <div class="card" style="margin-top:14px"><h1>${esc(t.reference)} · ${esc(t.title)}</h1>
    <p class="sub">${badge(t.status)} ${badge(t.priority)} ${badge(t.sla.state)} · ${esc(t.categoryName || '')} · requested by ${esc(t.requesterName || '')} · assigned to ${esc(t.assigneeName || 'nobody yet')} · SLA due ${fmtDate(t.slaDueAt)}</p>
    <p>${esc(t.description)}</p>
    ${isStaff() ? `<div class="split">
      <div><label>Status</label><select id="status">${['new', 'open', 'in_progress', 'waiting_on_requester', 'resolved', 'closed'].map((s) => `<option ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div><label>Priority</label><select id="priority">${['critical', 'high', 'medium', 'low'].map((s) => `<option ${t.priority === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
      <div><label>Assignee</label><select id="assignee"><option value="">Unassigned</option>${agents.map((a) => `<option value="${a.id}" ${t.assigneeId === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</select></div>
      <div style="align-self:end"><button class="btn" id="save">Save changes</button></div>
    </div>` : ''}
    <h2 style="margin-top:24px">Conversation</h2>
    ${t.comments.map((c) => `<div class="comment ${c.internal ? 'internal' : ''}"><strong>${esc(c.authorName || '')}</strong> ${c.internal ? badge('at_risk') + ' internal note' : ''}<br>${esc(c.body)}<br><small>${fmtDate(c.createdAt)}</small></div>`).join('') || '<p class="sub">No replies yet.</p>'}
    <form id="comment-form"><label>Add a reply</label><textarea name="body" required></textarea>
    ${isStaff() ? '<label><input type="checkbox" name="internal" style="width:auto"> Internal note (staff only)</label>' : ''}
    <p><button class="btn">Post reply</button></p></form>
    ${t.history?.length ? `<h2 style="margin-top:24px">Audit history</h2><table>${t.history.map((h) => `<tr><td>${fmtDate(h.createdAt)}</td><td>${esc(h.action)}</td><td>${esc(h.detail)}</td></tr>`).join('')}</table>` : ''}
    </div>`;
    bindTabs();
    document.getElementById('back').onclick = () => renderTickets();
    const save = document.getElementById('save');
    if (save) save.onclick = async () => {
      try {
        await api(`/api/tickets/${id}`, { method: 'PATCH', body: JSON.stringify({
          status: document.getElementById('status').value,
          priority: document.getElementById('priority').value,
          assigneeId: document.getElementById('assignee').value || null,
        }) });
        renderTicketDetail(id);
      } catch (err) { showError(err); }
    };
    document.getElementById('comment-form').onsubmit = async (e) => {
      e.preventDefault();
      const form = new FormData(e.target);
      try {
        await api(`/api/tickets/${id}/comments`, { method: 'POST', body: JSON.stringify({ body: form.get('body'), internal: form.get('internal') === 'on' }) });
        renderTicketDetail(id);
      } catch (err) { showError(err); }
    };
  } catch (err) { showError(err); }
}

function renderNewTicket() {
  app.innerHTML = `${tabs('new')}<h1>New ticket</h1><p class="sub">Describe the issue and the support team will pick it up.</p>
  <div class="card"><form id="new-form">
    <label>Title</label><input name="title" required minlength="5" maxlength="140">
    <label>Category</label><select name="categoryId">${categories.map((c) => `<option value="${c.id}">${esc(c.name)} — ${esc(c.description)}</option>`).join('')}</select>
    <label>Priority</label><select name="priority"><option value="">Category default</option><option>critical</option><option>high</option><option>medium</option><option>low</option></select>
    <label>Description</label><textarea name="description" required minlength="10"></textarea>
    <p><button class="btn">Submit ticket</button></p>
  </form></div>`;
  bindTabs();
  document.getElementById('new-form').onsubmit = async (e) => {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.target).entries());
    if (!form.priority) delete form.priority;
    try { const t = await api('/api/tickets', { method: 'POST', body: JSON.stringify(form) }); renderTicketDetail(t.id); }
    catch (err) { showError(err); }
  };
}

async function renderKnowledge() {
  try {
    const { data } = await api('/api/articles?pageSize=50');
    app.innerHTML = `${tabs('knowledge')}<h1>Knowledge base</h1><p class="sub">Self-help guides from the support team.</p>
    <div class="grid">${data.map((a) => `<article class="card"><h2>${esc(a.title)} ${a.status === 'draft' ? badge('at_risk') : ''}</h2><p>${esc(a.body)}</p><small>${a.tags.map((t) => `#${esc(t)}`).join(' ')}</small></article>`).join('') || '<div class="card">No articles yet.</div>'}</div>`;
    bindTabs();
  } catch (err) { showError(err); }
}

(async function boot() {
  if (token) {
    try { me = (await api('/api/auth/me')).user; renderSession(); await loadShell(); return; }
    catch { token = ''; localStorage.removeItem('hd_token'); }
  }
  renderLogin();
})();
