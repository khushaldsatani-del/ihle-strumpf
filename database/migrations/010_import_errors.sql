-- What an import did, row by row (Mike, 21.12.2026: "a link to the data, at least for the errors").
-- Until now import_runs kept only the counts, so after confirming nobody could see which article failed or changed.
--   error_list     the rows that could not be read: [{ "row": 12, "value": "40 000 001 12", "message": "invalidSku" }]
--   change_list    the new and changed records with what changed (integrations/nav/import/importChanges.js)
--   change_summary the exact counts per kind of change: { "price": 480, "translations": 35, … }
-- NULL = a run from before this migration (only the counts were kept). The admin panel loads the two lists only when
-- an import is opened (GET /api/admin/imports/:id), never with /api/admin/data.
-- Only adds columns, so code that doesn't know them keeps working unchanged (applyImport.js fills them once this has run).
ALTER TABLE import_runs
  ADD COLUMN IF NOT EXISTS error_list jsonb,
  ADD COLUMN IF NOT EXISTS change_list jsonb,
  ADD COLUMN IF NOT EXISTS change_summary jsonb;
