import { env } from './config/env.js';
import { createApp } from './app.js';
import { getDialect, initDb } from './db/index.js';
import { seedDatabase } from './db/seed.js';

async function start() {
  await initDb();
  if (process.env.AUTO_SEED !== 'false') {
    const seedRes = await seedDatabase({ forceReset: false });
    if (seedRes.seeded) {
      console.log('Initialized schema & seeded demo data:', seedRes);
    }
  }

  const app = createApp();
  app.listen(env.port, '0.0.0.0', () => {
    console.log(`Smart Bus Attendance API running on port ${env.port} (${getDialect()})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
