'use strict';
/** Thin controllers: parse input, call a service, shape the HTTP response. */
const { parsePagination } = require('../utils/validation');
const { publicUser } = require('../services/authService');

function createControllers(services) {
  const { auth, tickets, articles, dashboard, catalog } = services;
  return {
    health: () => ({ status: 200, body: { status: 'ok', service: 'helpdesk-ticketing-system', time: new Date().toISOString() } }),
    register: ({ body }) => ({ status: 201, body: auth.register(body) }),
    login: ({ body }) => ({ status: 200, body: auth.login(body) }),
    me: ({ user }) => ({ status: 200, body: { user: publicUser(user) } }),
    changePassword: ({ user, body }) => ({ status: 200, body: auth.changePassword(user, body) }),

    listTickets: ({ user, query }) => ({ status: 200, body: tickets.list(user, query, parsePagination(query)) }),
    createTicket: ({ user, body }) => ({ status: 201, body: tickets.create(user, body) }),
    getTicket: ({ user, params }) => ({ status: 200, body: tickets.get(user, params.id) }),
    updateTicket: ({ user, params, body }) => ({ status: 200, body: tickets.update(user, params.id, body) }),
    deleteTicket: ({ user, params }) => ({ status: 200, body: tickets.remove(user, params.id) }),
    addComment: ({ user, params, body }) => ({ status: 201, body: tickets.addComment(user, params.id, body) }),

    listCategories: () => ({ status: 200, body: { data: catalog.listCategories() } }),
    createCategory: ({ user, body }) => ({ status: 201, body: catalog.createCategory(user, body) }),
    deleteCategory: ({ user, params }) => ({ status: 200, body: catalog.deleteCategory(user, params.id) }),

    listUsers: ({ user, query }) => ({ status: 200, body: { data: catalog.listUsers(user, query) } }),
    updateUser: ({ user, params, body }) => ({ status: 200, body: catalog.updateUser(user, params.id, body) }),

    listArticles: ({ user, query }) => ({ status: 200, body: articles.list(user, query, parsePagination(query)) }),
    getArticle: ({ user, params }) => ({ status: 200, body: articles.get(user, params.id) }),
    createArticle: ({ user, body }) => ({ status: 201, body: articles.create(user, body) }),
    updateArticle: ({ user, params, body }) => ({ status: 200, body: articles.update(user, params.id, body) }),
    deleteArticle: ({ user, params }) => ({ status: 200, body: articles.remove(user, params.id) }),

    dashboard: ({ user }) => ({ status: 200, body: dashboard.summary(user) }),
  };
}
module.exports = { createControllers };
