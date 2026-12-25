import assert from 'node:assert/strict';
import { test } from 'node:test';
import sql from 'mssql';

import { applyMigrations } from '../backend/src/config/database.js';
import {
  findProductByCode, getProductProfile, listProductChangeLogs, listProductProfiles, removeProductProfile,
  saveProductProfile, saveProductProfileWithFiles, updateProductPrice, updateProductStatus, withProductTransaction,
} from '../backend/src/repositories/product-management-repositories.js';
import { dropMigrationTables, openTestDatabase, skipWithoutTestDatabase } from './helpers/sqlserver-test-database.js';

const fields = {
  code: 'BO-NAM', name: 'Thịt bò nạm', categoryId: 2, productType: 'thịt cắt', unit: 'kg', storageType: 'mát',
  price: null, description: 'Bò tươi', origin: 'Đà Lạt', storageInstructions: 'Bảo quản lạnh',
  imageKey: 'image-original', status: 'tạm ngừng',
};
const vet = {
  documentType: 'kiểm dịch thú y', fileName: 'kiem-dich.pdf', mimeType: 'application/pdf', sizeBytes: 1024, storageKey: 'vet-original',
};
const food = { ...vet, documentType: 'an toàn thực phẩm', fileName: 'attp.pdf', storageKey: 'food-original' };

async function createProduct(db) {
  return (await saveProductProfile(db, { fields, documents: [vet, food], actorId: 1 })).product.id;
}

function withLockedProduct(pool, id, work) {
  return withProductTransaction(pool, async (tx) => work(tx, await getProductProfile(tx, id, { lock: true })));
}

const integration = { skip: skipWithoutTestDatabase };

test('file saves reject a caller-owned transaction or invalid file ownership before staging', async () => {
  const unexpected = () => assert.fail('an invalid file save must not touch storage or SQL');
  const connection = { transaction: unexpected, request: unexpected };
  const transaction = { request: unexpected };
  const storage = { put: unexpected, remove: unexpected };
  const input = { fields: {}, files: { image: { bytes: Buffer.from('already-validated image') } }, actorId: 1 };
  const error = { name: 'TypeError', message: /requires a connection pool, validated files, and no external image key/ };
  await assert.rejects(saveProductProfileWithFiles(transaction, storage, input), error);
  await assert.rejects(saveProductProfileWithFiles(connection, storage, { ...input, files: null }), error);
  await assert.rejects(saveProductProfileWithFiles(connection, storage, { ...input, fields: { imageKey: 'external-key' } }), error);
});

