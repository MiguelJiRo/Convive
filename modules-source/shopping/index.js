import url from 'node:url';
import path from 'node:path';
import { buildShoppingRouters } from './routes/shopping.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  manifest: { id: 'shopping', name: 'Lista de compra', version: '1.0.0' },
  async register(ctx) {
    ctx.registerMigrations(path.join(__dirname, 'migrations'));
    ctx.mountAsLegacy(['/api']);

    // Si expenses no está activo, getComputeSplits() devuelve null y la
    // ruta "buy-as-expense" responde 400, pero el resto de shopping funciona.
    const getComputeSplits = () => {
      try { return ctx.useModule('expenses').computeSplits; }
      catch { return null; }
    };
    const { lists, items } = buildShoppingRouters(ctx, getComputeSplits);
    ctx.router.use('/shopping-lists', lists);
    ctx.router.use('/shopping-items', items);
    ctx.logger.info('ready');
  },
};
