-- Sustituye este archivo por las tablas que necesite tu módulo.
-- Recuerda usar IF NOT EXISTS para que la reinstalación sea idempotente.

CREATE TABLE IF NOT EXISTS my_module_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_my_module_household ON my_module_items(household_id);
