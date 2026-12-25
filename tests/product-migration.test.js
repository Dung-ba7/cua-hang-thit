import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyMigrations } from '../backend/src/config/database.js';
import {
  dropMigrationTables,
  expectRejected,
  migrationsDirectory,
  openTestDatabase,
  skipWithoutTestDatabase,
} from './helpers/sqlserver-test-database.js';

const insertProduct = (pool, overrides = {}) => {
  const row = {
    code: 'BO-NAM',
    name: 'Thịt bò nạm',
    category_id: 2,
    product_type: 'thịt cắt',
    unit: 'kg',
    storage_type: 'mát',
    price: null,
    description: 'Thịt bò nạm tươi',
    origin: 'Đà Lạt',
    storage_instructions: 'Bảo quản lạnh 0–4°C',
    image_url: 'files/bo-nam.jpg',
    status: 'tạm ngừng',
    created_by: 1,
    updated_by: 1,
    ...overrides,
  };
  const request = pool.request();
  for (const [column, value] of Object.entries(row)) request.input(column, value);
  return request.query(`
    INSERT INTO dbo.product (${Object.keys(row).join(', ')}, updated_at)
    OUTPUT inserted.id AS id
    VALUES (${Object.keys(row).map((column) => `@${column}`).join(', ')}, SYSUTCDATETIME())
  `);
};

// Trả về chuỗi SQL thay vì Promise để dùng được với expectRejected.
const documentSql = (productId, overrides = {}) => {
  const row = {
    product_id: productId,
    document_type: 'kiểm dịch thú y',
    file_name: 'giay-kd.pdf',
    file_url: 'files/giay-kd.pdf',
    mime_type: 'application/pdf',
    file_size_bytes: 1024,
    uploaded_by: 1,
    ...overrides,
  };
  const quote = (value) => (typeof value === 'number' ? String(value) : `N'${String(value).replaceAll("'", "''")}'`);
  const columns = Object.keys(row);
  return `INSERT INTO dbo.product_document (${columns.join(', ')}) VALUES (${columns.map((column) => quote(row[column])).join(', ')})`;
};

test('product migration enforces product and document invariants', {
  concurrency: false,
  skip: skipWithoutTestDatabase,
}, async (t) => {
  const pool = await openTestDatabase(t);

  try {
    await applyMigrations(pool, migrationsDirectory);

    // Chỉ số dẫn xuất từ kho không được lưu trong hồ sơ sản phẩm.
    const productColumns = (await pool.request().query("SELECT name FROM sys.columns WHERE object_id = OBJECT_ID(N'dbo.product')"))
      .recordset.map((row) => row.name);
    for (const derived of ['cost_price', 'expiring_stock_quantity', 'fresh_stock_quantity', 'display_status']) {
      assert.equal(productColumns.includes(derived), false, `${derived} must not be stored on product`);
    }
    assert.equal(productColumns.includes('price'), true);

    // Sản phẩm chưa có giá phải ở trạng thái tạm ngừng (UC02-03).
    const product = (await insertProduct(pool)).recordset[0];
    await expectRejected(pool, `UPDATE dbo.product SET status = N'đang bán' WHERE id = ${product.id}`, 'CK_product_status_requires_price');
    await pool.request().query(`UPDATE dbo.product SET price = 35000, status = N'đang bán' WHERE id = ${product.id}`);

    // SKU và tên duy nhất không phân biệt hoa thường.
    await assert.rejects(insertProduct(pool, { code: 'bo-nam', name: 'Thịt bò nạm khác' }), (error) => error.message.includes('UX_product_code'));
    await assert.rejects(insertProduct(pool, { code: 'BO-NAM-2', name: 'thịt bò nạm' }), (error) => error.message.includes('UX_product_name'));
    // SKU chỉ gồm chữ cái, chữ số, gạch nối, gạch dưới và dài 3–50 ký tự.
    await assert.rejects(insertProduct(pool, { code: 'A B', name: 'Tên hợp lệ khác' }), (error) => error.message.includes('CK_product_code_format'));
    await assert.rejects(insertProduct(pool, { code: 'A1', name: 'Tên hợp lệ khác' }), (error) => error.message.includes('CK_product_code_format'));
    // Hàng sơ chế sẵn và set/combo bắt buộc dùng đơn vị khay (BR-011).
    await assert.rejects(insertProduct(pool, { code: 'BBQ-500', name: 'Ba chỉ ướp BBQ', product_type: 'hàng sơ chế sẵn' }), (error) => error.message.includes('CK_product_unit'));
    await assert.rejects(insertProduct(pool, { code: 'SET-LAU', name: 'Set lẩu bò', product_type: 'set/combo' }), (error) => error.message.includes('CK_product_unit'));
    // Giá phải là số nguyên dương; danh mục phải tồn tại.
    await expectRejected(pool, `UPDATE dbo.product SET price = 0 WHERE id = ${product.id}`, 'CK_product_price');
    await assert.rejects(insertProduct(pool, { code: 'HEO-NAC', name: 'Nạc vai heo', category_id: 999999 }), (error) => error.message.includes('FK_product_category'));

    // Tài liệu kiểm định: tối đa một tệp mỗi loại, đúng loại, đúng MIME, đúng kích thước.
    await pool.request().query(documentSql(product.id));
    await pool.request().query(documentSql(product.id, { document_type: 'an toàn thực phẩm', mime_type: 'image/png' }));
    await expectRejected(pool, documentSql(product.id), 'UX_product_document_type');

    // Dùng sản phẩm chưa có tài liệu để mỗi câu lệnh chạm đúng ràng buộc cần kiểm tra.
    const bareProduct = (await insertProduct(pool, { code: 'HEO-BC', name: 'Ba chỉ heo', category_id: 1 })).recordset[0];
    await expectRejected(pool, documentSql(bareProduct.id, { document_type: 'nguyên nhân' }), 'CK_product_document_type');
    await expectRejected(pool, documentSql(bareProduct.id, { mime_type: 'text/html' }), 'CK_product_document_mime_type');
    await expectRejected(pool, documentSql(bareProduct.id, { file_size_bytes: 10485761 }), 'CK_product_document_size');
    await expectRejected(pool, documentSql(bareProduct.id, { file_size_bytes: 0 }), 'CK_product_document_size');
    await expectRejected(pool, documentSql(999999), 'FK_product_document_product');

    const documents = await pool.request().query('SELECT document_type FROM dbo.product_document ORDER BY document_type');
    assert.deepEqual(documents.recordset.map((row) => row.document_type), ['an toàn thực phẩm', 'kiểm dịch thú y']);

    // Xóa sản phẩm không để lại tài liệu mồ côi.
    await pool.request().query(`DELETE FROM dbo.product WHERE id = ${product.id}`);
    const orphans = await pool.request().query('SELECT COUNT(*) AS count FROM dbo.product_document');
    assert.equal(orphans.recordset[0].count, 0);
  } finally {
    await dropMigrationTables(pool);
  }
});
