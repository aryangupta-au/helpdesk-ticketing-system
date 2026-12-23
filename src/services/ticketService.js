'use strict';
const { newId, nowIso } = require('../utils/ids');
const { requireFields, assertEnum, assertLength, paginate } = require('../utils/validation');
const { badRequest, forbidden, notFound, unprocessable } = require('../utils/errors');
const { PRIORITIES, STATUSES, STATUS_TRANSITIONS } = require('../models/constants');
const { slaDueAt, slaStatus } = require('./slaService');

const isStaff = (user) => user.role === 'admin' || user.role === 'agent';

function createTicketService(store) {
  const audit = (ticketId, actorId, action, detail) =>
    store.auditLog.push({ id: newId('aud'), ticketId, actorId, action, detail, createdAt: nowIso() });

  function decorate(ticket) {
    const category = store.categories.find((c) => c.id === ticket.categoryId);
    const requester = store.users.find((u) => u.id === ticket.requesterId);
    const assignee = store.users.find((u) => u.id === ticket.assigneeId);
    return {
      ...ticket,
      categoryName: category ? category.name : null,
      requesterName: requester ? requester.name : null,
      assigneeName: assignee ? assignee.name : null,
      commentCount: store.comments.filter((c) => c.ticketId === ticket.id).length,
      sla: slaStatus(ticket),
    };
  }
  function getVisible(user, id) {
    const ticket = store.tickets.find((t) => t.id === id || t.reference === id);
    if (!ticket) throw notFound('Ticket not found');
    if (!isStaff(user) && ticket.requesterId !== user.id) throw forbidden('You can only view your own tickets');
    return ticket;
  }
  function assertCategory(categoryId) {
    if (!store.categories.some((c) => c.id === categoryId)) throw badRequest('Unknown categoryId');
  }
  function assertAssignee(assigneeId) {
    if (assigneeId === null || assigneeId === undefined) return;
    const target = store.users.find((u) => u.id === assigneeId);
    if (!target || !isStaff(target) || !target.active) throw badRequest('Assignee must be an active agent or admin');
  }

  return {
    isStaff, decorate, getVisible,
    create(user, body) {
      requireFields(body, ['title', 'description', 'categoryId']);
      assertLength(body.title, 'Title', 5, 140); assertLength(body.description, 'Description', 10, 5000);
      assertCategory(body.categoryId);
      const category = store.categories.find((c) => c.id === body.categoryId);
      const priority = body.priority || category.defaultPriority || 'medium';
      assertEnum(priority, PRIORITIES, 'priority');
      const createdAt = nowIso();
      const ticket = {
        id: newId('tkt'), reference: store.nextReference(),
        title: String(body.title).trim(), description: String(body.description).trim(),
        status: 'new', priority, categoryId: body.categoryId,
        requesterId: user.id, assigneeId: null,
        createdAt, updatedAt: createdAt, slaDueAt: slaDueAt(createdAt, priority),
        firstResponseAt: null, resolvedAt: null, closedAt: null,
      };
      store.tickets.push(ticket);
      audit(ticket.id, user.id, 'ticket.created', `Ticket ${ticket.reference} created with ${priority} priority`);
      return decorate(ticket);
    },
    list(user, query, pagination) {
      let items = store.tickets.slice();
      if (!isStaff(user)) items = items.filter((t) => t.requesterId === user.id);
      if (query.status) { assertEnum(query.status, STATUSES, 'status'); items = items.filter((t) => t.status === query.status); }
      if (query.priority) { assertEnum(query.priority, PRIORITIES, 'priority'); items = items.filter((t) => t.priority === query.priority); }
      if (query.categoryId) items = items.filter((t) => t.categoryId === query.categoryId);
      if (query.assigneeId) items = items.filter((t) => t.assigneeId === query.assigneeId);
      if (query.unassigned === 'true') items = items.filter((t) => !t.assigneeId);
      if (query.sla) items = items.filter((t) => slaStatus(t).state === query.sla);
      if (query.search) {
        const q = String(query.search).toLowerCase();
        items = items.filter((t) => [t.title, t.description, t.reference].join(' ').toLowerCase().includes(q));
      }
      const sorters = {
        newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
        oldest: (a, b) => a.createdAt.localeCompare(b.createdAt),
        slaDue: (a, b) => a.slaDueAt.localeCompare(b.slaDueAt),
        priority: (a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority),
      };
      items.sort(sorters[query.sort] || sorters.newest);
      const page = paginate(items, pagination);
      return { ...page, data: page.data.map(decorate) };
    },
    get(user, id) {
      const ticket = getVisible(user, id);
      const comments = store.comments
        .filter((c) => c.ticketId === ticket.id && (isStaff(user) || !c.internal))
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .map((c) => ({ ...c, authorName: (store.users.find((u) => u.id === c.authorId) || {}).name || null }));
      const history = isStaff(user)
        ? store.auditLog.filter((a) => a.ticketId === ticket.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        : [];
      return { ...decorate(ticket), comments, history };
    },
    update(user, id, body) {
      const ticket = getVisible(user, id);
      const staff = isStaff(user);
      if (!staff && (body.status || body.priority || body.assigneeId !== undefined)) {
        throw forbidden('Only support staff can change status, priority or assignment');
      }
      if (body.title !== undefined || body.description !== undefined) {
        if (!staff && ticket.requesterId !== user.id) throw forbidden();
        if (body.title !== undefined) { assertLength(body.title, 'Title', 5, 140); ticket.title = String(body.title).trim(); }
        if (body.description !== undefined) { assertLength(body.description, 'Description', 10, 5000); ticket.description = String(body.description).trim(); }
      }
      if (body.categoryId !== undefined) { assertCategory(body.categoryId); ticket.categoryId = body.categoryId; }
      if (body.priority !== undefined) {
        assertEnum(body.priority, PRIORITIES, 'priority');
        if (body.priority !== ticket.priority) {
          ticket.priority = body.priority;
          ticket.slaDueAt = slaDueAt(ticket.createdAt, ticket.priority);
          audit(ticket.id, user.id, 'ticket.priority_changed', `Priority set to ${body.priority}; SLA due ${ticket.slaDueAt}`);
        }
      }
      if (body.assigneeId !== undefined) {
        assertAssignee(body.assigneeId);
        ticket.assigneeId = body.assigneeId;
        if (body.assigneeId && ticket.status === 'new') ticket.status = 'open';
        audit(ticket.id, user.id, 'ticket.assigned', body.assigneeId ? `Assigned to ${body.assigneeId}` : 'Unassigned');
      }
      if (body.status !== undefined && body.status !== ticket.status) {
        assertEnum(body.status, STATUSES, 'status');
        const allowed = STATUS_TRANSITIONS[ticket.status] || [];
        if (!allowed.includes(body.status)) {
          throw unprocessable(`Cannot move a ticket from ${ticket.status} to ${body.status}`, { allowed });
        }
        const from = ticket.status;
        ticket.status = body.status;
        if (body.status === 'resolved') ticket.resolvedAt = nowIso();
        if (body.status === 'closed') ticket.closedAt = nowIso();
        if (body.status === 'open' && (from === 'resolved' || from === 'closed')) {
          ticket.resolvedAt = null; ticket.closedAt = null;
          audit(ticket.id, user.id, 'ticket.reopened', `Reopened from ${from}`);
        }
        audit(ticket.id, user.id, 'ticket.status_changed', `Status ${from} -> ${body.status}`);
      }
      ticket.updatedAt = nowIso();
      return decorate(ticket);
    },
    remove(user, id) {
      if (user.role !== 'admin') throw forbidden('Only admins can delete tickets');
      const index = store.tickets.findIndex((t) => t.id === id);
      if (index === -1) throw notFound('Ticket not found');
      const [removed] = store.tickets.splice(index, 1);
      store.comments = store.comments.filter((c) => c.ticketId !== id);
      audit(id, user.id, 'ticket.deleted', `Ticket ${removed.reference} deleted`);
      return { deleted: true, reference: removed.reference };
    },
    addComment(user, id, body) {
      const ticket = getVisible(user, id);
      requireFields(body, ['body']); assertLength(body.body, 'Comment', 1, 5000);
      const internal = Boolean(body.internal);
      if (internal && !isStaff(user)) throw forbidden('Only support staff can add internal notes');
      const comment = {
        id: newId('cmt'), ticketId: ticket.id, authorId: user.id,
        body: String(body.body).trim(), internal, createdAt: nowIso(),
      };
      store.comments.push(comment);
      if (isStaff(user) && !internal && !ticket.firstResponseAt) ticket.firstResponseAt = comment.createdAt;
      ticket.updatedAt = nowIso();
      audit(ticket.id, user.id, internal ? 'ticket.internal_note' : 'ticket.comment', internal ? 'Internal note added' : 'Public reply added');
      return { ...comment, authorName: user.name };
    },
  };
}
module.exports = { createTicketService, isStaff };
