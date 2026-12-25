const API = '/api/internal';
const productPath = (id) => `/products/${encodeURIComponent(id)}`;
const categoryPath = (id) => `/categories/${encodeURIComponent(id)}`;

export const productImageUrl = (id) => `${API}${productPath(id)}/image`;
export const productDocumentUrl = (id, type) => `${API}${productPath(id)}/documents/${encodeURIComponent(type)}`;

export class ProductApiError extends Error {
  constructor(status, { code, message, fieldErrors, details } = {}) {
    super(typeof message === 'string' && message ? message : 'Không thể xử lý yêu cầu. Vui lòng thử lại.');
    this.name = 'ProductApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = Array.isArray(fieldErrors) ? fieldErrors : [];
    this.details = details;
  }
}

function queryString(filters = {}, keys) {
  const params = new URLSearchParams();
  for (const key of keys) {
    const value = filters[key];
    if (value != null && value !== '') params.set(key, value);
  }
  return params.size ? `?${params}` : '';
}

function invalidResponse(status) {
  return new ProductApiError(status, { message: 'Phản hồi từ máy chủ không đúng định dạng.' });
}

function validPage(body) {
  return Array.isArray(body.items) && Number.isInteger(body.total) && body.total >= 0 &&
    Number.isInteger(body.page) && body.page > 0 && Number.isInteger(body.pageSize) && body.pageSize > 0;
}

const hasItem = (key) => (body) => body[key] && typeof body[key] === 'object' && !Array.isArray(body[key]);
const hasProduct = hasItem('product');
const hasCategory = hasItem('category');
const hasUpdatedProduct = (body) => hasProduct(body) && typeof body.changed === 'boolean';
// The price controller may omit `changed`; the profile patch always supplies it.
const hasPriceResult = (body) => hasProduct(body) && (body.changed === undefined || typeof body.changed === 'boolean');

export function createProductClient({ fetchImpl = globalThis.fetch, getCsrfToken } = {}) {
  async function request(path, { method = 'GET', json, multipart, signal, validate }) {
    const headers = { Accept: 'application/json' };
    if (method !== 'GET') {
      let token;
      try {
        token = await getCsrfToken?.();
      } catch {
        // A host provider may fail if the session has expired.
      }
      if (typeof token !== 'string' || !token.trim()) {
        throw new ProductApiError(0, { code: 'CSRF_UNAVAILABLE', message: 'Không lấy được mã bảo vệ yêu cầu từ phiên hiện tại.' });
      }
      headers['X-CSRF-Token'] = token;
    }
    if (json !== undefined) headers['Content-Type'] = 'application/json';

    let response;
    try {
      response = await fetchImpl(`${API}${path}`, {
        method, headers, signal, credentials: 'same-origin',
        body: json === undefined ? multipart : JSON.stringify(json),
      });
    } catch (error) {
      if (signal?.aborted || error?.name === 'AbortError') throw error;
      throw new ProductApiError(0, { code: 'NETWORK_ERROR', message: 'Không thể kết nối với máy chủ. Vui lòng thử lại.' });
    }
    if (response.status === 204 && !validate) return;
    const parsed = await response.json().catch(() => null);
    const body = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    if (!response.ok) {
      const message = response.status === 401 ? 'Phiên làm việc không hợp lệ hoặc đã hết hạn.'
        : response.status === 403 ? 'Bạn không có quyền thực hiện thao tác này.' : undefined;
      throw new ProductApiError(response.status, { message, ...body });
    }
    if (!body || !validate?.(body)) throw invalidResponse(response.status);
    return body;
  }

  return {
    listProducts: (filters, { signal } = {}) => request(`/products${queryString(filters, ['categoryId', 'status', 'productType', 'storageType', 'q', 'page'])}`, { signal, validate: validPage }),
    getProduct: (id, { signal } = {}) => request(productPath(id), { signal, validate: hasProduct }),
    createProduct: (multipart) => request('/products', { method: 'POST', multipart, validate: hasProduct }),
    updateProduct: (id, multipart) => request(productPath(id), { method: 'PATCH', multipart, validate: hasUpdatedProduct }),
    updatePrice: (id, price) => request(`${productPath(id)}/price`, { method: 'PATCH', json: { price }, validate: hasPriceResult }),
    updateProductStatus: (id, status, reason) => request(`${productPath(id)}/status`, {
      method: 'PATCH', json: { status, ...(status === 'tạm ngừng' && reason ? { reason } : {}) }, validate: hasProduct,
    }),
    deleteProduct: (id) => request(productPath(id), { method: 'DELETE' }),
    listCategories: ({ signal } = {}) => request('/categories', { signal, validate: (body) => Array.isArray(body.items) }),
    createCategory: (name) => request('/categories', { method: 'POST', json: { name }, validate: hasCategory }),
    renameCategory: (id, name) => request(categoryPath(id), { method: 'PATCH', json: { name }, validate: hasCategory }),
    updateCategoryStatus: (id, status) => request(`${categoryPath(id)}/status`, { method: 'PATCH', json: { status }, validate: hasCategory }),
    deleteCategory: (id) => request(categoryPath(id), { method: 'DELETE' }),
    listHistory: (filters, { signal } = {}) => request(`/product-change-logs${queryString(filters, ['productId', 'changeType', 'from', 'to', 'page'])}`, { signal, validate: validPage }),
  };
}
