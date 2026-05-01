import url from 'node:url';
import path from 'node:path';
import { buildRouter } from './routes/items.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  manifest: { id: 'my-module', name: 'Mi Módulo', version: '0.1.0' },
  async register(ctx) {
    ctx.registerMigrations(path.join(__dirname, 'migrations'));
    ctx.mountAsLegacy(['/api/my-module']);
    ctx.router.use('/', buildRouter(ctx));
    ctx.logger.info('ready');
  },
};
