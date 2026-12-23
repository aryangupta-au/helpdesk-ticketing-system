'use strict';
/** Domain vocabularies shared by validation, services and the API contract. */
const ROLES = ['admin', 'agent', 'requester'];
const PRIORITIES = ['critical', 'high', 'medium', 'low'];
const STATUSES = ['new', 'open', 'in_progress', 'waiting_on_requester', 'resolved', 'closed'];
const OPEN_STATUSES = ['new', 'open', 'in_progress', 'waiting_on_requester'];
/**
 * Allowed ticket status transitions. Closing requires resolution first;
 * resolved/closed tickets can be reopened (back to open) if the issue returns.
 */
const STATUS_TRANSITIONS = {
  new: ['open', 'in_progress', 'resolved'],
  open: ['in_progress', 'waiting_on_requester', 'resolved'],
  in_progress: ['waiting_on_requester', 'resolved', 'open'],
  waiting_on_requester: ['in_progress', 'resolved'],
  resolved: ['closed', 'open'],
  closed: ['open'],
};
const ARTICLE_STATUSES = ['draft', 'published'];
module.exports = { ROLES, PRIORITIES, STATUSES, OPEN_STATUSES, STATUS_TRANSITIONS, ARTICLE_STATUSES };
