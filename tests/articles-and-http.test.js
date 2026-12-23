'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

test('requesters see published articles only; staff also see drafts', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester, agent } = await tokens();
  const publicList = await request('GET', '/api/articles', { token: requester });
  assert.ok(publicList.data.data.every((a) => a.status === 'published'));
  const staffList = await request('GET', '/api/articles', { token: agent });
  assert.ok(staffList.data.data.some((a) => a.status === 'draft'));
  assert.equal((await request('GET', '/api/articles/printer-troubleshooting-draft', { token: requester })).status, 404);
  assert.equal((await request('GET', '/api/articles/reset-your-password', { token: requester })).status, 200);
});

test('article search and tag filters work', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester } = await tokens();
  const byTag = await request('GET', '/api/articles?tag=vpn', { token: requester });
  assert.equal(byTag.data.data.length, 1);
  const bySearch = await request('GET', '/api/articles?search=password', { token: requester });
  assert.ok(bySearch.data.data.some((a) => a.slug === 'reset-your-password'));
});

test('staff can create and publish articles; requesters cannot write', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent, requester } = await tokens();
  const body = { title: 'Setting up two monitors', body: 'Fictional guide: connect via HDMI and USB-C, then arrange displays in settings.', tags: ['Hardware', 'Monitors'] };
  assert.equal((await request('POST', '/api/articles', { token: requester, body })).status, 403);
  const created = await request('POST', '/api/articles', { token: agent, body });
  assert.equal(created.status, 201);
  assert.equal(created.data.slug, 'setting-up-two-monitors');
  assert.deepEqual(created.data.tags, ['hardware', 'monitors']);
  assert.equal(created.data.status, 'draft');
  const published = await request('PATCH', `/api/articles/${created.data.id}`, { token: agent, body: { status: 'published' } });
  assert.equal(published.data.status, 'published');
});

test('categories list with counts; admin-only create and in-use delete guard', async (t) => {
  const { request, tokens } = await startServer(t);
  const { admin, agent } = await tokens();
  const list = await request('GET', '/api/categories', { token: agent });
  assert.ok(list.data.data.length >= 5);
  assert.ok(list.data.data.every((c) => typeof c.ticketCount === 'number'));
  assert.equal((await request('POST', '/api/categories', { token: agent, body: { name: 'Security' } })).status, 403);
  const created = await request('POST', '/api/categories', { token: admin, body: { name: 'Security', description: 'Incidents and phishing reports', defaultPriority: 'critical' } });
  assert.equal(created.status, 201);
  assert.equal((await request('DELETE', '/api/categories/cat_hardware', { token: admin })).status, 400); // in use
  assert.equal((await request('DELETE', `/api/categories/${created.data.id}`, { token: admin })).status, 200);
});

test('unknown API routes return a JSON 404 and security headers are set', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  const res = await request('GET', '/api/nope', { token: agent });
  assert.equal(res.status, 404);
  assert.equal(res.data.error.code, 'not_found');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

test('static frontend is served at / and path traversal is blocked', async (t) => {
  const { base } = await startServer(t);
  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(await home.text(), /Helpdesk Ticketing System/);
  const traversal = await fetch(`${base}/..%2f..%2fsrc%2fconfig.js`);
  assert.notEqual(traversal.status, 200);
});

test('invalid JSON bodies are rejected with 400', async (t) => {
  const { base, tokens } = await startServer(t);
  const { agent } = await tokens();
  const res = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${agent}` },
    body: '{not json',
  });
  assert.equal(res.status, 400);
});
