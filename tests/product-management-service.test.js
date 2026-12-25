import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parseChangeLogQuery, parseProductListQuery } from '../backend/src/dtos/product-management/request.js';
import { toChangeLogEntry, toProductDetail } from '../backend/src/dtos/product-management/response.js';
import { createProductManagementService } from '../backend/src/services/product-management-services.js';

const manager = { userId: 12, role: 'quản lý' };
const staff = { userId: 19, role: 'Staff' };
const active = 'đang bán';
const suspended = 'tạm ngừng';
const fields = {
  code: 'BO-NAM', name: 'Bò nạm', categoryId: 2, productType: 'thịt cắt', unit: 'kg', storageType: 'mát',
  description: 'Bò tươi', origin: 'Đà Lạt', storageInstructions: 'Giữ lạnh',
};
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.7\n%%EOF\n');
const files = {
  image: { bytes: png, fileName: 'bo.png' },
  vetCertificate: { bytes: pdf, fileName: 'kiem-dich.pdf' },
  foodSafetyCertificate: { bytes: pdf, fileName: 'attp.pdf' },
};
const documents = [
  { documentType: 'kiểm dịch thú y', fileName: 'kiem-dich.pdf', mimeType: 'application/pdf', sizeBytes: pdf.length, storageKey: 'key-2' },
  { documentType: 'an toàn thực phẩm', fileName: 'attp.pdf', mimeType: 'application/pdf', sizeBytes: pdf.length, storageKey: 'key-3' },
];
const profile = {
  ...fields, id: 7, categoryName: 'Thịt bò', status: active, price: 35_000, imageKey: 'key-1', documents,
  createdBy: staff.userId, updatedBy: manager.userId, createdAt: new Date('2026-12-24T00:00Z'), updatedAt: new Date('2026-12-25T00:00Z'),
};
const draft = { ...profile, status: suspended, price: null, updatedBy: staff.userId };
const enabledCategory = { id: 2, name: 'Thịt bò', status: 'đang dùng' };
const stock = (expiringStockQuantity = 0, freshStockQuantity = 0, costPrice = null) => ({
  expiringStockQuantity, freshStockQuantity, costPrice,
});
const stockMap = (value) => new Map([[profile.code, value]]);
const expectCode = (code, properties = {}) => ({ code, ...properties });

// Chạy repository thật; chỉ thay giao tiếp với SQL Server bằng các phản hồi theo thứ tự.
function scriptedPool(t, steps) {
  const events = [];
  const transactions = [];
  function request(tx) {
    const params = {};
    return {
      input(name, _type, value) {
        params[name] = value;
        return this;
      },
      async query(sql) {
        const text = sql.replace(/\s+/g, ' ').trim();
        const next = steps.shift();
        assert.ok(next, `Unexpected SQL: ${text}`);
        const [pattern, handler] = next;
        assert.match(text, pattern);
        const rows = typeof handler === 'function' ? handler(params, tx, text) : handler;
        return Array.isArray(rows) ? { recordset: rows } : rows ?? { recordset: [] };
      },
    };
  }
  const pool = {
    request: () => request(),
    transaction() {
      const tx = {
        begin: async () => { events.push('begin'); },
        request: () => request(tx),
        commit: async () => { events.push('commit'); },
        rollback: async () => { events.push('rollback'); },
      };
      transactions.push(tx);
      return tx;
    },
  };
  t.after(() => assert.equal(steps.length, 0, 'all scripted SQL calls were consumed'));
  return { pool, events, transactions };
}

function detail(row, lock = false) {
  const pattern = lock ? /FROM dbo\.product AS p WITH \(UPDLOCK, HOLDLOCK\) .*p\.id = @id/ : /LEFT JOIN dbo\.product_document AS d/;
  if (!row) return [pattern, []];
  const { documents: docs, ...product } = row;
  return [pattern, docs.length ? docs.map((document) => ({ ...product, ...document })) : [product]];
}

function log(type, actor, verify = () => {}) {
  return [/INSERT INTO dbo\.product_change_log/, (params, tx) => {
    assert.ok(tx);
    assert.equal(params.type, type);
    assert.equal(params.actorId, actor.userId);
    verify(JSON.parse(params.changes), params);
  }];
}

function memoryStorage(initial = new Map()) {
  let count = initial.size;
  return {
    stored: initial,
    async put(bytes) {
      const key = `key-${++count}`;
      initial.set(key, bytes);
      return key;
    },
    async read(key) {
      if (!initial.has(key)) throw Object.assign(new Error('missing'), { code: 'ENOENT' });
      return initial.get(key);
    },
    async remove(key) { initial.delete(key); },
  };
}

