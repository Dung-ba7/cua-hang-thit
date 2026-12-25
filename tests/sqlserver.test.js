import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { applyMigrations, openDatabase } from '../backend/src/config/database.js';
import { openTestDatabase, skipWithoutTestDatabase } from './helpers/sqlserver-test-database.js';

test('SQL Server connection requires explicit configuration', async () => {
  await assert.rejects(openDatabase({ connectionString: ' ' }), /Set SQLSERVER_CONNECTION_STRING/);
  await assert.rejects(openDatabase({ connectionString: 'not used', driver: 'invalid' }), /SQLSERVER_DRIVER/);
});

// Chỉ dùng migration mẫu trong thư mục tạm, không chạy migration của repo.
test('SQL Server serializes migrations, records each once and rolls back failures', {
  concurrency: false,
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'freshmeat-migrations-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const pool = await openTestDatabase(t);

  try {
    await writeFile(join(directory, '0001_sample.sql'), 'CREATE TABLE dbo.freshmeat_migration_test (id int NOT NULL PRIMARY KEY);');
    const results = await Promise.allSettled([applyMigrations(pool, directory), applyMigrations(pool, directory)]);
    for (const result of results) {
      if (result.status === 'rejected') throw result.reason;
    }
    let versions = await pool.request().query('SELECT version FROM dbo.schema_migrations');
    assert.deepEqual(versions.recordset, [{ version: '0001_sample.sql' }]);

    await writeFile(join(directory, '0002_failure.sql'), `
      INSERT INTO dbo.freshmeat_migration_test (id) VALUES (1);
      THROW 50002, 'Intentional migration failure', 1;
    `);
    await assert.rejects(applyMigrations(pool, directory), /Intentional migration failure/);
    const rows = await pool.request().query('SELECT id FROM dbo.freshmeat_migration_test');
    assert.deepEqual(rows.recordset, []);
    versions = await pool.request().query('SELECT version FROM dbo.schema_migrations');
    assert.deepEqual(versions.recordset, [{ version: '0001_sample.sql' }]);
  } finally {
    await pool.request().batch(`
      DROP TABLE IF EXISTS dbo.freshmeat_migration_test;
      DROP TABLE IF EXISTS dbo.schema_migrations;
    `);
  }
});