test('reads catalogue and full profiles, updates price and status, and retains audit when deleting', integration, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    const id = await createProduct(pool);
    const profile = await getProductProfile(pool, id);
    assert.deepEqual(profile, {
      ...fields, id, categoryName: 'Thịt bò', documents: [vet, food], createdBy: 1, createdAt: profile.createdAt,
      updatedBy: 1, updatedAt: profile.updatedAt,
    });
    assert.ok(profile.createdAt instanceof Date && profile.updatedAt instanceof Date);
    assert.deepEqual(await findProductByCode(pool, 'bo-nam'), profile);
    assert.equal(await findProductByCode(pool, 'missing'), null);
    assert.deepEqual(await listProductProfiles(pool), [{
      id, code: fields.code, name: fields.name, categoryId: 2, categoryName: 'Thịt bò', productType: 'thịt cắt',
      storageType: 'mát', unit: 'kg', imageKey: 'image-original', price: null, status: 'tạm ngừng',
    }]);
    await assert.rejects(getProductProfile(pool, id, { lock: true }), TypeError);
    await assert.rejects(updateProductPrice(pool, profile, 35_000, 2), TypeError);

    const priced = await withLockedProduct(pool, id, (tx, current) => updateProductPrice(tx, current, 35_000, 2));
    assert.equal(priced.status, 'updated');
    assert.equal(priced.product.price, 35_000);
    assert.equal(priced.product.status, 'tạm ngừng');
    assert.equal(priced.product.updatedBy, 2);
    assert.ok(priced.product.updatedAt instanceof Date);
    assert.deepEqual(priced.product, await getProductProfile(pool, id));
    assert.deepEqual(await withLockedProduct(pool, id, (tx, current) => updateProductPrice(tx, current, 35_000, 9)), {
      status: 'unchanged', product: priced.product,
    });
    assert.equal((await withLockedProduct(pool, id, (tx, current) => updateProductStatus(tx, current, 'đang bán', undefined, 3))).status, 'updated');
    const paused = await withLockedProduct(pool, id, (tx, current) => updateProductStatus(tx, current, 'tạm ngừng', 'Hết mùa', 4));
    assert.equal(paused.product.updatedBy, 4);
    assert.deepEqual(await withLockedProduct(pool, id, (tx, current) => updateProductStatus(tx, current, 'tạm ngừng', 'Không ghi', 9)), {
      status: 'unchanged', product: paused.product,
    });
    const before = await listProductChangeLogs(pool, { productId: id });
    assert.deepEqual(before.items.map(({ changeType, reason, actorId }) => [changeType, reason, actorId]), [
      ['đổi trạng thái', 'Hết mùa', 4], ['đổi trạng thái', null, 3], ['đổi giá', null, 2], ['tạo', null, 1],
    ]);
    assert.deepEqual(JSON.parse(before.items[0].changes), [{ field: 'status', before: 'đang bán', after: 'tạm ngừng' }]);
    assert.deepEqual(JSON.parse(before.items[2].changes), [{ field: 'price', before: null, after: 35_000 }]);

    const failure = new Error('abort product transaction');
    await assert.rejects(withLockedProduct(pool, id, async (tx, current) => {
      const { product } = await updateProductPrice(tx, current, 50_000, 5);
      assert.equal((await removeProductProfile(tx, product, 5)).status, 'deleted');
      assert.equal(await getProductProfile(tx, id), null);
      assert.equal((await listProductChangeLogs(tx, { productId: id })).total, 6);
      throw failure;
    }), (error) => error === failure);
    assert.deepEqual(await getProductProfile(pool, id), paused.product);
    assert.deepEqual(await listProductChangeLogs(pool, { productId: id }), before);

    assert.equal((await withLockedProduct(pool, id, (tx, current) => removeProductProfile(tx, current, 6))).status, 'deleted');
    assert.equal(await getProductProfile(pool, id), null);
    assert.deepEqual(await listProductProfiles(pool), []);
    assert.equal((await pool.request().query('SELECT COUNT(*) AS total FROM dbo.product_document')).recordset[0].total, 0);
    assert.notEqual(await createProduct(pool), id);
    const after = await listProductChangeLogs(pool, { productId: id });
    const [deletion, ...older] = after.items;
    assert.equal(after.total, 5);
    assert.deepEqual(older, before.items);
    assert.equal(deletion.productCode, fields.code);
    assert.equal(deletion.productName, fields.name);
    assert.equal(deletion.changeType, 'xóa');
    assert.equal(deletion.actorId, 6);
    assert.ok(deletion.createdAt instanceof Date);
    const auditedVet = JSON.parse(deletion.changes).find(({ field }) => field === 'vetCertificate');
    assert.equal(auditedVet.before.storageKey, vet.storageKey);
    assert.equal(auditedVet.after, null);
  } finally {
    await dropMigrationTables(pool);
  }
});

test('writes against the same locked snapshot after deletion report missing and add no history', integration, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    const id = await createProduct(pool);
    await withLockedProduct(pool, id, async (tx, current) => {
      assert.equal((await removeProductProfile(tx, current, 2)).status, 'deleted');
      assert.deepEqual(await removeProductProfile(tx, current, 2), { status: 'missing' });
      assert.deepEqual(await updateProductPrice(tx, current, 35_000, 2), { status: 'missing' });
    });
    assert.equal(await getProductProfile(pool, id), null);
    const history = await listProductChangeLogs(pool, { productId: id });
    assert.deepEqual(history.items.map(({ changeType }) => changeType), ['xóa', 'tạo']);
  } finally {
    await dropMigrationTables(pool);
  }
});

test('SQL Server rejecting the audit insert rolls back a price change and a deletion', integration, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    const id = await createProduct(pool);
    const before = await getProductProfile(pool, id);
    const history = await listProductChangeLogs(pool, { productId: id });
    await pool.request().query(`
      ALTER TABLE dbo.product_change_log ADD CONSTRAINT CK_test_reject_actor CHECK (actor_id <> 2);
    `);
    for (const write of [
      (tx, current) => updateProductPrice(tx, current, 35_000, 2),
      (tx, current) => removeProductProfile(tx, current, 2),
    ]) {
      await assert.rejects(withLockedProduct(pool, id, write), /CK_test_reject_actor/);
      assert.deepEqual(await getProductProfile(pool, id), before);
      assert.deepEqual(await listProductChangeLogs(pool, { productId: id }), history);
    }
  } finally {
    await dropMigrationTables(pool);
  }
});

