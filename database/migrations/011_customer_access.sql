-- Customer access to the shop (Mike, 22.12.2026): at go-live every account is locked, and the customer sets their own
-- password through a link sent to the email address from NAV. "Passwort vergessen" works the same way.
--   customers.password_hash   NULL = not activated yet (the login sends the link), as before
--   customers.access_blocked  true = blocked by Ihle in the admin panel: no login and no link. An import never touches it.
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS access_blocked boolean NOT NULL DEFAULT false;

-- One row per link. Only the SHA-256 hash of the link's secret is stored, so nobody can use a link by reading this table.
-- A link works once and until expires_at; setting a password or blocking the customer ends all links of that customer.
CREATE TABLE IF NOT EXISTS password_links (
  token_hash       text PRIMARY KEY,
  customer_number  text NOT NULL REFERENCES customers (number) ON DELETE CASCADE,
  source           text NOT NULL,                       -- shop = customer's own request, admin = emailed by Ihle, copy = copied in the admin
  created_by       text NOT NULL DEFAULT '',            -- admin user name (empty for shop)
  created_at       timestamptz NOT NULL DEFAULT now(),
  expires_at       timestamptz NOT NULL,
  used_at          timestamptz
);
CREATE INDEX IF NOT EXISTS password_links_customer_idx ON password_links (customer_number, created_at DESC);
CREATE INDEX IF NOT EXISTS password_links_created_idx ON password_links (created_at);
