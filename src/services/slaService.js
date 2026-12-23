'use strict';
const config = require('../config');
const { OPEN_STATUSES } = require('../models/constants');
/** SLA calculations kept pure so they are trivially unit-testable. */
function slaDueAt(createdAt, priority) {
  return new Date(new Date(createdAt).getTime() + config.slaHours[priority] * 3600 * 1000).toISOString();
}
/**
 * @returns {{state:'met'|'breached'|'at_risk'|'on_track', remainingMinutes:number}}
 * Resolved/closed tickets are judged against resolvedAt; open tickets against now.
 */
function slaStatus(ticket, now = new Date()) {
  const due = new Date(ticket.slaDueAt).getTime();
  const created = new Date(ticket.createdAt).getTime();
  const finished = ticket.resolvedAt ? new Date(ticket.resolvedAt).getTime() : null;
  const reference = finished ?? now.getTime();
  const remainingMinutes = Math.round((due - reference) / 60000);
  if (!OPEN_STATUSES.includes(ticket.status)) {
    return { state: finished && finished <= due ? 'met' : 'breached', remainingMinutes };
  }
  if (now.getTime() > due) return { state: 'breached', remainingMinutes };
  const elapsedRatio = (now.getTime() - created) / Math.max(1, due - created);
  return { state: elapsedRatio >= config.slaAtRiskRatio ? 'at_risk' : 'on_track', remainingMinutes };
}
module.exports = { slaDueAt, slaStatus };
