'use strict';
/** Categories and user directory (assignment targets, admin role management). */
const { newId } = require('../utils/ids');
const { requireFields, assertEnum, assertLength } = require('../utils/validation');
const { badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { PRIORITIES, ROLES } = require('../models/constants');
const { publicUser } = require('./authService');
const { isStaff } = require('./ticketService');

function createCatalogService(store) {
  return {
    listCategories() {
      return store.categories.map((c) => ({
        ...c, ticketCount: store.tickets.filter((t) => t.categoryId === c.id).length,
      }));
    },
    createCategory(user, body) {
      if (user.role !== 'admin') throw forbidden('Only admins can create categories');
      requireFields(body, ['name']); assertLength(body.name, 'Name', 3, 60);
      const name = String(body.name).trim();
      if (store.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) throw conflict('Category already exists');
      const defaultPriority = body.defaultPriority || 'medium';
      assertEnum(defaultPriority, PRIORITIES, 'defaultPriority');
      const category = { id: newId('cat'), name, description: String(body.description || '').slice(0, 300), defaultPriority };
      store.categories.push(category);
      return category;
    },
    deleteCategory(user, id) {
      if (user.role !== 'admin') throw forbidden('Only admins can delete categories');
      if (store.tickets.some((t) => t.categoryId === id)) throw badRequest('Category is in use by existing tickets');
      const index = store.categories.findIndex((c) => c.id === id);
      if (index === -1) throw notFound('Category not found');
      store.categories.splice(index, 1);
      return { deleted: true };
    },
    listUsers(user, query) {
      if (!isStaff(user)) throw forbidden('Only support staff can view the user directory');
      let users = store.users;
      if (query.role) { assertEnum(query.role, ROLES, 'role'); users = users.filter((u) => u.role === query.role); }
      return users.map(publicUser);
    },
    updateUser(user, id, body) {
      if (user.role !== 'admin') throw forbidden('Only admins can change roles');
      const target = store.users.find((u) => u.id === id);
      if (!target) throw notFound('User not found');
      if (body.role !== undefined) { assertEnum(body.role, ROLES, 'role'); target.role = body.role; }
      if (body.active !== undefined) {
        if (target.id === user.id && body.active === false) throw badRequest('You cannot deactivate your own account');
        target.active = Boolean(body.active);
      }
      return publicUser(target);
    },
  };
}
module.exports = { createCatalogService };
