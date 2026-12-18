import 'dotenv/config';
import { createApp } from './app.ts';
import { connectDatabase, disconnectDatabase } from './config/db.ts';
import { seedDatabaseIfEmpty } from './seed.ts';

const PORT = Number(process.env.PORT) || 5000;
const HOST = '0.0.0.0';

async function start(): Promise<void> {
  await connectDatabase();
  await seedDatabaseIfEmpty(false);

  const app = createApp();
  const server = app.listen(PORT, HOST, () => {
    console.log(`Student Task Manager API listening on http://${HOST}:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start backend server:', err instanceof Error ? err.message : err);
  process.exit(1);
});
