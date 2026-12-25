import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

import { createProductClient, ProductApiError, productDocumentUrl, productImageUrl } from '../frontend/src/services/product-management.api.js';
import {
  assignmentCategories, formatDateTime, formatPrice, formatQuantity, hasProductAccess, nextSaleStatus,
  productMultipart, saleActionLabel, trayOnly,
} from '../frontend/src/pages/product-management/model.js';

const active = { id: 2, name: 'Thịt bò', status: 'đang dùng' };
const current = { id: 3, name: 'Thịt heo', status: 'ngừng dùng' };
const inactive = { id: 4, name: 'Thịt gà', status: 'ngừng dùng' };
const product = {
  id: 8, code: 'HEO-BA-CHI', name: 'Ba chỉ', category: { id: current.id, name: current.name },
  productType: 'thịt cắt', unit: 'kg', storageType: 'mát', price: 35000, costPrice: null,
  stock: { quantityUnit: 'g', expiring: 999, fresh: 1025 }, displayStatus: 'hết hàng',
  imageKey: 'internal-image-key', origin: 'Đà Lạt', description: 'Thịt heo', storageInstructions: 'Giữ lạnh',
  documents: [{ type: 'kiểm dịch thú y', fileName: 'kiem-dich.pdf', key: 'internal-doc-key' }],
  updatedBy: 9, updatedAt: '2026-12-24T22:30:45Z',
};

const entry = {
  id: 15, productId: 8, productCode: 'HEO-BA-CHI', productName: 'Ba chỉ cũ',
  changes: [{ field: 'price', before: 32000, after: 35000 }], changeType: 'đổi giá',
  actorId: 9, createdAt: product.updatedAt, reason: 'Điều chỉnh giá',
};

const page = (items) => ({ items, page: 2, total: 25, pageSize: 20 });

function fixture(responses, getCsrfToken) {
  const calls = [];
  const client = createProductClient({
    getCsrfToken,
    fetchImpl: async (url, options) => {
      calls.push({ url, ...options });
      const response = responses.shift();
      assert.ok(response, `Unexpected ${options.method} ${url}`);
      return response;
    },
  });
  return { calls, client };
}

function profileInput() {
  const form = new FormData();
  for (const name of ['code', 'name', 'description', 'productType', 'storageType', 'origin', 'storageInstructions', 'unit']) form.set(name, product[name]);
  form.set('categoryId', product.category.id);
  return form;
}

function addFile(form, field, name = `${field}.pdf`) {
  form.set(field, new Blob(['fixture']), name);
}

test('read paths serialize all filter types, keep same-origin credentials and do not request CSRF', async () => {
  const { calls, client } = fixture([
    Response.json(page([product])), Response.json({ product }), Response.json({ items: [active, current] }), Response.json(page([entry])),
  ], () => assert.fail('Read must not request CSRF'));
  const signal = new AbortController().signal;
  const filters = { categoryId: 3, status: 'hết hàng', productType: 'thịt cắt', storageType: 'mát', q: 'ba chỉ #&', page: 2 };
  const history = { productId: 8, changeType: 'đổi giá', from: '2026-12-24', to: '2026-12-25', page: 2 };
  assert.deepEqual(await client.listProducts({ ...filters, ignored: 'extra' }, { signal }), page([product]));
  assert.deepEqual(await client.getProduct(8), { product });
  assert.deepEqual(await client.listCategories(), { items: [active, current] });
  assert.deepEqual(await client.listHistory(history), page([entry]));

  const urls = calls.map(({ url }) => new URL(url, 'http://example.test'));
  assert.deepEqual(urls.map(({ pathname }) => pathname), ['/api/internal/products', '/api/internal/products/8', '/api/internal/categories', '/api/internal/product-change-logs']);
  for (const [url, values] of [[urls[0], filters], [urls[3], history]]) {
    assert.deepEqual(Object.fromEntries(url.searchParams), Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value)])));
  }
  assert.equal(calls[0].signal, signal);
  assert.ok(calls.every(({ method, credentials, headers }) => method === 'GET' && credentials === 'same-origin' && !headers['X-CSRF-Token']));
  assert.equal(productImageUrl(8), '/api/internal/products/8/image');
  assert.equal(productDocumentUrl(8, 'kiểm dịch thú y'), '/api/internal/products/8/documents/ki%E1%BB%83m%20d%E1%BB%8Bch%20th%C3%BA%20y');
});

