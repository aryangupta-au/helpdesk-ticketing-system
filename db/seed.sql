-- Fictional seed data for local development only.
-- Password hashes below are placeholders: generate real scrypt hashes with the
-- app (src/utils/passwords.js) before using this seed anywhere shared.
INSERT INTO categories (name, description, default_priority) VALUES
  ('Hardware', 'Laptops, monitors, printers and peripherals', 'medium'),
  ('Software', 'Applications, licences and updates', 'medium'),
  ('Network', 'Wi-Fi, VPN and connectivity', 'high'),
  ('Account & Access', 'Passwords, MFA and permissions', 'high'),
  ('Email', 'Mailbox, calendar and distribution lists', 'medium')
ON CONFLICT (name) DO NOTHING;

INSERT INTO users (name, email, password_hash, role, department) VALUES
  ('Priya Nair (fictional)', 'admin@helpdesk.example', 'scrypt$REPLACE_WITH_GENERATED_HASH', 'admin', 'IT'),
  ('Jack Thompson (fictional)', 'agent@helpdesk.example', 'scrypt$REPLACE_WITH_GENERATED_HASH', 'agent', 'IT Support'),
  ('Sarah Williams (fictional)', 'requester@helpdesk.example', 'scrypt$REPLACE_WITH_GENERATED_HASH', 'requester', 'Finance')
ON CONFLICT (email) DO NOTHING;
