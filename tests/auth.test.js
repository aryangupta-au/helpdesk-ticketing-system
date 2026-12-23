'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { startServer } = require('./helpers');

test('health endpoint is public', async (t) => {
  const { request } = await startServer(t);
  const res = await request('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.data.status, 'ok');
});

test('seeded admin, agent and requester can sign in with correct roles', async (t) => {
  const { login } = await startServer(t);
  assert.equal((await login('admin@helpdesk.example', 'AdminDemo123!')).user.role, 'admin');
  assert.equal((await login('agent@helpdesk.example', 'AgentDemo123!')).user.role, 'agent');
  assert.equal((await login('requester@helpdesk.example', 'RequesterDemo123!')).user.role, 'requester');
});

test('wrong password and unknown email both return 401 without enumeration', async (t) => {
  const { request } = await startServer(t);
  const wrong = await request('POST', '/api/auth/login', { body: { email: 'agent@helpdesk.example', password: 'WrongPassword1' } });
  const unknown = await request('POST', '/api/auth/login', { body: { email: 'nobody@helpdesk.example', password: 'WrongPassword1' } });
  assert.equal(wrong.status, 401);
  assert.equal(unknown.status, 401);
  assert.equal(wrong.data.error.message, unknown.data.error.message);
});

test('password hashes are never exposed in API responses', async (t) => {
  const { login, request, tokens } = await startServer(t);
  const session = await login('admin@helpdesk.example', 'AdminDemo123!');
  assert.equal(session.user.passwordHash, undefined);
  const { admin } = await tokens();
  const users = await request('GET', '/api/users', { token: admin });
  assert.ok(users.data.data.every((u) => u.passwordHash === undefined));
});

test('registration creates a requester even if a role is supplied', async (t) => {
  const { request } = await startServer(t);
  const res = await request('POST', '/api/auth/register', {
    body: { name: 'New Person', email: 'new@helpdesk.example', password: 'LongPassword123', role: 'admin' },
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.user.role, 'requester');
  assert.ok(res.data.token);
});

test('duplicate email registration conflicts', async (t) => {
  const { request } = await startServer(t);
  const res = await request('POST', '/api/auth/register', {
    body: { name: 'Copy Cat', email: 'agent@helpdesk.example', password: 'LongPassword123' },
  });
  assert.equal(res.status, 409);
});

test('short passwords and invalid emails are rejected', async (t) => {
  const { request } = await startServer(t);
  assert.equal((await request('POST', '/api/auth/register', { body: { name: 'A B', email: 'not-an-email', password: 'LongPassword123' } })).status, 400);
  assert.equal((await request('POST', '/api/auth/register', { body: { name: 'A B', email: 'ab@helpdesk.example', password: 'short' } })).status, 400);
});

test('protected routes require a valid token', async (t) => {
  const { request } = await startServer(t);
  assert.equal((await request('GET', '/api/tickets')).status, 401);
  assert.equal((await request('GET', '/api/tickets', { token: 'garbage.token.here' })).status, 401);
});

test('me returns the signed-in user and change-password works', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester } = await tokens();
  const me = await request('GET', '/api/auth/me', { token: requester });
  assert.equal(me.data.user.email, 'requester@helpdesk.example');
  const bad = await request('POST', '/api/auth/change-password', { token: requester, body: { currentPassword: 'nope-nope-nope', newPassword: 'BrandNewPass123' } });
  assert.equal(bad.status, 400);
  const ok = await request('POST', '/api/auth/change-password', { token: requester, body: { currentPassword: 'RequesterDemo123!', newPassword: 'BrandNewPass123' } });
  assert.equal(ok.status, 200);
  const relogin = await request('POST', '/api/auth/login', { body: { email: 'requester@helpdesk.example', password: 'BrandNewPass123' } });
  assert.equal(relogin.status, 200);
});

test('requesters cannot view the user directory', async (t) => {
  const { request, tokens } = await startServer(t);
  const { requester, agent } = await tokens();
  assert.equal((await request('GET', '/api/users', { token: requester })).status, 403);
  assert.equal((await request('GET', '/api/users?role=agent', { token: agent })).status, 200);
});

test('admin can promote a user and deactivate accounts; agent cannot', async (t) => {
  const { request, tokens } = await startServer(t);
  const { admin, agent } = await tokens();
  const denied = await request('PATCH', '/api/users/usr_req1', { token: agent, body: { role: 'agent' } });
  assert.equal(denied.status, 403);
  const promoted = await request('PATCH', '/api/users/usr_req1', { token: admin, body: { role: 'agent' } });
  assert.equal(promoted.data.role, 'agent');
  const selfDeactivate = await request('PATCH', '/api/users/usr_admin', { token: admin, body: { active: false } });
  assert.equal(selfDeactivate.status, 400);
});
