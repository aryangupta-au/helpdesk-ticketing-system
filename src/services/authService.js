'use strict';
const { hashPassword, verifyPassword } = require('../utils/passwords');
const { sign } = require('../utils/tokens');
const { newId, nowIso } = require('../utils/ids');
const { requireFields, assertEmail, assertLength } = require('../utils/validation');
const { badRequest, conflict, unauthorized } = require('../utils/errors');

function publicUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}
function createAuthService(store) {
  return {
    register(body) {
      requireFields(body, ['name', 'email', 'password']);
      assertEmail(body.email); assertLength(body.name, 'Name', 2, 80); assertLength(body.password, 'Password', 10, 128);
      const email = String(body.email).trim().toLowerCase();
      if (store.users.some((u) => u.email === email)) throw conflict('An account with that email already exists');
      // Self-registration is always a requester; staff roles are granted by an admin.
      const user = {
        id: newId('usr'), name: String(body.name).trim(), email, role: 'requester',
        department: String(body.department || 'General').slice(0, 80), active: true,
        passwordHash: hashPassword(body.password), createdAt: nowIso(),
      };
      store.users.push(user);
      return { user: publicUser(user), token: sign({ sub: user.id, role: user.role }) };
    },
    login(body) {
      requireFields(body, ['email', 'password']);
      const email = String(body.email).trim().toLowerCase();
      const user = store.users.find((u) => u.email === email);
      // Same error for unknown email and wrong password (no account enumeration).
      if (!user || !user.active || !verifyPassword(body.password, user.passwordHash)) {
        throw unauthorized('Invalid email or password');
      }
      return { user: publicUser(user), token: sign({ sub: user.id, role: user.role }) };
    },
    changePassword(user, body) {
      requireFields(body, ['currentPassword', 'newPassword']);
      assertLength(body.newPassword, 'Password', 10, 128);
      if (!verifyPassword(body.currentPassword, user.passwordHash)) throw badRequest('Current password is incorrect');
      user.passwordHash = hashPassword(body.newPassword);
      return { changed: true };
    },
  };
}
module.exports = { createAuthService, publicUser };
