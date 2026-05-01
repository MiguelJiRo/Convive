// Bridge para react/jsx-runtime. Los bundlers de los módulos compilan JSX
// con `jsxImportSource: '@convive/host'`, lo que produce
// `import { jsx, jsxs, Fragment } from '@convive/host/jsx-runtime'`.
// Este archivo redirige esas importaciones al jsx-runtime real expuesto
// por el host (misma instancia de React que el host).

const h = globalThis.__convive_host;
if (!h) {
  throw new Error('[convive] host runtime no inicializado al cargar jsx-runtime.');
}

export const jsx = h.ReactJSXRuntime.jsx;
export const jsxs = h.ReactJSXRuntime.jsxs;
export const jsxDEV = h.ReactJSXRuntime.jsxDEV ?? h.ReactJSXRuntime.jsx;
export const Fragment = h.ReactJSXRuntime.Fragment;
