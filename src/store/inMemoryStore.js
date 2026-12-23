'use strict';
const { hashPassword } = require('../utils/passwords');
const config = require('../config');

/**
 * In-memory data store with labelled fictional seed data.
 * This is the deliberate swap point: services only touch this interface,
 * so a PostgreSQL repository (see db/schema.sql) can replace it without
 * changing controllers or routes. Data resets on restart.
 */
function hoursAgo(h) { return new Date(Date.now() - h * 3600 * 1000).toISOString(); }
function slaDue(createdAt, priority) {
  return new Date(new Date(createdAt).getTime() + config.slaHours[priority] * 3600 * 1000).toISOString();
}

function createStore() {
  const users = [
    { id: 'usr_admin', name: 'Priya Nair (fictional)', email: 'admin@helpdesk.example', role: 'admin', department: 'IT', active: true, passwordHash: hashPassword('AdminDemo123!'), createdAt: hoursAgo(24 * 30) },
    { id: 'usr_agent1', name: 'Jack Thompson (fictional)', email: 'agent@helpdesk.example', role: 'agent', department: 'IT Support', active: true, passwordHash: hashPassword('AgentDemo123!'), createdAt: hoursAgo(24 * 28) },
    { id: 'usr_agent2', name: 'Mei Chen (fictional)', email: 'agent2@helpdesk.example', role: 'agent', department: 'IT Support', active: true, passwordHash: hashPassword('AgentDemo123!'), createdAt: hoursAgo(24 * 20) },
    { id: 'usr_req1', name: 'Sarah Williams (fictional)', email: 'requester@helpdesk.example', role: 'requester', department: 'Finance', active: true, passwordHash: hashPassword('RequesterDemo123!'), createdAt: hoursAgo(24 * 14) },
    { id: 'usr_req2', name: 'Liam O\'Brien (fictional)', email: 'requester2@helpdesk.example', role: 'requester', department: 'Operations', active: true, passwordHash: hashPassword('RequesterDemo123!'), createdAt: hoursAgo(24 * 10) },
  ];
  const categories = [
    { id: 'cat_hardware', name: 'Hardware', description: 'Laptops, monitors, printers and peripherals', defaultPriority: 'medium' },
    { id: 'cat_software', name: 'Software', description: 'Applications, licences and updates', defaultPriority: 'medium' },
    { id: 'cat_network', name: 'Network', description: 'Wi-Fi, VPN and connectivity', defaultPriority: 'high' },
    { id: 'cat_account', name: 'Account & Access', description: 'Passwords, MFA and permissions', defaultPriority: 'high' },
    { id: 'cat_email', name: 'Email', description: 'Mailbox, calendar and distribution lists', defaultPriority: 'medium' },
  ];
  const seedTicket = (n, title, description, status, priority, categoryId, requesterId, assigneeId, createdH, resolvedH) => {
    const createdAt = hoursAgo(createdH);
    return {
      id: `tkt_seed${n}`, reference: `HD-${1000 + n}`, title, description, status, priority,
      categoryId, requesterId, assigneeId, createdAt, updatedAt: hoursAgo(Math.max(0, createdH - 2)),
      slaDueAt: slaDue(createdAt, priority),
      firstResponseAt: status === 'new' ? null : hoursAgo(Math.max(0, createdH - 1)),
      resolvedAt: resolvedH === null ? null : hoursAgo(resolvedH),
      closedAt: status === 'closed' ? hoursAgo(Math.max(0, (resolvedH || 1) - 1)) : null,
    };
  };
  const tickets = [
    seedTicket(1, 'Laptop will not power on', 'Fictional sample: laptop shows no lights after a flat battery.', 'in_progress', 'high', 'cat_hardware', 'usr_req1', 'usr_agent1', 5, null),
    seedTicket(2, 'VPN drops every 10 minutes', 'Fictional sample: remote VPN disconnects during video calls.', 'open', 'critical', 'cat_network', 'usr_req2', 'usr_agent2', 3, null),
    seedTicket(3, 'Password reset and MFA enrolment', 'Fictional sample: new starter needs account activation.', 'resolved', 'medium', 'cat_account', 'usr_req1', 'usr_agent1', 30, 26),
    seedTicket(4, 'Shared mailbox access for Finance', 'Fictional sample: request access to the accounts payable mailbox.', 'new', 'low', 'cat_email', 'usr_req1', null, 1, null),
    seedTicket(5, 'Printer on level 3 jamming', 'Fictional sample: paper jam on every second job.', 'waiting_on_requester', 'medium', 'cat_hardware', 'usr_req2', 'usr_agent1', 20, null),
    seedTicket(6, 'Office Wi-Fi dead zone near meeting rooms', 'Fictional sample: signal drops in rooms 3.1 to 3.3.', 'open', 'high', 'cat_network', 'usr_req2', null, 12, null),
    seedTicket(7, 'Spreadsheet application crashes on open', 'Fictional sample: crash after the latest update.', 'closed', 'medium', 'cat_software', 'usr_req1', 'usr_agent2', 96, 80),
  ];
  const comments = [
    { id: 'cmt_seed1', ticketId: 'tkt_seed1', authorId: 'usr_agent1', body: 'Fictional sample: tested with a spare charger; likely a battery fault. Ordering a replacement.', internal: false, createdAt: hoursAgo(4) },
    { id: 'cmt_seed2', ticketId: 'tkt_seed1', authorId: 'usr_agent1', body: 'Internal note (fictional): check warranty status before booking the repair.', internal: true, createdAt: hoursAgo(4) },
    { id: 'cmt_seed3', ticketId: 'tkt_seed2', authorId: 'usr_req2', body: 'Fictional sample: drops happen on home Wi-Fi and mobile hotspot.', internal: false, createdAt: hoursAgo(2) },
  ];
  const articles = [
    { id: 'art_seed1', slug: 'reset-your-password', title: 'How to reset your password', body: 'Fictional sample article. Use the self-service portal, verify with MFA, then choose a passphrase of at least 14 characters.', status: 'published', categoryId: 'cat_account', tags: ['password', 'mfa', 'account'], authorId: 'usr_agent1', createdAt: hoursAgo(24 * 9), updatedAt: hoursAgo(24 * 9) },
    { id: 'art_seed2', slug: 'connect-to-vpn', title: 'Connecting to the company VPN', body: 'Fictional sample article. Open the VPN client, sign in with MFA, and confirm the internal intranet loads before starting work.', status: 'published', categoryId: 'cat_network', tags: ['vpn', 'remote-work'], authorId: 'usr_agent2', createdAt: hoursAgo(24 * 7), updatedAt: hoursAgo(24 * 6) },
    { id: 'art_seed3', slug: 'printer-troubleshooting-draft', title: 'Printer troubleshooting (draft)', body: 'Fictional draft article: clear jams, check toner, restart the print spooler.', status: 'draft', categoryId: 'cat_hardware', tags: ['printer'], authorId: 'usr_agent1', createdAt: hoursAgo(24 * 2), updatedAt: hoursAgo(24 * 2) },
  ];
  const auditLog = tickets.map((t, i) => ({
    id: `aud_seed${i + 1}`, ticketId: t.id, actorId: t.requesterId, action: 'ticket.created',
    detail: `Ticket ${t.reference} created`, createdAt: t.createdAt,
  }));
  let referenceCounter = 1000 + tickets.length;
  return {
    users, categories, tickets, comments, articles, auditLog,
    nextReference: () => `HD-${++referenceCounter}`,
  };
}
module.exports = { createStore, slaDue };
