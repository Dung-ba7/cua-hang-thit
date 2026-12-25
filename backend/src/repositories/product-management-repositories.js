import sql from 'mssql';

// Truy cập dữ liệu danh mục sản phẩm (Data Access, UC07).
// Mỗi hàm nhận pool hoặc giao dịch làm `db` và trả về dữ liệu đã ánh xạ theo tên trường nghiệp vụ.
// Hàm ghi trả về kết quả có nhánh (`created`, `missing`, `name_taken`, `in_use`, ...) thay vì ném
// lỗi nghiệp vụ: việc chọn mã lỗi thuộc tầng nghiệp vụ. Lỗi lưu trữ ngoài dự kiến vẫn được ném lại.

const CATEGORY_COLUMNS = 'id, name, status';
// Sắp xếp và so trùng tên theo bảng chữ cái tiếng Việt, không phụ thuộc collation của database.
const NAME_COLLATION = 'Vietnamese_100_CI_AS';

const toCategory = (row) => ({ id: row.id, name: row.name, status: row.status });

const firstCategory = (recordset) => (recordset[0] ? toCategory(recordset[0]) : null);

// Lỗi 2601/2627 trên chỉ mục duy nhất tên nghĩa là tên đã bị danh mục khác dùng.
const isNameTaken = (error) => [2601, 2627].includes(error?.number) && error.message.includes('UX_category_name');

class UnconfirmedRollbackError extends AggregateError {}

// Chạy `work` trong giao dịch: dùng luôn giao dịch được truyền vào, hoặc mở giao dịch riêng trên pool.
function inTransaction(db, work) {
  return typeof db.transaction === 'function' ? withProductTransaction(db, work) : work(db);
}

export async function withProductTransaction(pool, work) {
  const transaction = pool.transaction();
  await transaction.begin();
  try {
    const result = await work(transaction);
    await transaction.commit();
    return result;
  } catch (error) {
    try {
      await transaction.rollback();
    } catch (rollbackError) {
      throw new UnconfirmedRollbackError([error, rollbackError], 'Unable to confirm transaction rollback.');
    }
    throw error;
  }
}

export async function listCategories(db) {
  const result = await db.request().query(
    `SELECT ${CATEGORY_COLUMNS} FROM dbo.category ORDER BY name COLLATE ${NAME_COLLATION}`,
  );
  return result.recordset.map(toCategory);
}

export async function findCategoryById(db, id) {
  const result = await db.request().input('id', sql.Int, id)
    .query(`SELECT ${CATEGORY_COLUMNS} FROM dbo.category WHERE id = @id`);
  return firstCategory(result.recordset);
}

// So trùng không phân biệt hoa thường nhưng vẫn phân biệt dấu (VR-014).
export async function findCategoryByName(db, name) {
  const result = await db.request().input('name', sql.NVarChar(100), name)
    .query(`SELECT ${CATEGORY_COLUMNS} FROM dbo.category WHERE name COLLATE ${NAME_COLLATION} = @name`);
  return firstCategory(result.recordset);
}

async function lockCategory(db, categoryId) {
  if (typeof db.transaction === 'function') {
    throw new TypeError('lockCategoryForAssignment phải chạy trong một giao dịch để giữ khóa đến khi kết thúc.');
  }
  const result = await db.request().input('id', sql.Int, categoryId)
    .query(`SELECT ${CATEGORY_COLUMNS} FROM dbo.category WITH (XLOCK, HOLDLOCK) WHERE id = @id`);
  return firstCategory(result.recordset);
}

// Khi tạo sản phẩm hoặc đổi danh mục, kiểm tra lại danh mục đích và ghi sản phẩm trong cùng
// giao dịch. Không dùng cho cập nhật chỉ giữ nguyên danh mục hiện tại (UC03-07).
export async function lockCategoryForAssignment(transaction, categoryId) {
  const category = await lockCategory(transaction, categoryId);
  return category?.status === 'đang dùng' ? category : null;
}

export async function insertCategory(db, name, status) {
  try {
    const result = await db.request().input('name', sql.NVarChar(100), name).input('status', sql.NVarChar(20), status)
      .query('INSERT INTO dbo.category (name, status) OUTPUT inserted.id, inserted.name, inserted.status VALUES (@name, @status)');
    return { status: 'created', category: toCategory(result.recordset[0]) };
  } catch (error) {
    if (isNameTaken(error)) return { status: 'name_taken' };
    throw error;
  }
}