test('denies anonymous/customer calls and Staff management calls before touching any adapter', async () => {
  const never = new Proxy({}, { get() { assert.fail('unauthorized adapter access'); } });
  const service = createProductManagementService({ pool: never, storage: never, warehouse: never, orders: never });
  const staffActions = ['listCategories', 'createCategory', 'listProducts', 'getProduct', 'createProduct', 'updateProduct', 'readImage', 'readDocument'];
  const managerActions = ['renameCategory', 'updateCategoryStatus', 'deleteCategory', 'deleteProduct', 'updatePrice', 'updateStatus', 'listChangeLogs'];
  for (const method of [...staffActions, ...managerActions]) {
    await assert.rejects(service[method](null), expectCode('AUTHORIZATION_DENIED', { status: 401 }));
    await assert.rejects(service[method]({ userId: 1, role: 'Khách hàng' }), expectCode('AUTHORIZATION_DENIED', { status: 403 }));
  }
  for (const method of managerActions) await assert.rejects(service[method](staff), expectCode('AUTHORIZATION_DENIED', { status: 403 }));
  for (const field of ['price', 'status']) {
    await assert.rejects(service.createProduct(staff, { fields: { [field]: '' } }), expectCode('AUTHORIZATION_DENIED'));
    await assert.rejects(service.updateProduct(staff, profile.id, { fields: { [field]: null } }), expectCode('AUTHORIZATION_DENIED'));
  }
});

test('normalizes category input, translates conflicts and only deletes empty categories', async (t) => {
  const { pool, events } = scriptedPool(t, [
    [/ORDER BY name COLLATE/, [enabledCategory]],
    [/INSERT INTO dbo\.category/, ({ name, status }) => { assert.equal(name, 'Thịt bò'); assert.equal(status, 'đang dùng'); return [enabledCategory]; }],
    [/INSERT INTO dbo\.category/, () => { throw Object.assign(new Error('UX_category_name'), { number: 2601 }); }],
    [/UPDATE dbo\.category SET name/, [{ ...enabledCategory, name: 'Bò' }]],
    [/UPDATE dbo\.category SET status/, [{ ...enabledCategory, status: 'ngừng dùng' }]],
    [/UPDATE dbo\.category SET status/, [enabledCategory]],
    [/FROM dbo\.category WITH \(XLOCK, HOLDLOCK\)/, [enabledCategory]],
    [/COUNT\(\*\) AS productCount/, [{ productCount: 1 }]],
    [/FROM dbo\.category WITH \(XLOCK, HOLDLOCK\)/, [enabledCategory]],
    [/COUNT\(\*\) AS productCount/, [{ productCount: 0 }]],
    [/DELETE FROM dbo\.category/, []],
    [/UPDATE dbo\.category SET name/, []],
  ]);
  const service = createProductManagementService({ pool });
  assert.deepEqual(await service.listCategories(staff), [enabledCategory]);
  assert.deepEqual(await service.createCategory(staff, { name: '  Thịt bò  ' }), enabledCategory);
  await assert.rejects(service.createCategory(manager, { name: 'thịt bò' }), expectCode('CATEGORY_NAME_EXISTS', { details: { name: 'thịt bò' } }));
  assert.equal((await service.renameCategory(manager, '2', { name: ' Bò ' })).name, 'Bò');
  assert.equal((await service.updateCategoryStatus(manager, 2, { status: 'ngừng dùng' })).status, 'ngừng dùng');
  assert.deepEqual(await service.updateCategoryStatus(manager, 2, { status: 'đang dùng' }), enabledCategory);
  await assert.rejects(service.deleteCategory(manager, 2), expectCode('CATEGORY_IN_USE', { details: { productCount: 1 } }));
  await service.deleteCategory(manager, 2);
  await assert.rejects(service.renameCategory(manager, 8, { name: 'Bò' }), expectCode('CATEGORY_NOT_FOUND', { details: { categoryId: 8 } }));
  assert.deepEqual(events, ['begin', 'commit', 'begin', 'commit']);
});

test('aggregates malformed profile fields and files before staging, and requires storage for valid uploads', async () => {
  const service = createProductManagementService();
  await assert.rejects(service.createProduct(manager, {
    fields: { ...fields, code: '?', name: ' ', price: -1, productType: 'set/combo', status: 'hết hàng' },
    files: { ...files, image: { ...files.image, bytes: pdf }, vetCertificate: null },
  }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field, code }) => [field, code]), [
      ['code', 'INVALID_INPUT'], ['name', 'INVALID_INPUT'], ['price', 'INVALID_PRICE'], ['unit', 'INVALID_INPUT'],
      ['status', 'INVALID_INPUT'], ['image', 'INVALID_IMAGE'], ['vetCertificate', 'INVALID_DOCUMENT'],
    ]);
    return true;
  });
  await assert.rejects(service.createProduct(staff, { fields, files }), expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 }));
  await assert.rejects(service.updatePrice(manager, 7, { price: '1.5' }), expectCode('INVALID_PRICE'));
});

test('rejects a non-object profile and IDs outside the SQL range before staging files', async () => {
  const service = createProductManagementService();
  await assert.rejects(service.createProduct(manager, { fields: [], files }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['fields']);
    return true;
  });
  await assert.rejects(service.createProduct(manager, {
    fields: { ...fields, categoryId: '2147483648', imageKey: 'external-key' }, files,
  }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['categoryId', 'imageKey']);
    return true;
  });
  await assert.rejects(service.getProduct(staff, '2147483648'), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['id']);
    return true;
  });
});

