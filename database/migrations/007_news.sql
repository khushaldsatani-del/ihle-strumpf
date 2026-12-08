-- News for the shop's "Aktuelles" page (/news), written in the admin panel (News section).
-- Texts per language: { "de": { "title", "text", "linkLabel" }, "en": { … } }; German is required, the shop falls back
-- to English and then German for a language without its own text. The picture is stored like product photos:
-- two WebP copies (card and large), so no files have to live on the server.
-- Only adds a table; until it exists, the shop shows an empty news page and the admin panel a hint.
CREATE TABLE IF NOT EXISTS news (
  id            serial PRIMARY KEY,
  published_on  date NOT NULL DEFAULT current_date,   -- shown on the card, newest first
  texts         jsonb NOT NULL DEFAULT '{}',
  link_url      text NOT NULL DEFAULT '',              -- optional button on the card (http/https only)
  visible       boolean NOT NULL DEFAULT true,         -- false: a draft, only the admin panel sees it
  image_card    bytea,                                 -- ~900 px wide, for the cards
  image_large   bytea,                                 -- ~1800 px wide, for the news page itself
  image_width   integer,
  image_height  integer,
  image_at      timestamptz,                           -- upload time, the ?v= of the picture URL
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS news_published_idx ON news (published_on DESC, id DESC);
