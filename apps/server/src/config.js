import 'dotenv/config';
import path from 'node:path';

const env = process.env;

export const config = {
  nodeEnv: env.NODE_ENV ?? 'development',
  port: Number(env.PORT ?? 3001),
  dataDir: path.resolve(env.DATA_DIR ?? './data'),
  jwt: {
    secret: env.JWT_SECRET ?? 'dev-jwt-secret',
    refreshSecret: env.REFRESH_SECRET ?? 'dev-refresh-secret',
    ttl: env.JWT_TTL ?? '15m',
    refreshTtlDays: Number(env.REFRESH_TTL_DAYS ?? 30),
  },
  cors: {
    origin: (env.CORS_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  },
  webPush: {
    publicKey: env.VAPID_PUBLIC ?? '',
    privateKey: env.VAPID_PRIVATE ?? '',
    subject: env.VAPID_SUBJECT ?? 'mailto:admin@convive.lan',
  },
};

export const isProd = config.nodeEnv === 'production';