test('the default client uses global fetch and leaves pagination to the server', async (t) => {
  const defaultPage = { items: [], page: 1, total: 0, pageSize: 20 };
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json(defaultPage));
  const client = createProductClient();

  assert.deepEqual(await client.listProducts(), defaultPage);
  assert.deepEqual(await client.listHistory(), defaultPage);
  assert.deepEqual(fetch.mock.calls.map(({ arguments: [url] }) => url), [
    '/api/internal/products', '/api/internal/product-change-logs',
  ]);
});

test('ProductApiError uses a generic message when no error payload is supplied', () => {
  const error = new ProductApiError(500);
  assert.ok(error instanceof Error);
  assert.equal(error.name, 'ProductApiError');
  assert.equal(error.status, 500);
  assert.equal(error.message, 'Không thể xử lý yêu cầu. Vui lòng thử lại.');
  assert.deepEqual(error.fieldErrors, []);
  assert.equal(error.code, undefined);
  assert.equal(error.details, undefined);
});

test('writes use injected CSRF for each JSON, multipart and DELETE request', async () => {
  const noContent = () => new Response(null, { status: 204 });
  let tokenRequests = 0;
  const { calls, client } = fixture([
    Response.json({ product }, { status: 201 }), Response.json({ product, changed: false }),
    Response.json({ product, changed: true }), Response.json({ product }), Response.json({ product }), Response.json({ product }), noContent(),
    Response.json({ category: active }, { status: 201 }), Response.json({ category: active }), Response.json({ category: active }), noContent(),
  ], async () => `fixture-${++tokenRequests}`);
  const form = new FormData();
  assert.deepEqual(await client.createProduct(form), { product });
  assert.deepEqual(await client.updateProduct(8, form), { product, changed: false });
  assert.deepEqual(await client.updatePrice(8, 32000), { product, changed: true });
  assert.deepEqual(await client.updatePrice(8, 35000), { product });
  await client.updateProductStatus(8, 'tạm ngừng', 'Tạm nghỉ');
  await client.updateProductStatus(8, 'đang bán', 'ignored');
  assert.equal(await client.deleteProduct(8), undefined);
  assert.deepEqual(await client.createCategory('Thịt bò'), { category: active });
  await client.renameCategory(2, 'Thịt bò tươi');
  await client.updateCategoryStatus(2, 'ngừng dùng');
  assert.equal(await client.deleteCategory(2), undefined);

  assert.deepEqual(calls.map(({ method, url }) => `${method} ${url.replace('/api/internal', '')}`), [
    'POST /products', 'PATCH /products/8', 'PATCH /products/8/price', 'PATCH /products/8/price',
    'PATCH /products/8/status', 'PATCH /products/8/status', 'DELETE /products/8',
    'POST /categories', 'PATCH /categories/2', 'PATCH /categories/2/status', 'DELETE /categories/2',
  ]);
  assert.ok(calls.every(({ credentials, headers }, index) => credentials === 'same-origin' && headers['X-CSRF-Token'] === `fixture-${index + 1}`));
  for (const request of calls.slice(0, 2)) {
    assert.equal(request.body, form);
    assert.equal(request.headers['Content-Type'], undefined, 'The browser must add the multipart boundary');
  }
  const json = calls.filter(({ headers }) => headers['Content-Type'] === 'application/json').map(({ body }) => JSON.parse(body));
  assert.deepEqual(json, [{ price: 32000 }, { price: 35000 }, { status: 'tạm ngừng', reason: 'Tạm nghỉ' }, { status: 'đang bán' }, { name: 'Thịt bò' }, { name: 'Thịt bò tươi' }, { status: 'ngừng dùng' }]);
});