export async function renameCategory(db, id, name) {
  try {
    const result = await db.request().input('id', sql.Int, id).input('name', sql.NVarChar(100), name)
      .query('UPDATE dbo.category SET name = @name OUTPUT inserted.id, inserted.name, inserted.status WHERE id = @id');
    return result.recordset[0] ? { status: 'renamed', category: toCategory(result.recordset[0]) } : { status: 'missing' };
  } catch (error) {
    if (isNameTaken(error)) return { status: 'name_taken' };
    throw error;
  }
}

export async function setCategoryStatus(db, id, status) {
  const result = await db.request().input('id', sql.Int, id).input('status', sql.NVarChar(20), status)
    .query('UPDATE dbo.category SET status = @status OUTPUT inserted.id, inserted.name, inserted.status WHERE id = @id');
  return result.recordset[0] ? { status: 'updated', category: toCategory(result.recordset[0]) } : { status: 'missing' };
}

// Chỉ xóa khi không còn sản phẩm nào đang tồn tại (UC07-05). Việc khóa, đếm và xóa nằm trong cùng
// một giao dịch: giao dịch gán sản phẩm khác phải chờ, nên kết quả đếm không thể bị cũ.
export function deleteCategory(db, id) {
  return inTransaction(db, async (transaction) => {
    const locked = await lockCategory(transaction, id);
    if (!locked) return { status: 'missing' };

    const count = await transaction.request().input('id', sql.Int, id)
      .query('SELECT COUNT(*) AS productCount FROM dbo.product WHERE category_id = @id');
    if (count.recordset[0].productCount > 0) return { status: 'in_use', productCount: count.recordset[0].productCount };

    await transaction.request().input('id', sql.Int, id).query('DELETE FROM dbo.category WHERE id = @id');
    return { status: 'deleted', category: locked };
  });
}

// Khóa cố định các cột có thể ghi; không ghép tên trường do người dùng gửi vào SQL.
const PROFILE_FIELDS = {
  name: ['name', sql.NVarChar(200)],
  categoryId: ['category_id', sql.Int],
  productType: ['product_type', sql.NVarChar(20)],
  unit: ['unit', sql.NVarChar(10)],
  storageType: ['storage_type', sql.NVarChar(10)],
  description: ['description', sql.NVarChar(2000)],
  origin: ['origin', sql.NVarChar(500)],
  storageInstructions: ['storage_instructions', sql.NVarChar(1000)],
  imageKey: ['image_url', sql.NVarChar(400)],
};
const PRODUCT_FIELDS = {
  code: ['code', sql.VarChar(50)],
  ...PROFILE_FIELDS,
  price: ['price', sql.Int],
  status: ['status', sql.NVarChar(20)],
};
const CREATED_FIELDS = Object.keys(PRODUCT_FIELDS);
const UPDATED_FIELDS = Object.keys(PROFILE_FIELDS);
const productColumns = (fields, prefix = '') => fields.map((field) => `${prefix}${PRODUCT_FIELDS[field][0]} AS ${field}`).join(', ');
const PRODUCT_COLUMNS = `id, ${productColumns(CREATED_FIELDS)}, updated_by AS updatedBy, updated_at AS updatedAt`;
const CATALOGUE_FIELDS = ['code', 'name', 'categoryId', 'productType', 'unit', 'storageType', 'price', 'status', 'imageKey'];

function requireProductTransaction(db) {
  if (typeof db.transaction === 'function') {
    throw new TypeError('Product locks and mutations require a caller-owned transaction.');
  }
}

async function selectProductDetail(request, predicate, lock = false) {
  const result = await request.query(`
    SELECT p.id, ${productColumns(CREATED_FIELDS, 'p.')}, c.name AS categoryName,
      p.created_by AS createdBy, p.created_at AS createdAt, p.updated_by AS updatedBy, p.updated_at AS updatedAt,
      d.document_type AS documentType, d.file_name AS fileName, d.mime_type AS mimeType,
      d.file_size_bytes AS sizeBytes, d.file_url AS storageKey
    FROM dbo.product AS p ${lock ? 'WITH (UPDLOCK, HOLDLOCK)' : ''}
    INNER JOIN dbo.category AS c ON c.id = p.category_id
    LEFT JOIN dbo.product_document AS d ON d.product_id = p.id
    WHERE ${predicate}
    ORDER BY d.id
  `);
  if (!result.recordset.length) return null;

  const documents = [];
  let product;
  for (const { documentType, fileName, mimeType, sizeBytes, storageKey, ...row } of result.recordset) {
    product ??= row;
    if (documentType != null) documents.push({ documentType, fileName, mimeType, sizeBytes, storageKey });
  }
  return { ...product, documents };
}

