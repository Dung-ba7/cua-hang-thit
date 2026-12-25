import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';

import { createApp } from '../backend/src/app.js';
import { applyMigrations } from '../backend/src/config/database.js';
import { createFileStorage } from '../backend/src/config/file-storage.js';
import { dropMigrationTables, openTestDatabase, skipWithoutTestDatabase } from './helpers/sqlserver-test-database.js';

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.7\n%%EOF\n');
const staff = { userId: 10, role: 'Staff', csrfVerified: true };
const manager = { userId: 11, role: 'quản lý', csrfVerified: true };

async function startApp(t, app) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  const base = `http://127.0.0.1:${server.address().port}/api/internal`;
  return (resource, init) => fetch(`${base}/${resource}`, init);
}

async function expectJson(request, status) {
  const response = await request;
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  return data;
}

const json = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('the default app denies Product endpoints and does not accept client-supplied identity', async (t) => {
  const request = await startApp(t, createApp());
  const denied = await expectJson(request('categories', { headers: { 'X-Role': 'Staff', 'X-User-Id': '11' } }), 401);
  assert.equal(denied.code, 'AUTHORIZATION_DENIED');
});

test('composed Product API uses SQL Server, local files and the injected Product ports', {
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);
  const dir = await mkdtemp(join(tmpdir(), 'product-management-http-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let session = staff;
  let referenced = false;
  let stock = { expiringStockQuantity: 200, freshStockQuantity: 1000, costPrice: 250000 };
  const batches = [];
  const request = await startApp(t, createApp({ productManagement: {
    pool, storage: createFileStorage(dir), resolveSession: () => session,
    warehouse: {
      getProductsSnapshot(skus) {
        batches.push(skus);
        return new Map(skus.map((sku) => [sku, stock]));
      },
      hasProductReference(_key, transaction) { assert.ok(transaction); return referenced; },
    },
    orders: {
      getMinimumWeightGrams: () => 100,
      hasProductReference: () => false,
      getActiveOffer({ stock: snapshot }, transaction) {
        assert.ok(transaction);
        assert.deepEqual(snapshot, stock);
        return 29000;
      },
    },
  } }));

  try {
    await applyMigrations(pool);
    assert.equal((await expectJson(request('categories'), 200)).items.length, 7);
    const { category } = await expectJson(request('categories', json('POST', { name: 'Danh mục thử', role: 'quản lý' })), 201);
    assert.equal((await expectJson(request('categories', json('POST', { name: 'DANH MỤC THỬ' })), 409)).code, 'CATEGORY_NAME_EXISTS');
    assert.equal((await expectJson(request(`categories/${category.id}`, json('PATCH', { name: 'Không được đổi' })), 403)).code, 'AUTHORIZATION_DENIED');

    const form = new FormData();
    for (const [key, value] of Object.entries({ code: 'BO-NAM', name: 'Thịt bò nạm', categoryId: category.id,
      productType: 'thịt cắt', unit: 'kg', storageType: 'mát', description: 'Thịt bò tươi', origin: 'Đà Lạt', storageInstructions: 'Bảo quản lạnh' })) {
      form.set(key, String(value));
    }
    form.set('image', new Blob([png], { type: 'image/png' }), 'bo.png');
    form.set('vetCertificate', new Blob([pdf], { type: 'application/pdf' }), 'thu-y.pdf');
    form.set('foodSafetyCertificate', new Blob([pdf], { type: 'application/pdf' }), 'attp.pdf');
    const { product } = await expectJson(request('products', { method: 'POST', body: form }), 201);
    const path = `products/${product.id}`;
    assert.equal(product.price, null);
    assert.equal(product.displayStatus, 'tạm ngừng');
    assert.equal(product.documents.length, 2);
    const invalid = new FormData();
    invalid.set('image', '');
    assert.equal((await expectJson(request(path, { method: 'PATCH', body: invalid }), 400)).code, 'INVALID_IMAGE');
    assert.equal((await expectJson(request(`${path}/price`, json('PATCH', { price: 35000 })), 403)).code, 'AUTHORIZATION_DENIED');

    const detail = await expectJson(request(`${path}/documents/${encodeURIComponent('kiểm dịch thú y')}`).then(async (response) => {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Content-Type'), 'application/pdf');
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), pdf);
      return request(path);
    }), 200);
    assert.equal(detail.product.costPrice, 25000);
    session = manager;
    assert.equal((await expectJson(request(`${path}/price`, json('PATCH', { price: 29000 })), 409)).code, 'PRODUCT_IN_USE');
    const price = await expectJson(request(`${path}/price`, json('PATCH', { price: 35000 })), 200);
    assert.equal(price.changed, true);
    assert.equal(price.product.displayStatus, 'tạm ngừng');
    assert.equal((await expectJson(request(`${path}/price`, json('PATCH', { price: 35000 })), 200)).changed, false);
    assert.equal((await expectJson(request(`${path}/status`, json('PATCH', { status: 'đang bán' })), 200)).product.displayStatus, 'đang bán');

    stock = { ...stock, expiringStockQuantity: 0, freshStockQuantity: 0 };
    const page = await expectJson(request('products?status=' + encodeURIComponent('hết hàng')), 200);
    assert.deepEqual(page.items.map((row) => [row.id, row.displayStatus]), [[product.id, 'hết hàng']]);
    assert.deepEqual(batches.at(-1), ['BO-NAM']);
    referenced = true;
    assert.equal((await expectJson(request(path, { method: 'DELETE' }), 409)).code, 'PRODUCT_IN_USE');
    referenced = false;
    assert.equal((await request(path, { method: 'DELETE' })).status, 204);
    const logs = (await expectJson(request(`product-change-logs?productId=${product.id}`), 200)).items;
    assert.deepEqual(logs.map(({ changeType }) => changeType), ['xóa', 'đổi trạng thái', 'đổi giá', 'tạo']);
    assert.equal((await expectJson(request(path), 404)).code, 'PRODUCT_NOT_FOUND');
  } finally {
    await dropMigrationTables(pool);
  }
});
