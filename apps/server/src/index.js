import { spawnSync } from 'node:child_process';
import url from 'node:url';
import { createApp } from './app.js';
import { config } from './config.js';

// Run core migrations on boot. Module migrations run when each plugin loads.
const result = spawnSync(process.execPath, [url.fileURLToPath(new URL('./db/migrate.js', import.meta.url))], {
  stdio: 'inherit',
});
if (result.status !== 0) {
  console.error('[boot] migrations failed');
  process.exit(1);
}

const app = await createApp();
app.listen(config.port, () => {
  console.log(`[convive] server listening on :${config.port} (${config.nodeEnv})`);
});
