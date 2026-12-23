'use strict';
const { STATUSES, PRIORITIES, OPEN_STATUSES } = require('../models/constants');
const { slaStatus } = require('./slaService');
const { isStaff } = require('./ticketService');

function countBy(items, key, vocabulary) {
  const counts = Object.fromEntries(vocabulary.map((v) => [v, 0]));
  for (const item of items) if (item[key] in counts) counts[item[key]] += 1;
  return counts;
}
function createDashboardService(store) {
  return {
    summary(user) {
      const visible = isStaff(user) ? store.tickets : store.tickets.filter((t) => t.requesterId === user.id);
      const open = visible.filter((t) => OPEN_STATUSES.includes(t.status));
      const slaStates = visible.map((t) => slaStatus(t).state);
      const resolved = visible.filter((t) => t.resolvedAt);
      const avgResolutionHours = resolved.length
        ? Math.round((resolved.reduce((sum, t) => sum + (new Date(t.resolvedAt) - new Date(t.createdAt)), 0) / resolved.length / 3600000) * 10) / 10
        : null;
      const byCategory = store.categories.map((c) => ({
        categoryId: c.id, name: c.name,
        total: visible.filter((t) => t.categoryId === c.id).length,
        open: open.filter((t) => t.categoryId === c.id).length,
      }));
      const agentWorkload = isStaff(user)
        ? store.users.filter((u) => isStaff(u) && u.active).map((u) => ({
            userId: u.id, name: u.name, role: u.role,
            openAssigned: open.filter((t) => t.assigneeId === u.id).length,
            resolved: visible.filter((t) => t.assigneeId === u.id && t.resolvedAt).length,
          }))
        : [];
      return {
        generatedAt: new Date().toISOString(),
        scope: isStaff(user) ? 'all_tickets' : 'my_tickets',
        totals: {
          tickets: visible.length, open: open.length,
          unassigned: open.filter((t) => !t.assigneeId).length,
          resolved: visible.filter((t) => t.status === 'resolved').length,
          closed: visible.filter((t) => t.status === 'closed').length,
        },
        byStatus: countBy(visible, 'status', STATUSES),
        byPriority: countBy(visible, 'priority', PRIORITIES),
        byCategory,
        sla: {
          onTrack: slaStates.filter((s) => s === 'on_track').length,
          atRisk: slaStates.filter((s) => s === 'at_risk').length,
          breached: slaStates.filter((s) => s === 'breached').length,
          met: slaStates.filter((s) => s === 'met').length,
        },
        averageResolutionHours: avgResolutionHours,
        agentWorkload,
        knowledgeBase: {
          published: store.articles.filter((a) => a.status === 'published').length,
          drafts: isStaff(user) ? store.articles.filter((a) => a.status === 'draft').length : 0,
        },
      };
    },
  };
}
module.exports = { createDashboardService };
