import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import express from 'express';
import cron from 'node-cron';
import { db, tx } from '../db/index.js';
import { config } from '../config.js';
import { authRequired, householdScope, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';
import * as errors from '../utils/errors.js';
import { toCamel, toSnake } from '../utils/mappers.js';
import { notify, notifyHousehold } from '../services/notifications.js';
import { emit, on, clearListenersOf } from './eventBus.js';
import { HttpError } from '../utils/errors.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const BUILTIN_MODULES_DIR = path.resolve(__dirname, '../modules');
const EXTERNAL_MODULES_DIR = path.join(config.dataDir, 'modules');
const STATE_FILE = path.join(config.dataDir, 'modules.json');

const loaded = new Map(); // id -> { manifest, source, dir, cronTasks: [] }
let appRef = null;
let dynamicRouter = null;

function ensureSchemaTable() {
  // Migra el esquema antiguo de schema_migrations(name PK) → (module, name) PK
  // si hace falta. Idempotente.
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
  const cols = db.prepare("PRAGMA table_info(schema_migrations)").all();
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

function applyMigrations(moduleId, dir) {
  if (!fs.existsSync(dir)) return 0;
  ensureSchemaTable();
  const applied = new Set(
    db
      .prepare('SELECT name FROM schema_migrations WHERE module = ?')
      .all(moduleId)
      .map((r) => r.name),
  );
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let count = 0;
  for (const f of files) {
    if (applied.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    const apply = db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_migrations (module, name) VALUES (?, ?)').run(moduleId, f);
    });
    apply();
    console.log(`[plugin:${moduleId}] migrated ${f}`);
    count++;
  }
  return count;
}

function buildContext(manifest, moduleRouter) {
  const moduleId = manifest.id;
  const cronTasks = [];
  const ctx = {
    id: moduleId,
    db,
    tx,
    router: moduleRouter,
    mountAs: `/api/m/${moduleId}`,
    mountAsLegacy(legacyPaths) {
      manifest._legacyPaths = legacyPaths;
    },
    registerMigrations(dir) {
      applyMigrations(moduleId, dir);
    },
    registerCron(spec, fn) {
      const task = cron.schedule(spec, () => {
        try {
          fn();
        } catch (e) {
          console.error(`[plugin:${moduleId}] cron failed`, e);
        }
      });
      cronTasks.push(task);
    },
    registerNotificationType(_type) {},
    emit,
    on: (event, fn) => on(moduleId, event, fn),
    notify,
    notifyHousehold,
    logger: {
      info: (...a) => console.log(`[plugin:${moduleId}]`, ...a),
      error: (...a) => console.error(`[plugin:${moduleId}]`, ...a),
    },
    config,
    auth: { authRequired, householdScope, requireRole },
    utils: { toCamel, toSnake, validate, asyncHandler, errors },
    // Para compartir código entre módulos: el módulo asigna a ctx.exports lo que
    // quiere exponer (ej: expenses expone computeSplits). Otros módulos lo leen
    // con ctx.useModule('expenses').
    exports: {},
    useModule(otherId) {
      const m = loaded.get(otherId);
      if (!m) throw new Error(`module_not_loaded:${otherId}`);
      return m.exports ?? {};
    },
  };
  return { ctx, cronTasks };
}

function listAvailableModules() {
  const dirs = [];
  if (fs.existsSync(BUILTIN_MODULES_DIR)) {
    for (const name of fs.readdirSync(BUILTIN_MODULES_DIR)) {
      const dir = path.join(BUILTIN_MODULES_DIR, name);
      if (fs.statSync(dir).isDirectory()) dirs.push({ dir, source: 'builtin' });
    }
  }
  if (fs.existsSync(EXTERNAL_MODULES_DIR)) {
    for (const name of fs.readdirSync(EXTERNAL_MODULES_DIR)) {
      const dir = path.join(EXTERNAL_MODULES_DIR, name);
      if (fs.statSync(dir).isDirectory()) dirs.push({ dir, source: 'external' });
    }
  }
  const out = [];
  for (const { dir, source } of dirs) {
    const manifestPath = path.join(dir, 'module.json');
    if (!fs.existsSync(manifestPath)) continue;
    try {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      out.push({ manifest, dir, source });
    } catch (e) {
      console.error(`[plugins] manifest parse error in ${dir}:`, e.message);
    }
  }
  return out;
}

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return { enabled: {} };
  }
}

