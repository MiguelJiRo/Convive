// CLI: instala un módulo de Convive desde una URL/repo en el contenedor.
// Uso:
//   docker compose exec server npm run module:install -- owner/repo
//   docker compose exec server npm run module:install -- gh:owner/repo@v1.2.3
//   docker compose exec server npm run module:install -- file:///tmp/module.tar.gz

import { installModule } from '../plugins/installer.js';

const arg = process.argv[2];
if (!arg) {
  console.error('Uso: npm run module:install -- <owner/repo | url.tar.gz | file://...>');
  process.exit(2);
}

try {
  const r = await installModule(arg);
  console.log(`[ok] instalado ${r.id} v${r.version}${r.tag ? ` (release ${r.tag})` : ''}`);
  console.log('Reinicia el server o actívalo desde la UI: /settings/modules');
} catch (err) {
  console.error('[error]', err.message, err.details ? JSON.stringify(err.details) : '');
  process.exit(1);
}