export async function getProductProfile(db, id, { lock = false } = {}) {
  if (lock) requireProductTransaction(db);
  return selectProductDetail(db.request().input('id', sql.Int, id), 'p.id = @id', lock);
}

export function findProductByCode(db, code) {
  return selectProductDetail(db.request().input('code', sql.VarChar(50), code), 'p.code COLLATE Latin1_General_100_CI_AS = @code');
}

export async function listProductProfiles(db) {
  const result = await db.request().query(`
    SELECT p.id, ${productColumns(CATALOGUE_FIELDS, 'p.')}, c.name AS categoryName
    FROM dbo.product AS p INNER JOIN dbo.category AS c ON c.id = p.category_id
    ORDER BY p.id
  `);
  return result.recordset;
}

function productWriteRequest(transaction, actorId, values, fields) {
  const request = transaction.request().input('actorId', sql.Int, actorId);
  for (const field of fields) {
    request.input(field, PRODUCT_FIELDS[field][1], values[field]);
  }
  return request;
}

async function readProductProfile(transaction, id, lock) {
  const result = await transaction.request().input('id', sql.Int, id).query(`
    SELECT ${PRODUCT_COLUMNS} FROM dbo.product ${lock ? 'WITH (UPDLOCK, HOLDLOCK)' : ''}
    WHERE id = @id
  `);
  return result.recordset[0];
}

async function insertProductProfile(transaction, fields, actorId) {
  const columns = CREATED_FIELDS.map((field) => PRODUCT_FIELDS[field][0]);
  const parameters = CREATED_FIELDS.map((field) => `@${field}`);
  const result = await productWriteRequest(transaction, actorId, fields, CREATED_FIELDS).query(`
    INSERT INTO dbo.product (${columns.join(', ')}, created_by, updated_by, updated_at)
    OUTPUT inserted.id
    VALUES (${parameters.join(', ')}, @actorId, @actorId, SYSUTCDATETIME())
  `);
  return readProductProfile(transaction, result.recordset[0].id, false);
}

async function updateProductProfile(transaction, id, fields, changedFields, actorId) {
  const assignments = changedFields.map((field) => `${PROFILE_FIELDS[field][0]} = @${field}`);
  assignments.push('updated_by = @actorId', 'updated_at = SYSUTCDATETIME()');
  await productWriteRequest(transaction, actorId, fields, changedFields).input('id', sql.Int, id).query(`
    UPDATE dbo.product SET ${assignments.join(', ')} WHERE id = @id
  `);
  return readProductProfile(transaction, id, false);
}

async function writeDocumentMetadata(transaction, productId, documents, actorId) {
  const changes = [];
  for (const { documentType, fileName, storageKey, mimeType, sizeBytes } of documents) {
    const current = await transaction.request().input('id', sql.Int, productId)
      .input('type', sql.NVarChar(30), documentType).query(`
        SELECT file_name AS fileName, file_url AS storageKey, mime_type AS mimeType, file_size_bytes AS sizeBytes
        FROM dbo.product_document WHERE product_id = @id AND document_type = @type
      `);
    const before = current.recordset[0] ?? null;
    const after = { fileName, storageKey, mimeType, sizeBytes };
    if (before && Object.entries(after).every(([field, value]) => before[field] === value)) continue;

    // Giữ định danh metadata khi thay tệp; không xóa những loại tài liệu không được gửi lên.
    await transaction.request().input('id', sql.Int, productId)
      .input('type', sql.NVarChar(30), documentType).input('name', sql.NVarChar(255), fileName)
      .input('key', sql.NVarChar(400), storageKey).input('mime', sql.NVarChar(30), mimeType)
      .input('size', sql.Int, sizeBytes).input('actorId', sql.Int, actorId).query(`
        UPDATE dbo.product_document SET file_name = @name, file_url = @key, mime_type = @mime,
          file_size_bytes = @size, uploaded_by = @actorId, uploaded_at = SYSUTCDATETIME()
        WHERE product_id = @id AND document_type = @type;
        IF @@ROWCOUNT = 0
          INSERT INTO dbo.product_document (product_id, document_type, file_name, file_url, mime_type, file_size_bytes, uploaded_by)
          VALUES (@id, @type, @name, @key, @mime, @size, @actorId);
      `);
    changes.push({ field: documentChangeField(documentType), before, after });
  }
  return changes;
}