test('history combines UTC filters and pages deterministically across equal timestamps', integration, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    await pool.request().query(`
      WITH numbers AS (SELECT 1 AS n UNION ALL SELECT n + 1 FROM numbers WHERE n < 23)
      INSERT INTO dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id, created_at)
      SELECT 17, 'BO-NAM', N'Thịt bò nạm', N'đổi giá', N'[]', 1,
        CASE WHEN n = 1 THEN '2026-12-24T17:00:00' ELSE '2026-12-25T16:00:00' END FROM numbers;
      INSERT INTO dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id, created_at)
      VALUES (18, 'BO-BAP', N'Bắp bò', N'đổi giá', N'[]', 1, '2026-12-25T16:00:00'),
             (17, 'BO-NAM', N'Thịt bò nạm', N'tạo', N'[]', 1, '2026-12-25T16:00:00'),
             (17, 'BO-NAM', N'Thịt bò nạm', N'đổi giá', N'[]', 1, '2026-12-24T16:59:59.9999999'),
             (17, 'BO-NAM', N'Thịt bò nạm', N'đổi giá', N'[]', 1, '2026-12-25T17:00:00');
    `);
    const from = new Date('2026-12-24T17:00:00Z');
    const before = new Date('2026-12-25T17:00:00Z');
    const filters = { productId: 17, changeType: 'đổi giá', from, before };
    const first = await listProductChangeLogs(pool, filters);
    const second = await listProductChangeLogs(pool, { ...filters, page: 2 });
    assert.deepEqual([first.total, first.page, first.pageSize, first.items.length], [23, 1, 20, 20]);
    assert.deepEqual([second.total, second.page, second.pageSize, second.items.length], [23, 2, 20, 3]);
    const tiedIds = [...first.items, ...second.items.slice(0, -1)].map(({ id }) => id);
    assert.equal(new Set(tiedIds).size, 22);
    assert.deepEqual(tiedIds, [...tiedIds].sort((a, b) => b - a));
    assert.equal(second.items.at(-1).createdAt.toISOString(), from.toISOString());
    assert.equal(second.items.at(-1).changes, '[]');
    assert.deepEqual(await listProductChangeLogs(pool, { ...filters, page: 3 }), { items: [], total: 23, page: 3, pageSize: 20 });
    assert.equal((await listProductChangeLogs(pool)).total, 27);
  } finally {
    await dropMigrationTables(pool);
  }
});

test('the file-save guard runs on the locked current profile before writes and cleans staged files on rejection', integration, async (t) => {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    const id = await createProduct(pool);
    const files = { image: { bytes: Buffer.from('replacement image already validated') } };
    const staged = new Map();
    const storage = {
      put(bytes) { staged.set('staged-image', bytes); return 'staged-image'; },
      remove(key) { assert.ok(staged.delete(key)); },
    };
    const old = await getProductProfile(pool, id);
    const failure = new Error('reference guard rejected the update');
    const guard = async (transaction, current, candidate) => {
      assert.deepEqual(current, old);
      assert.equal(candidate.imageKey, 'staged-image');
      assert.equal(candidate.unit, 'khay');
      assert.deepEqual(await getProductProfile(transaction, id), old);
      assert.equal((await listProductChangeLogs(transaction, { productId: id })).total, 1);
      await assert.rejects(pool.request().input('id', sql.Int, id).query(`
        SELECT id FROM dbo.product WITH (UPDLOCK, NOWAIT) WHERE id = @id
      `), /lock request time out/i);
      throw failure;
    };
    await assert.rejects(saveProductProfileWithFiles(pool, storage, {
      id, fields: { unit: 'khay' }, files, actorId: 2, beforeUpdate: guard,
    }), (error) => error === failure);
    assert.equal(staged.size, 0);
    assert.deepEqual(await getProductProfile(pool, id), old);
    assert.equal((await listProductChangeLogs(pool, { productId: id })).total, 1);

    const accepted = await saveProductProfileWithFiles(pool, storage, {
      id, fields: { unit: 'khay' }, files, actorId: 2,
      async beforeUpdate(transaction, current, candidate) {
        assert.equal((await getProductProfile(transaction, id)).unit, current.unit);
        assert.equal(candidate.unit, 'khay');
      },
    });
    assert.equal(accepted.status, 'updated');
    assert.equal(accepted.product.unit, 'khay');
    assert.equal(accepted.product.imageKey, 'staged-image');
    assert.equal(staged.size, 1);
  } finally {
    await dropMigrationTables(pool);
  }
});
