import { createExpressApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env, logEnvStatus } from './config/env.js';

logEnvStatus();
const app = createExpressApp();

// Root health info for direct backend URL inspection
app.get('/', (_req, res) => {
  res.json({
    service: 'sahulat-backend',
    status: 'running',
    apiHealth: '/api/health',
  });
});

if (!process.env.VERCEL) {
  connectDatabase().then((mode) => {
    console.log(`Sahulat Backend API connected using ${mode} mode.`);
    app.listen(env.port, '0.0.0.0', () => {
      console.log(`Sahulat API server listening on port ${env.port}`);
    });
  });
}

export default app;
