'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { slaDueAt, slaStatus } = require('../src/services/slaService');
const { hashPassword, verifyPassword } = require('../src/utils/passwords');
const { sign, verify } = require('../src/utils/tokens');
const { startServer } = require('./helpers');

const base = { createdAt: '2026-12-23T00:00:00.000Z', priority: 'high', status: 'open', resolvedAt: null };

test('SLA due times follow the priority policy (critical 4h, high 8h, medium 24h, low 72h)', () => {
  assert.equal(slaDueAt(base.createdAt, 'critical'), '2026-12-23T04:00:00.000Z');
  assert.equal(slaDueAt(base.createdAt, 'high'), '2026-12-23T08:00:00.000Z');
  assert.equal(slaDueAt(base.createdAt, 'medium'), '2026-12-24T00:00:00.000Z');
  assert.equal(slaDueAt(base.createdAt, 'low'), '2026-12-26T00:00:00.000Z');
});

test('open ticket is on_track early, at_risk after 75% of window, breached after due', () => {
  const ticket = { ...base, slaDueAt: slaDueAt(base.createdAt, 'high') };
  assert.equal(slaStatus(ticket, new Date('2026-12-23T02:00:00Z')).state, 'on_track');
  assert.equal(slaStatus(ticket, new Date('2026-12-23T07:00:00Z')).state, 'at_risk');
  const breached = slaStatus(ticket, new Date('2026-12-23T09:30:00Z'));
  assert.equal(breached.state, 'breached');
  assert.equal(breached.remainingMinutes, -90);
});

test('resolved within SLA is met; resolved late is breached', () => {
  const onTime = { ...base, status: 'resolved', slaDueAt: slaDueAt(base.createdAt, 'high'), resolvedAt: '2026-12-23T05:00:00.000Z' };
  const late = { ...onTime, resolvedAt: '2026-12-23T20:00:00.000Z' };
  assert.equal(slaStatus(onTime).state, 'met');
  assert.equal(slaStatus(late).state, 'breached');
});

test('scrypt hashing verifies correct passwords and rejects wrong ones', () => {
  const hash = hashPassword('CorrectHorse123');
  assert.match(hash, /^scrypt\$[0-9a-f]+\$[0-9a-f]+$/);
  assert.equal(verifyPassword('CorrectHorse123', hash), true);
  assert.equal(verifyPassword('WrongHorse123', hash), false);
  assert.notEqual(hashPassword('CorrectHorse123'), hash); // random salt each time
});

test('signed tokens verify; tampered tokens are rejected', () => {
  const token = sign({ sub: 'usr_test', role: 'agent' });
  assert.equal(verify(token).sub, 'usr_test');
  const [h, b] = token.split('.');
  const forgedBody = Buffer.from(JSON.stringify({ sub: 'usr_test', role: 'admin', exp: 9999999999 })).toString('base64url');
  assert.equal(verify(`${h}.${forgedBody}.${token.split('.')[2]}`), null);
  assert.equal(verify(`${h}.${b}.invalidsignature`), null);
  assert.equal(verify('not-a-token'), null);
});

test('dashboard aggregates totals, SLA states and workload for staff', async (t) => {
  const { request, tokens } = await startServer(t);
  const { agent } = await tokens();
  const res = await request('GET', '/api/dashboard', { token: agent });
  assert.equal(res.status, 200);
  assert.equal(res.data.scope, 'all_tickets');
  assert.ok(res.data.totals.tickets >= 7);
  assert.ok(res.data.totals.open >= 4);
  assert.ok(res.data.agentWorkload.length >= 2);
  assert.equal(res.data.knowledgeBase.published, 2);
  const statusTotal = Object.values(res.data.byStatus).reduce((a, b) => a + b, 0);
  assert.equal(statusTotal, res.data.totals.tickets);
});

test('dashboard is scoped to own tickets for requesters', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester } = await tokens();
  const res = await request('GET', '/api/dashboard', { token: requester });
  assert.equal(res.data.scope, 'my_tickets');
  assert.deepEqual(res.data.agentWorkload, []);
  assert.ok(res.data.totals.tickets < 7);
});
