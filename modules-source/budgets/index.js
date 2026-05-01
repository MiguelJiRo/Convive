import url from 'node:url';
import path from 'node:path';
import { buildBudgetsRouter } from './routes/budgets.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  manifest: { id: 'budgets', name: 'Presupuestos', version: '1.0.0' },
  async register(ctx) {
    ctx.registerMigrations(path.join(__dirname, 'migrations'));
    ctx.mountAsLegacy(['/api/budgets']);
    ctx.router.use('/', buildBudgetsRouter(ctx));
    ctx.logger.info('ready');
  },
};
