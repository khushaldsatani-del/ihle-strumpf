-- "Passwort vergessen?" in the admin panel (30.12.2026): a 6-digit code by email, typed in together with the new password.
-- Only a keyed hash of the code is stored, so nobody can use a code by reading this table. Only the newest code of a user
-- counts; it works once, until expires_at, and dies after 5 wrong tries.
CREATE TABLE IF NOT EXISTS admin_codes (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username    text NOT NULL REFERENCES admin_users (username) ON DELETE CASCADE,
  code_hash   text NOT NULL,
  attempts    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  expires_at  timestamptz NOT NULL,
  used_at     timestamptz
);
CREATE INDEX IF NOT EXISTS admin_codes_username_idx ON admin_codes (username, id DESC);