test('creates complete Staff and manager profiles and does not misreport unknown stock as zero', async (t) => {
  const variants = [
    { actor: staff, input: fields, expected: draft },
    { actor: manager, input: { ...fields, price: '35000' }, expected: profile },
    { actor: manager, input: { ...fields, price: '35000', status: suspended }, expected: { ...profile, status: suspended } },
    { actor: manager, input: fields, expected: { ...draft, updatedBy: manager.userId } },
  ];
  for (const { actor, input, expected } of variants) {
    const { documents: _, ...raw } = expected;
    const { pool, events } = scriptedPool(t, [
      [/FROM dbo\.category WITH \(XLOCK, HOLDLOCK\)/, [enabledCategory]],
      [/INSERT INTO dbo\.product \(/, ({ price, status, actorId, categoryId, imageKey }, tx) => {
        assert.ok(tx);
        assert.deepEqual({ price, status, actorId, categoryId, imageKey }, {
          price: expected.price, status: expected.status, actorId: actor.userId, categoryId: 2, imageKey: 'key-1',
        });
        return [{ id: 7 }];
      }],
      [/SELECT .*FROM dbo\.product WHERE id = @id/, [raw]],
      [/SELECT .*FROM dbo\.product_document/, []], [/UPDATE dbo\.product_document/, []],
      [/SELECT .*FROM dbo\.product_document/, []], [/UPDATE dbo\.product_document/, []],
      log('tạo', actor, (changes) => assert.deepEqual(changes.slice(-2).map(({ after }) => after.storageKey), ['key-2', 'key-3'])),
      detail(expected),
    ]);
    const storage = memoryStorage();
    const warehouse = { getProductsSnapshot() { throw new Error('private adapter detail'); } };
    const service = createProductManagementService({ pool, storage, warehouse });
    const product = await service.createProduct(actor, { fields: { ...input, name: '  Bò nạm  ', categoryId: '2' }, files });
    assert.equal(product.status, expected.status);
    assert.equal(product.price, expected.price);
    assert.equal(product.displayStatus, product.status === active ? null : suspended);
    assert.deepEqual(toProductDetail(product).stock, { quantityUnit: 'g', expiring: null, fresh: null });
    assert.deepEqual(toProductDetail(product).category, { id: 2, name: 'Thịt bò' });
    assert.equal(toProductDetail(product).documents.length, 2);
    assert.equal(storage.stored.size, 3);
    assert.deepEqual(events, ['begin', 'commit']);
  }
});

test('maps only SKU and name uniqueness conflicts, cleans staged files, and rejects unavailable categories', async (t) => {
  for (const [index, code, details] of [
    ['UX_product_code', 'PRODUCT_CODE_EXISTS', { code: fields.code }],
    ['UX_product_name', 'PRODUCT_NAME_EXISTS', { name: fields.name }],
    ['PK_product', null],
    [null, 'CATEGORY_NOT_FOUND', { categoryId: 2 }],
  ]) {
    const steps = [[/FROM dbo\.category WITH \(XLOCK, HOLDLOCK\)/, index ? [enabledCategory] : []]];
    const sqlError = Object.assign(new Error(`SQL driver failed: ${index}`), { number: index === 'PK_product' ? 2627 : 2601 });
    if (index) steps.push([/INSERT INTO dbo\.product \(/, () => { throw sqlError; }]);
    const { pool, events } = scriptedPool(t, steps);
    const storage = memoryStorage();
    const save = createProductManagementService({ pool, storage }).createProduct(staff, { fields, files });
    await assert.rejects(save, code ? expectCode(code, { details }) : (error) => error === sqlError);
    assert.equal(storage.stored.size, 0);
    assert.deepEqual(events, ['begin', index ? 'rollback' : 'commit']);
  }
});

test('updates one document without reassigning the current category; no-op does not write', async (t) => {
  const updated = { ...profile, updatedBy: staff.userId, documents: [{ ...documents[0], storageKey: 'key-4', fileName: 'giay-moi.pdf' }, documents[1]] };
  const { documents: _, ...raw } = updated;
  const { pool, events } = scriptedPool(t, [
    detail(profile), detail(profile, true),
    [/SELECT .*FROM dbo\.product_document/, [documents[0]]],
    [/UPDATE dbo\.product_document/, ({ type, key }) => { assert.equal(type, documents[0].documentType); assert.equal(key, 'key-4'); }],
    [/UPDATE dbo\.product SET updated_by/, []],
    [/SELECT .*FROM dbo\.product WHERE id = @id/, [raw]],
    log('cập nhật', staff, (changes) => assert.deepEqual(changes.map(({ field }) => field), ['vetCertificate'])),
    detail(updated), detail(updated), detail(updated, true),
  ]);
  const storage = memoryStorage(new Map([['key-1', png], ['key-2', pdf], ['key-3', pdf]]));
  const service = createProductManagementService({ pool, storage });
  const input = { fields: { categoryId: '2' }, files: { vetCertificate: { bytes: pdf, fileName: 'giay-moi.pdf' } } };
  const result = await service.updateProduct(staff, 7, input);
  assert.equal(result.changed, true);
  assert.deepEqual(result.product.documents, updated.documents);
  assert.equal(storage.stored.has('key-2'), true);
  assert.equal((await service.updateProduct(staff, 7, { fields: { categoryId: '2', name: ' Bò nạm ' } })).changed, false);
  assert.deepEqual(events, ['begin', 'commit', 'begin', 'commit']);
});

test('rejects immutable fields, inactive category changes and invalid replacement files', async (t) => {
  const { pool } = scriptedPool(t, [detail(profile), detail(profile), detail(profile, true), [/FROM dbo\.category WITH \(XLOCK, HOLDLOCK\)/, []]]);
  const service = createProductManagementService({ pool });
  await assert.rejects(service.updateProduct(manager, 7, {
    fields: { code: 'NEW', price: 12, status: suspended }, files: { foodSafetyCertificate: null },
  }), (error) => {
    assert.deepEqual(new Set(error.fieldErrors.map(({ field }) => field)), new Set(['code', 'price', 'status', 'foodSafetyCertificate']));
    return true;
  });
  await assert.rejects(service.updateProduct(staff, 7, { fields: { categoryId: 3 } }), expectCode('CATEGORY_NOT_FOUND', { details: { categoryId: 3 } }));
});

test('discards a staged replacement if the product was deleted before the lock was acquired', async (t) => {
  const { pool } = scriptedPool(t, [detail(profile), detail(null, true)]);
  const previous = new Map([['key-1', png], ['key-2', pdf], ['key-3', pdf]]);
  const storage = memoryStorage(new Map(previous));
  const put = storage.put;
  const staged = [];
  storage.put = async (bytes) => {
    const key = await put(bytes);
    staged.push(key);
    return key;
  };
  const service = createProductManagementService({ pool, storage });
  await assert.rejects(service.updateProduct(staff, profile.id, { files: { image: files.image } }), expectCode('PRODUCT_NOT_FOUND'));
  assert.equal(staged.length, 1);
  assert.deepEqual(storage.stored, previous);
});

test('attempts every staged-file removal after rollback and preserves SQL and storage failures', async (t) => {
  const sqlFailure = new Error('SQL connection timed out reading the locked product');
  const storageFailure = Object.assign(new Error('Staged image is locked by another process'), { code: 'EBUSY' });
  const [lockedQuery] = detail(profile, true);
  const { pool, events } = scriptedPool(t, [detail(profile), [lockedQuery, () => { throw sqlFailure; }]]);
  const previous = new Map([['key-1', png], ['key-2', pdf], ['key-3', pdf]]);
  const storage = memoryStorage(new Map(previous));
  const remove = storage.remove;
  const attempted = [];
  storage.remove = (key) => {
    assert.deepEqual(events, ['begin', 'rollback']);
    attempted.push(key);
    if (key === 'key-4') throw storageFailure;
    return remove(key);
  };
  const service = createProductManagementService({ pool, storage });
  await assert.rejects(service.updateProduct(staff, profile.id, {
    files: { image: files.image, vetCertificate: files.vetCertificate },
  }), (error) => {
    assert.ok(error instanceof AggregateError);
    assert.equal(error.cause, sqlFailure);
    assert.deepEqual(error.errors, [storageFailure]);
    return true;
  });
  assert.deepEqual(new Set(attempted), new Set(['key-4', 'key-5']));
  assert.deepEqual(storage.stored, new Map([...previous, ['key-4', png]]));
});

test('revalidates the merged profile against the locked row after a concurrent type change', async (t) => {
  const before = { ...profile, unit: 'khay' };
  const concurrent = { ...before, productType: 'set/combo' };
  const { pool, events } = scriptedPool(t, [detail(before), detail(concurrent, true)]);
  const service = createProductManagementService({ pool });
  await assert.rejects(service.updateProduct(staff, 7, { fields: { unit: 'kg' } }), expectCode('INVALID_INPUT'));
  assert.deepEqual(events, ['begin', 'rollback']);
});

test('uses the locked transaction for both reference checks; reference or unknown result blocks removal and unit changes', async (t) => {
  const { pool, events, transactions } = scriptedPool(t, [detail(profile), detail(profile, true), detail(profile, true), detail(profile, true)]);
  const storage = memoryStorage();
  let hasLot = false;
  let hasOrder = true;
  const check = (key, tx) => {
    assert.deepEqual(key, { productId: 7, code: profile.code });
    assert.equal(tx, transactions.at(-1));
    assert.equal(events.at(-1), 'begin');
  };
  const service = createProductManagementService({ pool, storage,
    warehouse: { hasProductReference(key, tx) { check(key, tx); return hasLot; } },
    orders: { hasProductReference(key, tx) { check(key, tx); return hasOrder; } },
  });
  await assert.rejects(service.updateProduct(staff, 7, { fields: { unit: 'khay' }, files: { image: files.image } }),
    expectCode('PRODUCT_IN_USE', { details: { reason: 'order_reference' } }));
  assert.equal(storage.stored.size, 0);
  hasLot = true;
  await assert.rejects(service.deleteProduct(manager, 7), expectCode('PRODUCT_IN_USE', { details: { reason: 'warehouse_reference' } }));
  hasLot = false;
  hasOrder = undefined;
  await assert.rejects(service.deleteProduct(manager, 7), expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 }));
  assert.deepEqual(events, ['begin', 'rollback', 'begin', 'rollback', 'begin', 'rollback']);
});

