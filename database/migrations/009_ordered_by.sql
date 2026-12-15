-- Ihle's change request for the checkout: "Name Besteller/Ihr Zeichen", the name of the person who placed the order
-- (required in the shop). It goes to NAV's "Your Reference" (Text 35); the server cuts it to 35 characters.
-- Empty for orders placed before this column existed.
-- Only adds a column with a default, so code that doesn't know it keeps working unchanged
-- (shopRoutes.js saves orders without the name until this has run).
ALTER TABLE orders ADD COLUMN IF NOT EXISTS ordered_by text NOT NULL DEFAULT '';
