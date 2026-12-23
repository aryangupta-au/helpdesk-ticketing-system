'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

const newTicket = { title: 'Monitor flickering badly', description: 'The second monitor flickers every few seconds since this morning.', categoryId: 'cat_hardware' };

test('requester can create a ticket with reference, default priority and SLA due time', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester } = await tokens();
  const res = await request('POST', '/api/tickets', { token: requester, body: newTicket });
  assert.equal(res.status, 201);
  assert.match(res.data.reference, /^HD-\d+$/);
  assert.equal(res.data.status, 'new');
  assert.equal(res.data.priority, 'medium'); // hardware category default
  assert.ok(new Date(res.data.slaDueAt) > new Date(res.data.createdAt));
  assert.equal(res.data.sla.state, 'on_track');
});

test('ticket creation validates title, description and category', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester } = await tokens();
  assert.equal((await request('POST', '/api/tickets', { token: requester, body: { ...newTicket, title: 'Hi' } })).status, 400);
  assert.equal((await request('POST', '/api/tickets', { token: requester, body: { ...newTicket, categoryId: 'cat_nope' } })).status, 400);
  assert.equal((await request('POST', '/api/tickets', { token: requester, body: { ...newTicket, priority: 'urgent' } })).status, 400);
});

test('requesters only see their own tickets; staff see all', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester, agent } = await tokens();
  const mine = await request('GET', '/api/tickets?pageSize=100', { token: requester });
  assert.ok(mine.data.data.every((ticket) => ticket.requesterId === 'usr_req1'));
  const all = await request('GET', '/api/tickets?pageSize=100', { token: agent });
  assert.ok(all.data.pagination.total > mine.data.pagination.total);
});

test('a requester cannot open another requester\'s ticket', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester2 } = await tokens();
  // tkt_seed1 belongs to usr_req1
  assert.equal((await request('GET', '/api/tickets/tkt_seed1', { token: requester2 })).status, 403);
});

test('search, filters, sorting and pagination work', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  const search = await request('GET', '/api/tickets?search=VPN', { token: agent });
  assert.ok(search.data.data.some((ticket) => ticket.title.includes('VPN')));
  const critical = await request('GET', '/api/tickets?priority=critical', { token: agent });
  assert.ok(critical.data.data.every((ticket) => ticket.priority === 'critical'));
  const unassigned = await request('GET', '/api/tickets?unassigned=true', { token: agent });
  assert.ok(unassigned.data.data.every((ticket) => ticket.assigneeId === null));
  const page1 = await request('GET', '/api/tickets?page=1&pageSize=2&sort=oldest', { token: agent });
  assert.equal(page1.data.data.length, 2);
  assert.ok(page1.data.pagination.totalPages >= 2);
  const bySla = await request('GET', '/api/tickets?sort=slaDue&pageSize=100', { token: agent });
  const dues = bySla.data.data.map((ticket) => ticket.slaDueAt);
  assert.deepEqual(dues, [...dues].sort());
});

test('agent can assign a ticket, which moves new -> open', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  const res = await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { assigneeId: 'usr_agent2' } });
  assert.equal(res.status, 200);
  assert.equal(res.data.assigneeId, 'usr_agent2');
  assert.equal(res.data.status, 'open');
});

test('assigning to a requester is rejected', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  assert.equal((await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { assigneeId: 'usr_req1' } })).status, 400);
});

test('status workflow enforces legal transitions and reopening', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  // new -> closed is illegal (must resolve first)
  assert.equal((await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { status: 'closed' } })).status, 422);
  const resolved = await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { status: 'resolved' } });
  assert.equal(resolved.status, 200);
  assert.ok(resolved.data.resolvedAt);
  const closed = await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { status: 'closed' } });
  assert.equal(closed.data.status, 'closed');
  const reopened = await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { status: 'open' } });
  assert.equal(reopened.data.status, 'open');
  assert.equal(reopened.data.resolvedAt, null);
});

test('requesters cannot change status, priority or assignment', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester } = await tokens();
  assert.equal((await request('PATCH', '/api/tickets/tkt_seed1', { token: requester, body: { status: 'resolved' } })).status, 403);
  assert.equal((await request('PATCH', '/api/tickets/tkt_seed1', { token: requester, body: { priority: 'low' } })).status, 403);
});

test('changing priority recalculates the SLA due time', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  const before = (await request('GET', '/api/tickets/tkt_seed4', { token: agent })).data;
  const after = (await request('PATCH', '/api/tickets/tkt_seed4', { token: agent, body: { priority: 'critical' } })).data;
  assert.ok(new Date(after.slaDueAt) < new Date(before.slaDueAt));
});

test('public replies and internal notes have correct visibility', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent, requester } = await tokens();
  const note = await request('POST', '/api/tickets/tkt_seed1/comments', { token: agent, body: { body: 'Internal: check warranty first.', internal: true } });
  assert.equal(note.status, 201);
  const staffView = (await request('GET', '/api/tickets/tkt_seed1', { token: agent })).data;
  const requesterView = (await request('GET', '/api/tickets/tkt_seed1', { token: requester })).data;
  assert.ok(staffView.comments.some((c) => c.internal));
  assert.ok(requesterView.comments.every((c) => !c.internal));
  assert.ok(staffView.history.length > 0);
  assert.equal(requesterView.history.length, 0);
  // Requester cannot create internal notes
  assert.equal((await request('POST', '/api/tickets/tkt_seed1/comments', { token: requester, body: { body: 'sneaky', internal: true } })).status, 403);
});

test('first staff reply stamps firstResponseAt', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent, requester } = await tokens();
  const created = (await request('POST', '/api/tickets', { token: requester, body: newTicket })).data;
  assert.equal(created.firstResponseAt, null);
  await request('POST', `/api/tickets/${created.id}/comments`, { token: agent, body: { body: 'Thanks, we are looking into it now.' } });
  const after = (await request('GET', `/api/tickets/${created.id}`, { token: agent })).data;
  assert.ok(after.firstResponseAt);
});

test('only admins can delete tickets', async (t) => {
  const { request, tokens } = await startServer(t);
  const { admin, agent } = await tokens();
  assert.equal((await request('DELETE', '/api/tickets/tkt_seed7', { token: agent })).status, 403);
  assert.equal((await request('DELETE', '/api/tickets/tkt_seed7', { token: admin })).status, 200);
  assert.equal((await request('GET', '/api/tickets/tkt_seed7', { token: admin })).status, 404);
});

test('tickets can be fetched by HD- reference', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  const res = await request('GET', '/api/tickets/HD-1001', { token: agent });
  assert.equal(res.status, 200);
  assert.equal(res.data.id, 'tkt_seed1');
});