test('allows a valid change to tray units only after both transaction-scoped reference checks clear', async (t) => {
  const updated = { ...profile, productType: 'set/combo', unit: 'khay', updatedBy: staff.userId };
  const { documents: _, ...raw } = updated;
  const { pool, transactions } = scriptedPool(t, [detail(profile), detail(profile, true),
    [/UPDATE dbo\.product SET product_type = @productType, unit = @unit/, []],
    [/SELECT .*FROM dbo\.product WHERE id = @id/, [raw]],
    log('cập nhật', staff, (changes) => assert.deepEqual(changes, [
      { field: 'productType', before: profile.productType, after: updated.productType },
      { field: 'unit', before: profile.unit, after: updated.unit },
    ])), detail(updated),
  ]);
  const checks = [];
  const referencePort = (name) => ({ hasProductReference({ productId }, tx) {
    assert.equal(productId, profile.id);
    assert.equal(tx, transactions[0]);
    checks.push(name);
    return false;
  } });
  const service = createProductManagementService({ pool, warehouse: referencePort('warehouse'), orders: referencePort('orders') });
  const { product, changed } = await service.updateProduct(staff, 7, { fields: { productType: 'set/combo', unit: 'khay' } });
  assert.equal(changed, true);
  assert.equal(product.unit, 'khay');
  assert.deepEqual(checks, ['warehouse', 'orders']);
});

