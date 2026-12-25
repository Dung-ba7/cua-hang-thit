import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs, { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';

import sql from 'mssql';

import { applyMigrations, openDatabase } from '../backend/src/config/database.js';

const execute = promisify(execFile);

async function temporaryDirectory(t) {
  const directory = await mkdtemp(join(tmpdir(), 'freshmeat-product-runtime-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  return directory;
}

function setEnvironment(t, name, value) {
  const previous = process.env[name];
  t.after(() => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  });
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

test('Product backend bootstrap starts the app and serves health without binding the dev port', async (t) => {
  const directory = await temporaryDirectory(t);
  const socketPath = process.platform === 'win32'
    ? `\\\\.\\pipe\\${basename(directory)}`
    : join(directory, 'http.sock');
  const preload = process.env.PRODUCT_COVERAGE_RAW_DIR ? ['--import', './tools/product-node-coverage.js'] : [];
  const { stdout } = await execute(process.execPath, [...preload, '--input-type=module', '--eval', `
    import assert from 'node:assert/strict';
    import { once } from 'node:events';
    import { get, Server } from 'node:http';
    import { promisify } from 'node:util';

    const socketPath = process.env.PRODUCT_TEST_SOCKET;
    const listen = Server.prototype.listen;
    let server;
    Server.prototype.listen = function (port, host, callback) {
      assert.deepEqual([port, host], [3000, '127.0.0.1']);
      server = this;
      // Exercise the real bootstrap callback without opening a TCP listener.
      return listen.call(this, socketPath, callback);
    };

    try {
      await import('./backend/src/server.js');
      assert.ok(server, 'bootstrap must start the HTTP server');
      if (!server.listening) await once(server, 'listening');
      const request = get({ socketPath, path: '/api/health', agent: false });
      const [response] = await once(request, 'response');
      assert.equal(response.statusCode, 200);
      let body = '';
      for await (const chunk of response) body += chunk;
      assert.deepEqual(JSON.parse(body), { status: 'ok' });
    } finally {
      if (server?.listening) await promisify(server.close.bind(server))();
    }
  `], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PRODUCT_TEST_SOCKET: socketPath },
    timeout: 15_000,
  });
  assert.match(stdout, /^Freshmeat API listening on http:\/\/127\.0\.0\.1:3000\r?$/m);
});

test('Product file storage uses the configured data directory and cleans up a failed publish', async (t) => {
  const directory = await temporaryDirectory(t);
  setEnvironment(t, 'FRESHMEAT_DATA_DIR', directory);
  const { createFileStorage } = await import('../backend/src/config/file-storage.js');
  const storage = createFileStorage();
  const filesDirectory = join(directory, 'files');
  const saved = Buffer.from('existing Product file');
  const key = await storage.put(saved);
  assert.deepEqual(await readFile(join(filesDirectory, key)), saved);

  const replacement = Buffer.from('unpublished replacement');
  const failure = new Error('Product file rename failed');
  const rename = t.mock.method(fs, 'rename', async (temporaryPath, finalPath) => {
    assert.equal(temporaryPath, join(filesDirectory, `.${basename(finalPath)}.tmp`));
    assert.deepEqual(await readFile(temporaryPath), replacement);
    throw failure;
  });
  syncBuiltinESMExports();
  try {
    await assert.rejects(storage.put(replacement), (error) => error === failure);
  } finally {
    rename.mock.restore();
    syncBuiltinESMExports();
  }
  assert.deepEqual(await readdir(filesDirectory), [key]);
  assert.deepEqual(await storage.read(key), saved);
});

test('Product database config reads the environment and defaults to tedious without connecting', async (t) => {
  setEnvironment(t, 'SQLSERVER_CONNECTION_STRING', 'Server=product-runtime.invalid;Database=ProductRuntime;');
  setEnvironment(t, 'SQLSERVER_DRIVER', undefined);
  const connect = t.mock.method(sql.ConnectionPool.prototype, 'connect', async function () {
    assert.equal(this.config.server, 'product-runtime.invalid');
    assert.equal(this.config.database, 'ProductRuntime');
    return this;
  });

  const pool = await openDatabase();
  assert.ok(pool instanceof sql.ConnectionPool);
  assert.equal(connect.mock.callCount(), 1);
  assert.equal(connect.mock.calls[0].this, pool);
});

test('Product migrations preserve the failure and surface unexpected rollback errors', async (t) => {
  const directory = await temporaryDirectory(t);
  for (const [label, rollbackError, alreadyRolledBack] of [
    ['SQL Server reports no matching transaction', new Error('No corresponding BEGIN TRANSACTION'), true],
    ['driver reports an aborted transaction', Object.assign(new Error('Transaction aborted'), { code: 'EABORT' }), true],
    ['rollback acknowledgement is lost', new Error('Connection lost during rollback'), false],
  ]) {
    await t.test(label, async (t) => {
      const migrationError = new Error('Product migration failed');
      const batch = t.mock.fn(async () => { throw migrationError; });
      batch.mock.mockImplementationOnce(async () => {});
      const transaction = {
        begin: async () => {},
        request: () => ({ batch }),
        commit: t.mock.fn(),
        rollback: t.mock.fn(async () => { throw rollbackError; }),
      };
      await assert.rejects(applyMigrations({ transaction: () => transaction }, directory), (error) => {
        if (alreadyRolledBack) assert.equal(error, migrationError);
        else {
          assert.ok(error instanceof AggregateError);
          assert.equal(error.message, 'Migration failed and rollback could not be verified.');
          assert.equal(error.errors[0], migrationError);
          assert.equal(error.errors[1], rollbackError);
        }
        return true;
      });
      assert.equal(batch.mock.callCount(), 2);
      assert.equal(transaction.rollback.mock.callCount(), 1);
      assert.equal(transaction.commit.mock.callCount(), 0);
    });
  }
});
