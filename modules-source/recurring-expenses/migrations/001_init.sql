CREATE TABLE IF NOT EXISTS recurring_expenses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  amount REAL NOT NULL,
  description TEXT NOT NULL,
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  paid_by INTEGER NOT NULL REFERENCES users(id),
  split_type TEXT NOT NULL,
  split_value TEXT,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily','weekly','monthly','yearly')),
  day_of_period INTEGER,
  next_run DATE NOT NULL,
  active INTEGER NOT NULL DEFAULT 1
);
