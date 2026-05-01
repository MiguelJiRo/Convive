import url from 'node:url';
import path from 'node:path';
import { buildRouter } from './routes/telegram.js';
import { makeNotificationListener } from './services/listener.js';

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));

export default {
  manifest: { id: 'telegram-notifications', name: 'Notificaciones por Telegram', version: '1.0.0' },
  async register(ctx) {
    ctx.registerMigrations(path.join(__dirname, 'migrations'));
    ctx.mountAsLegacy(['/api/telegram']);

    ctx.router.use('/', buildRouter(ctx));
    ctx.on('notification.created', makeNotificationListener(ctx));

    ctx.logger.info('ready');
  },
};
