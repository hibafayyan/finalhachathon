import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { createExpressApp } from './backend/app.ts';
import { connectDatabase } from './backend/config/db.ts';
import { env, logEnvStatus } from './backend/config/env.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveServerPort(): number {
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
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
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