test('deletes an unreferenced product and pages its retained change log with all DTO filters', async (t) => {
  const createdAt = new Date('2026-12-25T12:00Z');
  const changes = [{ field: 'code', before: profile.code, after: null }];
  const entry = { id: 50, productId: 7, productCode: profile.code, productName: profile.name, changeType: 'xóa',
    actorId: manager.userId, createdAt, reason: null, changes: JSON.stringify(changes) };
  const { pool, events } = scriptedPool(t, [
    detail(profile, true),
    [/DELETE FROM dbo\.product OUTPUT deleted.id/, [{ id: 7 }]],
    log('xóa', manager, (logged) => assert.ok(logged.some(({ field }) => field === 'foodSafetyCertificate'))),
    [/SELECT COUNT\(\*\) AS total .*ORDER BY created_at DESC, id DESC OFFSET/, (params) => {
      assert.deepEqual(params, { productId: 7, changeType: 'xóa', from: new Date('2026-12-24T17:00Z'), before: new Date('2026-12-25T17:00Z'), offset: 0, pageSize: 20 });
      return { recordsets: [[{ total: 1 }], [entry]] };
    }],
    detail(null),
  ]);
  const noRef = { hasProductReference: () => false };
  const service = createProductManagementService({ pool, warehouse: noRef, orders: noRef });
  await service.deleteProduct(manager, 7);
  const query = parseChangeLogQuery({ productId: '7', changeType: 'xóa', from: '2026-12-25', to: '2026-12-25' }).value;
  const page = await service.listChangeLogs(manager, query);
  assert.deepEqual(page, { items: [entry], total: 1, page: 1, pageSize: 20 });
  assert.deepEqual(toChangeLogEntry(page.items[0]).changes, changes);
  await assert.rejects(service.getProduct(staff, 7), expectCode('PRODUCT_NOT_FOUND'));
  assert.deepEqual(events, ['begin', 'commit']);
});

test('validates internal history dates and defaults a one-sided query to the first page', async (t) => {
  const from = new Date('2026-12-25T00:00:00+07:00');
  const { pool } = scriptedPool(t, [
    [/FROM dbo\.product_change_log WHERE created_at >= @from;/, (params) => {
      assert.deepEqual(params, { from, offset: 0, pageSize: 20 });
      return { recordsets: [[{ total: 0 }], []] };
    }],
  ]);
  const service = createProductManagementService({ pool });
  await assert.rejects(service.listChangeLogs(manager, { from: new Date(NaN), before: from.toISOString() }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['from', 'to']);
    return true;
  });
  await assert.rejects(service.listChangeLogs(manager, { from, before: new Date(from) }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['to']);
    return true;
  });
  assert.deepEqual(await service.listChangeLogs(manager, { from }), { items: [], total: 0, page: 1, pageSize: 20 });
});

