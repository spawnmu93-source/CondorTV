import { buildApp } from './app.js';
import { env } from './config/env.js';
import { sqlite } from './db/index.js';

async function main() {
  const app = await buildApp();

  const shutdown = async () => {
    app.log.info('Shutting down CondorTV API...');
    await app.close();
    sqlite.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  await app.listen({
    host: env.HOST,
    port: env.PORT,
  });

  app.log.info(`CondorTV API listening on http://${env.HOST}:${env.PORT}`);
  app.log.info(`Allowed CORS origins: ${env.corsOriginsList.join(', ')}`);
}

main().catch((err) => {
  console.error('Failed to start CondorTV API:', err);
  process.exit(1);
});
