import { createApp } from './app.js';
import { env } from './config/env.js';
import { checkDbHealth, pool } from './db/pool.js';

const app = createApp();

async function bootstrap() {
  const dbReady = await checkDbHealth();
  if (!dbReady) {
    console.warn(
      'Warning: PostgreSQL is not reachable at startup. Check DATABASE_URL or start docker-compose.',
    );
  } else {
    console.log('PostgreSQL connection pool verified.');
  }

  const server = app.listen(env.PORT, () => {
    console.log(`EMS API server listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received. Closing HTTP server and PostgreSQL pool...`);
    server.close(async () => {
      await pool.end();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap();