test('guards price inside the write transaction, skips identical prices, and preserves business status', async (t) => {
  const { pool, events, transactions } = scriptedPool(t, [
    detail(profile, true), detail(profile, true), detail(profile, true), detail(draft, true),
    [/UPDATE dbo\.product SET price/, ({ price, actorId }) => {
      assert.equal(price, 28_000); assert.equal(actorId, manager.userId);
      return [{ price, updatedBy: actorId, updatedAt: profile.updatedAt }];
    }],
    log('đổi giá', manager, (changes) => assert.deepEqual(changes, [{ field: 'price', before: null, after: 28_000 }])),
  ]);
  let onHand = stock(50, 100, 35_005);
  let offer = 29_000;
  const offerCalls = [];
  const warehouse = { getProductsSnapshot(skus, tx) {
    assert.deepEqual(skus, [profile.code]);
    if (tx) assert.equal(tx, transactions.at(-1));
    return stockMap(onHand);
  } };
  const orders = {
    getMinimumWeightGrams(tx) { if (tx) assert.equal(tx, transactions.at(-1)); return 150; },
    getActiveOffer(input, tx) {
      offerCalls.push(input);
      assert.equal(tx, transactions.at(-1));
      assert.deepEqual(input, { productId: 7, code: profile.code, stock: onHand, minimumWeightGrams: 150 });
      return offer;
    },
  };
  const service = createProductManagementService({ pool, warehouse, orders });
  await assert.rejects(service.updatePrice(manager, 7, { price: 29_000 }), expectCode('PRODUCT_IN_USE', { details: { reason: 'active_offer', offerPrice: 29_000 } }));
  offer = undefined;
  await assert.rejects(service.updatePrice(manager, 7, { price: 28_000 }), expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 }));
  const unchanged = await service.updatePrice(manager, 7, { price: 35_000 });
  assert.equal(unchanged.product.price, 35_000);
  assert.equal(unchanged.changed, false);
  onHand = stock(0, 149);
  const { product: priced, changed } = await service.updatePrice(manager, 7, { price: 28_000 });
  assert.equal(changed, true);
  assert.equal(priced.status, suspended);
  assert.equal(priced.price, 28_000);
  assert.equal(offerCalls.length, 2);
  assert.deepEqual(events, ['begin', 'rollback', 'begin', 'rollback', 'begin', 'commit', 'begin', 'commit']);
});

test('updates a stocked tray with no active offer, but blocks a stocked tray when the offer adapter is missing', async (t) => {
  const tray = { ...profile, unit: 'khay' };
  const { pool, events, transactions } = scriptedPool(t, [detail(tray, true), detail(tray, true),
    [/UPDATE dbo\.product SET price/, [{ price: 27_000, updatedBy: manager.userId, updatedAt: profile.updatedAt }]], log('đổi giá', manager),
  ]);
  const onHand = stock(0, 1, 30_000);
  const warehouse = { getProductsSnapshot: () => stockMap(onHand) };
  const unavailable = createProductManagementService({ pool, warehouse, orders: { getMinimumWeightGrams: () => 100 } });
  await assert.rejects(unavailable.updatePrice(manager, 7, { price: 27_000 }), expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 }));
  const ready = createProductManagementService({ pool, warehouse, orders: {
    getMinimumWeightGrams: () => 100,
    getActiveOffer(input, tx) {
      assert.equal(tx, transactions[1]);
      assert.deepEqual(input, { productId: 7, code: profile.code, stock: onHand, minimumWeightGrams: 100 });
      return null;
    },
  } });
  const { product, changed } = await ready.updatePrice(manager, 7, { price: 27_000 });
  assert.equal(changed, true);
  assert.equal(product.price, 27_000);
  assert.equal(product.costPrice, 30_000);
  assert.equal(product.displayStatus, active);
  assert.deepEqual(events, ['begin', 'rollback', 'begin', 'commit']);
});

test('changes business status without inventory writes and distinguishes no price, no-op, and unknown stock', async (t) => {
  const { pool, events } = scriptedPool(t, [
    detail(draft, true), detail(profile, true), detail(profile, true),
    [/UPDATE dbo\.product SET status/, [{ status: suspended, updatedBy: manager.userId, updatedAt: profile.updatedAt }]],
    log('đổi trạng thái', manager, (changes, { reason }) => {
      assert.deepEqual(changes, [{ field: 'status', before: active, after: suspended }]);
      assert.equal(reason, 'Hết mùa');
    }),
    detail({ ...profile, status: suspended }, true),
    [/UPDATE dbo\.product SET status/, [{ status: active, updatedBy: manager.userId, updatedAt: profile.updatedAt }]],
    log('đổi trạng thái', manager, (_, { reason }) => assert.equal(reason, null)),
  ]);
  const service = createProductManagementService({ pool });
  await assert.rejects(service.updateStatus(manager, 7, { status: true }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['status']);
    return true;
  });
  await assert.rejects(service.updateStatus(manager, 7, { status: active }), expectCode('PRODUCT_NOT_AVAILABLE', { details: { status: suspended } }));
  await assert.rejects(service.updateStatus(manager, 7, { status: active }), expectCode('PRODUCT_NOT_AVAILABLE', { details: { status: active } }));
  await assert.rejects(service.updateStatus(manager, 7, { status: active, reason: 'Không áp dụng' }), expectCode('INVALID_INPUT'));
  const paused = await service.updateStatus(manager, 7, { status: suspended, reason: ' Hết mùa ' });
  assert.equal(paused.displayStatus, suspended);
  assert.equal(paused.expiringStockQuantity, null);
  const reopened = await service.updateStatus(manager, 7, { status: active });
  assert.equal(reopened.status, active);
  assert.equal(reopened.displayStatus, null);
  assert.deepEqual(events, ['begin', 'rollback', 'begin', 'rollback', 'begin', 'commit', 'begin', 'commit']);
});