test('HTTP and transport failures preserve structured errors and fail closed without a CSRF token', async () => {
  const fields = [{ field: 'vetCertificate', code: 'INVALID_DOCUMENT', message: 'Tệp không hợp lệ' }];
  const denied = { code: 'AUTHORIZATION_DENIED', message: 'Cần đăng nhập' };
  const conflict = { code: 'CATEGORY_IN_USE', message: 'Danh mục đang được dùng', details: { productCount: 3 } };
  const { client } = fixture([
    Response.json(denied, { status: 401 }), new Response(null, { status: 401 }),
    Response.json({ code: 'INVALID_DOCUMENT', message: 'Sai định dạng', fieldErrors: fields }, { status: 400 }),
    Response.json(conflict, { status: 409 }), new Response('gateway unavailable', { status: 403 }),
    new Response('not JSON'), Response.json({ items: [], total: 12 }),
  ], () => 'fixture');
  await assert.rejects(client.listCategories(), { status: 401, ...denied });
  await assert.rejects(client.listCategories(), { status: 401, message: 'Phiên làm việc không hợp lệ hoặc đã hết hạn.' });
  await assert.rejects(client.createProduct(new FormData()), { status: 400, code: 'INVALID_DOCUMENT', fieldErrors: fields });
  await assert.rejects(client.deleteCategory(2), { status: 409, ...conflict });
  await assert.rejects(client.listCategories(), { status: 403, message: 'Bạn không có quyền thực hiện thao tác này.' });
  await assert.rejects(client.listCategories(), { status: 200, message: /không đúng định dạng/ });
  await assert.rejects(client.listHistory({}), { status: 200, message: /không đúng định dạng/ });

  for (const getCsrfToken of [undefined, () => ' \t ', () => { throw Error('host failed'); }]) {
    const blocked = fixture([], getCsrfToken);
    await assert.rejects(blocked.client.deleteProduct(1), { status: 0, code: 'CSRF_UNAVAILABLE' });
    assert.equal(blocked.calls.length, 0);
  }
  const offline = createProductClient({ fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  await assert.rejects(offline.listCategories(), { code: 'NETWORK_ERROR' });
});

test('rejects unsupported HTTP and success responses instead of treating a write or read as completed', async () => {
  const { client } = fixture([
    new Response('Unsupported Media Type', { status: 415 }),
    new Response(null, { status: 204 }),
    Response.json({ product }),
  ], () => 'fixture');

  await assert.rejects(client.updateProduct(8, new FormData()), {
    name: 'ProductApiError', status: 415, message: 'Không thể xử lý yêu cầu. Vui lòng thử lại.', fieldErrors: [],
  });
  await assert.rejects(client.listProducts({}), { status: 204, message: /không đúng định dạng/ });
  await assert.rejects(client.updateProduct(8, new FormData()), { status: 200, message: /không đúng định dạng/ });
});

test('rejects unusable pagination, product records and price write acknowledgements', async () => {
  const validEmpty = { items: [], total: 0, page: 1, pageSize: 20 };
  const cases = [
    [(client) => client.listProducts({}), { ...validEmpty, total: -1 }],
    [(client) => client.listHistory({}), { ...validEmpty, page: 0 }],
    [(client) => client.listHistory({}), { ...validEmpty, pageSize: 0 }],
    [(client) => client.getProduct(8), { product: [product] }],
    [(client) => client.updatePrice(8, 35000), { product, changed: 'false' }],
  ];
  const { client } = fixture([...cases.map(([, body]) => Response.json(body)), Response.json(validEmpty)], () => 'fixture');
  for (const [request] of cases) {
    await assert.rejects(request(client), { status: 200, message: /không đúng định dạng/ });
  }
  assert.deepEqual(await client.listHistory({}), validEmpty, 'A valid zero-result page is not an error');
});

test('preserves cancellation reasons instead of converting them to network errors', async () => {
  const controller = new AbortController();
  const reason = new Error('A newer product search superseded this request');
  const client = createProductClient({
    fetchImpl: (_url, { signal }) => new Promise((_resolve, reject) => {
      assert.equal(signal, controller.signal);
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }),
  });
  const pending = client.listProducts({ q: 'ba chỉ' }, { signal: controller.signal });
  controller.abort(reason);
  await assert.rejects(pending, (error) => error === reason);

  const abortError = new DOMException('Transport canceled the request', 'AbortError');
  const canceled = createProductClient({ fetchImpl: async () => { throw abortError; } });
  await assert.rejects(canceled.listCategories(), (error) => error === abortError);
});

test('create requires all three file slots and only manager creation includes price and sale state', () => {
  const form = profileInput();
  form.set('price', '35000');
  form.set('status', 'tạm ngừng');
  assert.throws(() => productMultipart(form), (error) => {
    assert.deepEqual(error.fieldErrors.map(({ field }) => field), ['image', 'vetCertificate', 'foodSafetyCertificate']);
    return true;
  });
  for (const field of ['image', 'vetCertificate', 'foodSafetyCertificate']) addFile(form, field);
  const staff = productMultipart(form);
  assert.ok([...staff.values()].filter((value) => typeof value !== 'string').length === 3);
  assert.equal(staff.has('price'), false);
  assert.equal(staff.has('status'), false);
  const manager = productMultipart(form, { isManager: true });
  assert.equal(manager.get('price'), '35000');
  assert.equal(manager.get('status'), 'tạm ngừng');

  form.set('status', 'đang bán');
  const priced = productMultipart(form, { isManager: true });
  assert.equal(priced.get('price'), '35000');
  assert.equal(priced.has('status'), false, 'Only suspension overrides the server sale status');

  form.set('status', 'tạm ngừng');
  form.set('price', '');
  assert.equal(productMultipart(form, { isManager: true }).has('status'), false);
});

test('profile patch omits unchanged fields, immutable fields and unselected files', () => {
  const form = profileInput();
  form.set('price', '999');
  form.set('status', 'đang bán');
  form.set('code', 'DIFFERENT');
  assert.deepEqual([...productMultipart(form, { product, isManager: true })], []);
  form.set('description', '  Mô tả mới  ');
  addFile(form, 'foodSafetyCertificate', 'new.pdf');
  const patch = productMultipart(form, { product });
  assert.deepEqual([...patch.keys()], ['description', 'foodSafetyCertificate']);
  assert.equal(patch.get('description'), 'Mô tả mới');
  assert.equal(patch.get('foodSafetyCertificate').name, 'new.pdf');
  const categories = [active, current, inactive];
  assert.deepEqual(assignmentCategories(categories), [active]);
  assert.deepEqual(assignmentCategories(categories, product.category), [active, current]);
  assert.deepEqual(assignmentCategories([active, inactive], product.category), [product.category, active],
    'Editing retains the current assignment even if it is missing from the category response');
});

test('rejects a selected empty replacement file instead of dropping it from the save', () => {
  const form = profileInput();
  form.set('vetCertificate', new Blob([], { type: 'application/pdf' }), 'empty.pdf');
  assert.throws(() => productMultipart(form, { product }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors, [{ field: 'vetCertificate', message: 'Tệp phải có nội dung và không quá 10 MB' }]);
    return true;
  });
});

test('validates missing and whitespace-only profile fields together with the upload size limit', () => {
  const form = profileInput();
  form.delete('name');
  form.set('origin', '   ');
  form.set('image', new Blob([new Uint8Array(5 * 1024 ** 2 + 1)], { type: 'image/png' }), 'over-limit.png');
  assert.throws(() => productMultipart(form, { product }), (error) => {
    assert.equal(error.code, 'INVALID_INPUT');
    assert.deepEqual(error.fieldErrors, [
      { field: 'name', message: 'Tên sản phẩm không được để trống' },
      { field: 'origin', message: 'Nguồn gốc không được để trống' },
      { field: 'image', message: 'Tệp phải có nội dung và không quá 5 MB' },
    ]);
    return true;
  });
});

test('limits product access to staff and managers', () => {
  assert.equal(hasProductAccess(), false);
  assert.equal(hasProductAccess({ role: 'customer' }), false);
  assert.equal(hasProductAccess({ role: 'Staff' }), true);
  assert.equal(hasProductAccess({ role: 'quản lý' }), true);
});

test('prepared products and combos are tray-only, but cuts are not', () => {
  assert.equal(trayOnly('hàng sơ chế sẵn'), true);
  assert.equal(trayOnly('set/combo'), true);
  assert.equal(trayOnly('thịt cắt'), false);
});

test('formats Vietnamese price and precise stock at the gram/kg boundary and uses Vietnam time', () => {
  assert.equal(formatPrice(35250, 'kg'), '35.250 đ/100g');
  assert.equal(formatPrice(50000, 'khay'), '50.000 đ/khay');
  assert.equal(formatPrice(32000), '32.000 đ');
  assert.equal(formatPrice(null, 'kg', 'Chưa có'), 'Chưa có');
  assert.equal(formatQuantity(999, 'g'), '999 g');
  assert.equal(formatQuantity(1000, 'g'), '1 kg');
  assert.equal(formatQuantity(1001, 'g'), '1,001 kg');
  assert.equal(formatQuantity(7, 'khay'), '7 khay');
  assert.equal(formatQuantity(null, 'g'), '—');
  assert.match(formatDateTime(product.updatedAt), /05:30:45.*25\/12\/26/);
  assert.equal(formatDateTime(null), '—');
  assert.equal(formatDateTime('invalid timestamp'), '—');
});

test('a sold-out product can be suspended, and a suspended product can reopen', () => {
  assert.equal(nextSaleStatus('hết hàng'), 'tạm ngừng');
  assert.equal(saleActionLabel('hết hàng'), 'Tạm ngừng bán');
  assert.equal(nextSaleStatus('tạm ngừng'), 'đang bán');
  assert.equal(saleActionLabel('tạm ngừng'), 'Mở bán');
});

test('renders host gate, role controls, form requirements, asset links and history DTO', async (t) => {
  const vite = await createServer({ configFile: 'frontend/vite.config.js', server: { middlewareMode: true, ws: false, watch: null } });
  t.after(() => vite.close());
  const { default: App } = await vite.ssrLoadModule('/src/App.jsx');
  const { ProductForm, ProductActionForm } = await vite.ssrLoadModule('/src/pages/product-management/ProductForms.jsx');
  const { ProductDetails } = await vite.ssrLoadModule('/src/pages/product-management/ProductsPanel.jsx');
  const { HistoryTable } = await vite.ssrLoadModule('/src/pages/product-management/HistoryPanel.jsx');
  const { CategoriesPanel } = await vite.ssrLoadModule('/src/pages/product-management/CategoriesPanel.jsx');
  const { ErrorNotice } = await vite.ssrLoadModule('/src/pages/product-management/ui.jsx');
  const render = (Component, props) => renderToStaticMarkup(createElement(Component, props));
  const write = { pending: false };
  assert.match(render(App), /Cần phiên làm việc nội bộ/);
  assert.doesNotMatch(render(App, { actor: { userId: 41, role: 'customer' } }), /Tạo sản phẩm|Lịch sử thay đổi/);
  assert.doesNotMatch(render(App, { actor: { role: 'Staff' } }), /Tạo sản phẩm|Lịch sử thay đổi/);
  assert.match(render(App, { actor: { userId: 41, role: 'Staff' } }), /Tạo sản phẩm/);
  assert.doesNotMatch(render(App, { actor: { userId: 41, role: 'Staff' } }), /Lịch sử thay đổi/);
  assert.match(render(App, { actor: { userId: 42, role: 'quản lý' } }), /Lịch sử thay đổi/);

  const categories = [active, current, inactive];
  const create = render(ProductForm, { categories, write });
  assert.equal(create.match(/<input[^>]*type="file"[^>]*>/g).filter((input) => input.includes('required')).length, 3);
  assert.doesNotMatch(create, /Thịt heo|Thịt gà|name="price"/);
  assert.match(render(ProductForm, { categories, write, isManager: true }), /name="price"/);
  const edit = render(ProductForm, { product, categories, write, isManager: true });
  assert.equal(edit.match(/<input[^>]*type="file"[^>]*>/g).filter((input) => input.includes('required')).length, 0);
  assert.match(edit, /Thịt heo \(ngừng dùng — danh mục hiện tại\)/);
  assert.doesNotMatch(edit, /Thịt gà|name="price"|name="code"/);
  const status = render(ProductActionForm, { product, write, action: 'status' });
  assert.match(status, /Tạm ngừng bán/);
  assert.match(status, /name="reason"/);
  assert.match(render(ProductActionForm, { product: { ...product, displayStatus: 'tạm ngừng', price: null }, write, action: 'status' }), /Cần đặt giá bán trước khi mở bán/);

  const resource = { data: { items: categories } };
  assert.doesNotMatch(render(CategoriesPanel, { resource, write }), /Đổi tên|Ngừng dùng|Xóa danh mục/);
  assert.match(render(CategoriesPanel, { resource, write, isManager: true }), /Dùng lại/);
  const detail = render(ProductDetails, { product });
  assert.ok(detail.includes(productImageUrl(8)));
  assert.ok(detail.includes(productDocumentUrl(8, product.documents[0].type)));
  assert.doesNotMatch(detail, /internal-(image|doc)-key/);
  const history = render(HistoryTable, { items: [entry] });
  assert.match(history, /Ba chỉ cũ/);
  assert.match(history, /32\.000 đ → 35\.000 đ/);
  assert.match(history, /Điều chỉnh giá/);
  const profileHistory = render(HistoryTable, { items: [{ ...entry, changeType: 'cập nhật', changes: [
    { field: 'price', before: 32000, after: 69000 },
    { field: 'unit', before: 'kg', after: 'khay' },
    { field: 'vetCertificate', before: null, after: { fileName: 'kiem-dich-moi.pdf', key: 'private-replacement-key' } },
    { field: 'foodSafetyCertificate', before: { fileName: 'attp-cu.pdf' }, after: {} },
  ] }] });
  assert.match(profileHistory, /32\.000 đ\/100g → 69\.000 đ\/khay/);
  assert.match(profileHistory, /kg → khay/);
  assert.match(profileHistory, /Chưa có → kiem-dich-moi\.pdf/);
  assert.match(profileHistory, /attp-cu\.pdf → —/);
  assert.doesNotMatch(profileHistory, /private-replacement-key|\[object Object\]/);
  assert.match(render(ErrorNotice, { error: { message: 'Danh mục đang được dùng', details: { productCount: 3 } } }), /Số sản phẩm còn thuộc danh mục: 3/);
});
