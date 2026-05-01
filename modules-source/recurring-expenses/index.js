import url from 'node:url';
import path from 'node:path';
import { makeRunDueRecurringExpenses } from './services/cron.js';
import { buildRecurringExpensesRouter } from './routes/recurring-expenses.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  manifest: { id: 'recurring-expenses', name: 'Gastos recurrentes', version: '1.0.0' },
  async register(ctx) {
    ctx.registerMigrations(path.join(__dirname, 'migrations'));
    ctx.mountAsLegacy(['/api/recurring-expenses']);

    const computeSplits = ctx.useModule('expenses').computeSplits;
    const runDueRecurringExpenses = makeRunDueRecurringExpenses(ctx, computeSplits);

    ctx.router.use('/', buildRecurringExpensesRouter(ctx, runDueRecurringExpenses));
    ctx.registerCron('5 3 * * *', () => {
      const n = runDueRecurringExpenses();
      if (n) ctx.logger.info(`${n} expenses generated`);
    });
    ctx.logger.info('ready');
  },
};
