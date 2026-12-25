import express from 'express';

import { createProductManagementRouter } from './routes/product-management-routes.js';
import { createProductManagementService } from './services/product-management-services.js';

export function createApp({ productManagement = {} } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  const { resolveSession, ...dependencies } = productManagement;
  app.use('/api/internal', createProductManagementRouter({
    service: createProductManagementService(dependencies),
    resolveSession,
  }));

  return app;
}
