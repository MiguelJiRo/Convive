import url from 'node:url';
import path from 'node:path';
import { makeBalanceService } from './services/balance.js';
import { buildSettlementsRouter } from './routes/settlements.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  manifest: { id: 'settlements', name: 'Liquidaciones', version: '1.0.0' },
  async register(ctx) {
    ctx.registerMigrations(path.join(__dirname, 'migrations'));
    ctx.mountAsLegacy(['/api/settlements']);

    const balanceService = makeBalanceService(ctx.db);
    ctx.exports.balanceService = balanceService;

    ctx.router.use('/', buildSettlementsRouter(ctx, balanceService));
    ctx.logger.info('ready');
  },
};
