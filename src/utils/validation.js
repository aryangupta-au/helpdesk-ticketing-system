'use strict';
const { badRequest } = require('./errors');
function requireFields(body, fields) {
  const missing = fields.filter((f) => body[f] === undefined || body[f] === null || String(body[f]).trim() === '');
  if (missing.length) throw badRequest(`Missing required field(s): ${missing.join(', ')}`, { missing });
}
function assertEnum(value, allowed, field) {
  if (!allowed.includes(value)) throw badRequest(`Invalid ${field}: must be one of ${allowed.join(', ')}`);
}
function assertEmail(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || ''))) throw badRequest('Invalid email address');
}
function assertLength(value, field, min, max) {
  const len = String(value || '').trim().length;
  if (len < min || len > max) throw badRequest(`${field} must be between ${min} and ${max} characters`);
}
function parsePagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize, 10) || 20));
  return { page, pageSize };
}
function paginate(items, { page, pageSize }) {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return { data: items.slice(start, start + pageSize), pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) } };
}
module.exports = { requireFields, assertEnum, assertEmail, assertLength, parsePagination, paginate };
