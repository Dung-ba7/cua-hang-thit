import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';

import express from 'express';

import { apiError } from '../backend/src/dtos/product-management/api-error.js';
import { validateProductFiles } from '../backend/src/models/product-management/product-files.js';
import { createProductManagementRouter } from '../backend/src/routes/product-management-routes.js';

const staff = { userId: 7, role: 'Staff' };
const manager = { userId: 9, role: 'quản lý' };
const verified = (actor) => ({ ...actor, csrfVerified: true });
const category = { id: 2, name: 'Thịt bò', status: 'đang dùng', internal: 'ignored' };
const documentType = 'kiểm dịch thú y';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64');
const pdf = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n');
const product = {
  id: 5, code: 'BO-NAM', name: 'Thịt bò nạm', categoryId: category.id, categoryName: category.name,
  productType: 'thịt cắt', unit: 'kg', storageType: 'mát', price: 35000, costPrice: 28000,
  expiringStockQuantity: 200, freshStockQuantity: 1000, displayStatus: 'đang bán', imageKey: 'image-key',
  description: 'Thịt bò nạm tươi', origin: 'Đà Lạt', storageInstructions: 'Bảo quản lạnh',
  updatedAt: new Date('2026-12-24T12:00:00Z'), updatedBy: manager.userId, imageStoragePath: 'private-image',
  documents: [{ documentType, fileName: 'kiểm dịch.pdf', mimeType: 'application/pdf', sizeBytes: pdf.length, storageKey: 'doc-key', storagePath: 'private-doc' }],
};

const page = (items, number = 1) => ({ items, total: items.length, page: number, pageSize: 20 });
const jsonBody = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const form = (parts) => {
  const body = new FormData();
  for (const part of parts) body.append(...part);
  return body;
};
const upload = (bytes, type) => new Blob([bytes], { type });

function serve(t, options) {
  const app = express();
  app.use('/api/internal', createProductManagementRouter(options));
  app.get('/api/internal/other', (_request, response) => response.sendStatus(204));
  return serveApp(t, app);
}

async function serveApp(t, app) {
  const server = createServer(app).listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  return (path, init) => fetch(new URL(path, `${base}/api/internal/`), init);
}

async function expectJson(response, status) {
  assert.equal(response.status, status, await response.clone().text());
  assert.match(response.headers.get('content-type'), /^application\/json\b/);
  return response.json();
}

async function expectError(response, status, code) {
  const body = await expectJson(response, status);
  assert.equal(body.code, code);
  assert.equal(typeof body.message, 'string');
  return body;
}

async function expectNoContent(response) {
  assert.equal(response.status, 204);
  assert.equal(await response.text(), '');
}

test('the standalone Product router denies reads and writes when constructed without options', async (t) => {
  const app = express();
  app.use('/api/internal', createProductManagementRouter());
  const request = await serveApp(t, app);

  await expectError(await request('products'), 401, 'AUTHORIZATION_DENIED');
  await expectError(await request('categories', jsonBody('POST', { name: category.name })), 401, 'AUTHORIZATION_DENIED');
});

