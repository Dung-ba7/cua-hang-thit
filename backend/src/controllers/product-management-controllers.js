import { apiError } from '../dtos/product-management/api-error.js';
import {
  parseChangeLogQuery,
  parseDocumentType,
  parseJsonFields,
  parseProductListQuery,
  parseProductMultipart,
  parseResourceId,
} from '../dtos/product-management/request.js';
import { toCategory, toChangeLogEntry, toPage, toProductDetail, toProductListItem } from '../dtos/product-management/response.js';

const IMAGE_EXTENSIONS = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]);
const DOCUMENT_EXTENSIONS = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['application/pdf', 'pdf']]);

function checked({ value, error }) {
  if (error) throw error;
  return value;
}

const actor = (response) => response.locals.productActor;
const id = (request) => checked(parseResourceId(request.params.id));

function jsonFields(request, fields) {
  if (!request.is('application/json')) {
    throw apiError('INVALID_INPUT', { message: 'Yêu cầu phải gửi dưới dạng application/json' });
  }
  return checked(parseJsonFields(request.body, fields));
}

async function productParts(request) {
  return checked(await parseProductMultipart(request.body, request.get('Content-Type')));
}

function assetDisposition(kind, extension, fileName) {
  const fallback = `product-${kind}.${extension}`;
  const disposition = kind === 'image' ? 'inline' : 'attachment';
  const basename = typeof fileName === 'string' ? fileName.split(/[\\/]/).at(-1) : '';
  const stem = basename.replace(/\.[^.]*$/, '').replace(/[\p{Cc}\p{Cf}<>:"|?*]/gu, '').replace(/^[.\s]+|[.\s]+$/g, '').slice(0, 150);
  const encoded = stem && encodeURIComponent(`${stem}.${extension}`.toWellFormed())
    .replace(/['()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  return `${disposition}; filename="${fallback}"${encoded ? `; filename*=UTF-8''${encoded}` : ''}`;
}

function sendAsset(response, kind, { bytes, mimeType, fileName }) {
  const extension = (kind === 'image' ? IMAGE_EXTENSIONS : DOCUMENT_EXTENSIONS).get(mimeType);
  if (!extension || !(bytes instanceof Uint8Array)) throw new TypeError('Invalid Product asset from service');
  return response.set({
    'Content-Type': mimeType,
    'Content-Disposition': assetDisposition(kind, extension, fileName),
    'X-Content-Type-Options': 'nosniff',
  }).send(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
}

export function createProductManagementControllers(service) {
  return {
    async listCategories(_request, response) {
      const rows = await service.listCategories(actor(response));
      return response.json({ items: rows.map(toCategory) });
    },
    async createCategory(request, response) {
      const row = await service.createCategory(actor(response), jsonFields(request, ['name']));
      return response.status(201).json({ category: toCategory(row) });
    },
    async renameCategory(request, response) {
      const row = await service.renameCategory(actor(response), id(request), jsonFields(request, ['name']));
      return response.json({ category: toCategory(row) });
    },
    async updateCategoryStatus(request, response) {
      const row = await service.updateCategoryStatus(actor(response), id(request), jsonFields(request, ['status']));
      return response.json({ category: toCategory(row) });
    },
    async deleteCategory(request, response) {
      await service.deleteCategory(actor(response), id(request));
      return response.status(204).end();
    },
    async listProducts(request, response) {
      const page = await service.listProducts(actor(response), checked(parseProductListQuery(request.query)));
      return response.json(toPage(page, toProductListItem));
    },
    async getProduct(request, response) {
      const row = await service.getProduct(actor(response), id(request));
      return response.json({ product: toProductDetail(row) });
    },
    async createProduct(request, response) {
      const row = await service.createProduct(actor(response), await productParts(request));
      return response.status(201).json({ product: toProductDetail(row) });
    },
    async updateProduct(request, response) {
      const { product, changed } = await service.updateProduct(actor(response), id(request), await productParts(request));
      return response.json({ product: toProductDetail(product), changed });
    },
    async deleteProduct(request, response) {
      await service.deleteProduct(actor(response), id(request));
      return response.status(204).end();
    },
    async updatePrice(request, response) {
      const { product, changed } = await service.updatePrice(actor(response), id(request), jsonFields(request, ['price']));
      return response.json({ product: toProductDetail(product), changed });
    },
    async updateStatus(request, response) {
      const row = await service.updateStatus(actor(response), id(request), jsonFields(request, ['status', 'reason']));
      return response.json({ product: toProductDetail(row) });
    },
    async listChangeLogs(request, response) {
      const page = await service.listChangeLogs(actor(response), checked(parseChangeLogQuery(request.query)));
      return response.json(toPage(page, toChangeLogEntry));
    },
    async readImage(request, response) {
      const asset = await service.readImage(actor(response), id(request));
      return sendAsset(response, 'image', asset);
    },
    async readDocument(request, response) {
      const asset = await service.readDocument(actor(response), id(request), checked(parseDocumentType(request.params.type)));
      return sendAsset(response, 'document', asset);
    },
  };
}
