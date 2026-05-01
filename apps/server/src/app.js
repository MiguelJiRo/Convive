import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import cron from 'node-cron';
import { config, isProd } from './config.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { authRouter } from './routes/auth.js';
import { householdsRouter } from './routes/households.js';
import { categoriesRouter } from './routes/categories.js';
import { tasksRouter, subtasksRouter } from './routes/tasks.js';
import { recurringTasksRouter } from './routes/recurringTasks.js';
import { notificationsRouter } from './routes/notifications.js';
import { modulesRouter } from './routes/modules.js';
import { initPluginsSystem } from './plugins/loader.js';
import { runDueRecurringTasks } from './services/cron.js';

export async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(
    cors({
      origin: config.cors.origin,
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());
  if (!isProd) app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => res.json({ ok: true, ts: Date.now() }));

  // Núcleo
  app.use('/api/auth', authRouter);
  app.use('/api/households', householdsRouter);
  app.use('/api/categories', categoriesRouter);
  app.use('/api/tasks', tasksRouter);
  app.use('/api/subtasks', subtasksRouter);
  app.use('/api/recurring-tasks', recurringTasksRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/modules', modulesRouter);

  // Sistema de plugins (monta /api/m/<id> dinámicamente y rutas legacy)
  await initPluginsSystem(app);

  // Cron del núcleo (recurring tasks)
  cron.schedule('10 3 * * *', () => {
    try {
      const n = runDueRecurringTasks();
      if (n) console.log(`[cron] ${n} recurring tasks generated`);
    } catch (e) {
      console.error('[cron] recurring tasks error', e);
    }
  });

  app.use('/api', notFoundHandler);
  app.use(errorHandler);
  return app;
}
