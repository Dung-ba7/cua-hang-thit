import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyMigrations } from '../backend/src/config/database.js';
import {
  deleteCategory, findCategoryById, findCategoryByName, insertCategory, listCategories,
  lockCategoryForAssignment, renameCategory, setCategoryStatus,
} from '../backend/src/repositories/product-management-repositories.js';
import {
  dropMigrationTables, insertTestProduct, openTestDatabase, skipWithoutTestDatabase,
} from './helpers/sqlserver-test-database.js';

const ACTIVE = 'đang dùng';
const INACTIVE = 'ngừng dùng';

async function withTestSchema(t) {
  const pool = await openTestDatabase(t);
  try {
    await applyMigrations(pool);
    return pool;
  } catch (error) {
    await dropMigrationTables(pool);
    throw error;
  }
}

// Dùng timeout trên kết nối tranh chấp để chứng minh nó không thể vượt qua khóa đã giữ.
async function assertBlockedByLock(pool, work) {
  const transaction = pool.transaction();
  await transaction.begin();
  try {
    await transaction.request().query('SET LOCK_TIMEOUT 200');
    await assert.rejects(work(transaction), (error) => error.number === 1222);
  } finally {
    try {
      await transaction.request().query('SET LOCK_TIMEOUT -1');
    } finally {
      await transaction.rollback();
    }
  }
}

async function withTransaction(pool, work) {
  const transaction = pool.transaction();
  await transaction.begin();
  try {
    const result = await work(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
}

test('category repository lists and updates categories without losing product references', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await withTestSchema(t);
  try {
    const names = (await listCategories(pool)).map(({ name }) => name);
    assert.deepEqual(names, [...names].sort(new Intl.Collator('vi').compare));
    assert.equal(names.length, 7);

    const { status, category } = await insertCategory(pool, 'Thịt vịt', ACTIVE);
    assert.equal(status, 'created');
    assert.deepEqual(await findCategoryById(pool, category.id), category);
    assert.deepEqual(await findCategoryByName(pool, 'THỊT VỊT'), category);
    assert.equal(await findCategoryByName(pool, 'Thịt vit'), null);
    assert.deepEqual(await insertCategory(pool, 'THỊT VỊT', ACTIVE), { status: 'name_taken' });
    await assert.rejects(insertCategory(pool, 'Tên khác', 'ẩn'), (error) => error.number === 547);

    const product = await insertTestProduct(pool, { category_id: category.id });
    assert.deepEqual(await renameCategory(pool, category.id, 'THỊT HEO'), { status: 'name_taken' });
    await assert.rejects(renameCategory(pool, category.id, ''), (error) => error.number === 547);
    const renamed = { ...category, name: 'Thịt vịt tươi' };
    assert.deepEqual(await renameCategory(pool, category.id, renamed.name), { status: 'renamed', category: renamed });
    assert.deepEqual(await setCategoryStatus(pool, category.id, INACTIVE), { status: 'updated', category: { ...renamed, status: INACTIVE } });
    assert.deepEqual(await insertCategory(pool, 'THỊT VỊT TƯƠI', ACTIVE), { status: 'name_taken' });
    assert.deepEqual(await deleteCategory(pool, category.id), { status: 'in_use', productCount: 1 });
    const result = await pool.request().input('id', product.id).query('SELECT category_id, status FROM dbo.product WHERE id = @id');
    assert.deepEqual(result.recordset, [{ category_id: category.id, status: 'tạm ngừng' }]);
    assert.deepEqual(await setCategoryStatus(pool, category.id, ACTIVE), { status: 'updated', category: renamed });

    const { category: unused } = await insertCategory(pool, 'Thịt dê', INACTIVE);
    assert.deepEqual(await deleteCategory(pool, unused.id), { status: 'deleted', category: unused });
    assert.equal(await findCategoryById(pool, unused.id), null);
    assert.deepEqual(await renameCategory(pool, unused.id, 'Tên mới'), { status: 'missing' });
    assert.deepEqual(await setCategoryStatus(pool, unused.id, ACTIVE), { status: 'missing' });
    assert.deepEqual(await deleteCategory(pool, unused.id), { status: 'missing' });
  } finally {
    await dropMigrationTables(pool);
  }
});

test('assignment, deletion and deactivation serialize on the same category', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await withTestSchema(t);
  try {
    const { category: assigned } = await insertCategory(pool, 'Danh mục đang gán', ACTIVE);
    await assert.rejects(lockCategoryForAssignment(pool, assigned.id), TypeError);
    await withTransaction(pool, async (assigning) => {
      assert.deepEqual(await lockCategoryForAssignment(assigning, assigned.id), assigned);
      await assertBlockedByLock(pool, (deleting) => deleteCategory(deleting, assigned.id));
      await insertTestProduct(assigning, { category_id: assigned.id });
    });
    assert.deepEqual(await deleteCategory(pool, assigned.id), { status: 'in_use', productCount: 1 });

    const { category: deactivated } = await insertCategory(pool, 'Danh mục sẽ ngừng dùng', ACTIVE);
    await withTransaction(pool, async (changing) => {
      await setCategoryStatus(changing, deactivated.id, INACTIVE);
      await assertBlockedByLock(pool, (assigning) => lockCategoryForAssignment(assigning, deactivated.id));
    });
    assert.equal(await withTransaction(pool, (assigning) => lockCategoryForAssignment(assigning, deactivated.id)), null);

    const { category: deleted } = await insertCategory(pool, 'Danh mục sẽ bị xóa', ACTIVE);
    await withTransaction(pool, async (deleting) => {
      assert.equal((await deleteCategory(deleting, deleted.id)).status, 'deleted');
      await assertBlockedByLock(pool, (assigning) => lockCategoryForAssignment(assigning, deleted.id));
    });
    assert.equal(await withTransaction(pool, (assigning) => lockCategoryForAssignment(assigning, deleted.id)), null);
  } finally {
    await dropMigrationTables(pool);
  }
});
