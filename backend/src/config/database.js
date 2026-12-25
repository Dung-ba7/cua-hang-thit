import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import sql from 'mssql';

const migrationsDirectory = fileURLToPath(new URL('../../migrations/', import.meta.url));

export async function openDatabase({
  connectionString = process.env.SQLSERVER_CONNECTION_STRING,
  driver = process.env.SQLSERVER_DRIVER || 'tedious',
} = {}) {
  if (!connectionString?.trim()) {
    throw new Error('Set SQLSERVER_CONNECTION_STRING to a SQL Server database before running migrations.');
  }
  if (driver !== 'tedious' && driver !== 'msnodesqlv8') {
    throw new Error('SQLSERVER_DRIVER must be tedious or msnodesqlv8.');
  }

  if (driver === 'msnodesqlv8') {
    const { default: nativeSql } = await import('mssql/msnodesqlv8.js');
    return new nativeSql.ConnectionPool({ connectionString }).connect();
  }
  return new sql.ConnectionPool(connectionString).connect();
}

async function withMigrationLock(pool, migrate) {
  const transaction = pool.transaction();
  await transaction.begin();
  try {
    await transaction.request().batch(`
      DECLARE @result int;
      EXEC @result = sys.sp_getapplock
        @Resource = N'freshmeat:schema_migrations',
        @LockMode = N'Exclusive', @LockOwner = N'Transaction', @LockTimeout = 5000;
      IF @result < 0 THROW 50001, 'Could not acquire the Freshmeat migration lock.', 1;
    `);
    await migrate(transaction);
    await transaction.commit();
  } catch (error) {
    // Some SQL Server errors already roll back the transaction.
    await transaction.rollback().catch((rollbackError) => {
      // Lỗi SQL Server thường đã tự kết thúc transaction; khi đó ROLLBACK không còn gì để hoàn tác.
      const alreadyRolledBack = /no corresponding BEGIN TRANSACTION/i.test(rollbackError.message);
      if (!alreadyRolledBack && !['EABORT', 'ENOTBEGUN', 'ECANCEL'].includes(rollbackError.code)) {
        throw new AggregateError([error, rollbackError], 'Migration failed and rollback could not be verified.');
      }
    });
    throw error;
  }
}

export async function applyMigrations(pool, directory = migrationsDirectory) {
  const files = (await readdir(directory))
    .filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name))
    .sort();

  await withMigrationLock(pool, (transaction) => transaction.request().batch(`
    IF OBJECT_ID(N'dbo.schema_migrations', N'U') IS NULL
      CREATE TABLE dbo.schema_migrations (version nvarchar(260) NOT NULL PRIMARY KEY);
  `));

  for (const file of files) {
    await withMigrationLock(pool, async (transaction) => {
      const applied = await transaction.request().input('version', sql.NVarChar(260), file)
        .query('SELECT version FROM dbo.schema_migrations WHERE version = @version');
      if (applied.recordset.length) return;

      await transaction.request().batch(await readFile(join(directory, file), 'utf8'));
      await transaction.request().input('version', sql.NVarChar(260), file)
        .query('INSERT INTO dbo.schema_migrations (version) VALUES (@version)');
    });
  }
}