function writeState(state) {
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

export function getModuleStates() {
  const state = readState();
  const available = listAvailableModules();
  return available.map(({ manifest, source, dir }) => {
    let installInfo = null;
    if (source === 'external') {
      const sidecar = path.join(dir, '.install.json');
      if (fs.existsSync(sidecar)) {
        try { installInfo = JSON.parse(fs.readFileSync(sidecar, 'utf8')); }
        catch {}
      }
    }
    return {
      id: manifest.id,
      name: manifest.name,
      version: manifest.version,
      description: manifest.description ?? '',
      icon: manifest.icon ?? null,
      depends: manifest.depends ?? [],
      source,
      enabled: state.enabled[manifest.id] !== false,
      loaded: loaded.has(manifest.id),
      installSource: installInfo?.source ?? null,
      installedAt: installInfo?.installedAt ?? null,
    };
  });
}

async function loadOne(entry) {
  const { manifest, dir } = entry;
  if (loaded.has(manifest.id)) return;

  // Verifica dependencias
  for (const depId of manifest.depends ?? []) {
    if (!loaded.has(depId)) {
      throw new Error(`module ${manifest.id} depends on ${depId} which is not loaded`);
    }
  }

  const moduleRouter = express.Router();
  const { ctx, cronTasks } = buildContext(manifest, moduleRouter);

  const indexPath = path.join(dir, 'index.js');
  if (!fs.existsSync(indexPath)) {
    throw new Error(`module ${manifest.id} missing index.js`);
  }
  const fileUrl = url.pathToFileURL(indexPath).href + `?t=${Date.now()}`;
  const mod = await import(fileUrl);
  const def = mod.default ?? mod;
  if (typeof def.register !== 'function') {
    throw new Error(`module ${manifest.id} has no register()`);
  }
  await def.register(ctx);

  // UI dinámica: si el módulo trae bundle compilado en client/dist/, lo
  // servimos como static en /api/m/<id>/ui/. Lo montamos en el dynamicRouter
  // ANTES del moduleRouter para que no le aplique el authRequired que el
  // módulo suele instalar en sus propias rutas. Los assets UI son públicos.
  // Si no hay bundle (módulo solo-backend o versión vieja), respondemos 404
  // explícito en lugar de caer al moduleRouter (que daría 401) o de hacer
  // saltar express.static a 500 cuando el directorio no existe.
  const uiDir = path.join(dir, 'client', 'dist');
  dynamicRouter.use(`/m/${manifest.id}/ui`, express.static(uiDir));
  dynamicRouter.use(`/m/${manifest.id}/ui`, (_req, res) => {
    res.status(404).json({ error: 'ui_bundle_not_found' });
  });

  // dynamicRouter está montado en /api, así que los paths van sin /api.
  dynamicRouter.use(`/m/${manifest.id}`, moduleRouter);
  if (manifest._legacyPaths?.length) {
    for (const raw of manifest._legacyPaths) {
      const lp = raw.startsWith('/api') ? raw.slice(4) || '/' : raw;
      dynamicRouter.use(lp, moduleRouter);
    }
  }

  loaded.set(manifest.id, { manifest, dir, cronTasks, exports: ctx.exports });
  console.log(`[plugins] loaded ${manifest.id} v${manifest.version}`);
}

async function unloadOne(id) {
  const m = loaded.get(id);
  if (!m) return;
  for (const t of m.cronTasks) {
    try {
      t.stop();
    } catch {}
  }
  clearListenersOf(id);
  loaded.delete(id);
  // Reconstruir el router dinámico desde cero con los que quedan cargados
  await rebuildDynamicRouter();
  console.log(`[plugins] unloaded ${id}`);
}

async function rebuildDynamicRouter() {
  const fresh = express.Router();
  // Re-registrar los aún cargados conserva orden topológico simple por dependencia.
  const stillLoaded = Array.from(loaded.values());
  loaded.clear();
  dynamicRouter = fresh;
  // Nota: mantenemos appRef apuntando a este router; lo reemplazamos en su lugar.
  appRef._convivePluginRouter = fresh;

  // El nuevo router se publica al app vía proxy middleware (ver init).
  for (const m of stillLoaded) {
    await loadOne(m);
  }
}

export async function initPluginsSystem(app) {
  appRef = app;
  dynamicRouter = express.Router();
  app._convivePluginRouter = dynamicRouter;

  // Middleware proxy bajo /api: delega siempre al router activo.
  app.use('/api', (req, res, next) => app._convivePluginRouter(req, res, next));

  ensureSchemaTable();

  const state = readState();
  const available = listAvailableModules();
  const byId = new Map(available.map((a) => [a.manifest.id, a]));

  // Resolución topológica simple por dependencias.
  const resolved = new Set();
  const order = [];
  const visit = (id, stack = new Set()) => {
    if (resolved.has(id)) return;
    if (stack.has(id)) throw new Error(`dependency cycle at ${id}`);
    const entry = byId.get(id);
    if (!entry) return;
    stack.add(id);
    for (const d of entry.manifest.depends ?? []) visit(d, stack);
    stack.delete(id);
    resolved.add(id);
    order.push(entry);
  };

  for (const a of available) visit(a.manifest.id);

  for (const entry of order) {
    const id = entry.manifest.id;
    const enabled = state.enabled[id] !== false;
    if (!enabled) {
      console.log(`[plugins] ${id} disabled, skipped`);
      continue;
    }
    try {
      await loadOne(entry);
    } catch (e) {
      console.error(`[plugins] failed to load ${id}:`, e.message);
    }
  }
}

export async function setModuleEnabled(id, enabled) {
  const state = readState();
  const available = listAvailableModules();
  const entry = available.find((a) => a.manifest.id === id);
  if (!entry) throw new HttpError(404, 'module_not_found');

  if (enabled) {
    for (const d of entry.manifest.depends ?? []) {
      if (state.enabled[d] === false) throw new HttpError(409, `dependency_disabled`, { dep: d });
      const depEntry = available.find((a) => a.manifest.id === d);
      if (!depEntry) throw new HttpError(409, `dependency_missing`, { dep: d });
      if (!loaded.has(d)) await loadOne(depEntry);
    }
    if (!loaded.has(id)) await loadOne(entry);
  } else {
    for (const a of available) {
      if (a.manifest.depends?.includes(id) && state.enabled[a.manifest.id] !== false) {
        throw new HttpError(409, `required_by`, { module: a.manifest.id });
      }
    }
    await unloadOne(id);
  }
  state.enabled[id] = enabled;
  writeState(state);
  return getModuleStates();
}

export function isLoaded(id) {
  return loaded.has(id);
}
