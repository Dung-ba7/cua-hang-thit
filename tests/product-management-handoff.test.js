import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

import { createApp } from '../backend/src/app.js';
import { applyMigrations } from '../backend/src/config/database.js';
import { createFileStorage } from '../backend/src/config/file-storage.js';
import { dropMigrationTables, openTestDatabase, testConnectionString } from './helpers/sqlserver-test-database.js';

const enabled = process.env.PRODUCT_HANDOFF_TEST === '1';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.7\n%%EOF\n');

function productForm(code, name) {
  const form = new FormData();
  const fields = { code, name, categoryId: '2', productType: 'thịt cắt', unit: 'kg', storageType: 'mát',
    description: 'Hồ sơ dùng cho kiểm thử bàn giao Product', origin: 'Đà Lạt', storageInstructions: 'Giữ lạnh' };
  for (const [field, value] of Object.entries(fields)) form.set(field, value);
  form.set('image', new Blob([png], { type: 'image/png' }), 'anh.png');
  form.set('vetCertificate', new Blob([pdf], { type: 'application/pdf' }), 'thu-y.pdf');
  form.set('foodSafetyCertificate', new Blob([pdf], { type: 'application/pdf' }), 'attp.pdf');
  return form;
}

function jsonInit(method, value) {
  return { method, body: JSON.stringify(value), headers: { 'Content-Type': 'application/json' } };
}

async function expectResponse(response, status) {
  assert.equal(response.status, status);
  if (status === 204) return null;
  return response.json();
}

function validateHandoff(handoff) {
  assert.ok(handoff && typeof handoff === 'object', 'The host provider must return a handoff object');
  for (const method of ['approveIntake', 'readOrderProduct', 'confirmOrder', 'readConfirmedOrderPrice', 'activateOffer', 'dispose']) {
    assert.equal(typeof handoff[method], 'function', `Live handoff is missing ${method}`);
  }
  assert.equal(typeof handoff.resolveSession, 'function', 'The host must provide real session resolution');
  assert.ok(handoff.warehouse && handoff.orders, 'The host must provide real Warehouse and Orders adapters');
  assert.ok(handoff.headers?.staff && handoff.headers?.manager, 'Use real Staff and manager sessions from the test host');
}

