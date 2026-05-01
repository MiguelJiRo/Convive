// Registry reactivo donde los módulos cargados dinámicamente publican
// rutas, items de navegación y widgets del dashboard.
// Sidebar, App y Dashboard se suscriben a este store para reaccionar
// cuando un módulo se instala/desinstala/activa/desactiva.

import { create } from 'zustand';

export const useModuleRegistry = create((set, get) => ({
  // Map<moduleId, { routes: [{path, element}], navItems: [{to,label,icon,order}], widgets: [{id,render,order}] }>
  byId: new Map(),

  // Llamada por el loader cuando termina de cargar un módulo.
  registerModule(id, { routes = [], navItems = [], widgets = [] } = {}) {
    const next = new Map(get().byId);
    next.set(id, { routes, navItems, widgets });
    set({ byId: next });
  },

  // Llamada al desactivar/desinstalar un módulo.
  unregisterModule(id) {
    const next = new Map(get().byId);
    next.delete(id);
    set({ byId: next });
  },

  reset() {
    set({ byId: new Map() });
  },
}));

export function useRegisteredRoutes() {
  const byId = useModuleRegistry((s) => s.byId);
  const out = [];
  for (const { routes } of byId.values()) out.push(...routes);
  return out;
}

export function useRegisteredNavItems() {
  const byId = useModuleRegistry((s) => s.byId);
  const out = [];
  for (const { navItems } of byId.values()) out.push(...navItems);
  return out.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
}

export function useRegisteredWidgets() {
  const byId = useModuleRegistry((s) => s.byId);
  const out = [];
  for (const { widgets } of byId.values()) out.push(...widgets);
  return out.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
}
