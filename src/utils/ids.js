'use strict';
const crypto = require('node:crypto');
const newId = (prefix) => `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
const nowIso = () => new Date().toISOString();
module.exports = { newId, nowIso };
