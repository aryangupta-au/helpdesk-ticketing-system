'use strict';
/** Central runtime configuration. Every value can be overridden by env vars. */
module.exports = {
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  // Demo default only. In production set a long random AUTH_SECRET.
  authSecret: process.env.AUTH_SECRET || 'demo-only-change-me-in-production',
  tokenTtlSeconds: Number(process.env.TOKEN_TTL_SECONDS || 8 * 60 * 60),
  bodyLimitBytes: Number(process.env.BODY_LIMIT_BYTES || 256 * 1024),
  loginRateLimit: { windowMs: 15 * 60 * 1000, maxAttempts: 20 },
  // Resolution SLA targets (hours) by priority — see docs/sla-policy.md.
  slaHours: { critical: 4, high: 8, medium: 24, low: 72 },
  // A ticket is "at risk" when this fraction of its SLA window has elapsed.
  slaAtRiskRatio: 0.75,
};
