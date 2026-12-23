'use strict';
const config = require('../config');
const { verify } = require('../utils/tokens');
const { HttpError, badRequest, unauthorized } = require('../utils/errors');

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}
function securityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:");
  res.setHeader('Cache-Control', 'no-store');
}
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > config.bodyLimitBytes) { reject(new HttpError(413, 'payload_too_large', 'Request body is too large')); req.destroy(); }
      else chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(badRequest('Request body must be valid JSON')); }
    });
    req.on('error', reject);
  });
}
/** Resolves the bearer token to a live user record, or throws 401. */
function authenticate(req, store) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  const payload = token ? verify(token) : null;
  if (!payload) throw unauthorized('Missing or invalid bearer token');
  const user = store.users.find((u) => u.id === payload.sub);
  if (!user || !user.active) throw unauthorized('Account is no longer active');
  return user;
}
/** Simple in-memory login rate limiter keyed by IP + email. */
function createRateLimiter({ windowMs, maxAttempts }) {
  const attempts = new Map();
  return (key) => {
    const now = Date.now();
    const recent = (attempts.get(key) || []).filter((t) => now - t < windowMs);
    recent.push(now); attempts.set(key, recent);
    if (recent.length > maxAttempts) throw new HttpError(429, 'rate_limited', 'Too many attempts; please wait and try again');
  };
}
module.exports = { sendJson, securityHeaders, readJsonBody, authenticate, createRateLimiter };
