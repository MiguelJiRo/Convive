-- Token del bot a nivel HOGAR. Cada hogar puede tener su bot privado.
CREATE TABLE IF NOT EXISTS telegram_settings (
  household_id INTEGER PRIMARY KEY REFERENCES households(id) ON DELETE CASCADE,
  bot_token TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- chat_id por usuario y hogar (un mismo usuario puede tener distintos
-- chat_id en distintos hogares, aunque normalmente será el mismo).
CREATE TABLE IF NOT EXISTS telegram_links (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  chat_id TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (household_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_telegram_links_user ON telegram_links(user_id);
