import { Router } from 'express';
import { z } from 'zod';
import fs from 'node:fs';
import path from 'node:path';
import { authRequired, householdScope, requireRole } from '../middleware/auth.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { validate } from '../utils/validate.js';
import { getModuleStates, setModuleEnabled } from '../plugins/loader.js';
import { installModule, uninstallModule, compareSemver } from '../plugins/installer.js';
import { HttpError } from '../utils/errors.js';
import { config } from '../config.js';

export const modulesRouter = Router();
modulesRouter.use(authRequired);

modulesRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    res.json({ modules: getModuleStates() });
  }),
);

// Catálogo. Lee MARKETPLACE_URL del entorno (URL HTTP o file://), o cae a un
// catálogo embebido con los DLCs oficiales por defecto.
const DEFAULT_OFFICIAL_CATALOG = [
  { id: 'expenses', name: 'Finanzas', version: '1.1.0', description: 'Gastos compartidos con splits, recibos y ciclo de pago.', icon: 'wallet', source: 'convive-ecosystem/module-expenses' },
  { id: 'settlements', name: 'Liquidaciones', version: '1.1.0', description: 'Liquidaciones manuales y sugerencia óptima de pagos.', icon: 'arrow-left-right', source: 'convive-ecosystem/module-settlements', depends: ['expenses'] },
  { id: 'analytics', name: 'Analíticas', version: '1.1.0', description: 'Resúmenes y gráficos de los gastos del hogar.', icon: 'bar-chart-3', source: 'convive-ecosystem/module-analytics', depends: ['expenses', 'settlements'] },
  { id: 'recurring-expenses', name: 'Gastos recurrentes', version: '1.1.0', description: 'Genera gastos repetitivos automáticamente cada noche.', icon: 'refresh-cw', source: 'convive-ecosystem/module-recurring-expenses', depends: ['expenses'] },
  { id: 'budgets', name: 'Presupuestos', version: '1.1.0', description: 'Presupuestos por categoría con barras de progreso.', icon: 'target', source: 'convive-ecosystem/module-budgets', depends: ['expenses'] },
  { id: 'shopping', name: 'Lista de compra', version: '1.1.0', description: 'Listas de compra múltiples y conversión a gasto.', icon: 'shopping-cart', source: 'convive-ecosystem/module-shopping' },
  { id: 'telegram-notifications', name: 'Notificaciones por Telegram', version: '1.0.0', description: 'Reenvía notificaciones del hogar a Telegram. Token y chat_id editables desde la app.', icon: 'send', source: 'convive-ecosystem/module-telegram-notifications' },
];

