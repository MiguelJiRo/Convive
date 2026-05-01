CREATE TABLE IF NOT EXISTS shopping_lists (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  household_id INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'shopping-cart',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS shopping_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  list_id INTEGER NOT NULL REFERENCES shopping_lists(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  priority INTEGER NOT NULL DEFAULT 2,
  quantity TEXT,
  purchased INTEGER NOT NULL DEFAULT 0,
  price REAL,
  linked_expense_id INTEGER,
  created_by INTEGER NOT NULL REFERENCES users(id),
  purchased_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  purchased_at DATETIME
);
CREATE INDEX IF NOT EXISTS idx_shopping_items_list ON shopping_items(list_id, purchased);

INSERT INTO categories (household_id, name, icon, color, kind)
  SELECT NULL, 'Súper', 'shopping-cart', '#22c55e', 'shopping'
  WHERE NOT EXISTS (SELECT 1 FROM categories WHERE household_id IS NULL AND name = 'Súper' AND kind = 'shopping');
INSERT INTO categories (household_id, name, icon, color, kind)
  SELECT NULL, 'Farmacia', 'pill', '#06b6d4', 'shopping'
  WHERE NOT EXISTS (SELECT 1 FROM categories WHERE household_id IS NULL AND name = 'Farmacia' AND kind = 'shopping');
INSERT INTO categories (household_id, name, icon, color, kind)
  SELECT NULL, 'Ferretería', 'wrench', '#f97316', 'shopping'
  WHERE NOT EXISTS (SELECT 1 FROM categories WHERE household_id IS NULL AND name = 'Ferretería' AND kind = 'shopping');
