'use strict';
const config = require('./config');
const { createApp } = require('./app');
const { server } = createApp();
server.listen(config.port, config.host, () => {
  console.log(`Helpdesk Ticketing System listening on http://${config.host}:${config.port}`);
  console.log('Demo logins (fictional seed data): admin@helpdesk.example / AdminDemo123!');
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
