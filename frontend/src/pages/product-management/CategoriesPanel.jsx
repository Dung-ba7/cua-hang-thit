import React, { useState } from 'react';

import { CATEGORY_ACTIVE, CATEGORY_INACTIVE } from './model.js';
import { ErrorNotice, Field, FormActions, ReadState } from './ui.jsx';

const nameOrder = new Intl.Collator('vi-VN');

export function CategoriesPanel({ api, resource, isManager, write, notify }) {
  const [action, setAction] = useState(null);
  const open = (kind, category) => { write.clear(); notify(''); setAction({ kind, category }); };
  const close = () => { write.clear(); setAction(null); };
  const categories = resource.data?.items.slice().sort((a, b) => nameOrder.compare(a.name, b.name));

  return (
    <section className="pm-panel" aria-label="Danh mục">
      <div className="pm-section-heading">
        <h2>Danh mục</h2>
        {!action && <button type="button" className="pm-primary" onClick={() => open('create')}>Tạo danh mục</button>}
      </div>
      {action && <CategoryForm key={`${action.kind}-${action.category?.id}`} action={action} api={api} write={write} onCancel={close} onSaved={(message) => {
        close(); notify(message); resource.reload();
      }} />}
      <ReadState resource={resource} />
      {categories?.length === 0 && <p>Chưa có danh mục.</p>}
      {!!categories?.length && <div className="pm-table-wrap">
        <table aria-label="Danh sách danh mục">
          <thead><tr><th scope="col">Tên danh mục</th><th scope="col">Trạng thái</th>{isManager && <th scope="col">Thao tác</th>}</tr></thead>
          <tbody>
            {categories.map((category) => <tr key={category.id}>
              <th scope="row">{category.name}</th>
              <td><span className="pm-status" data-status={category.status}>{category.status}</span></td>
              {isManager && <td><div className="pm-actions">
                <button type="button" disabled={!!action} onClick={() => open('rename', category)}>Đổi tên</button>
                <button type="button" disabled={!!action} onClick={() => open('status', category)}>{category.status === CATEGORY_ACTIVE ? 'Ngừng dùng' : 'Dùng lại'}</button>
                <button type="button" className="pm-danger" disabled={!!action} onClick={() => open('delete', category)}>Xóa danh mục</button>
              </div></td>}
            </tr>)}
          </tbody>
        </table>
      </div>}
    </section>
  );
}

function CategoryForm({ action: { kind, category }, api, write, onCancel, onSaved }) {
  const takesName = kind === 'create' || kind === 'rename';
  const nextStatus = category?.status === CATEGORY_ACTIVE ? CATEGORY_INACTIVE : CATEGORY_ACTIVE;
  const label = { create: 'Tạo danh mục', rename: 'Đổi tên danh mục', status: nextStatus === CATEGORY_ACTIVE ? 'Dùng lại danh mục' : 'Ngừng dùng danh mục', delete: 'Xóa danh mục' }[kind];

  function submit(event) {
    event.preventDefault();
    const name = new FormData(event.currentTarget).get('name')?.trim();
    write.run(() => {
      if (kind === 'create') return api.createCategory(name);
      if (kind === 'rename') return api.renameCategory(category.id, name);
      if (kind === 'status') return api.updateCategoryStatus(category.id, nextStatus);
      return api.deleteCategory(category.id);
    }, () => onSaved({ create: 'Đã tạo danh mục.', rename: 'Đã đổi tên danh mục.', status: 'Đã cập nhật trạng thái danh mục.', delete: 'Đã xóa danh mục.' }[kind]));
  }

  return (
    <form className="pm-card pm-action-form" aria-label={label} onSubmit={submit}>
      <h3>{label}</h3>
      {!takesName && <p>{label} “{category.name}”? {kind === 'delete' && 'Không thể hoàn tác.'}</p>}
      <ErrorNotice error={write.error} inlineFields={takesName ? ['name'] : []} />
      {takesName && <Field name="name" label="Tên danh mục" error={write.error}><input required maxLength={100} defaultValue={category?.name} disabled={write.pending} /></Field>}
      <FormActions onCancel={onCancel} pending={write.pending} submitLabel={label} danger={kind === 'delete'} />
    </form>
  );
}