test('propagates a warehouse snapshot programming error instead of returning unknown stock', async (t) => {
  const { pool, events } = scriptedPool(t, [
    detail(profile, true),
    [/UPDATE dbo\.product SET status/, [{ status: suspended, updatedBy: manager.userId, updatedAt: profile.updatedAt }]],
    log('đổi trạng thái', manager),
  ]);
  const failure = new TypeError('warehouse quantity accessor failed');
  const snapshot = stockMap({
    ...stock(),
    get freshStockQuantity() { throw failure; },
  });
  const service = createProductManagementService({
    pool,
    warehouse: { getProductsSnapshot: async () => snapshot },
  });

  await assert.rejects(service.updateStatus(manager, profile.id, { status: suspended }), (error) => error === failure);
  assert.deepEqual(events, ['begin', 'commit']);
});

test('combines catalogue filters and pages after batched stock, threshold, then Vietnamese name sorting', async (t) => {
  const catalogue = Array.from({ length: 22 }, (_, index) => ({ ...profile, id: index + 10, code: `BO-${index}`, name: `Bò ${String(index).padStart(2, '0')}` }));
  const notMatching = [{ ...profile, categoryId: 3 }, { ...profile, storageType: 'tươi' }, { ...profile, productType: 'set/combo' }, { ...profile, code: 'GA', name: 'Gà' }];
  const overloaded = [...catalogue.slice().reverse(), ...notMatching];
  const counts = new Map(catalogue.map(({ code }, i) => [code, i === 0 ? stock(0, 149) : i === 21 ? stock(150, 0, 40_005) : stock(0, 150)]));
  const { pool } = scriptedPool(t, [[/FROM dbo\.product AS p INNER JOIN/, overloaded], [/FROM dbo\.product AS p INNER JOIN/, overloaded], detail(profile)]);
  const batch = [];
  const warehouse = { getProductsSnapshot(skus) { batch.push(skus); return skus.length === 1 ? stockMap(stock(150, 1500, 40_005)) : counts; } };
  const service = createProductManagementService({ pool, warehouse, orders: { getMinimumWeightGrams: () => 150 } });
  const query = parseProductListQuery({ categoryId: '2', q: ' BÒ ', status: active, productType: 'thịt cắt', storageType: 'mát' }).value;
  const first = await service.listProducts(staff, query);
  assert.equal(first.items.length, 20);
  assert.equal(first.total, 21);
  assert.equal(first.items[0].code, 'BO-21');
  assert.equal(first.items[0].costPrice, 4001);
  assert.equal(first.items[1].code, 'BO-1');
  const second = await service.listProducts(manager, { ...query, page: 2 });
  assert.deepEqual(second.items.map(({ code }) => code), ['BO-20']);
  assert.deepEqual(batch.map(({ length }) => length), [22, 22]);
  const DTO = toProductDetail(await service.getProduct(staff, 7));
  assert.deepEqual(DTO.stock, { quantityUnit: 'g', expiring: 150, fresh: 1500 });
  assert.equal(DTO.displayStatus, active);
});

test('breaks catalogue sort ties by ID when distinct Product names collate equally', async (t) => {
  const first = { ...draft, name: 'Bò nạm 500 g' };
  // SQL Server can distinguish these spaces even though the Vietnamese ICU sort treats them alike.
  const second = { ...draft, id: first.id + 1, code: 'BO-NAM-500', name: 'Bò nạm 500\u00a0g' };
  const { pool } = scriptedPool(t, [[/FROM dbo\.product AS p INNER JOIN/, [second, first]]]);
  const warehouse = { getProductsSnapshot: (skus) => new Map(skus.map((code) => [code, stock()])) };
  const service = createProductManagementService({ pool, warehouse });
  const page = await service.listProducts(staff);
  assert.deepEqual(page.items.map(({ id }) => id), [first.id, second.id]);
});

