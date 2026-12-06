import { createExpressApp } from './app.ts';
import { connectDatabase } from './config/db.ts';
import { env, logEnvStatus } from './config/env.ts';

logEnvStatus();
const app = createExpressApp();

connectDatabase().then((mode) => {
  console.log(`Sahulat Backend API connected using ${mode} mode.`);
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`Sahulat API server listening on port ${env.port}`);
  });
});

export default app;
