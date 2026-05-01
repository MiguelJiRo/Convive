import { uninstallModule } from '../plugins/installer.js';

const id = process.argv[2];
if (!id) {
  console.error('Uso: npm run module:uninstall -- <id>');
  process.exit(2);
}

try {
  uninstallModule(id);
  console.log(`[ok] desinstalado ${id}. Reinicia el server.`);
} catch (err) {
  console.error('[error]', err.message);
  process.exit(1);
}
