import assert from 'node:assert/strict';
import { once } from 'node:events';
import { writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

import coverage from 'istanbul-lib-coverage';
import { build } from 'vite';

import { coverageVariable, instrumentSource, sourceRoots } from '../tools/product-coverage.js';
import { findProductBrowser, runProductBrowser } from './helpers/product-browser.js';

const enabled = process.env.PRODUCT_BROWSER_TEST === '1';
const entry = '/product-browser-regression.js';

// These functions are sent to the browser as an in-memory test module. App uses its real
// Product client, but every JSON/multipart request is answered by this disposable fixture.
function makeFixture({ withPagedList, withPagedHistory, emptyCatalogue, failCategoryRead }) {
  let categories = [
    { id: 1, name: 'Thịt bò', status: 'đang dùng' },
    { id: 3, name: 'Danh mục cũ', status: 'ngừng dùng' },
    { id: 4, name: 'Danh mục khác', status: 'ngừng dùng' },
  ];
  const seed = {
    id: 8, name: 'Ba chỉ', code: 'HEO-BA-CHI', category: categories[1], productType: 'thịt cắt', unit: 'kg',
    storageType: 'mát', origin: 'Đà Lạt', description: 'Thịt heo', storageInstructions: 'Giữ lạnh',
    price: 35000, costPrice: null, stock: { quantityUnit: 'g', expiring: 0, fresh: 0 },
    displayStatus: 'hết hàng', documents: [], updatedBy: 41, updatedAt: '2026-12-25T03:00:00Z',
  };
  const products = new Map(emptyCatalogue ? [] : [[seed.id, seed]]);
  if (emptyCatalogue) categories = [];
  let finishLateSearch;
  let failInitialList;
  let initialList;
  let heldPrice;
  function holdPrice() {
    let respond;
    heldPrice = new Promise((resolve) => { respond = resolve; });
    return respond;
  }
  if (withPagedList) {
    products.set(10, {
      ...seed, id: 10, name: 'Bò lát', code: 'BO-LAT', category: categories[0], productType: 'hàng sơ chế sẵn', unit: 'khay',
      storageType: 'cấp đông', stock: { quantityUnit: 'khay', expiring: 0, fresh: 1 }, displayStatus: 'đang bán',
      imageKey: 'missing-image-key', documents: [{ type: 'kiểm dịch thú y', fileName: 'kiem-dich.pdf' }], updatedBy: null,
    });
    initialList = new Promise((resolve) => {
      failInitialList = () => resolve(Response.json({ message: 'Tạm thời không thể tải sản phẩm.' }, { status: 503 }));
    });
  }
  const calls = [];
  const history = [];
  const record = (product, changeType, changes = [], reason) => history.unshift({
    id: history.length + 1, productId: product.id, productCode: product.code, productName: product.name,
    changeType, changes, reason, actorId: 41, createdAt: seed.updatedAt,
  });
  if (withPagedHistory) {
    record(seed, 'cập nhật', [
      { field: 'vetCertificate', before: null, after: { fileName: 'kiem-dich.pdf' } },
      { field: 'legacyDocument', before: { fileName: 'ho-so-cu.pdf' }, after: {} },
    ]);
  }
  function paginate(items, query, pageSize) {
    const page = Number(query.get('page') ?? 1);
    return { items: items.slice((page - 1) * pageSize, page * pageSize), total: items.length, page, pageSize };
  }
  const json = (body) => Response.json(body);
  const empty = () => new Response(null, { status: 204 });

  function cataloguePage(query) {
    const q = query.get('q')?.toLocaleLowerCase('vi-VN');
    const items = [...products.values()].filter((product) => [
      ['categoryId', String(product.category.id)], ['status', product.displayStatus],
      ['productType', product.productType], ['storageType', product.storageType],
    ].every(([field, value]) => !query.has(field) || query.get(field) === value) &&
      (!q || [product.name, product.code].some((value) => value.toLocaleLowerCase('vi-VN').includes(q))));
    return paginate(items, query, withPagedList ? 1 : 20);
  }

  async function fetchImpl(path, { method, headers, credentials, body, signal }) {
    const { pathname, searchParams } = new URL(path, location.origin);
    const values = body instanceof FormData ? Object.fromEntries([...body].map(([key, value]) => [key,
      typeof value === 'string' ? value : { name: value.name, type: value.type, size: value.size },
    ])) : body ? JSON.parse(body) : undefined;
    calls.push({ method, pathname, query: Object.fromEntries(searchParams), values, headers, credentials, signal, multipart: body instanceof FormData });
    const [resource, idText, action] = pathname.replace(/^\/api\/internal\//, '').split('/');
    const id = Number(idText);

    if (resource === 'categories') {
      if (method === 'GET') {
        if (failCategoryRead) {
          failCategoryRead = false;
          return Response.json({ message: 'Tạm thời không thể tải danh mục.' }, { status: 503 });
        }
        return json({ items: categories });
      }
      if (method === 'POST') {
        const category = { id: 5, name: values.name, status: 'đang dùng' };
        categories = [...categories, category];
        return Response.json({ category }, { status: 201 });
      }
      if (method === 'PATCH' && id === 5) {
        categories = categories.map((category) => category.id === id ? { ...category, ...values } : category);
        return json({ category: categories.find((category) => category.id === id) });
      }
      if (method === 'DELETE') {
        const productCount = [...products.values()].filter(({ category }) => category.id === id).length;
        if (productCount) return Response.json({ code: 'CATEGORY_IN_USE', message: 'Danh mục còn sản phẩm đang tồn tại',
          details: { productCount } }, { status: 409 });
        categories = categories.filter((category) => category.id !== id);
        return empty();
      }
    }
    if (resource === 'products') {
      if (method === 'GET') {
        if (idText) return json({ product: products.get(id) });
        if (initialList) {
          const pending = initialList;
          initialList = null;
          return pending;
        }
        if (withPagedList && searchParams.get('q') === 'Ba chỉ') {
          return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
        }
        if (withPagedList && searchParams.get('q') === 'BO-LAT') {
          // A successful response can arrive even after the client aborts the request.
          return new Promise((resolve) => { finishLateSearch = () => resolve(json(cataloguePage(searchParams))); });
        }
        return json(cataloguePage(searchParams));
      }
      if (method === 'POST') {
        const { code, name, productType, unit, storageType, description, origin, storageInstructions } = values;
        const price = values.price === undefined ? null : Number(values.price);
        const product = { ...seed, id: 9, code, name, productType, unit, storageType, description, origin, storageInstructions,
          category: categories.find((category) => category.id === Number(values.categoryId)), displayStatus: values.status ?? (price === null ? 'tạm ngừng' : 'hết hàng'), price,
          imageKey: values.image?.name,
          documents: [['kiểm dịch thú y', values.vetCertificate], ['an toàn thực phẩm', values.foodSafetyCertificate]]
            .filter(([, file]) => file).map(([type, file]) => ({ type, fileName: file.name })),
        };
        products.set(product.id, product);
        return Response.json({ product }, { status: 201 });
      }
      const current = products.get(id);
      if (method === 'PATCH' && current) {
        if (action === 'price') {
          if (heldPrice) {
            const pending = heldPrice;
            heldPrice = null;
            return pending;
          }
          const product = { ...current, price: values.price };
          products.set(id, product);
          if (current.price !== values.price) record(product, 'đổi giá', [{ field: 'price', before: current.price, after: values.price }]);
          return json({ product });
        }
        if (action === 'status') {
          const product = { ...current, displayStatus: values.status === 'đang bán' ? 'hết hàng' : values.status };
          products.set(id, product);
          record(product, 'đổi trạng thái', [{ field: 'status', before: current.displayStatus, after: values.status }], values.reason);
          return json({ product });
        }
        if (!action && id === 9) {
          if (values.name === 'Tên bị trùng') return Response.json({ code: 'PRODUCT_NAME_EXISTS', message: 'Tên sản phẩm không hợp lệ',
            fieldErrors: [{ field: 'name', code: 'PRODUCT_NAME_EXISTS', message: 'Tên này đã được sử dụng' }] }, { status: 400 });
          if (!Object.keys(values).length) return json({ product: current, changed: false });
          const product = { ...current, name: values.name ?? current.name, documents: values.vetCertificate
            ? [...current.documents.filter(({ type }) => type !== 'kiểm dịch thú y'), { type: 'kiểm dịch thú y', fileName: values.vetCertificate.name }]
            : current.documents };
          products.set(id, product);
          return json({ product, changed: true });
        }
      }
      if (method === 'DELETE' && current) {
        products.delete(id);
        record(current, 'xóa');
        return empty();
      }
    }
    if (resource === 'product-change-logs' && method === 'GET') {
      const items = history.filter((item) => (!searchParams.has('productId') || item.productId === Number(searchParams.get('productId'))) &&
        (!searchParams.has('changeType') || item.changeType === searchParams.get('changeType')));
      return json(paginate(items, searchParams, withPagedHistory ? 2 : 20));
    }
    return Response.json({ message: `Unexpected fixture request: ${method} ${pathname}` }, { status: 500 });
  }

  return { calls, fetchImpl, failInitialList, holdPrice, finishLateSearch: () => finishLateSearch(),
    writes: () => calls.filter((call) => call.method !== 'GET') };
}

function browserUi() {
  const check = (condition, message) => { if (!condition) throw Error(message); };
  const equal = (actual, expected, message) => {
    check(JSON.stringify(actual) === JSON.stringify(expected), `${message}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  };
  async function until(find, label) {
    const deadline = performance.now() + 4000;
    do {
      const result = find();
      if (result) return result;
      await new Promise((resolve) => setTimeout(resolve, 25));
    } while (performance.now() < deadline);
    throw Error(`Timed out waiting for ${label}. Visible text: ${document.body.innerText.slice(0, 900)}`);
  }
  const afterPaint = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  const visible = (node) => !node.closest('[hidden]') && node.getClientRects().length > 0;
  const button = (label, root = document) => [...root.querySelectorAll('button')]
    .find((node) => visible(node) && node.textContent.trim() === label);
  const click = async (label, scope = document) => (await until(() => {
    const root = typeof scope === 'function' ? scope() : scope;
    const node = root && button(label, root);
    return node && !node.disabled && node;
  }, `enabled button ${label}`)).click();
  const form = (selector) => until(() => [...document.querySelectorAll(selector)].find(visible), selector);
  const text = (value, selector = 'body') => until(() => document.querySelector(selector)?.innerText.includes(value), `text ${value}`);
  const field = (owner, name) => owner.elements.namedItem(name);
  const set = (owner, name, value) => {
    const input = field(owner, name);
    check(input, `Missing field ${name}`);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value').set.call(input, value);
    input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  };
  const file = (owner, name, fileName, type) => {
    const input = field(owner, name);
    const transfer = new DataTransfer();
    transfer.items.add(new File(['browser fixture'], fileName, { type }));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const fillCreateProfile = (owner, overrides = {}) => {
    const values = { code: 'BO-NEW', name: 'Thịt mới', categoryId: '1', productType: 'thịt cắt', storageType: 'mát',
      description: 'Mô tả', origin: 'Đà Lạt', storageInstructions: 'Giữ lạnh', ...overrides };
    for (const [key, value] of Object.entries(values)) set(owner, key, value);
  };
  const detail = '[aria-label="Chi tiết sản phẩm"]';
  const createForm = () => form('section[aria-label="Tạo sản phẩm"] form');
  const editForm = () => form('section[aria-label="Chỉnh sửa hồ sơ"] form');
  const actionForm = (label) => form(`form[aria-label="${label}"]`);
  const absentButtons = (labels) => labels.forEach((label) => check(!button(label), `Unexpected button: ${label}`));
  return { check, equal, until, afterPaint, button, click, form, text, field, set, file, fillCreateProfile, detail, createForm, editForm, actionForm, absentButtons };
}

async function staffJourney({ render, fixture, ui }) {
  const { check, equal, click, text, field, set, file, detail, createForm, editForm, absentButtons } = ui;
  const { calls, writes } = fixture;
  render();
  await text('Cần phiên làm việc nội bộ');
  equal(calls.length, 0, 'The hostless gate makes no request');
  render('customer');
  await text('Bạn không có quyền xem danh mục nội bộ.');
  absentButtons(['Sản phẩm', 'Danh mục', 'Tạo sản phẩm', 'Lịch sử thay đổi']);
  equal(calls.length, 0, 'An ineligible actor makes no Product requests');
  render('Staff');
  await text('Ba chỉ');
  absentButtons(['Lịch sử thay đổi', 'Tạm ngừng bán']);
  await click('Danh mục');
  await text('Danh mục cũ');
  check(ui.button('Tạo danh mục'), 'Staff should be able to create categories');
  absentButtons(['Đổi tên', 'Ngừng dùng', 'Dùng lại', 'Xóa danh mục']);
  await click('Sản phẩm');

  await click('Tạo sản phẩm');
  let create = await createForm();
  set(create, 'name', 'Không lưu');
  await click('Hủy', create);
  await click('Tạo sản phẩm');
  create = await createForm();
  equal(writes().length, 0, 'Canceling creation must not write');
  equal(field(create, 'name').value, '', 'A new create form should discard the canceled draft');
  check(!field(create, 'price') && !field(create, 'status'), 'Staff create must omit price and sale state controls');
  equal([...field(create, 'categoryId').options].map(({ value }) => value), ['', '1'], 'Create only offers active categories');
  ui.fillCreateProfile(create);
  await ui.until(() => [...field(create, 'unit').options].some(({ value }) => value === 'kg'), 'unit options');
  set(create, 'unit', 'kg');
  file(create, 'image', 'anh.png', 'image/png');
  file(create, 'vetCertificate', 'kiem-dich.pdf', 'application/pdf');
  check(!create.checkValidity(), 'Create must require the third file');
  await click('Tạo sản phẩm', create);
  equal(writes().length, 0, 'Submitting an incomplete create form must not write');
  file(create, 'foodSafetyCertificate', 'attp.pdf', 'application/pdf');
  check(create.checkValidity(), 'The completed create form should be valid');
  await click('Tạo sản phẩm', create);
  await text('Đã tạo sản phẩm.');
  await text('Thịt mới', detail);
  await ui.until(() => document.querySelector(`${detail} img`)?.naturalWidth > 0, 'saved product image to load');
  const [creation] = writes();
  equal([creation.method, creation.pathname, creation.multipart, creation.credentials, creation.headers['X-CSRF-Token']],
    ['POST', '/api/internal/products', true, 'same-origin', 'product-browser-fixture'], 'Create uses multipart and host CSRF');
  equal(['image', 'vetCertificate', 'foodSafetyCertificate'].map((key) => creation.values[key]?.name),
    ['anh.png', 'kiem-dich.pdf', 'attp.pdf'], 'Create sends all selected files');
  check(!('price' in creation.values || 'status' in creation.values), 'Staff must not send price or sale state');
  absentButtons(['Đặt giá bán', 'Mở bán', 'Xóa sản phẩm', 'Xem lịch sử sản phẩm']);

  await click('Chỉnh sửa hồ sơ');
  let edit = await editForm();
  const imageInput = field(edit, 'image');
  const imageHint = document.getElementById(imageInput.getAttribute('aria-describedby'));
  check(imageHint?.textContent.includes('Hiện tại: Đã có ảnh'), 'The image input describes the saved image');
  check(!imageInput.required && imageInput.files.length === 0, 'Editing can retain the saved image without re-uploading it');
  set(edit, 'name', 'Không đổi');
  file(edit, 'vetCertificate', 'khong-luu.pdf', 'application/pdf');
  await click('Hủy', edit);
  await text('Thịt mới', detail);
  equal(writes().length, 1, 'Canceling edit must not write');
  await click('Chỉnh sửa hồ sơ');
  edit = await editForm();
  equal(field(edit, 'name').value, 'Thịt mới', 'Edit must reopen with saved data');
  equal(field(edit, 'vetCertificate').files.length, 0, 'Canceling edit discards the selected replacement');
  check(!field(edit, 'code') && !field(edit, 'price'), 'Edit must not expose SKU or price');
  set(edit, 'name', 'Tên bị trùng');
  file(edit, 'vetCertificate', 'kiem-dich-moi.pdf', 'application/pdf');
  await click('Lưu hồ sơ', edit);
  await text('Tên này đã được sử dụng', 'form .pm-field [role="alert"]');
  const nameField = field(edit, 'name');
  equal(nameField.getAttribute('aria-invalid'), 'true', 'The server field error marks the affected input');
  const nameError = document.getElementById(nameField.getAttribute('aria-describedby'));
  equal(nameError?.textContent, 'Tên này đã được sử dụng', 'The invalid input points to its inline alert');
  set(edit, 'name', 'Thịt đã sửa');
  await click('Lưu hồ sơ', edit);
  await text('Đã cập nhật hồ sơ.');
  await text('Thịt đã sửa', detail);
  const patch = writes().at(-1);
  equal([patch.method, patch.pathname, patch.multipart], ['PATCH', '/api/internal/products/9', true], 'Edit targets the saved product');
  equal(Object.keys(patch.values).sort(), ['name', 'vetCertificate'], 'Edit sends only the changed field and selected replacement');
  equal(patch.values.vetCertificate.name, 'kiem-dich-moi.pdf', 'The chosen replacement survives a failed save');
  await text('kiem-dich-moi.pdf', detail);

  await click('Chỉnh sửa hồ sơ');
  edit = await editForm();
  equal(field(edit, 'name').value, 'Thịt đã sửa', 'Reopening shows the saved name');
  equal(field(edit, 'vetCertificate').files.length, 0, 'A saved replacement is not selected again');
  await text('Hiện tại: kiem-dich-moi.pdf', 'section[aria-label="Chỉnh sửa hồ sơ"]');
  const listReads = () => calls.filter(({ method, pathname }) => method === 'GET' && pathname === '/api/internal/products').length;
  const readsBeforeNoChange = listReads();
  await click('Lưu hồ sơ', edit);
  await text('Hồ sơ không thay đổi.', '[role="status"]');
  await text('Thịt đã sửa', detail);
  equal(writes().length, 4, 'The unchanged save submits exactly one patch');
  equal(writes().at(-1).values, {}, 'Saving unchanged must not resend saved files or profile fields');
  equal(listReads(), readsBeforeNoChange, 'An unchanged save does not refresh the list');
}

async function categoryJourney({ render, fixture, ui }) {
  const { check, click, text, set, actionForm, equal } = ui;
  render('quản lý');
  await text('Không có sản phẩm phù hợp.');
  await click('Danh mục');
  await text('Chưa có danh mục.');
  check(!document.querySelector('table[aria-label="Danh sách danh mục"]'), 'An empty catalogue does not show a category table');
  await click('Tạo danh mục');
  const create = await actionForm('Tạo danh mục');
  set(create, 'name', 'Danh mục thử');
  await click('Tạo danh mục', create);
  const row = (name) => () => [...document.querySelectorAll('tbody tr')].find((item) => item.querySelector('th')?.textContent === name);
  await click('Đổi tên', row('Danh mục thử'));
  const rename = await actionForm('Đổi tên danh mục');
  set(rename, 'name', 'Danh mục đã đổi');
  await click('Đổi tên danh mục', rename);
  await click('Ngừng dùng', row('Danh mục đã đổi'));
  await click('Ngừng dùng danh mục', await actionForm('Ngừng dùng danh mục'));
  await click('Dùng lại', row('Danh mục đã đổi'));
  await click('Dùng lại danh mục', await actionForm('Dùng lại danh mục'));
  await click('Xóa danh mục', row('Danh mục đã đổi'));
  await click('Hủy', await actionForm('Xóa danh mục'));
  equal(fixture.writes().length, 4, 'Canceling category deletion must not write');
  await click('Xóa danh mục', row('Danh mục đã đổi'));
  await click('Xóa danh mục', await actionForm('Xóa danh mục'));
  await text('Đã xóa danh mục.');
  await text('Chưa có danh mục.');
  check(!row('Danh mục đã đổi')(), 'The deleted category disappears after the list refreshes');
  equal(fixture.writes().map(({ method, pathname, values }) => [method, pathname, values]), [
    ['POST', '/api/internal/categories', { name: 'Danh mục thử' }],
    ['PATCH', '/api/internal/categories/5', { name: 'Danh mục đã đổi' }],
    ['PATCH', '/api/internal/categories/5/status', { status: 'ngừng dùng' }],
    ['PATCH', '/api/internal/categories/5/status', { status: 'đang dùng' }],
    ['DELETE', '/api/internal/categories/5', undefined],
  ], 'Category management sends the expected writes');
}

async function categoryAvailabilityJourney({ render, fixture, ui }) {
  const { check, equal, click, text, button, field, detail, editForm, createForm, actionForm } = ui;
  const failure = 'Tạm thời không thể tải danh mục.';
  const createSection = 'section[aria-label="Tạo sản phẩm"]';
  render('quản lý');
  await text(failure, '[role="alert"]');
  await click('Ba chỉ');
  await text('Ba chỉ', detail);
  await click('Chỉnh sửa hồ sơ');
  const edit = await editForm();
  equal([...field(edit, 'categoryId').options].map(({ value }) => value), ['', '3'], 'The detail keeps its assigned category even when the category list fails');
  await click('Hủy', edit);
  await click('Về danh sách sản phẩm');
  await click('Tạo sản phẩm');
  const create = await createForm();
  await text(failure, 'section[aria-label="Sản phẩm"] > [role="alert"]');
  await text('Chưa có danh mục đang dùng.', createSection);
  check(button('Tạo sản phẩm', create)?.disabled, 'Creating a product is blocked without an assignable category');
  await click('Thử lại');
  await ui.until(() => button('Tạo sản phẩm', create)?.disabled === false, 'creation to recover after reloading categories');
  equal([...field(create, 'categoryId').options].map(({ value }) => value), ['', '1'], 'Create can choose the recovered active category');
  equal(fixture.writes().length, 0, 'Reading details and retrying categories do not write');
  await click('Hủy', create);

  await click('Danh mục');
  const existing = () => [...document.querySelectorAll('tbody tr')].find((row) => row.querySelector('th')?.textContent === 'Danh mục cũ');
  await click('Xóa danh mục', existing);
  await click('Xóa danh mục', await actionForm('Xóa danh mục'));
  const alert = 'form[aria-label="Xóa danh mục"] [role="alert"]';
  await text('Danh mục còn sản phẩm đang tồn tại', alert);
  await text('Số sản phẩm còn thuộc danh mục: 1', alert);
  check(existing(), 'The referenced category stays in the list');
  equal(fixture.writes().map(({ method, pathname }) => [method, pathname]), [['DELETE', '/api/internal/categories/3']], 'Only the confirmed deletion is attempted');
}

async function managerJourney({ render, fixture, ui }) {
  const { check, equal, click, text, field, set, detail, editForm, actionForm } = ui;
  render('quản lý');
  await text('Ba chỉ');
  await click('Ba chỉ');
  await click('Chỉnh sửa hồ sơ');
  const edit = await editForm();
  const choices = field(edit, 'categoryId');
  equal(choices.value, '3', 'The current inactive category stays assigned');
  equal([...choices.options].map(({ value }) => value).sort(), ['', '1', '3'], 'Other inactive categories cannot be selected');
  await click('Hủy', edit);
  equal(fixture.writes().length, 0, 'Canceling with an inactive category must not write');

  await click('Đổi giá bán');
  await click('Đổi giá bán', await actionForm('Đổi giá bán'));
  await text('Giá bán không thay đổi.');
  await click('Đổi giá bán');
  const price = await actionForm('Đổi giá bán');
  set(price, 'price', '41000');
  await click('Đổi giá bán', price);
  await text('41.000 đ/100g', detail);
  await click('Tạm ngừng bán');
  const suspend = await actionForm('Tạm ngừng bán');
  set(suspend, 'reason', 'Kiểm kho');
  await click('Tạm ngừng bán', suspend);
  await text('tạm ngừng', detail);
  await click('Mở bán');
  const open = await actionForm('Mở bán');
  check(!field(open, 'reason'), 'Reopening does not ask for a suspension reason');
  await click('Mở bán', open);
  await text('hết hàng', detail);

  await click('Xem lịch sử sản phẩm');
  const history = await actionForm('Lọc lịch sử');
  equal(field(history, 'productId').value, '8', 'History starts with the selected product ID');
  const historyTable = 'table[aria-label="Lịch sử thay đổi sản phẩm"]';
  await text('Kiểm kho', historyTable);
  await text('hết hàng → tạm ngừng', historyTable);
  await text('tạm ngừng → đang bán', historyTable);
  await text('Trang 1 / 2 · 4 kết quả');
  await click('Trang sau');
  await text('Trang 2 / 2 · 4 kết quả');
  await text('Giấy kiểm dịch thú y: Chưa có → kiem-dich.pdf', historyTable);
  await text('legacyDocument: ho-so-cu.pdf → —', historyTable);
  equal(fixture.calls.at(-1).query, { productId: '8', page: '2' }, 'History pagination preserves the product filter');
  await click('Trang trước');
  await text('Trang 1 / 2 · 4 kết quả');
  await text('Kiểm kho', historyTable);
  set(history, 'changeType', 'đổi giá');
  set(history, 'from', '2026-12-24');
  set(history, 'to', '2026-12-25');
  await click('Áp dụng bộ lọc', history);
  await ui.until(() => {
    const table = document.querySelector(historyTable);
    return table?.innerText.includes('35.000 đ → 41.000 đ') && !table.innerText.includes('Kiểm kho');
  }, 'filtered price history');
  equal(fixture.calls.at(-1).query, { productId: '8', changeType: 'đổi giá', from: '2026-12-24', to: '2026-12-25', page: '1' }, 'History preserves date and product filters');
  set(history, 'productId', '999');
  await click('Áp dụng bộ lọc', history);
  await text('Không có bản ghi phù hợp.', 'section[aria-label="Lịch sử thay đổi"]');
  check(!document.querySelector(historyTable), 'An empty history result does not show previous rows');
  equal(fixture.calls.at(-1).query.productId, '999', 'The empty result came from the submitted product filter');
  await click('Xóa bộ lọc', history);
  await text('Kiểm kho');
  equal(fixture.calls.at(-1).query, { page: '1' }, 'History reset clears all applied filters');
  await click('Lọc theo ID 8');
  await ui.until(() => fixture.calls.at(-1).query.productId === '8', 'history request from the row shortcut');
  equal(field(history, 'productId').value, '8', 'The history row shortcut sets the product filter');

  await click('Sản phẩm');
  await click('Ba chỉ');
  await click('Xóa sản phẩm');
  await click('Hủy', await actionForm('Xóa sản phẩm'));
  equal(fixture.writes().length, 4, 'Canceling product deletion must not write');
  await click('Xóa sản phẩm');
  await click('Xóa sản phẩm', await actionForm('Xóa sản phẩm'));
  await text('Đã xóa sản phẩm.');
  await text('Không có sản phẩm phù hợp.');
  await click('Lịch sử thay đổi');
  await text('xóa', historyTable);
  equal(fixture.writes().map(({ method, pathname, values }) => [method, pathname, values]), [
    ['PATCH', '/api/internal/products/8/price', { price: 35000 }],
    ['PATCH', '/api/internal/products/8/price', { price: 41000 }],
    ['PATCH', '/api/internal/products/8/status', { status: 'tạm ngừng', reason: 'Kiểm kho' }],
    ['PATCH', '/api/internal/products/8/status', { status: 'đang bán' }],
    ['DELETE', '/api/internal/products/8', undefined],
  ], 'Manager product actions send the expected writes');
}

async function managerCreateJourney({ render, fixture, ui }) {
  const { check, equal, click, text, set, field, file, fillCreateProfile, until, detail, createForm } = ui;
  render('quản lý');
  await text('Ba chỉ');
  await click('Tạo sản phẩm');
  const create = await createForm();
  fillCreateProfile(create, { name: 'Khay bò đã ướp', productType: 'hàng sơ chế sẵn' });
  await until(() => field(create, 'unit').value === 'khay', 'automatic tray unit');
  check(![...field(create, 'unit').options].some(({ value }) => value === 'kg'), 'Prepared products cannot switch to kilograms');
  check(field(create, 'price').labels[0].textContent.includes('đ/khay'), 'Manager price uses the chosen unit');
  set(create, 'price', '69000');
  set(create, 'status', 'tạm ngừng');
  for (const [name, fileName, type] of [
    ['image', 'anh.png', 'image/png'], ['vetCertificate', 'kiem-dich.pdf', 'application/pdf'], ['foodSafetyCertificate', 'attp.pdf', 'application/pdf'],
  ]) file(create, name, fileName, type);
  await click('Tạo sản phẩm', create);
  await text('Khay bò đã ướp', detail);
  await text('69.000 đ/khay', detail);
  await text('tạm ngừng', detail);
  const [write] = fixture.writes();
  equal([write?.method, write?.pathname, write?.values.unit, write?.values.price, write?.values.status],
    ['POST', '/api/internal/products', 'khay', '69000', 'tạm ngừng'], 'Manager create submits the selected price and initial sale state');
  equal(fixture.writes().length, 1, 'The manager creation sends one write');
}

async function managerUnpricedJourney({ render, fixture, ui }) {
  const { check, equal, click, text, button, until, set, field, file, fillCreateProfile, detail, createForm, actionForm } = ui;
  render('quản lý');
  await text('Ba chỉ');
  await click('Tạo sản phẩm');
  const create = await createForm();
  fillCreateProfile(create, { name: 'Khay chưa có giá', productType: 'set/combo' });
  await until(() => field(create, 'unit').value === 'khay', 'automatic combo unit');
  equal(field(create, 'price').value, '', 'Price starts blank');
  for (const [name, fileName, type] of [
    ['image', 'anh.png', 'image/png'], ['vetCertificate', 'kiem-dich.pdf', 'application/pdf'], ['foodSafetyCertificate', 'attp.pdf', 'application/pdf'],
  ]) file(create, name, fileName, type);
  check(create.checkValidity(), 'A manager can leave the sale settings untouched');
  await click('Tạo sản phẩm', create);
  await text('Đã tạo sản phẩm.', '[role="status"]');
  await text('Khay chưa có giá', detail);
  await text('Chưa có giá', detail);
  await text('tạm ngừng', detail);
  const [creation] = fixture.writes();
  equal([creation.method, creation.pathname], ['POST', '/api/internal/products'], 'The unpriced product is created');
  check(!('price' in creation.values || 'status' in creation.values), 'Untouched sale settings are omitted from multipart');

  await click('Mở bán');
  const open = await actionForm('Mở bán');
  await text('Cần đặt giá bán trước khi mở bán.', 'form[aria-label="Mở bán"]');
  check(button('Mở bán', open)?.disabled, 'Opening an unpriced product is blocked');
  open.requestSubmit();
  await ui.afterPaint();
  equal(fixture.writes().length, 1, 'Programmatic submission cannot open an unpriced product either');
  check(open.isConnected, 'The blocked sale action stays open');
  await click('Hủy', open);
  await click('Đặt giá bán');
  const price = await actionForm('Đặt giá bán');
  set(price, 'price', '0');
  check(field(price, 'price').validity.rangeUnderflow, 'Zero is below the minimum sale price');
  await click('Đặt giá bán', price);
  equal(fixture.writes().length, 1, 'An invalid price does not send a write');

  const respondToPrice = fixture.holdPrice();
  set(price, 'price', '42000');
  price.requestSubmit();
  price.requestSubmit();
  await until(() => button('Đang lưu…', price)?.disabled, 'disabled saving button');
  await until(() => fixture.writes().length >= 2, 'pending price PATCH');
  equal(fixture.writes().length, 2, 'Duplicate submission sends only one price request');
  check(field(price, 'price').matches(':disabled') && button('Hủy', price)?.disabled, 'A pending write disables the form controls');
  check(button('Về danh sách sản phẩm')?.disabled, 'Returning to the product list is disabled during the write');
  const categoryNav = button('Danh mục', document.querySelector('nav'));
  equal(categoryNav?.getAttribute('aria-disabled'), 'true', 'Section navigation announces that it is unavailable while saving');
  categoryNav.focus();
  check(document.activeElement === categoryNav, 'The unavailable section remains keyboard-focusable');
  categoryNav.click();
  await ui.afterPaint();
  check(price.isConnected && document.querySelector('nav button[aria-current="page"]')?.textContent === 'Sản phẩm', 'Activating section navigation must not abandon the pending write');

  respondToPrice(Response.json({ message: 'Tạm thời không thể lưu giá bán.' }, { status: 503 }));
  await text('Tạm thời không thể lưu giá bán.', 'form[aria-label="Đặt giá bán"] [role="alert"]');
  equal(field(price, 'price').value, '42000', 'A failed save preserves the entered price');
  await text('Chưa có giá', detail);
  check(!button('Về danh sách sản phẩm')?.disabled, 'Navigation is re-enabled after a failed write');
  await click('Đặt giá bán', price);
  await text('Đã lưu giá bán.', '[role="status"]');
  await text('42.000 đ/khay', detail);
  check(!document.querySelector('[role="alert"]') && !price.isConnected, 'Successful retry clears the error and closes the action');
  check(!categoryNav.hasAttribute('aria-disabled'), 'Section navigation is available again after the write finishes');
  await click('Danh mục', document.querySelector('nav'));
  await text('Danh mục cũ', 'section[aria-label="Danh mục"]');
  equal(fixture.writes().slice(1).map(({ method, pathname, values }) => [method, pathname, values]), [
    ['PATCH', '/api/internal/products/9/price', { price: 42000 }],
    ['PATCH', '/api/internal/products/9/price', { price: 42000 }],
  ], 'Only the original price request and explicit retry are sent');
}

async function listJourney({ render, fixture, ui }) {
  const { check, equal, click, text, set, field, button, until, detail, actionForm } = ui;
  const list = 'table[aria-label="Danh sách sản phẩm"]';
  const listReads = () => fixture.calls.filter(({ method, pathname }) => method === 'GET' && pathname === '/api/internal/products');
  const query = () => listReads().at(-1).query;
  render('quản lý');
  await until(() => listReads().length === 1, 'initial list request');
  await text('Đang tải…', '[role="status"]');
  check(!document.querySelector(list), 'The list must not render stale rows while loading');
  fixture.failInitialList();
  await text('Tạm thời không thể tải sản phẩm.', '[role="alert"]');
  await click('Tạo sản phẩm');
  await click('Hủy', await ui.createForm());
  await text('Tạm thời không thể tải sản phẩm.', '[role="alert"]');
  await click('Thử lại');
  await text('Ba chỉ', list);
  await text('Không có ảnh', list);
  check(!document.querySelector(`${list} img`), 'A product without an image key does not render an image');
  equal(listReads().map(({ query }) => query), [{ page: '1' }, { page: '1' }], 'Retry repeats the failed read without changing filters');
  check(button('Trang trước')?.disabled, 'Previous is disabled on the first page');

  await click('Trang sau');
  await text('Bò lát', list);
  await text('Trang 2 / 2 · 2 kết quả');
  equal(query(), { page: '2' }, 'Next requests the second page');
  check(button('Trang sau')?.disabled, 'Next is disabled on the last page');
  await click('Trang trước');
  await text('Ba chỉ', list);
  equal(query(), { page: '1' }, 'Previous requests the first page');
  await click('Trang sau');
  await text('Bò lát', list);

  const filters = await actionForm('Lọc sản phẩm');
  set(filters, 'q', 'Ba chỉ');
  await click('Áp dụng bộ lọc', filters);
  const slowSearch = await until(() => listReads().find(({ query }) => query.q === 'Ba chỉ'), 'pending product search');
  check(!slowSearch.signal.aborted, 'The first search is still pending');
  set(filters, 'q', 'BO-LAT');
  await click('Áp dụng bộ lọc', filters);
  const lateSearch = await until(() => listReads().find(({ query }) => query.q === 'BO-LAT'), 'second pending product search');
  check(slowSearch.signal.aborted, 'A new search aborts the superseded read');
  check(!document.querySelector('[role="alert"]'), 'Canceling a superseded read does not surface a network error');
  set(filters, 'q', '  không tồn tại  ');
  await click('Áp dụng bộ lọc', filters);
  await text('Không có sản phẩm phù hợp.');
  equal(query(), { q: 'không tồn tại', page: '1' }, 'Applying a search trims the keyword and returns to page one');
  check(lateSearch.signal.aborted, 'The pending successful search is also aborted');
  fixture.finishLateSearch();
  await ui.afterPaint();
  check(document.body.innerText.includes('Không có sản phẩm phù hợp.') && !button('Bò lát'), 'A superseded successful response must not replace the current empty results');
  check(!document.querySelector('[role="alert"]'), 'The late response does not show an error');

  const choices = { categoryId: '1', status: 'đang bán', productType: 'hàng sơ chế sẵn', storageType: 'cấp đông', q: 'BÒ LÁT' };
  for (const [key, value] of Object.entries(choices)) set(filters, key, value);
  await click('Áp dụng bộ lọc', filters);
  await text('Bò lát', list);
  await text('Trang 1 / 1 · 1 kết quả');
  check(!button('Ba chỉ'), 'A nonmatching row is not displayed');
  equal(query(), { ...choices, page: '1' }, 'The list sends all selected filters together');
  await click('Xóa bộ lọc', filters);
  await text('Ba chỉ', list);
  await text('Trang 1 / 2 · 2 kết quả');
  equal(query(), { page: '1' }, 'Reset drops every filter from the request');
  equal(Object.fromEntries(new FormData(filters)), { q: '', categoryId: '', status: '', productType: '', storageType: '' }, 'Reset clears the visible controls');

  await click('Trang sau');
  await text('Bò lát', list);
  await click('Tạm ngừng bán', document.querySelector(list));
  const suspend = await actionForm('Tạm ngừng bán');
  await text('Bò lát', detail);
  const imageUrl = new URL('/api/internal/products/10/image', location.origin).href;
  // The fixture server has no image at this URL, so Chromium receives its real 404.
  await until(() => performance.getEntriesByName(imageUrl).some(({ initiatorType }) => initiatorType === 'img'), 'request to the authorized image endpoint');
  await text('Không có ảnh', detail);
  check(!document.querySelector(`${detail} img`), 'An unavailable image is replaced by the detail fallback');
  await text('Giấy chứng nhận an toàn thực phẩm: Chưa có', detail);
  const updater = [...document.querySelectorAll(`${detail} dt`)].find((term) => term.textContent === 'Người cập nhật');
  equal(updater?.nextElementSibling?.textContent, '—', 'A missing updater is displayed as unknown');
  check(fixture.calls.some(({ method, pathname }) => method === 'GET' && pathname === '/api/internal/products/10'), 'The row shortcut opens the selected product');
  equal(fixture.writes().length, 0, 'The row shortcut must not write before confirmation');
  const download = document.querySelector(`${detail} a`);
  equal(download?.getAttribute('href'), `/api/internal/products/10/documents/${encodeURIComponent('kiểm dịch thú y')}`, 'The detail links to its authorized document endpoint');
  set(suspend, 'reason', 'Kiểm kê');
  await click('Tạm ngừng bán', suspend);
  await text('Đã cập nhật trạng thái bán.');
  await click('Về danh sách sản phẩm');
  await text('tạm ngừng', list);
  await text('Trang 2 / 2 · 2 kết quả');
  check(button('Mở bán', document.querySelector(list)), 'The refreshed row offers reopening after suspension');

  await click('Bò lát');
  await click('Xóa sản phẩm');
  await click('Xóa sản phẩm', await actionForm('Xóa sản phẩm'));
  await text('Ba chỉ', list);
  await text('Trang 1 / 1 · 1 kết quả');
  equal(query(), { page: '1' }, 'Deleting the only row on the last page returns to the preceding page');
  equal(fixture.writes().map(({ method, pathname, values }) => [method, pathname, values]), [
    ['PATCH', '/api/internal/products/10/status', { status: 'tạm ngừng', reason: 'Kiểm kê' }],
    ['DELETE', '/api/internal/products/10', undefined],
  ], 'Only the confirmed row actions write');
}

async function unmountedLoadJourney({ render, root, fixture, ui }) {
  flushSync(() => render('quản lý'));
  ui.check(document.querySelector('nav[aria-label="Quản lý sản phẩm"]'), 'The Product view committed before unmounting');
  // A host can remove Product in the same turn, before its effects start any reads.
  flushSync(() => root.render(null));
  await ui.afterPaint();
  ui.equal(fixture.calls.length, 0, 'An unmounted Product view must not start its queued requests');
  render('quản lý');
  await ui.text('Ba chỉ');
  ui.equal(fixture.calls.map(({ pathname }) => pathname).sort(), ['/api/internal/categories', '/api/internal/products'], 'Keeping the Product view mounted starts both reads');
}

async function actorSwitchJourney({ render, fixture, ui }) {
  render('Staff');
  await ui.text('Ba chỉ');
  await ui.click('Danh mục');
  await ui.text('Danh mục cũ');
  render({ userId: 42, role: 'Staff' });
  await ui.text('Ba chỉ');
  ui.equal(document.querySelector('nav [aria-current="page"]').textContent, 'Sản phẩm', 'Switching host actors resets the current view');
  const before = fixture.calls.length;
  for (const actor of [{ role: 'Staff' }, { userId: 0, role: 'Staff' }]) {
    render(actor);
    await ui.text('Bạn không có quyền xem danh mục nội bộ.');
    await ui.afterPaint();
    ui.check(!document.querySelector('nav'), 'A role without a valid host identity cannot open Product');
  }
  ui.equal(fixture.calls.length, before, 'An incomplete actor must not make Product requests');
}

async function formFeedbackJourney({ root, ui }) {
  let cancelled = false;
  const cancel = () => { cancelled = true; };
  const render = (error, inlineFields) => root.render(React.createElement(React.Fragment, null,
    React.createElement(ErrorNotice, { error, inlineFields }),
    React.createElement(FormActions, { onCancel: cancel, pending: false }),
  ));
  render(new Error(''));
  await ui.text('Không thể xử lý yêu cầu.');
  ui.check(!document.querySelector('[role="alert"] ul'), 'An error without field details has no empty list');
  render({ message: 'Dữ liệu không hợp lệ', fieldErrors: [
    { field: 'name', message: 'Nhập tên' },
    { field: 'price', message: 'Giá không hợp lệ' },
    { field: 'otherField', message: 'Không được hỗ trợ' },
  ] }, ['name']);
  await ui.text('Giá bán: Giá không hợp lệ');
  await ui.text('otherField: Không được hỗ trợ');
  ui.check(!document.querySelector('[role="alert"]').textContent.includes('Nhập tên'), 'Do not duplicate the inline field message');
  const save = ui.button('Lưu');
  ui.check(save?.type === 'submit', 'Generic form actions have a meaningful default save label');
  await ui.click('Hủy');
  ui.check(cancelled, 'Cancel invokes the caller without submitting');
}

test('Product browser regressions', { skip: !enabled && 'Set PRODUCT_BROWSER_TEST=1 to run Chromium.', timeout: 65_000 }, async (t) => {
  const executable = await findProductBrowser();
  t.diagnostic(`Chromium executable: ${executable}`);
  const journeys = [
    [staffJourney, 'Role gating, staff uploads, edit reset, field errors and unchanged save'],
    [categoryJourney, 'Empty categories and manager create, rename, disable, reactivate and delete', { emptyCatalogue: true }],
    [categoryAvailabilityJourney, 'Category read recovery in product forms and in-use deletion feedback', { failCategoryRead: true }],
    [managerJourney, 'Manager price, sale state, paged history and product deletion', { withPagedHistory: true }],
    [managerCreateJourney, 'Manager create submits tray unit, price, and initial sale state'],
    [managerUnpricedJourney, 'Unpriced sale guard and navigation during a pending price save'],
    [listJourney, 'Product list retry, stale reads, pagination, assets and manager row actions', { withPagedList: true }],
    [unmountedLoadJourney, 'Unmounting before queued reads prevents Product requests'],
    [actorSwitchJourney, 'A change in host identity resets Product and missing identity denies access'],
    [formFeedbackJourney, 'Generic form feedback preserves field details and defaults to a save action'],
  ];
  const script = `
    import React from 'react';
    import { flushSync } from 'react-dom';
    import { createRoot } from 'react-dom/client';
    import App from '/src/App.jsx';
    import { ErrorNotice, FormActions } from '/src/pages/product-management/ui.jsx';
    ${[makeFixture, browserUi, ...journeys.map(([fn]) => fn)].map((fn) => fn.toString()).join('\n')}
    const root = createRoot(document.querySelector('#test-root'));
    const journeys = { ${journeys.map(([fn]) => fn.name).join(', ')} };
    globalThis.runProductJourney = async (name, options) => {
      const fixture = makeFixture(options);
      const render = (actor) => root.render(React.createElement(App, {
        actor: typeof actor === 'string' ? { id: 41, role: actor } : actor,
        fetchImpl: fixture.fetchImpl, getCsrfToken: () => 'product-browser-fixture',
      }));
      await journeys[name]({ render, root, fixture, ui: browserUi() });
      return 'passed';
    };
  `;
  const coverageDir = process.env.PRODUCT_COVERAGE_RAW_DIR;
  const observed = coverageDir ? coverage.createCoverageMap() : null;
  const plugins = [{ name: 'product-browser-regression', resolveId: (id) => id === entry ? id : null, load: (id) => id === entry ? script : null }];
  if (observed) plugins.unshift({
    name: 'product-browser-coverage',
    enforce: 'pre',
    transform(source, id) {
      if (!isAbsolute(id) || !/\.(?:[cm]?js|jsx)$/.test(id)) return null;
      const file = resolve(id);
      const withinRoot = relative(sourceRoots.frontend, file);
      if (isAbsolute(withinRoot) || withinRoot.startsWith('..')) return null;
      return { code: instrumentSource(source, file).code, map: null };
    },
  });

  const root = fileURLToPath(new URL('../frontend/', import.meta.url));
  const { output } = await build({
    configFile: false,
    root,
    logLevel: 'warn',
    build: { write: false, rollupOptions: { input: [resolve(root, 'index.html'), entry] } },
    plugins,
  });
  const assets = new Map(output.map((file) => [`/${file.fileName}`, file]));
  const stylesheetLinks = [...assets.keys()].filter((path) => path.endsWith('.css')).map((path) => `<link rel="stylesheet" href="${path}">`).join('');
  const scriptPath = `/${output.find((file) => file.type === 'chunk' && file.facadeModuleId === entry).fileName}`;
  const productRequests = [];
  const server = createHttpServer((request, response) => {
    if (request.url.startsWith('/api/internal/')) productRequests.push(request.url);
    if (request.url === '/__product-browser') {
      response.setHeader('Content-Type', 'text/html; charset=utf-8');
      return response.end(`<!doctype html><html lang="vi"><head><meta charset="utf-8">${stylesheetLinks}</head><body><div id="test-root"></div><script type="module" src="${scriptPath}"></script></body></html>`);
    }
    if (request.url === '/api/internal/products/9/image') {
      response.setHeader('Content-Type', 'image/gif');
      return response.end(Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'));
    }
    const asset = assets.get(request.url === '/' ? '/index.html' : request.url);
    if (!asset) return response.writeHead(404).end();
    response.setHeader('Content-Type', asset.type === 'chunk' ? 'text/javascript; charset=utf-8'
      : asset.fileName.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/css; charset=utf-8');
    return response.end(asset.type === 'chunk' ? asset.code : asset.source);
  });
  server.listen(0, '127.0.0.1');
  t.after(() => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())));
  await once(server, 'listening');

  async function collectCoverage(evaluate, requiredSource) {
    if (!observed) return;
    const result = await evaluate(`globalThis[${JSON.stringify(coverageVariable)}]`);
    assert.ok(result && Object.keys(result).length > 0, 'Coverage must include executed frontend sources');
    if (requiredSource) {
      const source = result[resolve(sourceRoots.frontend, requiredSource)];
      assert.ok(Object.values(source?.s ?? {}).some((count) => count > 0), `${requiredSource} must execute in Chromium`);
    }
    observed.merge(result);
  }

  const origin = `http://127.0.0.1:${server.address().port}`;
  await t.test('The production index renders the standalone gate without Product requests', () =>
    runProductBrowser(executable, `${origin}/`, (withPage) => withPage(async (evaluate) => {
      assert.deepEqual(await evaluate(`(async () => {
        const { until } = (${browserUi.toString()})();
        const main = await until(() => document.querySelector('#root > main'), 'the standalone gate');
        return {
          heading: main.querySelector('h1')?.textContent,
          gate: main.querySelector('p')?.textContent,
          hasControls: Boolean(main.querySelector('nav, form, button, table')),
        };
      })()`), {
        heading: 'Freshmeat', gate: 'Cần phiên làm việc nội bộ do ứng dụng chủ cung cấp.', hasControls: false,
      });
      await collectCoverage(evaluate, 'main.jsx');
      assert.deepEqual(productRequests, [], 'The standalone page must not request Product APIs');
    })));

  await runProductBrowser(executable, `${origin}/__product-browser`, async (withPage) => {
    for (const [journey, description, options = {}] of journeys) {
      await t.test(description, () => withPage(async (evaluate) => {
        assert.equal(await evaluate('typeof globalThis.runProductJourney'), 'function', 'Product browser fixture script did not load');
        assert.equal(await evaluate(`globalThis.runProductJourney(${JSON.stringify(journey.name)}, ${JSON.stringify(options)})`), 'passed');
        await collectCoverage(evaluate);
      }));
    }
  });
  if (observed) await writeFile(join(coverageDir, `frontend-${process.pid}.json`), JSON.stringify(observed.toJSON()));
});