modulesRouter.get(
  '/marketplace',
  asyncHandler(async (req, res) => {
    const url = process.env.MARKETPLACE_URL;
    let catalog = { modules: DEFAULT_OFFICIAL_CATALOG };

    if (url) {
      try {
        if (url.startsWith('file://')) {
          const local = decodeURIComponent(url.replace(/^file:\/\//, ''));
          catalog = JSON.parse(fs.readFileSync(local, 'utf8'));
          // Adapta el formato si viene del index.json de build-modules
          if (Array.isArray(catalog.modules)) {
            const baseDir = path.dirname(local);
            catalog.modules = catalog.modules.map((m) => ({
              ...m,
              source: m.file ? `file://${path.join(baseDir, m.file)}` : m.source,
            }));
          }
        } else {
          const r = await fetch(url, { headers: { Accept: 'application/json' } });
          if (r.ok) catalog = await r.json();
        }
      } catch (e) {
        return res.json({ modules: DEFAULT_OFFICIAL_CATALOG, error: 'marketplace_fetch_failed' });
      }
    }

    const states = getModuleStates();
    const stateById = new Map(states.map((s) => [s.id, s]));
    const merged = (catalog.modules ?? []).map((m) => {
      const st = stateById.get(m.id);
      const installedVersion = st?.version ?? null;
      const latestVersion = m.version ?? null;
      const updateAvailable =
        st && latestVersion && compareSemver(latestVersion, installedVersion) > 0;
      return {
        ...m,
        installed: !!st,
        loaded: !!st?.loaded,
        installedVersion,
        latestVersion,
        updateAvailable,
      };
    });
    res.json({ modules: merged });
  }),
);

const toggleSchema = z.object({ enabled: z.boolean() });

modulesRouter.post(
  '/:id/toggle',
  householdScope,
  requireRole('owner'),
  validate(toggleSchema),
  asyncHandler(async (req, res) => {
    const list = await setModuleEnabled(req.params.id, req.body.enabled);
    res.json({ modules: list });
  }),
);

const installSchema = z.object({
  source: z.string().min(1).max(500),
  enable: z.boolean().optional(),
});

modulesRouter.post(
  '/install',
  householdScope,
  requireRole('owner'),
  validate(installSchema),
  asyncHandler(async (req, res) => {
    const result = await installModule(req.body.source);
    let modules;
    if (req.body.enable !== false) {
      try {
        modules = await setModuleEnabled(result.id, true);
      } catch (e) {
        // Instalado pero no se pudo activar (ej: dependencia ausente).
        modules = getModuleStates();
        return res.status(202).json({
          installed: result,
          modules,
          warning: e.message ?? 'enable_failed',
        });
      }
    } else {
      modules = getModuleStates();
    }
    res.status(201).json({ installed: result, modules });
  }),
);

// Calcula el cierre transitivo de módulos cargados que dependen (directa o
// indirectamente) de targetId. Devuelve los IDs en orden topológico inverso
// (los más profundos primero) para poder desactivarlos sin romper deps.
function findDependents(targetId, states) {
  const out = [];
  const visited = new Set([targetId]);
  let frontier = [targetId];
  while (frontier.length) {
    const next = [];
    for (const s of states) {
      if (visited.has(s.id) || !s.loaded) continue;
      if (s.depends?.some((d) => frontier.includes(d))) {
        next.push(s.id);
        visited.add(s.id);
      }
    }
    out.push(...next);
    frontier = next;
  }
  return out;
}

modulesRouter.post(
  '/:id/update',
  householdScope,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const states = getModuleStates();
    const m = states.find((s) => s.id === id);
    if (!m) throw new HttpError(404, 'module_not_found');
    if (m.source !== 'external') throw new HttpError(400, 'cannot_update_builtin');
    const source = req.body?.source ?? m.installSource;
    if (!source) throw new HttpError(400, 'no_install_source_recorded');

    // Dependientes que están cargados y habrá que reactivar al final.
    const dependents = findDependents(id, states);
    // Desactivamos primero los más profundos (último elemento), luego el resto.
    for (const depId of [...dependents].reverse()) {
      await setModuleEnabled(depId, false);
    }

    const wasEnabled = m.loaded;
    if (wasEnabled) await setModuleEnabled(id, false);

    const result = await installModule(source);
    if (result.id !== id) {
      // Tarball reportó otro id: revertimos para no dejar huérfano
      throw new HttpError(409, 'id_mismatch', { expected: id, got: result.id });
    }

    if (wasEnabled) await setModuleEnabled(id, true);
    // Reactivamos en orden topológico (los menos profundos primero).
    for (const depId of dependents) {
      await setModuleEnabled(depId, true);
    }

    res.json({ updated: result, modules: getModuleStates() });
  }),
);

modulesRouter.delete(
  '/:id',
  householdScope,
  requireRole('owner'),
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const states = getModuleStates();
    const m = states.find((s) => s.id === id);
    if (!m) throw new HttpError(404, 'module_not_found');
    if (m.source !== 'external') throw new HttpError(400, 'cannot_uninstall_builtin');
    if (m.loaded) {
      // Desactivar antes de borrar (libera rutas/crons)
      await setModuleEnabled(id, false);
    }
    uninstallModule(id);
    res.json({ modules: getModuleStates() });
  }),
);
