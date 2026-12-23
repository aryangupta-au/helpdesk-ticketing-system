'use strict';
const { createApp } = require('../src/app');
/** Boots the real HTTP server on an ephemeral port for each test file. */
async function startServer(t) {
  const { server, store } = createApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(method, path, { token, body } = {}) {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data, headers: res.headers };
  }
  async function login(email, password) {
    const { status, data } = await request('POST', '/api/auth/login', { body: { email, password } });
    if (status !== 200) throw new Error(`login failed for ${email}: ${status}`);
    return data;
  }
  const tokens = async () => ({
    admin: (await login('admin@helpdesk.example', 'AdminDemo123!')).token,
    agent: (await login('agent@helpdesk.example', 'AgentDemo123!')).token,
    requester: (await login('requester@helpdesk.example', 'RequesterDemo123!')).token,
    requester2: (await login('requester2@helpdesk.example', 'RequesterDemo123!')).token,
  });
  return { base, store, request, login, tokens };
}
module.exports = { startServer };
