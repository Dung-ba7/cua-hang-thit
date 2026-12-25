import express from 'express';

import { createProductManagementControllers } from '../controllers/product-management-controllers.js';
import { apiError, errorResponse } from '../dtos/product-management/api-error.js';
import { PRODUCT_MULTIPART_LIMIT } from '../dtos/product-management/request.js';

const json = express.json({ limit: '16kb' });
const multipart = express.raw({ type: 'multipart/form-data', limit: PRODUCT_MULTIPART_LIMIT });

export function createProductManagementRouter({ service, resolveSession } = {}) {
  const router = express.Router();
  const controllers = createProductManagementControllers(service);

  const authorize = ({ managerOnly = false, mutation = false } = {}) => async (request, response, next) => {
    response.set('Cache-Control', 'private, no-store');
    const session = await resolveSession?.(request);
    if (!Number.isSafeInteger(session?.userId) || session.userId <= 0) {
      throw apiError('AUTHORIZATION_DENIED', { status: 401, message: 'Cần đăng nhập để thực hiện thao tác này' });
    }
    const { userId, role, csrfVerified } = session;
    const manager = role === 'quản lý';
    const staff = role === 'Staff';
    if ((!manager && (managerOnly || !staff)) || (mutation && csrfVerified !== true)) {
      throw apiError('AUTHORIZATION_DENIED');
    }
    response.locals.productActor = { userId, role };
    next();
  };

  const read = authorize();
  const write = authorize({ mutation: true });
  const managerRead = authorize({ managerOnly: true });
  const managerWrite = authorize({ managerOnly: true, mutation: true });

  router.get('/categories', read, controllers.listCategories);
  router.post('/categories', write, json, controllers.createCategory);
  router.patch('/categories/:id', managerWrite, json, controllers.renameCategory);
  router.patch('/categories/:id/status', managerWrite, json, controllers.updateCategoryStatus);
  router.delete('/categories/:id', managerWrite, controllers.deleteCategory);

  router.get('/products', read, controllers.listProducts);
  router.get('/products/:id', read, controllers.getProduct);
  router.get('/products/:id/image', read, controllers.readImage);
  router.get('/products/:id/documents/:type', read, controllers.readDocument);
  router.post('/products', write, multipart, controllers.createProduct);
  router.patch('/products/:id', write, multipart, controllers.updateProduct);
  router.delete('/products/:id', managerWrite, controllers.deleteProduct);
  router.patch('/products/:id/price', managerWrite, json, controllers.updatePrice);
  router.patch('/products/:id/status', managerWrite, json, controllers.updateStatus);
  router.get('/product-change-logs', managerRead, controllers.listChangeLogs);

  router.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    const { status, body } = errorResponse(error);
    return response.status(status).json(body);
  });

  return router;
}
