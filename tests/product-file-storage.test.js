import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { applyMigrations } from '../backend/src/config/database.js';
import { createFileStorage } from '../backend/src/config/file-storage.js';
import { validateProductFiles } from '../backend/src/models/product-management/product-files.js';
import { saveProductProfileWithFiles } from '../backend/src/repositories/product-management-repositories.js';
import { dropMigrationTables, openTestDatabase, skipWithoutTestDatabase } from './helpers/sqlserver-test-database.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64');
const PDF = Buffer.from('%PDF-1.7\n%%EOF\n');
const fields = {
  code: 'BO-BAP', name: 'Bắp bò', categoryId: 2, productType: 'thịt cắt', unit: 'kg', storageType: 'mát',
  price: null, description: 'Bắp bò tươi', origin: 'Đà Lạt', storageInstructions: 'Bảo quản lạnh', status: 'tạm ngừng',
};
const originalFiles = {
  image: { bytes: PNG, fileName: 'bap-bo.png' },
  vetCertificate: { bytes: PDF, fileName: 'kiem-dich.pdf' },
  foodSafetyCertificate: { bytes: PDF, fileName: 'attp.pdf' },
};
function validated(files, creating = false) {
  const result = validateProductFiles(files, { creating });
  assert.deepEqual(result.errors, []);
  return result.value;
}

async function readReferences(db) {
  const product = await db.request().query('SELECT image_url AS imageKey FROM dbo.product');
  const documents = await db.request().query('SELECT document_type AS type, file_url AS [key] FROM dbo.product_document ORDER BY id');
  const logs = await db.request().query('SELECT changes FROM dbo.product_change_log ORDER BY id');
  return { imageKey: product.recordset[0].imageKey, keys: documents.recordset.map(({ key }) => key), logs: logs.recordset };
}

test('replacing one document keeps other files and failed commits never publish new keys', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);
  const directory = await mkdtemp(join(tmpdir(), 'freshmeat-product-files-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const storage = createFileStorage(directory);
  try {
    await applyMigrations(pool);
    const created = await saveProductProfileWithFiles(pool, storage, { fields, files: validated(originalFiles, true), actorId: 1 });
    assert.equal(created.status, 'created');
    const { id } = created.product;
    const before = await readReferences(pool);
    assert.equal((await readdir(directory)).length, 3);

    const replacement = { vetCertificate: { bytes: PDF, fileName: 'giay-moi.pdf' } };
    assert.equal((await saveProductProfileWithFiles(pool, storage, { id, fields: {}, files: validated(replacement), actorId: 2 })).status, 'updated');
    const after = await readReferences(pool);
    assert.equal(after.imageKey, before.imageKey);
    assert.notEqual(after.keys[0], before.keys[0]);
    assert.equal(after.keys[1], before.keys[1]);
    assert.deepEqual(await storage.read(before.keys[0]), PDF);
    assert.equal(after.logs.length, 2);
    const currentFiles = await readdir(directory);

    const failure = new Error('Stopped before commit');
    const failedPool = {
      transaction() {
        const tx = pool.transaction();
        tx.commit = async () => {
          const staged = await readReferences(tx);
          assert.notEqual(staged.imageKey, after.imageKey);
          assert.notEqual(staged.keys[0], after.keys[0]);
          assert.deepEqual(await storage.read(staged.imageKey), PNG);
          throw failure;
        };
        return tx;
      },
    };
    await assert.rejects(saveProductProfileWithFiles(failedPool, storage, {
      id, fields: {}, files: validated({ image: originalFiles.image, ...replacement }), actorId: 3,
    }), (error) => error === failure);
    assert.deepEqual(await readReferences(pool), after);
    assert.deepEqual(await readdir(directory), currentFiles);
    assert.deepEqual(await storage.read(after.imageKey), PNG);
    assert.deepEqual(await storage.read(after.keys[0]), PDF);

    assert.deepEqual(await saveProductProfileWithFiles(pool, storage, { id: id + 1000, fields: {}, files: validated(replacement), actorId: 3 }), { status: 'missing' });
    assert.deepEqual(await readdir(directory), currentFiles);

    const flakyStorage = {
      ...storage,
      put(bytes) {
        if (bytes.equals(PDF)) throw failure;
        return storage.put(bytes);
      },
    };
    await assert.rejects(saveProductProfileWithFiles(pool, flakyStorage, {
      id, fields: {}, files: validated({ image: originalFiles.image, ...replacement }), actorId: 3,
    }), (error) => error === failure);
    assert.deepEqual(await readdir(directory), currentFiles);
    assert.deepEqual(await readReferences(pool), after);

    const uncertainPool = {
      transaction() {
        const tx = pool.transaction();
        const rollback = tx.rollback.bind(tx);
        tx.commit = async () => { throw failure; };
        tx.rollback = async () => {
          await rollback();
          throw new Error('Lost rollback acknowledgement');
        };
        return tx;
      },
    };
    await assert.rejects(saveProductProfileWithFiles(uncertainPool, storage, {
      id, fields: {}, files: validated(replacement), actorId: 3,
    }), { message: 'Unable to confirm transaction rollback.' });
    assert.equal((await readdir(directory)).length, currentFiles.length + 1);
    assert.deepEqual(await readReferences(pool), after);
  } finally {
    await dropMigrationTables(pool);
  }
});
