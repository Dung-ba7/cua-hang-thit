import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { test } from 'node:test';

import { createApp } from '../backend/src/app.js';
import { applyMigrations } from '../backend/src/config/database.js';
import { createFileStorage } from '../backend/src/config/file-storage.js';
import { dropMigrationTables, openTestDatabase, testConnectionString } from './helpers/sqlserver-test-database.js';

// Run this file with node --test and PRODUCT_PERFORMANCE_TEST=1. Reserve the empty
// SQLSERVER_TEST_CONNECTION_STRING database for the run; do not share it with other test processes.
const productCount = 2_000;
const categoryCount = 200;
const historyPerProduct = 50;
const historyCount = productCount * historyPerProduct;
const pageSize = 20;
const warmups = 5;
const samples = 30;
const limits = { 'NFR-001': 1_000, 'NFR-002': 2_000, 'NFR-003': 2_000 };
const png = new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK1sAAAAASUVORK5CYII=', 'base64')], { type: 'image/png' });
const pdf = new Blob(['%PDF-1.7\n%%EOF\n'], { type: 'application/pdf' });

async function seed(pool, imageKey) {
  await pool.request().input('imageKey', imageKey).query(`
    SET NOCOUNT ON;
    DECLARE @numbers TABLE (n int PRIMARY KEY);
    WITH digits(n) AS (SELECT n FROM (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9)) AS d(n))
    INSERT INTO @numbers (n)
    SELECT TOP (${productCount}) 1 + a.n + 10*b.n + 100*c.n + 1000*d.n AS n
    FROM digits AS a CROSS JOIN digits AS b CROSS JOIN digits AS c CROSS JOIN digits AS d
    ORDER BY n;

    INSERT dbo.category (name, status)
    SELECT CONCAT(N'Benchmark category ', n), N'đang dùng' FROM @numbers
    WHERE n <= ${categoryCount} - (SELECT COUNT(*) FROM dbo.category);

    WITH categories AS (SELECT id, ROW_NUMBER() OVER (ORDER BY id) AS n FROM dbo.category)
    INSERT dbo.product (code, name, category_id, product_type, unit, storage_type, price,
      description, origin, storage_instructions, image_url, status, created_by, updated_by, updated_at)
    SELECT CONCAT('SEED-', numbers.n), CONCAT(N'Benchmark product ', numbers.n), categories.id,
      N'thịt cắt', N'kg', N'mát', 30000 + numbers.n, N'Fresh cut', N'Đà Lạt', N'Keep chilled',
      @imageKey, IIF(numbers.n % 5 = 0, N'tạm ngừng', N'đang bán'), 11, 11, SYSUTCDATETIME()
    FROM @numbers AS numbers JOIN categories ON categories.n = 1 + (numbers.n - 1) % ${categoryCount};

    INSERT dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id, created_at)
    SELECT p.id, p.code, p.name, N'đổi giá', N'[{"field":"price","before":30000,"after":31000}]', 11,
      DATEADD(second, n.n, CONVERT(datetime2, '2025-01-01T00:00:00'))
    FROM dbo.product AS p CROSS JOIN @numbers AS n WHERE n.n <= ${historyPerProduct};
  `);

  const { recordset: [{ products, categories, history, categoryId }] } = await pool.request().query(`
    SELECT (SELECT COUNT(*) FROM dbo.product) AS products,
      (SELECT COUNT(*) FROM dbo.category) AS categories,
      (SELECT COUNT(*) FROM dbo.product_change_log) AS history,
      (SELECT MIN(id) FROM dbo.category WHERE status = N'đang dùng') AS categoryId;
  `);
  assert.deepEqual({ products, categories, history }, { products: productCount, categories: categoryCount, history: historyCount });
  assert.ok(categoryId, 'An active category is required for Product create');
  return categoryId;
}

