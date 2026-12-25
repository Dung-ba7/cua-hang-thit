import React, { useMemo } from 'react';

import ProductManagementPage from './pages/ProductManagementPage.jsx';
import { hasProductAccess } from './pages/product-management/model.js';
import { createProductClient } from './services/product-management.api.js';

export default function App({ actor, getCsrfToken, fetchImpl, client }) {
  const actorId = actor?.userId ?? actor?.id;
  const allowed = Number.isSafeInteger(actorId) && actorId > 0 && hasProductAccess(actor);
  const api = useMemo(() => allowed ? client ?? createProductClient({ getCsrfToken, fetchImpl }) : null,
    [allowed, client, fetchImpl, getCsrfToken]);

  if (!allowed) {
    return (
      <main className="pm-shell">
        <h1>Freshmeat</h1>
        <h2>Quản lý sản phẩm</h2>
        <p>{actor ? 'Bạn không có quyền xem danh mục nội bộ.' : 'Cần phiên làm việc nội bộ do ứng dụng chủ cung cấp.'}</p>
      </main>
    );
  }
  return <ProductManagementPage key={`${actor.role}:${actorId}`} actor={actor} api={api} />;
}
