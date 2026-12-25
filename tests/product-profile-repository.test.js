import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyMigrations } from '../backend/src/config/database.js';
import { saveProductProfile, setCategoryStatus } from '../backend/src/repositories/product-management-repositories.js';
import { dropMigrationTables, openTestDatabase, skipWithoutTestDatabase } from './helpers/sqlserver-test-database.js';

const VET_CERT = Object.freeze({
  documentType: 'kiểm dịch thú y', fileName: 'kiem-dich.pdf', storageKey: 'vet-original', mimeType: 'application/pdf', sizeBytes: 1024,
});
const FOOD_CERT = Object.freeze({
  documentType: 'an toàn thực phẩm', fileName: 'attp.png', storageKey: 'food-original', mimeType: 'image/png', sizeBytes: 2048,
});
const DRAFT = Object.freeze({
  code: 'BO-NAM', name: 'Thịt bò nạm', categoryId: 2, productType: 'thịt cắt', unit: 'kg', storageType: 'mát',
  price: null, description: 'Bò tươi', origin: 'Đà Lạt', storageInstructions: 'Bảo quản lạnh', imageKey: 'image-original', status: 'tạm ngừng',
});

async function readRows(db) {
  const products = await db.request().query(`
    SELECT id, name, description, category_id, price, status, image_url, updated_by, updated_at FROM dbo.product ORDER BY id
  `);
  const documents = await db.request().query(`
    SELECT id, product_id, document_type, file_name, file_url, mime_type, file_size_bytes, uploaded_by, uploaded_at
    FROM dbo.product_document ORDER BY id
  `);
  const logs = await db.request().query(`
    SELECT product_id, product_code, product_name, change_type, actor_id, changes FROM dbo.product_change_log ORDER BY id
  `);
  return { products: products.recordset, documents: documents.recordset, logs: logs.recordset };
}

function failBeforeCommit(pool, checkWrittenRows, failure) {
  return {
    transaction() {
      const transaction = pool.transaction();
      transaction.commit = async () => {
        await checkWrittenRows(await readRows(transaction));
        throw failure;
      };
      return transaction;
    },
  };
}

test('profile and document updates write one log, and no-op updates write nothing', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    const created = await saveProductProfile(pool, { fields: DRAFT, documents: [VET_CERT, FOOD_CERT], actorId: 7 });
    assert.equal(created.status, 'created');
    const { id } = created.product;
    assert.equal(created.product.price, null);
    const original = await readRows(pool);
    assert.equal(original.products.length, 1);
    assert.equal(original.documents.length, 2);
    assert.deepEqual(original.logs.map(({ product_id, change_type, actor_id }) => [product_id, change_type, actor_id]), [[id, 'tạo', 7]]);
    const createChanges = JSON.parse(original.logs[0].changes);
    assert.deepEqual(createChanges.find(({ field }) => field === 'vetCertificate').after.storageKey, VET_CERT.storageKey);

    assert.equal((await saveProductProfile(pool, { id, fields: { name: DRAFT.name }, documents: [VET_CERT], actorId: 8 })).status, 'unchanged');
    assert.deepEqual(await readRows(pool), original);

    await setCategoryStatus(pool, DRAFT.categoryId, 'ngừng dùng');
    assert.deepEqual(await saveProductProfile(pool, { fields: DRAFT, actorId: 7 }), { status: 'category_unavailable' });
    const replacement = { ...VET_CERT, storageKey: 'vet-replacement' };
    const updated = await saveProductProfile(pool, { id, fields: { name: 'Thịt bò nạm tươi', categoryId: DRAFT.categoryId }, documents: [replacement], actorId: 8 });
    assert.equal(updated.status, 'updated');
    assert.equal(updated.product.categoryId, DRAFT.categoryId);

    const after = await readRows(pool);
    assert.equal(after.products[0].updated_by, 8);
    assert.equal(after.documents[0].id, original.documents[0].id);
    assert.equal(after.documents[0].file_url, replacement.storageKey);
    assert.deepEqual(after.documents[1], original.documents[1]);
    assert.equal(after.logs.length, 2);
    const last = after.logs[1];
    assert.equal(last.product_name, updated.product.name);
    assert.equal(last.actor_id, 8);
    assert.equal(last.change_type, 'cập nhật');
    const { documentType, ...beforeMetadata } = VET_CERT;
    assert.deepEqual(JSON.parse(last.changes), [
      { field: 'name', before: DRAFT.name, after: updated.product.name },
      { field: 'vetCertificate', before: beforeMetadata, after: { ...beforeMetadata, storageKey: replacement.storageKey } },
    ]);
    assert.deepEqual(await saveProductProfile(pool, { id: id + 1000, fields: {}, actorId: 8 }), { status: 'missing' });
    assert.deepEqual(await readRows(pool), after);
  } finally {
    await dropMigrationTables(pool);
  }
});

test('a failure immediately before commit rolls back product, document metadata and history together', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    const created = await saveProductProfile(pool, { fields: DRAFT, documents: [VET_CERT, FOOD_CERT], actorId: 7 });
    const original = await readRows(pool);
    const failure = new Error('Intentional failure before commit');
    const failingUpdate = failBeforeCommit(pool, ({ products, documents, logs }) => {
      assert.equal(products[0].description, 'Mô tả đã thay đổi');
      assert.equal(documents[0].file_url, 'vet-uncommitted');
      assert.equal(logs.length, 2);
      assert.equal(logs[1].change_type, 'cập nhật');
    }, failure);
    await assert.rejects(saveProductProfile(failingUpdate, {
      id: created.product.id, fields: { description: 'Mô tả đã thay đổi' },
      documents: [{ ...VET_CERT, storageKey: 'vet-uncommitted' }], actorId: 8,
    }), (error) => error === failure);
    assert.deepEqual(await readRows(pool), original);

    const failingCreate = failBeforeCommit(pool, ({ products, documents, logs }) => {
      assert.equal(products.length, 2);
      assert.equal(documents.length, 4);
      assert.equal(logs.length, 2);
      assert.equal(logs[1].product_code, 'BO-BAP');
    }, failure);
    await assert.rejects(saveProductProfile(failingCreate, {
      fields: { ...DRAFT, code: 'BO-BAP', name: 'Bắp bò' }, documents: [VET_CERT, FOOD_CERT], actorId: 8,
    }), (error) => error === failure);
    assert.deepEqual(await readRows(pool), original);
  } finally {
    await dropMigrationTables(pool);
  }
});