const jsonPatch = (body) => ({ method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

function productForm(round, categoryId) {
  const form = new FormData();
  for (const [field, value] of Object.entries({ code: `PERF-${round}`, name: `New benchmark product ${round}`,
    categoryId, productType: 'thịt cắt', unit: 'kg', storageType: 'mát', description: 'Fresh cut',
    origin: 'Đà Lạt', storageInstructions: 'Keep chilled' })) {
    form.set(field, String(value));
  }
  form.set('image', png, 'product.png');
  form.set('vetCertificate', pdf, 'vet.pdf');
  form.set('foodSafetyCertificate', pdf, 'food-safety.pdf');
  return form;
}

function assertPage(body, total, page = 1) {
  assert.equal(body.total, total);
  assert.equal(body.page, page);
  assert.equal(body.pageSize, pageSize);
  assert.equal(body.items.length, pageSize);
}

async function benchmark(t, base, categoryId) {
  const results = new Map();
  async function rounds(nfr, run) {
    for (let round = 0; round < warmups + samples; round += 1) {
      await run(async (label, resource, status, init) => {
        const start = performance.now();
        const response = await fetch(`${base}/${resource}`, { ...init, signal: AbortSignal.timeout(10_000) });
        const text = await response.text();
        const elapsed = performance.now() - start;
        assert.equal(response.status, status, `${label}: ${text}`);
        if (round >= warmups) {
          if (!results.has(label)) results.set(label, { nfr, timings: [] });
          results.get(label).timings.push(elapsed);
        }
        return text ? JSON.parse(text) : undefined;
      }, round);
    }
  }

  // Read the exact target dataset before mutations add append-only history.
  await rounds('NFR-001', async (measure) => {
    assertPage(await measure('GET products', 'products', 200), productCount);
  });
  await rounds('NFR-003', async (measure) => {
    const lastPage = historyCount / pageSize;
    assertPage(await measure('GET history (first page)', 'product-change-logs', 200), historyCount);
    assertPage(await measure('GET history (last page)', `product-change-logs?page=${lastPage}`, 200), historyCount, lastPage);
  });
  await rounds('NFR-002', async (measure, round) => {
    assert.equal((await measure('GET categories', 'categories', 200)).items.length, categoryCount);
    const { category } = await measure('POST category', 'categories', 201, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `New benchmark category ${round}` }),
    });
    const categoryPath = `categories/${category.id}`;
    const name = `Renamed benchmark category ${round}`;
    assert.equal((await measure('PATCH category name', categoryPath, 200, jsonPatch({ name }))).category.name, name);
    const status = 'ngừng dùng';
    assert.equal((await measure('PATCH category status', `${categoryPath}/status`, 200, jsonPatch({ status }))).category.status, status);
    await measure('DELETE category', categoryPath, 204, { method: 'DELETE' });

    const { product } = await measure('POST product', 'products', 201, { method: 'POST', body: productForm(round, categoryId) });
    assert.equal(product.documents.length, 2);
    const productPath = `products/${product.id}`;
    const patch = new FormData();
    patch.set('description', 'Updated fresh cut');
    assert.equal((await measure('PATCH product profile', productPath, 200, { method: 'PATCH', body: patch })).changed, true);
    assert.equal((await measure('PATCH product price', `${productPath}/price`, 200, jsonPatch({ price: 35000 }))).changed, true);
    assert.equal((await measure('PATCH product status', `${productPath}/status`, 200, jsonPatch({ status: 'đang bán' }))).product.displayStatus, 'đang bán');
    await measure('DELETE product', productPath, 204, { method: 'DELETE' });
  });

  const failures = [];
  for (const [label, { nfr, timings }] of results) {
    assert.equal(timings.length, samples);
    const p95 = timings.sort((a, b) => a - b)[Math.ceil(0.95 * timings.length) - 1];
    const limit = limits[nfr];
    const detail = `${nfr} ${label}: P95 ${p95.toFixed(2)} ms (limit ${limit} ms; n=${timings.length})`;
    t.diagnostic(detail);
    if (p95 > limit) failures.push(detail);
  }
  assert.deepEqual(failures, [], 'Product HTTP P95 limits exceeded');
}

test('Product HTTP P95 at target SQL Server volumes (injected host, stock and orders)', {
  skip: process.env.PRODUCT_PERFORMANCE_TEST !== '1' && 'Set PRODUCT_PERFORMANCE_TEST=1 to opt in.',
}, async (t) => {
  assert.ok(testConnectionString?.trim(), 'Set SQLSERVER_TEST_CONNECTION_STRING to a separate empty test database');
  assert.ok(testConnectionString.trim() !== process.env.SQLSERVER_CONNECTION_STRING?.trim(),
    'Do not use the application database connection string for this benchmark');
  const pool = await openTestDatabase(t);
  const { recordset: [{ userObjects }] } = await pool.request().query('SELECT COUNT(*) AS userObjects FROM sys.objects WHERE is_ms_shipped = 0');
  assert.equal(userObjects, 0, 'The benchmark database must not contain existing user objects');

  const dir = await mkdtemp(join(tmpdir(), 'product-management-performance-'));
  try {
    const storage = createFileStorage(dir);
    await applyMigrations(pool);
    const categoryId = await seed(pool, await storage.put(new Uint8Array(await png.arrayBuffer())));
    const app = createApp({ productManagement: {
      pool, storage,
      resolveSession: () => ({ userId: 11, role: 'quản lý', csrfVerified: true }),
      warehouse: {
        getProductsSnapshot: (skus) => new Map(skus.map((sku) => [sku, {
          expiringStockQuantity: sku.endsWith('0') ? 200 : 0, freshStockQuantity: 1000, costPrice: 25000,
        }])),
        hasProductReference: () => false,
      },
      orders: {
        getMinimumWeightGrams: () => 100,
        hasProductReference: () => false,
        getActiveOffer: () => 29000,
      },
    } });
    const server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    try {
      t.diagnostic(`${productCount} products / ${categoryCount} categories / ${historyCount} history rows seeded; ` +
        `${warmups} warmups and ${samples} sequential samples per operation; HTTP through full response body, excluding JSON parsing.`);
      await benchmark(t, `http://127.0.0.1:${server.address().port}/api/internal`, categoryId);
    } finally {
      await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  } finally {
    try {
      await dropMigrationTables(pool);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  }
});
