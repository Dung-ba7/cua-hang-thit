import { applyMigrations, openDatabase } from './database.js';

const database = await openDatabase();
try {
  await applyMigrations(database);
  console.log('Database migrations applied.');
} finally {
  await database.close();
}
