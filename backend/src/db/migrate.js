import { runSchema, closeDb, getDialect } from './index.js';

async function main() {
  await runSchema();
  console.log(`Database migration completed successfully using ${getDialect()} dialect.`);
  await closeDb();
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
