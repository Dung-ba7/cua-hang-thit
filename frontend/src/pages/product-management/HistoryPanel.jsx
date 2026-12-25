import React, { useCallback, useState } from 'react';

import { CHANGE_TYPES, FIELD_LABELS, formatDateTime, formatPrice } from './model.js';
import { ChoiceField, Field, PageControls, ReadState, useResource } from './ui.jsx';

function changeValue(field, value, unit) {
  if (value == null) return 'Chưa có';
  if (field === 'price') return formatPrice(value, unit);
  if (typeof value !== 'object') return String(value);
  return value.fileName ?? '—';
}

export function HistoryTable({ items, onProductFilter }) {
  if (!items.length) return <p>Không có bản ghi phù hợp.</p>;
  return (
    <div className="pm-table-wrap">
      <table aria-label="Lịch sử thay đổi sản phẩm">
        <thead><tr>{['Thời điểm (giờ Việt Nam)', 'Sản phẩm', 'Loại thay đổi', 'Người thực hiện', 'Thay đổi', 'Lý do'].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>
          {items.map((entry) => <tr key={entry.id}>
            <td><time dateTime={entry.createdAt}>{formatDateTime(entry.createdAt)}</time></td>
            <th scope="row">{entry.productName}<small>{entry.productCode}</small><button className="pm-link" type="button" onClick={() => onProductFilter(entry.productId)}>Lọc theo ID {entry.productId}</button></th>
            <td>{entry.changeType}</td>
            <td>{entry.actorId}</td>
            <td>{entry.changes?.length ? <ul className="pm-changes">
              {entry.changes.map(({ field, before, after }, index) => {
                              const unit = field === 'price' && entry.changes.find((change) => change.field === 'unit');
                              return <li key={`${field}-${index}`}><strong>{FIELD_LABELS[field] ?? field}:</strong> {changeValue(field, before, unit?.before)} → {changeValue(field, after, unit?.after)}</li>;
                            })}
            </ul> : '—'}</td>
            <td>{entry.reason || '—'}</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function HistoryPanel({ api, initialProductId }) {
  const [draft, setDraft] = useState({ productId: initialProductId ? String(initialProductId) : '', changeType: '', from: '', to: '' });
  const [filters, setFilters] = useState({ ...draft, page: 1 });
  const load = useCallback((signal) => api.listHistory(filters, { signal }), [api, filters]);
  const history = useResource(load);
  const input = (name) => ({ value: draft[name], onChange: ({ target }) => setDraft({ ...draft, [name]: target.value }) });

  function apply(values) {
    setDraft(values);
    setFilters({ ...values, page: 1 });
  }

  return (
    <section className="pm-panel" aria-label="Lịch sử thay đổi">
      <h2>Lịch sử thay đổi</h2>
      <form className="pm-card" aria-label="Lọc lịch sử" onSubmit={(event) => { event.preventDefault(); apply(draft); }}>
        <div className="pm-grid">
          <Field name="productId" label="ID sản phẩm" hint="Có thể lọc cả sản phẩm đã xóa."><input type="number" min={1} step={1} {...input('productId')} /></Field>
          <ChoiceField name="changeType" label="Loại thay đổi" placeholder="Tất cả" choices={CHANGE_TYPES} input={input('changeType')} />
          <Field name="from" label="Từ ngày (giờ Việt Nam)"><input type="date" max={draft.to || undefined} {...input('from')} /></Field>
          <Field name="to" label="Đến ngày (giờ Việt Nam)"><input type="date" min={draft.from || undefined} {...input('to')} /></Field>
        </div>
        <div className="pm-actions">
          <button type="submit" className="pm-primary">Áp dụng bộ lọc</button>
          <button type="button" onClick={() => apply({ productId: '', changeType: '', from: '', to: '' })}>Xóa bộ lọc</button>
        </div>
      </form>
      <ReadState resource={history} />
      {history.data && <>
        <HistoryTable items={history.data.items} onProductFilter={(id) => apply({ ...filters, productId: String(id) })} />
        <PageControls data={history.data} onPage={(page) => setFilters({ ...filters, page })} />
      </>}
    </section>
  );
}
