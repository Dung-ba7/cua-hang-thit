import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { promisify } from 'node:util';
import { test } from 'node:test';

import { dropMigrationTables, migrationsDirectory, openTestDatabase, skipWithoutTestDatabase, testConnectionString } from './helpers/sqlserver-test-database.js';

const execute = promisify(execFile);

test('Product migration CLI can provision and rerun against a dedicated SQL Server database', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    const preload = process.env.PRODUCT_COVERAGE_RAW_DIR ? ['--import', './tools/product-node-coverage.js'] : [];
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const { stdout } = await execute(process.execPath, [...preload, 'backend/src/config/migrate.js'], {
        env: {
          ...process.env,
          SQLSERVER_CONNECTION_STRING: testConnectionString,
          SQLSERVER_DRIVER: process.env.SQLSERVER_TEST_DRIVER || process.env.SQLSERVER_DRIVER || 'tedious',
        },
        timeout: 20_000,
      });
      assert.match(stdout, /Database migrations applied\./);
    }
    const versions = await pool.request().query('SELECT version FROM dbo.schema_migrations ORDER BY version');
    const migrations = (await readdir(migrationsDirectory)).filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort();
    assert.deepEqual(versions.recordset.map(({ version }) => version), migrations);
    const counts = await pool.request().query('SELECT COUNT(*) AS count FROM dbo.category');
    assert.equal(counts.recordset[0].count, 7);
  } finally {
    await dropMigrationTables(pool);
  }
});