const documentChangeField = (type) => type === 'kiểm dịch thú y' ? 'vetCertificate' : 'foodSafetyCertificate';

async function appendProfileLog(transaction, product, changeType, changes, actorId, reason = null) {
  await transaction.request().input('id', sql.Int, product.id)
    .input('code', sql.VarChar(50), product.code).input('name', sql.NVarChar(200), product.name)
    .input('type', sql.NVarChar(20), changeType).input('changes', sql.NVarChar(sql.MAX), JSON.stringify(changes))
    .input('actorId', sql.Int, actorId).input('reason', sql.NVarChar(500), reason).query(`
      INSERT INTO dbo.product_change_log (product_id, product_code, product_name, change_type, changes, actor_id, reason)
      VALUES (@id, @code, @name, @type, @changes, @actorId, @reason);
    `);
}

// Caller đọc sản phẩm với lock: true, kiểm tra điều kiện nghiệp vụ và ghi trong cùng giao dịch.
async function updateProductValue(db, product, field, value, changeType, actorId, reason) {
  requireProductTransaction(db);
  if (product[field] === value) return { status: 'unchanged', product };

  const [column] = PRODUCT_FIELDS[field];
  const result = await productWriteRequest(db, actorId, { [field]: value }, [field])
    .input('id', sql.Int, product.id).query(`
      UPDATE dbo.product SET ${column} = @${field}, updated_by = @actorId, updated_at = SYSUTCDATETIME()
      OUTPUT inserted.${column} AS ${field}, inserted.updated_by AS updatedBy, inserted.updated_at AS updatedAt
      WHERE id = @id
    `);
  const updated = result.recordset[0];
  if (!updated) return { status: 'missing' };

  await appendProfileLog(db, product, changeType, [{ field, before: product[field], after: updated[field] }], actorId, reason);
  return { status: 'updated', product: { ...product, ...updated } };
}

export function updateProductPrice(db, product, price, actorId) {
  return updateProductValue(db, product, 'price', price, 'đổi giá', actorId);
}

export function updateProductStatus(db, product, status, reason, actorId) {
  return updateProductValue(db, product, 'status', status, 'đổi trạng thái', actorId, reason);
}

export async function removeProductProfile(db, product, actorId) {
  requireProductTransaction(db);
  const result = await db.request().input('id', sql.Int, product.id)
    .query('DELETE FROM dbo.product OUTPUT deleted.id WHERE id = @id');
  if (!result.recordset.length) return { status: 'missing' };

  // Metadata tài liệu bị xóa theo FK, còn lịch sử và các khóa tệp cũ phải giữ lại.
  const changes = CREATED_FIELDS.map((field) => ({ field, before: product[field], after: null }));
  for (const { documentType, ...metadata } of product.documents) {
    changes.push({ field: documentChangeField(documentType), before: metadata, after: null });
  }
  await appendProfileLog(db, product, 'xóa', changes, actorId);
  return { status: 'deleted', product };
}

const CHANGE_LOG_PAGE_SIZE = 20;

export async function listProductChangeLogs(db, { productId, changeType, from, before, page = 1 } = {}) {
  const request = db.request();
  const filters = [];
  for (const [name, value, type, predicate] of [
    ['productId', productId, sql.Int, 'product_id = @productId'],
    ['changeType', changeType, sql.NVarChar(20), 'change_type = @changeType'],
    ['from', from, sql.DateTime2(7), 'created_at >= @from'],
    ['before', before, sql.DateTime2(7), 'created_at < @before'],
  ]) {
    if (value == null) continue;
    request.input(name, type, value);
    filters.push(predicate);
  }
  const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
  const { recordsets: [[{ total }], items] } = await request
    .input('offset', sql.BigInt, (page - 1) * CHANGE_LOG_PAGE_SIZE)
    .input('pageSize', sql.Int, CHANGE_LOG_PAGE_SIZE).query(`
      SELECT COUNT(*) AS total FROM dbo.product_change_log ${where};
      SELECT id, product_id AS productId, product_code AS productCode, product_name AS productName,
        change_type AS changeType, changes, reason, actor_id AS actorId, created_at AS createdAt
      FROM dbo.product_change_log ${where}
      ORDER BY created_at DESC, id DESC OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
    `);
  return { items, total, page, pageSize: CHANGE_LOG_PAGE_SIZE };
}

