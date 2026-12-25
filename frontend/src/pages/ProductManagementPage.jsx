import React, { useCallback, useState } from 'react';

import { CategoriesPanel } from './product-management/CategoriesPanel.jsx';
import { HistoryPanel } from './product-management/HistoryPanel.jsx';
import { MANAGER_ROLE } from './product-management/model.js';
import { ProductsPanel } from './product-management/ProductsPanel.jsx';
import { useResource, useWrite } from './product-management/ui.jsx';
import './product-management/product-management.css';

export default function ProductManagementPage({ actor, api }) {
  const isManager = actor.role === MANAGER_ROLE;
  const [view, setView] = useState({ section: 'products' });
  const [notice, notify] = useState('');
  const write = useWrite();
  const loadCategories = useCallback((signal) => api.listCategories({ signal }), [api]);
  const categories = useResource(loadCategories);
  const sections = [['products', 'Sản phẩm'], ['categories', 'Danh mục'], ...(isManager ? [['history', 'Lịch sử thay đổi']] : [])];

  function navigate(section, productId) {
    if (write.pending) return;
    write.clear();
    notify('');
    setView({ section, productId });
  }

  return (
    <main className="pm-shell">
      <header className="pm-header">
        <p className="pm-brand">Nội bộ</p>
        <h1>Freshmeat</h1>
        <h2>Quản lý sản phẩm</h2>
        <p>Hồ sơ sản phẩm, danh mục và dữ liệu tồn kho khả dụng.</p>
      </header>
      <nav className="pm-nav" aria-label="Quản lý sản phẩm">
        {sections.map(([section, label]) => <button key={section} type="button" aria-current={view.section === section ? 'page' : undefined} aria-disabled={write.pending || undefined} onClick={() => navigate(section)}>{label}</button>)}
      </nav>
      {notice && <p className="pm-notice" role="status">{notice}</p>}
      {view.section === 'products' && <ProductsPanel api={api} categories={categories} isManager={isManager} write={write} notify={notify} onHistory={(id) => navigate('history', id)} />}
      {view.section === 'categories' && <CategoriesPanel api={api} resource={categories} isManager={isManager} write={write} notify={notify} />}
      {view.section === 'history' && isManager && <HistoryPanel key={view.productId ?? 'all'} api={api} initialProductId={view.productId} />}
    </main>
  );
}
