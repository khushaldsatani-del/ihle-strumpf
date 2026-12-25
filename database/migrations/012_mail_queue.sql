-- Waiting list for the emails with a password link (backend/src/modules/authentication/mailQueue.js): the login page only
-- adds a row and answers at once, the server sends the emails one after the other. So many customers at the same time
-- can't slow the shop down, and no email is lost while the mail server is down or the backend restarts.
-- The link itself is never stored here; it is created when the email is sent.
CREATE TABLE IF NOT EXISTS mail_queue (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_number  text NOT NULL REFERENCES customers (number) ON DELETE CASCADE,
  language         text NOT NULL DEFAULT 'de',
  status           text NOT NULL DEFAULT 'waiting',     -- waiting / sent / failed (given up)
  attempts         integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  next_try_at      timestamptz NOT NULL DEFAULT now(),  -- while an email is being sent: when another process may take it over
  sent_at          timestamptz,
  last_error       text NOT NULL DEFAULT ''             -- error code only, never an address or a link
);
CREATE INDEX IF NOT EXISTS mail_queue_waiting_idx ON mail_queue (next_try_at) WHERE status = 'waiting';
CREATE INDEX IF NOT EXISTS mail_queue_customer_idx ON mail_queue (customer_number, id DESC);
CREATE INDEX IF NOT EXISTS mail_queue_sent_idx ON mail_queue (sent_at);
