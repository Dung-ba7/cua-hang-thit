import { normalizeCategoryName } from '../models/product-management/category.js';
import { checkFieldErrors, dependencyUnavailable, ProductManagementError } from '../models/product-management/domain-errors.js';
import { comparisonKey, fieldError, normalizeOptionalText, normalizePositiveInteger } from '../models/product-management/field-rules.js';
import { validateProductFiles } from '../models/product-management/product-files.js';
import { normalizePrice, normalizeProductFields, normalizeSuspendReason, PRODUCT_TYPES, STORAGE_TYPES } from '../models/product-management/product.js';
import { hasSellableStock, isStockSnapshot, projectStock } from '../models/product-management/stock.js';
import * as repository from '../repositories/product-management-repositories.js';

const MANAGER = 'quản lý';
const ACTIVE = 'đang bán';
const SUSPENDED = 'tạm ngừng';
const PAGE_SIZE = 20;
const SQL_INT_MAX = 2_147_483_647;
const BY_NAME = new Intl.Collator('vi', { sensitivity: 'accent' });
const CATEGORY_STATUSES = ['đang dùng', 'ngừng dùng'];
const CHANGE_TYPES = ['tạo', 'cập nhật', 'đổi giá', 'đổi trạng thái', 'xóa'];
const DOCUMENT_TYPES = ['kiểm dịch thú y', 'an toàn thực phẩm'];
const PROFILE_FIELDS = ['name', 'categoryId', 'productType', 'unit', 'storageType', 'description', 'origin', 'storageInstructions'];

const isRecord = (value) => value != null && typeof value === 'object' && !Array.isArray(value);
const isSqlId = (value) => Number.isInteger(value) && value > 0 && value <= SQL_INT_MAX;

function authorize(actor, managerOnly = false) {
  if (!isSqlId(actor?.userId)) throw new ProductManagementError('AUTHORIZATION_DENIED', { status: 401 });
  if (actor.role !== MANAGER && (managerOnly || actor.role !== 'Staff')) {
    throw new ProductManagementError('AUTHORIZATION_DENIED', { status: 403 });
  }
  return actor.userId;
}

function integer(value, field, label) {
  const normalized = normalizePositiveInteger(value, { field, label });
  return isSqlId(normalized.value) ? normalized : { value: null, error: fieldError(field, `${label} không hợp lệ`) };
}

function choice(value, field, label, options) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  return options.includes(normalized)
    ? { value: normalized, error: null }
    : { value: null, error: fieldError(field, `${label} không hợp lệ`) };
}

function accept(result) {
  checkFieldErrors([result.error]);
  return result.value;
}

const productId = (id) => accept(integer(id, 'id', 'Sản phẩm'));
const categoryId = (id) => accept(integer(id, 'id', 'Danh mục'));

function parseProfileInput(input, actor, creating) {
  const fields = input?.fields === undefined ? {} : input.fields;
  if (isRecord(fields) && actor.role === 'Staff' && (Object.hasOwn(fields, 'price') || Object.hasOwn(fields, 'status'))) {
    throw new ProductManagementError('AUTHORIZATION_DENIED', { status: 403 });
  }
  const files = validateProductFiles(input?.files, { creating });
  const errors = [...files.errors];
  if (!isRecord(fields)) {
    checkFieldErrors([fieldError('fields', 'Thông tin sản phẩm không hợp lệ'), ...errors]);
  }

  const allowed = creating ? [...PROFILE_FIELDS, 'code', 'price', 'status'] : PROFILE_FIELDS;
  for (const field of Object.keys(fields)) {
    if (allowed.includes(field)) continue;
    if (field === 'code') errors.push(fieldError('code', 'Không thể đổi mã SKU sau khi tạo'));
    else if (field === 'price' || field === 'status') errors.push(fieldError(field, 'Hãy dùng thao tác đổi giá hoặc đổi trạng thái riêng'));
    else errors.push(fieldError(field, 'Trường này không được hỗ trợ'));
  }
  return {
    fields: Object.fromEntries(allowed.filter((field) => Object.hasOwn(fields, field)).map((field) => [field, fields[field]])),
    files: files.value,
    errors,
  };
}

function normalizeProfile(fields) {
  const result = normalizeProductFields(fields);
  if (!result.errors.some(({ field }) => field === 'categoryId') && !isSqlId(Number(fields.categoryId))) {
    result.errors.push(fieldError('categoryId', 'Danh mục không hợp lệ'));
  }
  return result;
}

