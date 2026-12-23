'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const config = require('./config');
const { createStore } = require('./store/inMemoryStore');
const { createAuthService } = require('./services/authService');
const { createTicketService } = require('./services/ticketService');
const { createArticleService } = require('./services/articleService');
const { createDashboardService } = require('./services/dashboardService');
const { createCatalogService } = require('./services/catalogService');
const { createControllers } = require('./controllers/controllers');
const { createRoutes, matchRoute } = require('./routes/router');
const { sendJson, securityHeaders, readJsonBody, authenticate, createRateLimiter } = require('./middleware/http');
const { HttpError } = require('./utils/errors');

const STATIC_DIR = path.join(__dirname, '..', 'frontend', 'static');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

function serveStatic(req, res, pathname) {
  const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
  const filePath = path.join(STATIC_DIR, relative);
  // Prevent path traversal outside the static directory.
  if (!filePath.startsWith(STATIC_DIR)) return false;
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) return false;
  const ext = path.extname(filePath);
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(res);
  return true;
}

/** Builds the HTTP server. Exported for tests (real HTTP on an ephemeral port). */
function createApp(store = createStore()) {
  const services = {
    auth: createAuthService(store),
    tickets: createTicketService(store),
    articles: createArticleService(store),
    dashboard: createDashboardService(store),
    catalog: createCatalogService(store),
  };
  const routes = createRoutes(createControllers(services));
  const loginLimiter = createRateLimiter(config.loginRateLimit);

  const server = http.createServer(async (req, res) => {
    securityHeaders(res);
    const url = new URL(req.url, 'http://localhost');
    const pathname = url.pathname;
    try {
      if (!pathname.startsWith('/api/')) {
        if (req.method === 'GET' && serveStatic(req, res, pathname)) return;
        return sendJson(res, 404, { error: { code: 'not_found', message: 'Page not found' } });
      }
      const match = matchRoute(routes, req.method, pathname);
      if (!match) return sendJson(res, 404, { error: { code: 'not_found', message: `No route for ${req.method} ${pathname}` } });
      const body = ['POST', 'PATCH', 'PUT'].includes(req.method) ? await readJsonBody(req) : {};
      if (match.route.rateLimitLogin) loginLimiter(`${req.socket.remoteAddress}:${String(body.email || '').toLowerCase()}`);
      const user = match.route.auth === false ? null : authenticate(req, store);
      const query = Object.fromEntries(url.searchParams.entries());
      const { status, body: responseBody } = match.route.handler({ user, body, query, params: match.params });
      return sendJson(res, status, responseBody);
    } catch (error) {
      if (error instanceof HttpError) {
        return sendJson(res, error.status, { error: { code: error.code, message: error.message, details: error.details } });
      }
      console.error('Unhandled error:', error);
      return sendJson(res, 500, { error: { code: 'internal_error', message: 'Something went wrong on the server' } });
    }
  });
  return { server, store, services };
}
module.exports = { createApp };
