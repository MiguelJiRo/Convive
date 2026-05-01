// Aplica solo las migraciones del NÚCLEO. Las migraciones de los módulos
// se aplican al cargar cada módulo (apps/server/src/plugins/loader.js).

import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { db } from './index.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const migrationsDir = path.resolve(__dirname, '../migrations');

function ensureSchemaTable() {
  const exists = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='schema_migrations'")
    .get();
  if (!exists) {
    db.exec(`
      CREATE TABLE schema_migrations (
        module TEXT NOT NULL DEFAULT 'core',
        name TEXT NOT NULL,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (module, name)
      );
    `);
    return;
  }
  const cols = db.prepare('PRAGMA table_info(schema_migrations)').all();
  if (!cols.find((c) => c.name === 'module')) {
    db.exec(`
      BEGIN;
      ALTER TABLE schema_migrations RENAME TO schema_migrations_old;
      CREATE TABLE schema_migrations (
        module TEXT NOT NULL DEFAULT 'core',
        name TEXT NOT NULL,
        applied_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (module, name)
      );
      INSERT INTO schema_migrations(module, name, applied_at)
        SELECT 'core', name, applied_at FROM schema_migrations_old;
      DROP TABLE schema_migrations_old;
      COMMIT;
    `);
  }
}

ensureSchemaTable();

const applied = new Set(
  db.prepare("SELECT name FROM schema_migrations WHERE module = 'core'").all().map((r) => r.name),
);

const files = fs
  .readdirSync(migrationsDir)
  .filter((f) => f.endsWith('.sql'))
  .sort();

let count = 0;
for (const file of files) {
  if (applied.has(file)) continue;
  const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
  const apply = db.transaction(() => {
    db.exec(sql);
    db.prepare("INSERT INTO schema_migrations (module, name) VALUES ('core', ?)").run(file);
  });
  apply();
  console.log(`[migrate] core applied ${file}`);
  count++;
}

if (count === 0) console.log('[migrate] core up to date');
else console.log(`[migrate] core applied ${count} migration(s)`);
