// Carga dinámica de UIs de módulos.
// 1. Pide al backend la lista de módulos cargados.
// 2. Para cada uno con UI publicada, hace `import('/api/m/<id>/ui/index.js')`.
// 3. Llama al `register(ctx)` del módulo, donde ctx expone funciones para
//    registrar rutas, nav items y widgets en `useModuleRegistry`.
// 4. Si un módulo deja de estar cargado, se desregistra.

import { api } from '@/lib/api';
import { useModuleRegistry } from './registry';

let lastModules = [];
const importedById = new Map(); // moduleId -> { version, mod } (cache de éxitos)
const noUIByVersion = new Map(); // moduleId -> version sin UI (para evitar reintentos)

function buildContext(moduleId) {
  const buf = { routes: [], navItems: [], widgets: [] };
  return {
    ctx: {
      id: moduleId,
      registerRoute(route) {
        if (!route?.path || !route?.element) return;
        buf.routes.push(route);
      },
      registerNavItem(item) {
        if (!item?.to || !item?.label) return;
        buf.navItems.push(item);
      },
      registerDashboardWidget(widget) {
        if (!widget?.id || !widget?.render) return;
        buf.widgets.push(widget);
      },
    },
    flush() {
      useModuleRegistry.getState().registerModule(moduleId, buf);
    },
  };
}

async function loadModuleUI(moduleId, version) {
  const cached = importedById.get(moduleId);
  if (cached && cached.version === version) {
    // Ya cargado en esta versión: solo re-registramos por si el registry
    // se hubiera limpiado externamente.
    if (cached.mod?.default?.register) {
      const { ctx, flush } = buildContext(moduleId);
      try {
        await cached.mod.default.register(ctx);
        flush();
      } catch (e) {
        console.error(`[plugins] register() error for ${moduleId}`, e);
      }
    }
    return;
  }
  // Si esta versión ya falló antes, no reintentamos hasta que cambie.
  if (noUIByVersion.get(moduleId) === version) return;
  try {
    const url = `/api/m/${moduleId}/ui/index.js?v=${encodeURIComponent(version ?? Date.now())}`;
    const mod = await import(/* @vite-ignore */ url);
    importedById.set(moduleId, { version, mod });
    if (!mod.default?.register || typeof mod.default.register !== 'function') {
      console.warn(`[plugins] ${moduleId} bundle no expone default.register()`);
      return;
    }
    const { ctx, flush } = buildContext(moduleId);
    await mod.default.register(ctx);
    flush();
    console.info(`[plugins] UI cargada: ${moduleId} v${version}`);
  } catch (e) {
    // Un 404 aquí significa que el módulo no publicó bundle UI: es válido
    // (módulos solo-backend como telegram-notifications). Cacheamos para no
    // reintentar en cada render hasta que cambie la versión.
    if (e?.message?.includes('404') || e?.message?.includes('Failed to fetch')) {
      noUIByVersion.set(moduleId, version);
      console.info(`[plugins] ${moduleId} sin UI dinámica`);
    } else {
      console.error(`[plugins] error cargando UI de ${moduleId}`, e);
    }
  }
}

export async function syncModulesFromBackend() {
  let data;
  try {
    data = await api('/modules');
  } catch {
    return lastModules;
  }
  lastModules = data.modules ?? [];

  const loadedById = new Map(
    lastModules.filter((m) => m.loaded).map((m) => [m.id, m.version]),
  );

  // 1. Quita los módulos que dejaron de estar cargados, y los que cambiaron
  //    de versión (para que se re-registre el nuevo bundle).
  for (const id of [...useModuleRegistry.getState().byId.keys()]) {
    const cached = importedById.get(id);
    const newVersion = loadedById.get(id);
    if (!loadedById.has(id) || cached?.version !== newVersion) {
      useModuleRegistry.getState().unregisterModule(id);
      importedById.delete(id);
      noUIByVersion.delete(id);
    }
  }

  // 2. Carga (o recarga) los que no están en el registry actual.
  const stillRegistered = new Set(useModuleRegistry.getState().byId.keys());
  await Promise.all(
    [...loadedById.entries()]
      .filter(([id]) => !stillRegistered.has(id))
      .map(([id, version]) => loadModuleUI(id, version)),
  );

  return lastModules;
}

export function getKnownModules() {
  return lastModules;
}
