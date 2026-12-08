-- Training & jobs for the shop's page "Ausbildung & Jobs bei Ihle" (/jobs), written in the admin panel (Jobs section).
-- Texts per language: { "de": { "title", "text" }, "en": { … } }; German is required, the shop falls back to English
-- and then German for a language without its own text. Only adds tables; until they exist, the shop shows an empty
-- jobs page and the admin panel a hint.
CREATE TABLE IF NOT EXISTS jobs (
  id          serial PRIMARY KEY,
  category    text NOT NULL DEFAULT 'apprenticeship' CHECK (category IN ('apprenticeship', 'job')),
  texts       jsonb NOT NULL DEFAULT '{}',
  visible     boolean NOT NULL DEFAULT true,             -- false: hidden, only the admin panel sees it
  sort_order  integer NOT NULL DEFAULT 0,                -- order inside its category, small first
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS jobs_order_idx ON jobs (category, sort_order, id);

-- One row for the whole page: where applications go and the training flyer (a link, no upload)
CREATE TABLE IF NOT EXISTS job_settings (
  id          smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  email       text NOT NULL DEFAULT '',
  flyer_url   text NOT NULL DEFAULT '',                  -- http/https only
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- First content, from the old website (ihle-strumpf.de, December 2026). Runs only on an empty table,
-- so running this file again never adds the entries twice or overwrites the admin's changes.
INSERT INTO job_settings (id, email, flyer_url)
VALUES (1, 'bewerbung@ihle-strumpf.de', 'https://www.ihle-strumpf.de/images/downloads/Flyer_Ausbildung.pdf')
ON CONFLICT (id) DO NOTHING;

INSERT INTO jobs (category, sort_order, texts)
SELECT 'apprenticeship', entry.sort_order, entry.texts::jsonb
FROM (VALUES
  (10, '{"de": {"title": "Maschinen- und Anlagenführer, Textiltechnik (m/w/d)", "text": ""}, "en": {"title": "Machine and Plant Operator, Textile Technology (m/f/d)", "text": ""}}'),
  (20, '{"de": {"title": "Produktionsmechaniker Textil (m/w/d)", "text": ""}, "en": {"title": "Production Mechanic Textile (m/f/d)", "text": ""}}'),
  (30, '{"de": {"title": "Textil- & Modenäher (m/w/d)", "text": ""}, "en": {"title": "Textile & Fashion Tailor (m/f/d)", "text": ""}}'),
  (40, '{"de": {"title": "Kaufmann für Büromanagement (m/w/d)", "text": ""}, "en": {"title": "Office Management Assistant (m/f/d)", "text": ""}}')
) AS entry (sort_order, texts)
WHERE NOT EXISTS (SELECT 1 FROM jobs);