function requireMethod(adapter, method) {
  if (typeof adapter?.[method] !== 'function') throw dependencyUnavailable();
  return adapter;
}

async function readDependency(adapter, method, ...args) {
  requireMethod(adapter, method);
  try {
    return await adapter[method](...args);
  } catch {
    // Không dùng dữ liệu thay thế hoặc đưa thông báo kỹ thuật của module khác ra API.
    throw dependencyUnavailable();
  }
}

async function optionalEnrichment(read) {
  try {
    return await read();
  } catch (error) {
    if (!(error instanceof ProductManagementError) || error.code !== 'DEPENDENCY_UNAVAILABLE') throw error;
    return null;
  }
}

function categoryResult(result, id, name) {
  if (result.status === 'missing') throw new ProductManagementError('CATEGORY_NOT_FOUND', { details: { categoryId: id } });
  if (result.status === 'name_taken') throw new ProductManagementError('CATEGORY_NAME_EXISTS', { details: { name } });
  if (result.status === 'in_use') {
    throw new ProductManagementError('CATEGORY_IN_USE', { details: { productCount: result.productCount } });
  }
  return result.category;
}

function profileResult(result, fields = {}) {
  if (result.status === 'missing') throw new ProductManagementError('PRODUCT_NOT_FOUND');
  if (result.status === 'category_unavailable') {
    throw new ProductManagementError('CATEGORY_NOT_FOUND', { details: { categoryId: fields.categoryId } });
  }

  return result.product;
}

function optional(value, parse) {
  return value == null || value === '' ? { value: null, error: null } : parse(value);
}

function validDate(value, field, label) {
  return value instanceof Date && Number.isFinite(value.getTime())
    ? { value, error: null } : { value: null, error: fieldError(field, `${label} không hợp lệ`) };
}

