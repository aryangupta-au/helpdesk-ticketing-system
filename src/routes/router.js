'use strict';
/** Route table. `auth: false` marks the only public API endpoints. */
function createRoutes(c) {
  return [
    { method: 'GET', pattern: '/api/health', auth: false, handler: c.health },
    { method: 'POST', pattern: '/api/auth/register', auth: false, handler: c.register },
    { method: 'POST', pattern: '/api/auth/login', auth: false, rateLimitLogin: true, handler: c.login },
    { method: 'GET', pattern: '/api/auth/me', handler: c.me },
    { method: 'POST', pattern: '/api/auth/change-password', handler: c.changePassword },

    { method: 'GET', pattern: '/api/tickets', handler: c.listTickets },
    { method: 'POST', pattern: '/api/tickets', handler: c.createTicket },
    { method: 'GET', pattern: '/api/tickets/:id', handler: c.getTicket },
    { method: 'PATCH', pattern: '/api/tickets/:id', handler: c.updateTicket },
    { method: 'DELETE', pattern: '/api/tickets/:id', handler: c.deleteTicket },
    { method: 'POST', pattern: '/api/tickets/:id/comments', handler: c.addComment },

    { method: 'GET', pattern: '/api/categories', handler: c.listCategories },
    { method: 'POST', pattern: '/api/categories', handler: c.createCategory },
    { method: 'DELETE', pattern: '/api/categories/:id', handler: c.deleteCategory },

    { method: 'GET', pattern: '/api/users', handler: c.listUsers },
    { method: 'PATCH', pattern: '/api/users/:id', handler: c.updateUser },

    { method: 'GET', pattern: '/api/articles', handler: c.listArticles },
    { method: 'POST', pattern: '/api/articles', handler: c.createArticle },
    { method: 'GET', pattern: '/api/articles/:id', handler: c.getArticle },
    { method: 'PATCH', pattern: '/api/articles/:id', handler: c.updateArticle },
    { method: 'DELETE', pattern: '/api/articles/:id', handler: c.deleteArticle },

    { method: 'GET', pattern: '/api/dashboard', handler: c.dashboard },
  ];
}
function matchRoute(routes, method, pathname) {
  for (const route of routes) {
    if (route.method !== method) continue;
    const patternParts = route.pattern.split('/').filter(Boolean);
    const pathParts = pathname.split('/').filter(Boolean);
    if (patternParts.length !== pathParts.length) continue;
    const params = {}; let matched = true;
    patternParts.forEach((part, i) => {
      if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(pathParts[i]);
      else if (part !== pathParts[i]) matched = false;
    });
    if (matched) return { route, params };
  }
  return null;
}
module.exports = { createRoutes, matchRoute };