test('returns the first empty page without stock dependencies when no catalogue records match', async (t) => {
  const { pool } = scriptedPool(t, [[/FROM dbo\.product AS p INNER JOIN/, [profile]]]);
  const service = createProductManagementService({ pool });
  assert.deepEqual(await service.listProducts(staff, { q: 'not-in-the-catalogue' }), {
    items: [], total: 0, page: 1, pageSize: 20,
  });
});

test('rejects missing stock and invalid thresholds without treating them as no stock; trays need no weight to display', async (t) => {
  const tray = { ...profile, unit: 'khay', productType: 'set/combo' };
  const { pool } = scriptedPool(t, [detail(tray), detail(tray), detail(tray), detail(profile), detail(draft)]);
  let snapshot = stockMap(stock(0, 1, 1234));
  const service = createProductManagementService({ pool, warehouse: { getProductsSnapshot: () => snapshot }, orders: { getMinimumWeightGrams: () => 0 } });
  assert.equal((await service.getProduct(staff, 7)).displayStatus, active);
  snapshot = stockMap(stock());
  assert.equal((await service.getProduct(staff, 7)).displayStatus, 'hết hàng');
  snapshot = new Map();
  await assert.rejects(service.getProduct(staff, 7), expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 }));
  snapshot = stockMap(stock(200));
  await assert.rejects(service.getProduct(staff, 7), expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 }));
  assert.equal((await service.getProduct(staff, 7)).displayStatus, suspended);
});

test('distinguishes an absent document from unreadable or corrupt stored Product assets', async (t) => {
  const { pool } = scriptedPool(t, [detail({ ...profile, documents: [] }), detail(profile), detail(profile), detail(profile)]);
  const storage = memoryStorage(new Map([['key-1', pdf], ['key-2', Buffer.alloc(0)]]));
  const read = storage.read;
  const requestedKeys = [];
  storage.read = (key) => {
    requestedKeys.push(key);
    if (key === 'key-3') throw Object.assign(new Error('Storage is offline'), { code: 'EIO' });
    return read(key);
  };
  const service = createProductManagementService({ pool, storage });
  await assert.rejects(service.readDocument(staff, profile.id, documents[0].documentType), expectCode('PRODUCT_NOT_FOUND'));
  assert.deepEqual(requestedKeys, []);
  const unavailable = expectCode('DEPENDENCY_UNAVAILABLE', { status: 503 });
  await assert.rejects(service.readImage(staff, profile.id), unavailable);
  await assert.rejects(service.readDocument(staff, profile.id, documents[0].documentType), unavailable);
  await assert.rejects(service.readDocument(staff, profile.id, documents[1].documentType), unavailable);
  assert.deepEqual(requestedKeys, ['key-1', 'key-2', 'key-3']);
});

test('rejects malformed internal SKU lookups and returns null for a valid unknown SKU', async (t) => {
  const { pool } = scriptedPool(t, [[/p\.code COLLATE .* = @code/, (params) => {
    assert.deepEqual(params, { code: 'BO-UNKNOWN' });
    return [];
  }]]);
  const service = createProductManagementService({ pool });
  for (const invalid of [12345, ' BO/NAM ']) {
    await assert.rejects(service.findForWarehouse(invalid), (error) => {
      assert.equal(error.code, 'INVALID_INPUT');
      assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['code']);
      return true;
    });
  }
  assert.equal(await service.findForWarehouse('  BO-UNKNOWN  '), null);
});

test('reads current assets by profile keys and returns narrowly scoped warehouse and order views', async (t) => {
  const lookup = detail(profile);
  const { pool } = scriptedPool(t, [detail(profile), detail(profile), detail(profile), lookup, detail(profile), detail(null)]);
  const storage = memoryStorage(new Map([['key-1', png], ['key-2', pdf]]));

  const service = createProductManagementService({ pool, storage,
    warehouse: { getProductsSnapshot: () => stockMap(stock(125, 900, 100)) },
  });
  assert.deepEqual(await service.readImage(staff, 7), { bytes: png, mimeType: 'image/png' });
  assert.deepEqual(await service.readDocument(manager, 7, documents[0].documentType), { bytes: pdf, mimeType: 'application/pdf', fileName: documents[0].fileName });
  await assert.rejects(service.readDocument(staff, 7, documents[1].documentType), expectCode('PRODUCT_NOT_FOUND'));
  await assert.rejects(service.readDocument(staff, 7, '../file'), expectCode('INVALID_INPUT'));
  assert.deepEqual(await service.findForWarehouse(' bo-nam '), { id: 7, code: fields.code, name: fields.name, productType: fields.productType, unit: 'kg', storageType: 'mát' });
  const view = await service.readForOrders(7);
  assert.equal(view.expiringStockQuantity, 125);
  assert.equal(view.freshStockQuantity, 900);
  assert.equal(view.status, active);
  for (const field of ['costPrice', 'updatedBy', 'updatedAt', 'createdBy', 'createdAt']) assert.ok(!(field in view));
  assert.deepEqual(view.documents, documents);
  assert.equal(await service.readForOrders(99), null);
});