test('Product routes deny by default, trust only the injected session, and check role/CSRF before parsing', async (t) => {
  let calls = 0;
  const service = new Proxy({}, { get: () => () => { calls += 1; } });
  const noResolver = await serve(t, { service });
  const spoofed = { headers: { 'x-role': 'manager', 'x-user-id': '9', 'x-csrf-verified': 'true' } };
  await expectError(await noResolver('products', spoofed), 401, 'AUTHORIZATION_DENIED');
  await expectNoContent(await noResolver('other'));

  let session = null;
  const request = await serve(t, { service, resolveSession: async () => session });
  await expectError(await request('products/5/image'), 401, 'AUTHORIZATION_DENIED');
  session = { ...manager, userId: 0, csrfVerified: true };
  await expectError(await request('products'), 401, 'AUTHORIZATION_DENIED');
  session = { userId: 99, role: 'customer', csrfVerified: true };
  await expectError(await request('products/5/documents/' + encodeURIComponent(documentType), spoofed), 403, 'AUTHORIZATION_DENIED');
  await expectError(await request('categories', jsonBody('POST', { name: 'Beef', role: 'manager' })), 403, 'AUTHORIZATION_DENIED');

  session = { ...manager, csrfVerified: 'true' };
  const badJson = { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{' };
  await expectError(await request('products/5/price', badJson), 403, 'AUTHORIZATION_DENIED');
  await expectError(await request('products/5', { method: 'DELETE' }), 403, 'AUTHORIZATION_DENIED');
  await expectError(await request('products', { method: 'POST', body: 'bad multipart' }), 403, 'AUTHORIZATION_DENIED');

  session = verified(staff);
  for (const [method, path] of [
    ['GET', 'product-change-logs'], ['PATCH', 'products/5/price'], ['PATCH', 'products/5/status'],
    ['DELETE', 'products/5'], ['PATCH', 'categories/2'], ['PATCH', 'categories/2/status'], ['DELETE', 'categories/2'],
  ]) {
    await expectError(await request(path, { method, headers: spoofed.headers }), 403, 'AUTHORIZATION_DENIED');
  }
  assert.equal(calls, 0);
});

test('category routes shape responses and pass only the permitted fields to the injected service', async (t) => {
  let session = verified(staff);
  const request = await serve(t, {
    resolveSession: () => session,
    service: {
      listCategories(actor) { assert.deepEqual(actor, staff); return [category]; },
      createCategory(actor, input) {
        assert.deepEqual(actor, staff);
        assert.deepEqual(input, { name: category.name });
        return category;
      },
      renameCategory(actor, id, input) {
        assert.deepEqual([actor, id, input], [manager, 2, { name: 'Thịt heo' }]);
        return { ...category, ...input };
      },
      updateCategoryStatus(actor, id, input) {
        assert.deepEqual([actor, id, input], [manager, 2, { status: 'ngừng dùng' }]);
        return { ...category, ...input };
      },
      deleteCategory(actor, id) { assert.deepEqual([actor, id], [manager, 2]); },
    },
  });
  const publicFields = { id: 2, name: category.name, status: category.status };
  assert.deepEqual(await expectJson(await request('categories'), 200), { items: [publicFields] });
  assert.deepEqual(await expectJson(await request('categories', jsonBody('POST', { name: category.name, userId: 99 })), 201), { category: publicFields });
  session = verified(manager);
  assert.deepEqual(await expectJson(await request('categories/2', jsonBody('PATCH', { name: 'Thịt heo' })), 200), { category: { ...publicFields, name: 'Thịt heo' } });
  assert.deepEqual(await expectJson(await request('categories/2/status', jsonBody('PATCH', { status: 'ngừng dùng' })), 200), { category: { ...publicFields, status: 'ngừng dùng' } });
  await expectNoContent(await request('categories/2', { method: 'DELETE' }));
});

test('product reads, price, status, deletion, and history use the declared service signatures', async (t) => {
  let session = staff;
  const request = await serve(t, {
    resolveSession: () => session,
    service: {
      listProducts(actor, query) {
        assert.deepEqual(actor, staff);
        assert.deepEqual(query, { categoryId: 2, status: 'hết hàng', productType: null, storageType: null, search: 'bò', page: 3 });
        return page([product], 3);
      },
      getProduct(actor, id) { assert.deepEqual([actor, id], [staff, 5]); return product; },
      updatePrice(actor, id, input) {
        assert.deepEqual([actor, id, input], [manager, 5, { price: 45000 }]);
        return { product: { ...product, ...input }, changed: true };
      },
      updateStatus(actor, id, input) {
        assert.deepEqual([actor, id, input], [manager, 5, { status: 'tạm ngừng', reason: 'Nghỉ bán' }]);
        return { ...product, displayStatus: input.status };
      },
      deleteProduct(actor, id) { assert.deepEqual([actor, id], [manager, 5]); },
      listChangeLogs(actor, query) {
        assert.deepEqual(actor, manager);
        assert.deepEqual(query, { productId: 5, changeType: null, from: new Date('2026-12-24T17:00:00Z'), before: null, page: 2 });
        return page([{
          id: 8, productId: 5, productCode: product.code, productName: product.name, actorId: manager.userId,
          changeType: 'đổi giá', changes: '[{"field":"price","before":35000,"after":45000}]', createdAt: product.updatedAt,
        }], 2);
      },
    },
  });
  const products = await expectJson(await request('products?' + new URLSearchParams({ categoryId: '2', status: 'hết hàng', q: ' bò ', page: '3' })), 200);
  assert.deepEqual(products.items[0].stock, { quantityUnit: 'g', expiring: 200, fresh: 1000 });
  assert.equal(products.page, 3);
  assert.equal(products.items[0].documents, undefined);
  const detail = (await expectJson(await request('products/5'), 200)).product;
  assert.equal(detail.documents[0].type, documentType);
  assert.equal(detail.updatedAt, '2026-12-24T12:00:00.000Z');
  assert.doesNotMatch(JSON.stringify(detail), /private-/);

  session = verified(manager);
  const price = await expectJson(await request('products/5/price', jsonBody('PATCH', { price: 45000, status: 'ignored' })), 200);
  assert.equal(price.product.price, 45000);
  assert.equal(price.changed, true);
  assert.equal((await expectJson(await request('products/5/status', jsonBody('PATCH', { status: 'tạm ngừng', reason: 'Nghỉ bán' })), 200)).product.displayStatus, 'tạm ngừng');
  await expectNoContent(await request('products/5', { method: 'DELETE' }));
  const logs = await expectJson(await request('product-change-logs?productId=5&from=2026-12-25&page=2'), 200);
  assert.equal(logs.page, 2);
  assert.deepEqual(logs.items[0].changes, [{ field: 'price', before: 35000, after: 45000 }]);
});

test('multipart preserves create status, selected upload bytes, and explicit bad replacements', async (t) => {
  let session = verified(manager);
  let updates = 0;
  const request = await serve(t, {
    resolveSession: () => session,
    service: {
      createProduct(actor, { fields, files }) {
        assert.deepEqual(fields, {
          code: 'BO-NAM', status: 'tạm ngừng', ...(actor.role === manager.role ? { price: '35000' } : {}),
        });
        assert.deepEqual(files.image, { fileName: 'bo.png', mimeType: 'image/png', bytes: new Uint8Array(png) });
        assert.deepEqual(Object.keys(files), ['image', 'vetCertificate', 'foodSafetyCertificate']);
        if (actor.role === staff.role) throw apiError('AUTHORIZATION_DENIED');
        assert.deepEqual(actor, manager);
        return { ...product, displayStatus: fields.status };
      },
      updateProduct(actor, id, { fields, files }) {
        updates += 1;
        assert.deepEqual([actor, id], [staff, 5]);
        if (Object.hasOwn(files, 'image')) {
          assert.equal(files.image, null);
          assert.equal(files.vetCertificate.bytes.length, 0);
          const { errors } = validateProductFiles(files);
          throw apiError(errors[0].code, { fieldErrors: errors });
        }
        assert.deepEqual(fields, { name: 'Tên mới' });
        assert.deepEqual(files, {});
        return { product: { ...product, ...fields }, changed: true };
      },
    },
  });
  const create = (withPrice) => form([
    ['code', 'BO-NAM'], ['status', 'tạm ngừng'], ['role', 'manager'], ...(withPrice ? [['price', '35000']] : []),
    ['image', upload(png, 'image/png'), 'bo.png'], ['vetCertificate', upload(pdf, 'application/pdf'), 'kiem-dich.pdf'],
    ['foodSafetyCertificate', upload(pdf, 'application/pdf'), 'attp.pdf'],
  ]);
  assert.equal((await expectJson(await request('products', { method: 'POST', body: create(true) }), 201)).product.displayStatus, 'tạm ngừng');
  session = verified(staff);
  await expectError(await request('products', { method: 'POST', body: create() }), 403, 'AUTHORIZATION_DENIED');
  const update = await expectJson(await request('products/5', { method: 'PATCH', body: form([['name', 'Tên mới']]) }), 200);
  assert.equal(update.product.name, 'Tên mới');
  assert.equal(update.changed, true);
  const invalid = form([['image', ''], ['vetCertificate', upload(new Uint8Array(), 'application/pdf'), 'empty.pdf']]);
  const invalidResponse = await expectError(await request('products/5', { method: 'PATCH', body: invalid }), 400, 'INVALID_IMAGE');
  assert.deepEqual(invalidResponse.fieldErrors.map(({ field, code }) => [field, code]), [['image', 'INVALID_IMAGE'], ['vetCertificate', 'INVALID_DOCUMENT']]);

  const duplicates = form([['name', 'A'], ['name', 'B'], ['image', ''], ['image', upload(png, 'image/png'), 'bo.png']]);
  const duplicateResponse = await expectError(await request('products/5', { method: 'PATCH', body: duplicates }), 400, 'INVALID_INPUT');
  assert.deepEqual(duplicateResponse.fieldErrors.map(({ field, code }) => [field, code]), [['name', 'INVALID_INPUT'], ['image', 'INVALID_IMAGE']]);
  assert.equal(updates, 2);
});

test('Product body limits and malformed input fail before service calls', async (t) => {
  const request = await serve(t, { resolveSession: () => verified(manager), service: {} });
  const raw = (method, contentType, body) => ({ method, headers: { 'Content-Type': contentType }, body });
  const multipartType = 'multipart/form-data; boundary=request-test';
  await expectError(await request('categories', jsonBody('POST', { name: 'x'.repeat(32 * 1024) })), 413, 'REQUEST_TOO_LARGE');
  await expectError(await request('products', raw('POST', multipartType, Buffer.alloc(26 * 1024 * 1024 + 1))), 413, 'REQUEST_TOO_LARGE');
  await expectError(await request('products', raw('POST', multipartType, 'not multipart')), 400, 'INVALID_INPUT');
  await expectError(await request('products', jsonBody('POST', {})), 400, 'INVALID_INPUT');
  const wrongJsonType = await expectError(await request('categories', raw('POST', 'text/plain', '{"name":"Beef"}')), 400, 'INVALID_INPUT');
  assert.match(wrongJsonType.message, /application\/json/);
  await expectError(await request('categories', raw('POST', 'application/json', '{')), 400, 'INVALID_INPUT');
  await expectError(await request('categories', jsonBody('POST', [])), 400, 'INVALID_INPUT');
  await expectError(await request('categories/0', jsonBody('PATCH', { name: 'new' })), 400, 'INVALID_INPUT');
  await expectError(await request('products/9007199254740992'), 400, 'INVALID_INPUT');
  await expectError(await request('products?page=0&q=a&q=b'), 400, 'INVALID_INPUT');
  await expectError(await request('products/5/documents/%GG'), 400, 'INVALID_INPUT');
});

test('service errors use safe JSON envelopes and keep useful business conflict details', async (t) => {
  const request = await serve(t, {
    resolveSession: () => verified(manager),
    service: {
      createCategory() { throw apiError('CATEGORY_NAME_EXISTS'); },
      deleteCategory() { throw apiError('CATEGORY_IN_USE', { details: { productCount: 1 } }); },
      getProduct() { throw { code: 'PRODUCT_NOT_FOUND' }; },
      listProducts() { throw apiError('DEPENDENCY_UNAVAILABLE', { message: 'private host', details: { url: 'private' }, status: 502 }); },
      listCategories() { throw new Error('secret connection string'); },
    },
  });
  await expectError(await request('categories', jsonBody('POST', { name: category.name })), 409, 'CATEGORY_NAME_EXISTS');
  const conflict = await expectError(await request('categories/2', { method: 'DELETE' }), 409, 'CATEGORY_IN_USE');
  assert.deepEqual(conflict.details, { productCount: 1 });
  await expectError(await request('products/5'), 404, 'PRODUCT_NOT_FOUND');
  const unavailable = await expectError(await request('products'), 503, 'DEPENDENCY_UNAVAILABLE');
  assert.deepEqual(Object.keys(unavailable), ['code', 'message']);
  assert.doesNotMatch(unavailable.message, /private/);
  const unexpected = await expectError(await request('categories'), 500, 'UNEXPECTED_ERROR');
  assert.doesNotMatch(unexpected.message, /secret/);
});

test('Product routes forward the original error without replacing a started response', async (t) => {
  const failure = new Error('session lookup failed after the response started');
  let forwarded;
  const app = express();
  app.use('/api/internal', createProductManagementRouter({
    async resolveSession(request) {
      request.res.status(202).type('text/plain').write('started\n');
      throw failure;
    },
  }));
  app.use((error, _request, response, _next) => {
    forwarded = error;
    response.end('handled upstream\n');
  });
  const request = await serveApp(t, app);

  const response = await request('products', { signal: AbortSignal.timeout(5_000) });
  assert.equal(response.status, 202);
  assert.match(response.headers.get('content-type'), /^text\/plain\b/);
  assert.equal(await response.text(), 'started\nhandled upstream\n');
  assert.equal(forwarded, failure);
});

test('internal asset reads authorize, decode the document type once, and serve safe binary headers', async (t) => {
  const request = await serve(t, {
    resolveSession: () => staff,
    service: {
      readImage(actor, id) {
        assert.deepEqual(actor, staff);
        if (id === 6) return { bytes: png, mimeType: 'text/html' };
        assert.equal(id, 5);
        return { bytes: png, mimeType: 'image/png' };
      },
      readDocument(actor, id, type) {
        assert.deepEqual([actor, id, type], [staff, 5, documentType]);
        return { bytes: new Uint8Array(pdf), mimeType: 'application/pdf', fileName: "..\\kiểm dịch (lô 2)* O'Brien\r\n.exe" };
      },
    },
  });
  const image = await request('products/5/image');
  assert.equal(image.status, 200);
  assert.equal(image.headers.get('content-type'), 'image/png');
  assert.equal(image.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(image.headers.get('cache-control'), 'private, no-store');
  assert.equal(image.headers.get('content-disposition'), 'inline; filename="product-image.png"');
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), png);

  const documentPath = 'products/5/documents/' + encodeURIComponent(documentType);
  const document = await request(documentPath);
  assert.equal(document.status, 200);
  assert.equal(document.headers.get('content-type'), 'application/pdf');
  assert.equal(document.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(document.headers.get('content-disposition'),
    `attachment; filename="product-document.pdf"; filename*=UTF-8''ki%E1%BB%83m%20d%E1%BB%8Bch%20%28l%C3%B4%202%29%20O%27Brien.pdf`);
  assert.deepEqual(Buffer.from(await document.arrayBuffer()), pdf);
  await expectError(await request('products/6/image'), 500, 'UNEXPECTED_ERROR');
  await expectError(await request('products/5/documents/' + encodeURIComponent(encodeURIComponent(documentType))), 400, 'INVALID_INPUT');
  const publicPath = await request('/products/5/image');
  assert.equal(publicPath.status, 404);
  await publicPath.text();
});
