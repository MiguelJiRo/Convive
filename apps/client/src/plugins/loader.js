// Carga dinámica de UIs de módulos.
// 1. Pide al backend la lista de módulos cargados.
// 2. Para cada uno con UI publicada, hace `import('/api/m/<id>/ui/index.js')`.
// 3. Llama al `register(ctx)` del módulo, donde ctx expone funciones para
//    registrar rutas, nav items y widgets en `useModuleRegistry`.
// 4. Si un módulo deja de estar cargado, se desregistra.

import { api } from '@/lib/api';
import { useModuleRegistry } from './registry';

let lastModules = [];
const importedById = new Map(); // moduleId -> moduleNamespace (cache)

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

async function loadModuleUI(moduleId) {
  if (importedById.has(moduleId)) {
    // Ya cargado: solo re-registramos por si el registry se hubiera limpiado.
    const mod = importedById.get(moduleId);
    if (mod?.default?.register) {
      const { ctx, flush } = buildContext(moduleId);
      try {
        await mod.default.register(ctx);
        flush();
      } catch (e) {
        console.error(`[plugins] register() error for ${moduleId}`, e);
      }
    }
    return;
  }
  try {
    const url = `/api/m/${moduleId}/ui/index.js?v=${Date.now()}`;
    const mod = await import(/* @vite-ignore */ url);
    importedById.set(moduleId, mod);
    if (!mod.default?.register || typeof mod.default.register !== 'function') {
      console.warn(`[plugins] ${moduleId} bundle no expone default.register()`);
      return;
    }
    const { ctx, flush } = buildContext(moduleId);
    await mod.default.register(ctx);
    flush();
    console.info(`[plugins] UI cargada: ${moduleId}`);
  } catch (e) {
    // Un 404 aquí significa que el módulo no publicó bundle UI: es válido
    // (módulos solo-backend como telegram-notifications). No spamear.
    if (e?.message?.includes('404') || e?.message?.includes('Failed to fetch')) {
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

  const loadedIds = new Set(lastModules.filter((m) => m.loaded).map((m) => m.id));
  const previouslyRegistered = new Set(useModuleRegistry.getState().byId.keys());

  // Quita los que ya no están cargados.
  for (const id of previouslyRegistered) {
    if (!loadedIds.has(id)) {
      useModuleRegistry.getState().unregisterModule(id);
      importedById.delete(id);
    }
  }

  // Carga los nuevos.
  await Promise.all(
    [...loadedIds]
      .filter((id) => !previouslyRegistered.has(id))
      .map((id) => loadModuleUI(id)),
  );

  return lastModules;
}

export function getKnownModules() {
  return lastModules;
}
