// Sincroniza el estado de módulos cargados con el backend.
// Por ahora los módulos externos solo añaden API; la UI de cada DLC se
// servirá dinámicamente en una fase posterior. Esta función deja preparado
// el flujo (refresca caches y emite hooks) y devuelve la lista actualizada.

import { api } from '@/lib/api';

let lastModules = [];

export async function syncModulesFromBackend() {
  try {
    const data = await api('/modules');
    lastModules = data.modules ?? [];
    return lastModules;
  } catch {
    return lastModules;
  }
}

export function getKnownModules() {
  return lastModules;
}