export function createProductManagementService({ pool, storage, warehouse, orders } = {}) {
  const db = () => requireMethod(pool, 'request');
  const transaction = (work) => repository.withProductTransaction(requireMethod(pool, 'transaction'), work);

  async function productProfile(connection, id, lock = false) {
    const product = await repository.getProductProfile(connection, id, { lock });
    if (!product) throw new ProductManagementError('PRODUCT_NOT_FOUND');
    return product;
  }

  async function snapshot(skus, tx) {
    const data = await readDependency(warehouse, 'getProductsSnapshot', skus, tx);
    if (!(data instanceof Map) || skus.some((sku) => !isStockSnapshot(data.get(sku)))) throw dependencyUnavailable();
    return data;
  }

  async function minimumWeight(tx) {
    const grams = await readDependency(orders, 'getMinimumWeightGrams', tx);
    if (!Number.isSafeInteger(grams) || grams <= 0) throw dependencyUnavailable();
    return grams;
  }

  async function enrichProducts(products) {
    if (products.length === 0) return [];
    const skus = [...new Set(products.map(({ code }) => code))];
    const [stock, minimum] = await Promise.all([
      snapshot(skus),
      products.some(({ unit, status }) => unit === 'kg' && status === ACTIVE) ? minimumWeight() : null,
    ]);
    return products.map((product) => projectStock(product, stock.get(product.code), minimum));
  }

  async function enrichWrite(product) {
    // Dữ liệu kho không quyết định các thao tác ghi hồ sơ, và giao dịch đã commit.
    const stock = await optionalEnrichment(async () => (await snapshot([product.code])).get(product.code));
    const minimum = stock && product.unit === 'kg' && product.status === ACTIVE
      ? await optionalEnrichment(() => minimumWeight()) : null;
    return projectStock(product, stock, minimum);
  }

  async function assertUnreferenced(product, tx) {
    const key = { productId: product.id, code: product.code };
    for (const [adapter, reason] of [[warehouse, 'warehouse_reference'], [orders, 'order_reference']]) {
      const referenced = await readDependency(adapter, 'hasProductReference', key, tx);
      if (typeof referenced !== 'boolean') throw dependencyUnavailable();
      if (referenced) {
        throw new ProductManagementError('PRODUCT_IN_USE', {
          message: reason === 'warehouse_reference' ? 'Sản phẩm đã có lô trong kho' : 'Sản phẩm đã nằm trong đơn hàng',
          details: { reason },
        });
      }
    }
  }

  async function saveProfile(id, fields, files, actorId, beforeUpdate) {
    if (Object.keys(files).length > 0) {
      requireMethod(storage, 'put');
      requireMethod(storage, 'remove');
    }
    let result;
    try {
      result = await repository.saveProductProfileWithFiles(requireMethod(pool, 'transaction'), storage, {
        id, fields, files, actorId, beforeUpdate,
      });
    } catch (error) {
      // Chỉ dịch lỗi do các chỉ mục duy nhất của sản phẩm; không dùng thông báo SQL làm thông báo nghiệp vụ.
      if (error?.number === 2601 || error?.number === 2627) {
        if (/\bUX_product_code\b/.test(error.message)) {
          throw new ProductManagementError('PRODUCT_CODE_EXISTS', { details: { code: fields.code } });
        }
        if (/\bUX_product_name\b/.test(error.message)) {
          throw new ProductManagementError('PRODUCT_NAME_EXISTS', { details: { name: fields.name } });
        }
      }
      throw error;
    }
    const row = profileResult(result, fields);
    // Repository trả ảnh chụp hồ sơ đã ghi; lấy cả tên danh mục và metadata tệp cho DTO chi tiết.
    const product = row.documents ? row : await productProfile(db(), row.id);
    return { product, changed: result.status === 'updated' };
  }

  async function readFile(key) {
    if (!key) throw new ProductManagementError('PRODUCT_NOT_FOUND', { message: 'Không tìm thấy tệp của sản phẩm' });
    requireMethod(storage, 'read');
    let bytes;
    try {
      bytes = await storage.read(key);
    } catch (error) {
      if (error?.code === 'ENOENT') throw new ProductManagementError('PRODUCT_NOT_FOUND', { message: 'Không tìm thấy tệp của sản phẩm' });
      throw dependencyUnavailable();
    }
    if (!(bytes instanceof Uint8Array) || bytes.byteLength === 0) throw dependencyUnavailable();
    return bytes;
  }

  return {
    async listCategories(actor) {
      authorize(actor);
      return repository.listCategories(db());
    },

    async createCategory(actor, input) {
      authorize(actor);
      const name = accept(normalizeCategoryName(input?.name));
      return categoryResult(await repository.insertCategory(db(), name, CATEGORY_STATUSES[0]), undefined, name);
    },

    async renameCategory(actor, id, input) {
      authorize(actor, true);
      id = categoryId(id);
      const name = accept(normalizeCategoryName(input?.name));
      return categoryResult(await repository.renameCategory(db(), id, name), id, name);
    },

    async updateCategoryStatus(actor, id, input) {
      authorize(actor, true);
      id = categoryId(id);
      const status = accept(choice(input?.status, 'status', 'Trạng thái danh mục', CATEGORY_STATUSES));
      return categoryResult(await repository.setCategoryStatus(db(), id, status), id);
    },

    async deleteCategory(actor, id) {
      authorize(actor, true);
      id = categoryId(id);
      categoryResult(await repository.deleteCategory(db(), id), id);
    },

    async listProducts(actor, query = {}) {
      authorize(actor);
      const category = optional(query.categoryId, (value) => integer(value, 'categoryId', 'Danh mục'));
      const type = optional(query.productType, (value) => choice(value, 'productType', 'Loại sản phẩm', PRODUCT_TYPES));
      const preservation = optional(query.storageType, (value) => choice(value, 'storageType', 'Kiểu bảo quản', STORAGE_TYPES));
      const status = optional(query.status, (value) => choice(value, 'status', 'Trạng thái', [ACTIVE, 'hết hàng', SUSPENDED]));
      const page = optional(query.page, (value) => integer(value, 'page', 'Trang'));
      const search = normalizeOptionalText(query.search ?? query.q, { field: 'q', label: 'Từ khóa tìm kiếm', max: 200 });
      checkFieldErrors([category.error, type.error, preservation.error, status.error, page.error, search.error]);
      const keyword = comparisonKey(search.value ?? '');
      const matching = (await repository.listProductProfiles(db())).filter((product) => (
        (category.value === null || product.categoryId === category.value) &&
        (type.value === null || product.productType === type.value) &&
        (preservation.value === null || product.storageType === preservation.value) &&
        (!keyword || comparisonKey(product.name).includes(keyword) || comparisonKey(product.code).includes(keyword))
      ));
      const products = (await enrichProducts(matching))
        .filter((product) => status.value === null || product.displayStatus === status.value)
        .sort((a, b) => Number(b.expiringStockQuantity > 0) - Number(a.expiringStockQuantity > 0) || BY_NAME.compare(a.name, b.name) || a.id - b.id);
      const currentPage = page.value ?? 1;
      const start = (currentPage - 1) * PAGE_SIZE;
      return { items: products.slice(start, start + PAGE_SIZE), total: products.length, page: currentPage, pageSize: PAGE_SIZE };
    },

    async getProduct(actor, id) {
      authorize(actor);
      id = productId(id);
      const product = await productProfile(db(), id);
      const [enriched] = await enrichProducts([product]);
      return enriched;
    },

    async createProduct(actor, input) {
      const actorId = authorize(actor);
      const { fields, files, errors } = parseProfileInput(input, actor, true);
      const normalized = normalizeProfile(fields);
      const requested = optional(fields.status, (value) => choice(value, 'status', 'Trạng thái bán', [ACTIVE, SUSPENDED]));
      checkFieldErrors([...normalized.errors, requested.error, ...errors]);
      const { value } = normalized;

      const status = value.price === null ? SUSPENDED : requested.value ?? ACTIVE;
      const { product } = await saveProfile(undefined, { ...value, status }, files, actorId);
      return enrichWrite(product);
    },

    async updateProduct(actor, id, input) {
      const actorId = authorize(actor);
      id = productId(id);
      const { fields, files, errors } = parseProfileInput(input, actor, false);
      const current = await productProfile(db(), id);
      const normalized = normalizeProfile({ ...current, ...fields });
      checkFieldErrors([...normalized.errors, ...errors]);
      const patch = Object.fromEntries(Object.keys(fields).map((field) => [field, normalized.value[field]]));
      const { product, changed } = await saveProfile(id, patch, files, actorId, async (tx, locked, pending) => {
        // Giá trị đã đọc trước khi tải tệp có thể cũ. Kiểm tra lại cặp loại/đơn vị và tham chiếu khi đang giữ khóa.
        checkFieldErrors(normalizeProfile({ ...locked, ...pending }).errors);
        if (['productType', 'unit'].some((field) => Object.hasOwn(pending, field) && pending[field] !== locked[field])) {
          await assertUnreferenced(locked, tx);
        }
      });
      return { product: await enrichWrite(product), changed };
    },

    async deleteProduct(actor, id) {
      const actorId = authorize(actor, true);
      id = productId(id);
      await transaction(async (tx) => {
        const product = await productProfile(tx, id, true);
        await assertUnreferenced(product, tx);
        profileResult(await repository.removeProductProfile(tx, product, actorId));
      });
    },

    async updatePrice(actor, id, input) {
      const actorId = authorize(actor, true);
      id = productId(id);
      const price = accept(normalizePrice(input?.price, { required: true }));
      const { product, changed } = await transaction(async (tx) => {
        const current = await productProfile(tx, id, true);
        if (current.price === price) return { product: current, changed: false };
        const stock = (await snapshot([current.code], tx)).get(current.code);
        const minimum = current.unit === 'kg' ? await minimumWeight(tx) : null;
        if (hasSellableStock(current.unit, stock, minimum)) {
          const offer = await readDependency(orders, 'getActiveOffer', {
            productId: current.id, code: current.code, stock,
            minimumWeightGrams: minimum ?? await minimumWeight(tx),
          }, tx);
          if (offer !== null && (!Number.isFinite(offer) || offer <= 0)) throw dependencyUnavailable();
          if (offer !== null && price <= offer) {
            throw new ProductManagementError('PRODUCT_IN_USE', {
              message: 'Giá bán thường phải cao hơn giá tốt đang áp dụng khi còn hàng có thể bán',
              details: { reason: 'active_offer', offerPrice: offer },
            });
          }
        }
        const product = profileResult(await repository.updateProductPrice(tx, current, price, actorId));
        return { product, changed: true };
      });
      return { product: await enrichWrite(product), changed };
    },

    async updateStatus(actor, id, input) {
      const actorId = authorize(actor, true);
      id = productId(id);
      const status = choice(input?.status, 'status', 'Trạng thái bán', [ACTIVE, SUSPENDED]);
      const reason = normalizeSuspendReason(input?.reason);
      checkFieldErrors([status.error, reason.error, status.value === ACTIVE && reason.value !== null
        ? fieldError('reason', 'Chỉ nhập lý do khi tạm ngừng bán') : null]);
      const product = await transaction(async (tx) => {
        const current = await productProfile(tx, id, true);
        if (current.status === status.value) {
          throw new ProductManagementError('PRODUCT_NOT_AVAILABLE', { details: { status: current.status } });
        }
        if (status.value === ACTIVE && normalizePrice(current.price, { required: true }).error) {
          throw new ProductManagementError('PRODUCT_NOT_AVAILABLE', {
            message: 'Cần thiết lập giá bán trước khi mở bán', details: { status: current.status },
          });
        }
        return profileResult(await repository.updateProductStatus(tx, current, status.value, reason.value, actorId));
      });
      return enrichWrite(product);
    },

    async listChangeLogs(actor, query = {}) {
      authorize(actor, true);
      const id = optional(query.productId, (value) => integer(value, 'productId', 'Sản phẩm'));
      const type = optional(query.changeType, (value) => choice(value, 'changeType', 'Loại thay đổi', CHANGE_TYPES));
      const from = optional(query.from, (value) => validDate(value, 'from', 'Thời điểm bắt đầu'));
      const before = optional(query.before, (value) => validDate(value, 'to', 'Thời điểm kết thúc'));
      const page = optional(query.page, (value) => integer(value, 'page', 'Trang'));
      checkFieldErrors([id.error, type.error, from.error, before.error, page.error, from.value && before.value && from.value >= before.value
        ? fieldError('to', 'Thời điểm kết thúc phải sau thời điểm bắt đầu') : null]);
      return repository.listProductChangeLogs(db(), {
        productId: id.value, changeType: type.value, from: from.value, before: before.value, page: page.value ?? 1, pageSize: PAGE_SIZE,
      });
    },

    async readImage(actor, id) {
      authorize(actor);
      id = productId(id);
      const product = await productProfile(db(), id);
      const bytes = await readFile(product.imageKey);
      const { value } = validateProductFiles({ image: { fileName: 'anh-dai-dien', bytes } });
      if (!value) throw dependencyUnavailable();
      return { bytes, mimeType: value.image.mimeType };
    },

    async readDocument(actor, id, type) {
      authorize(actor);
      id = productId(id);
      type = accept(choice(type, 'type', 'Loại tài liệu', DOCUMENT_TYPES));
      const product = await productProfile(db(), id);
      const document = product.documents.find(({ documentType }) => documentType === type);
      const bytes = await readFile(document?.storageKey);
      return { bytes, mimeType: document.mimeType, fileName: document.fileName };
    },

    // Hai hợp đồng chỉ dành cho module máy chủ, không chuyển thành route công khai.
    async findForWarehouse(code) {
      if (typeof code !== 'string' || !/^[a-zA-Z0-9_-]{3,50}$/.test(code.trim())) {
        checkFieldErrors([fieldError('code', 'Mã SKU không hợp lệ')]);
      }
      const product = await repository.findProductByCode(db(), code.trim());
      if (!product) return null;
      const { id, code: sku, name, productType, unit, storageType } = product;
      return { id, code: sku, name, productType, unit, storageType };
    },

    async readForOrders(id) {
      id = productId(id);
      const product = await repository.getProductProfile(db(), id);
      if (!product) return null;
      const stock = (await snapshot([product.code])).get(product.code);
      const { code, name, categoryId, categoryName, productType, unit, storageType, price, status,
        description, origin, storageInstructions, imageKey, documents } = product;
      // Bán hàng tự kiểm tra điều kiện hiển thị; không gọi ngược vào orders để xây bản xem này.
      return {
        id: product.id, code, name, categoryId, categoryName, productType, unit, storageType,
        price, status, description, origin, storageInstructions, imageKey,
        expiringStockQuantity: stock.expiringStockQuantity, freshStockQuantity: stock.freshStockQuantity,
        documents: documents.map(({ documentType, fileName, mimeType, sizeBytes, storageKey }) => ({
          documentType, fileName, mimeType, sizeBytes, storageKey,
        })),
      };
    },
  };
}