// Nhận trường nghiệp vụ và metadata đã qua kiểm tra. `id` chỉ có khi sửa; `documents` chứa
// các tệp mới/thay thế, không chứa nội dung tệp. Nếu nhận transaction, caller sở hữu commit.
export function saveProductProfile(db, { id, fields, documents = [], actorId, beforeUpdate }) {
  return inTransaction(db, async (transaction) => {
    const creating = id === undefined;
    const before = creating ? null : await (beforeUpdate
      ? getProductProfile(transaction, id, { lock: true })
      : readProductProfile(transaction, id, true));
    if (!creating && !before) return { status: 'missing' };
    // Guard có thể từ chối bằng cách ném lỗi; transaction vẫn giữ khóa khi kiểm tra tham chiếu.
    if (!creating && beforeUpdate) await beforeUpdate(transaction, before, fields);

    const categoryId = fields.categoryId;
    const changingCategory = categoryId !== undefined && categoryId !== before?.categoryId;
    if (creating || changingCategory) {
      const category = await lockCategoryForAssignment(transaction, categoryId);
      if (!category) return { status: 'category_unavailable' };
    }

    if (creating) {
      const product = await insertProductProfile(transaction, fields, actorId);
      const changes = CREATED_FIELDS.map((field) => ({ field, before: null, after: product[field] }));
      changes.push(...await writeDocumentMetadata(transaction, product.id, documents, actorId));
      await appendProfileLog(transaction, product, 'tạo', changes, actorId);
      return { status: 'created', product };
    }

    const changedFields = UPDATED_FIELDS.filter((field) => Object.hasOwn(fields, field) && fields[field] !== before[field]);
    const documentChanges = await writeDocumentMetadata(transaction, id, documents, actorId);
    if (changedFields.length === 0 && documentChanges.length === 0) return { status: 'unchanged', product: before };

    const product = await updateProductProfile(transaction, id, fields, changedFields, actorId);
    const changes = changedFields.map((field) => ({ field, before: before[field], after: product[field] }));
    await appendProfileLog(transaction, product, 'cập nhật', [...changes, ...documentChanges], actorId);
    return { status: 'updated', product };
  });
}

async function removeStagedFiles(storage, keys, cause) {
  const settled = await Promise.allSettled(keys.map(async (key) => storage.remove(key)));
  const failures = settled.filter((result) => result.status === 'rejected').map((result) => result.reason);
  if (failures.length) throw new AggregateError(failures, 'Unable to remove all unreferenced product files.', { cause });
}

// Chỉ nhận `files` đã qua validateProductFiles. Hàm sở hữu transaction để biết chính xác khi
// nào có thể dọn tệp mới. Tệp cũ được giữ để bản ghi lịch sử vẫn có tham chiếu hợp lệ.
export async function saveProductProfileWithFiles(pool, storage, { id, fields, files, actorId, beforeUpdate }) {
  if (typeof pool.transaction !== 'function' || files == null || Object.hasOwn(fields, 'imageKey')) {
    throw new TypeError('Saving product files requires a connection pool, validated files, and no external image key.');
  }

  const profile = { ...fields };
  const documents = [];
  const keys = [];
  let result;
  try {
    for (const [field, { bytes, documentType, ...metadata }] of Object.entries(files)) {
      const storageKey = await storage.put(bytes);
      keys.push(storageKey);
      if (field === 'image') profile.imageKey = storageKey;
      else documents.push({ ...metadata, documentType, storageKey });
    }
    result = await saveProductProfile(pool, { id, fields: profile, documents, actorId, beforeUpdate });
  } catch (error) {
    // Nếu máy chủ mất kết nối và không xác nhận được rollback, không xóa các tệp có thể đã
    // được DB tham chiếu. Lỗi được báo để có thể đối chiếu các tệp đó về sau.
    if (!(error instanceof UnconfirmedRollbackError)) await removeStagedFiles(storage, keys, error);
    throw error;
  }

  if (result.status !== 'created' && result.status !== 'updated') await removeStagedFiles(storage, keys);
  return result;
}