// Uses a provider supplied by the host application, never the in-repo fixture adapters.
test('live Product handoff preserves confirmed orders, valid prices and references', {
  skip: !enabled && 'Set PRODUCT_HANDOFF_TEST=1 and supply the host integration provider.',
  timeout: 90_000,
}, async (t) => {
  const providerPath = process.env.PRODUCT_HANDOFF_PROVIDER_MODULE;
  assert.ok(providerPath && isAbsolute(providerPath), 'Set PRODUCT_HANDOFF_PROVIDER_MODULE to an absolute path to the host provider');
  assert.ok(testConnectionString, 'Set SQLSERVER_TEST_CONNECTION_STRING to a dedicated empty handoff test database');
  const { openProductHandoff } = await import(pathToFileURL(providerPath).href);
  assert.equal(typeof openProductHandoff, 'function', 'The host provider must export openProductHandoff');

  const pool = await openTestDatabase(t);
  const directory = await mkdtemp(join(tmpdir(), 'freshmeat-live-handoff-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const storage = createFileStorage(directory);
  let server;
  let handoff;
  try {
    await applyMigrations(pool);
    handoff = await openProductHandoff({ pool });
    validateHandoff(handoff);
    const app = createApp({ productManagement: {
      pool, storage, resolveSession: (request) => handoff.resolveSession(request),
      warehouse: handoff.warehouse, orders: handoff.orders,
    } });
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/internal`;
    function request(path, role, init = {}) {
      const headers = new Headers(handoff.headers[role]);
      for (const [name, value] of new Headers(init.headers)) headers.set(name, value);
      return fetch(`${base}/${path}`, { ...init, headers });
    }

    const { product } = await expectResponse(await request('products', 'staff', {
      method: 'POST', body: productForm('HANDOFF-BO', 'Bò thử bàn giao'),
    }), 201);
    const path = `products/${product.id}`;
    const key = { productId: product.id, code: product.code };
    assert.equal(product.price, null);
    assert.equal(product.displayStatus, 'tạm ngừng');
    assert.equal((await request(`${path}/price`, 'staff', jsonInit('PATCH', { price: 45000 }))).status, 403);

    assert.equal(await handoff.approveIntake(key), true, 'An actual approved intake must reference the Product SKU');
    const inStock = (await expectResponse(await request(path, 'staff'), 200)).product;
    assert.ok(inStock.stock.expiring > 0 && inStock.stock.fresh > 0);
    assert.ok(inStock.costPrice > 0);
    assert.equal(inStock.displayStatus, 'tạm ngừng');

    const price = await expectResponse(await request(`${path}/price`, 'manager', jsonInit('PATCH', { price: 45000 })), 200);
    assert.equal(price.product.displayStatus, 'tạm ngừng');
    assert.equal(price.product.price, 45000);
    const opened = await expectResponse(await request(`${path}/status`, 'manager', jsonInit('PATCH', { status: 'đang bán' })), 200);
    assert.equal(opened.product.displayStatus, 'đang bán');
    assert.deepEqual(await handoff.readOrderProduct(key), { code: product.code, price: 45000, status: 'đang bán' });

    const orderId = await handoff.confirmOrder(key);
    assert.ok(orderId, 'Orders must confirm a real order for the fixture SKU');
    assert.equal(await handoff.readConfirmedOrderPrice({ orderId, ...key }), 45000);
    await handoff.activateOffer({ ...key, price: 30000 });

    const invalidUnit = new FormData();
    invalidUnit.set('unit', 'khay');
    const guarded = await Promise.all([
      request(`${path}/price`, 'manager', jsonInit('PATCH', { price: 30000 })),
      request(path, 'manager', { method: 'PATCH', body: invalidUnit }),
      request(path, 'manager', { method: 'DELETE' }),
    ]);
    for (const response of guarded) assert.equal((await expectResponse(response, 409)).code, 'PRODUCT_IN_USE');
    const updated = await expectResponse(await request(`${path}/price`, 'manager', jsonInit('PATCH', { price: 42000 })), 200);
    assert.equal(updated.product.price, 42000);
    assert.equal(updated.product.unit, 'kg');
    const paused = await expectResponse(await request(`${path}/status`, 'manager', jsonInit('PATCH', {
      status: 'tạm ngừng', reason: 'Kiểm tra bàn giao',
    })), 200);
    assert.equal(paused.product.displayStatus, 'tạm ngừng');
    assert.equal(await handoff.readConfirmedOrderPrice({ orderId, ...key }), 45000);
    const history = (await expectResponse(await request(`product-change-logs?productId=${product.id}`, 'manager'), 200)).items;
    assert.deepEqual(history.map(({ changeType }) => changeType), ['đổi trạng thái', 'đổi giá', 'đổi trạng thái', 'đổi giá', 'tạo']);
    assert.equal(history[0].reason, 'Kiểm tra bàn giao');

    const { product: race } = await expectResponse(await request('products', 'staff', {
      method: 'POST', body: productForm('HANDOFF-RACE', 'Bò thử tranh chấp'),
    }), 201);
    const [approved, deletion] = await Promise.all([
      handoff.approveIntake({ productId: race.id, code: race.code }),
      request(`products/${race.id}`, 'manager', { method: 'DELETE' }),
    ]);
    assert.equal(typeof approved, 'boolean', 'The provider must distinguish a missing Product from unexpected failures');
    if (approved) assert.equal((await expectResponse(deletion, 409)).code, 'PRODUCT_IN_USE');
    else await expectResponse(deletion, 204);
  } finally {
    try {
      if (server?.listening) {
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      }
    } finally {
      try {
        await handoff?.dispose?.();
      } finally {
        await dropMigrationTables(pool);
      }
    }
  }
});
