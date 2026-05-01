// Event bus simple para comunicación entre módulos sin acoplamiento.
// No usa el EventEmitter de Node para poder etiquetar listeners por moduleId
// (así podemos retirarlos al desactivar un módulo).

const listeners = new Map(); // event -> Array<{ moduleId, fn }>

export function emit(event, payload) {
  const list = listeners.get(event);
  if (!list) return;
  for (const { fn, moduleId } of list) {
    try {
      fn(payload);
    } catch (err) {
      console.error(`[plugin:${moduleId}] listener of ${event} failed:`, err);
    }
  }
}

export function on(moduleId, event, fn) {
  if (!listeners.has(event)) listeners.set(event, []);
  listeners.get(event).push({ moduleId, fn });
}

export function clearListenersOf(moduleId) {
  for (const [ev, list] of listeners.entries()) {
    listeners.set(
      ev,
      list.filter((l) => l.moduleId !== moduleId),
    );
  }
}
