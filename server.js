import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createExpressApp, serveFrontendDist } from './backend/app.js';
import { connectDatabase } from './backend/config/db.js';
import { env, logEnvStatus } from './backend/config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort() {
  const portFlagIndex = process.argv.findIndex((arg) => arg === '--port');
  if (portFlagIndex !== -1 && process.argv[portFlagIndex + 1]) {
    const parsed = Number(process.argv[portFlagIndex + 1]);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const inlinePortArg = process.argv.find((arg) => arg.startsWith('--port='));
  if (inlinePortArg) {
    const parsed = Number(inlinePortArg.slice('--port='.length));
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  if (process.env.SERVER_PORT) {
    const parsed = Number(process.env.SERVER_PORT);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return 3000;
}

async function startServer() {
  logEnvStatus();
  const mode = await connectDatabase();
  const app = createExpressApp();
  const port = resolveServerPort();

  if (env.nodeEnv !== 'production') {
    const { createServer: createViteServer } = await import(
      './frontend/node_modules/vite/dist/node/index.js'
    );
    const vite = await createViteServer({
      configFile: path.resolve(__dirname, 'frontend/vite.config.js'),
      root: path.resolve(__dirname, 'frontend'),
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'frontend/dist');
    serveFrontendDist(app, distDir, fs, path);
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Sahulat full-stack server running on http://0.0.0.0:${port} (DB: ${mode})`);
  });
  server.requestTimeout = 30000;
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection in Sahulat server:', reason);
});

startServer().catch((err) => {
  console.error('Failed to start Sahulat server:', err);
  process.exit(1);
});
