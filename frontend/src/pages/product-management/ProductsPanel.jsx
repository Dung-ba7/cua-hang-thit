import React, { useCallback, useState } from 'react';

import { productDocumentUrl, productImageUrl } from '../../services/product-management.api.js';
import { DOCUMENT_LABELS, formatDateTime, formatPrice, formatQuantity, PRODUCT_STATUSES, PRODUCT_TYPES, saleActionLabel, STORAGE_TYPES } from './model.js';
import { ProductActionForm, ProductForm } from './ProductForms.jsx';
import { ChoiceField, Field, PageControls, ReadState, useResource } from './ui.jsx';

const initialFilters = { page: 1 };
const labels = { image: 'Ảnh đại diện', expiring: 'Tồn cận hạn', fresh: 'Tồn mới nhập' };

function ProductImage({ product, large = false }) {
  const [failed, setFailed] = useState(false);
  const className = large ? 'pm-image pm-image-large' : 'pm-image';
  if (failed || !product.imageKey) return <span className={`${className} pm-no-image`}>Không có ảnh</span>;
  return <img className={className} loading={large ? 'eager' : 'lazy'} alt={`Ảnh ${product.name}`} src={productImageUrl(product.id)} onError={() => setFailed(true)} />;
}

function ProductFilters({ categories, onApply }) {
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onApply({ ...values, q: values.q.trim(), page: 1 });
  }
  return (
    <form className="pm-card" aria-label="Lọc sản phẩm" onSubmit={submit}>
      <div className="pm-grid">
        <Field name="q" label="Tìm theo tên hoặc SKU"><input type="search" maxLength={200} /></Field>
        <ChoiceField name="categoryId" label="Danh mục" placeholder="Tất cả" choices={categories.map(({ id, name }) => ({ value: id, label: name }))} />
        <ChoiceField name="status" label="Trạng thái" placeholder="Mọi trạng thái" choices={PRODUCT_STATUSES} />
        <ChoiceField name="productType" label="Loại sản phẩm" placeholder="Mọi loại" choices={PRODUCT_TYPES} />
        <ChoiceField name="storageType" label="Kiểu bảo quản" placeholder="Mọi kiểu" choices={STORAGE_TYPES} />
      </div>
      <div className="pm-actions">
        <button type="submit" className="pm-primary">Áp dụng bộ lọc</button>
        <button type="reset" onClick={() => onApply(initialFilters)}>Xóa bộ lọc</button>
      </div>
    </form>
  );
}

function ProductTable({ items, isManager, onOpen }) {
  if (items.length === 0) return <p>Không có sản phẩm phù hợp.</p>;
  return (
    <div className="pm-table-wrap">
      <table aria-label="Danh sách sản phẩm">
        <thead><tr>
          {['Sản phẩm', 'Danh mục', 'Loại / Đơn vị', 'Bảo quản', 'Giá bán', 'Giá vốn', labels.expiring, labels.fresh, 'Trạng thái', ...(isManager ? ['Bán hàng'] : [])].map((label) => <th key={label} scope="col">{label}</th>)}
        </tr></thead>
        <tbody>
          {items.map((product) => <tr key={product.id}>
            <th scope="row"><div className="pm-row-product">
              <ProductImage key={product.imageKey} product={product} />
              <div><button className="pm-link" type="button" onClick={() => onOpen(product.id)}>{product.name}</button><small>{product.code}</small></div>
            </div></th>
            <td>{product.category.name}</td>
            <td>{product.productType}<br />{product.unit}</td>
            <td>{product.storageType}</td>
            <td>{formatPrice(product.price, product.unit)}</td>
            <td>{formatPrice(product.costPrice, product.unit, 'Chưa có')}</td>
            <td>{formatQuantity(product.stock.expiring, product.stock.quantityUnit)}</td>
            <td>{formatQuantity(product.stock.fresh, product.stock.quantityUnit)}</td>
            <td><span className="pm-status" data-status={product.displayStatus}>{product.displayStatus}</span></td>
            {isManager && <td><button type="button" onClick={() => onOpen(product.id, 'status')}>{saleActionLabel(product.displayStatus)}</button></td>}
          </tr>)}
        </tbody>
      </table>
    </div>
  );
}

export function ProductDetails({ product }) {
  const facts = [
    ['Mã SKU', product.code], ['Danh mục', product.category.name], ['Loại sản phẩm', product.productType],
    ['Đơn vị', product.unit], ['Kiểu bảo quản', product.storageType], ['Trạng thái', product.displayStatus],
    ['Giá bán', formatPrice(product.price, product.unit)], ['Giá vốn', formatPrice(product.costPrice, product.unit, 'Chưa có')],
    [labels.expiring, formatQuantity(product.stock.expiring, product.stock.quantityUnit)],
    [labels.fresh, formatQuantity(product.stock.fresh, product.stock.quantityUnit)],
    ['Mô tả', product.description], ['Nguồn gốc', product.origin], ['Hướng dẫn bảo quản', product.storageInstructions],
    ['Người cập nhật', product.updatedBy ?? '—'], ['Cập nhật lúc (giờ Việt Nam)', formatDateTime(product.updatedAt)],
  ];
  return (
    <section className="pm-card" aria-label="Chi tiết sản phẩm">
      <div className="pm-detail-heading">
        <ProductImage key={product.imageKey} product={product} large />
        <div><small>{labels.image}</small><h2>{product.name}</h2></div>
      </div>
      <dl className="pm-grid pm-facts">
        {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <h3>Tài liệu kiểm định</h3>
      <ul>
        {Object.entries(DOCUMENT_LABELS).map(([type, label]) => {
          const document = product.documents?.find((doc) => doc.type === type);
          return <li key={type}>{label}: {document ? <a href={productDocumentUrl(product.id, document.type)} target="_blank" rel="noopener noreferrer">{document.fileName}</a> : 'Chưa có'}</li>;
        })}
      </ul>
    </section>
  );
}

function ProductDetailPanel({ api, selection, categories, isManager, write, onBack, onChanged, onDeleted, onHistory, notify }) {
  const load = useCallback(async (signal) => selection.product ? { product: selection.product } : api.getProduct(selection.id, { signal }), [api, selection]);
  const resource = useResource(load);
  const [updatedProduct, setUpdatedProduct] = useState(null);
  const [action, setAction] = useState(selection.action ?? null);
  const product = updatedProduct ?? resource.data?.product;
  const closeAction = () => { write.clear(); setAction(null); };
  const openAction = (next) => { write.clear(); notify(''); setAction(next); };

  function saved(result) {
    if (action === 'delete') {
      onDeleted();
      return;
    }
    const changed = result.changed ?? (action !== 'price' || result.product.price !== product.price);
    setUpdatedProduct(result.product);
    closeAction();
    if (changed) onChanged();
    if (action === 'edit') notify(changed ? 'Đã cập nhật hồ sơ.' : 'Hồ sơ không thay đổi.');
    if (action === 'price') notify(changed ? 'Đã lưu giá bán.' : 'Giá bán không thay đổi.');
    if (action === 'status') notify('Đã cập nhật trạng thái bán.');
  }

  return (
    <>
      <button type="button" onClick={onBack} disabled={write.pending}>Về danh sách sản phẩm</button>
      <ReadState resource={resource} />
      {product && (action === 'edit' ? (
        <ProductForm product={product} categories={categories} isManager={isManager} api={api} write={write} onCancel={closeAction} onSaved={saved} />
      ) : (
        <>
          <ProductDetails product={product} />
          {!action && <div className="pm-actions">
            <button type="button" className="pm-primary" onClick={() => openAction('edit')}>Chỉnh sửa hồ sơ</button>
            {isManager && <>
              <button type="button" onClick={() => openAction('price')}>{product.price == null ? 'Đặt giá bán' : 'Đổi giá bán'}</button>
              <button type="button" onClick={() => openAction('status')}>{saleActionLabel(product.displayStatus)}</button>
              <button type="button" onClick={() => onHistory(product.id)}>Xem lịch sử sản phẩm</button>
              <button type="button" className="pm-danger" onClick={() => openAction('delete')}>Xóa sản phẩm</button>
            </>}
          </div>}
          {action && isManager && <ProductActionForm action={action} product={product} api={api} write={write} onCancel={closeAction} onSaved={saved} />}
        </>
      ))}
    </>
  );
}

export function ProductsPanel({ api, categories, isManager, write, notify, onHistory }) {
  const [filters, setFilters] = useState(initialFilters);
  const [selection, setSelection] = useState(null);
  const [creating, setCreating] = useState(false);
  const load = useCallback((signal) => api.listProducts(filters, { signal }), [api, filters]);
  const list = useResource(load);
  const back = () => { write.clear(); setCreating(false); setSelection(null); };

  return (
    <section className="pm-panel" aria-label="Sản phẩm">
      <div className="pm-panel" hidden={creating || Boolean(selection)}>
        <div className="pm-section-heading">
          <h2>Sản phẩm</h2>
          <button type="button" className="pm-primary" onClick={() => { write.clear(); notify(''); setCreating(true); }}>Tạo sản phẩm</button>
        </div>
        <ProductFilters categories={categories.data?.items ?? []} onApply={setFilters} />
        {categories.error && <ReadState resource={categories} />}
        <ReadState resource={list} />
        {list.data && <>
          <ProductTable items={list.data.items} isManager={isManager} onOpen={(id, action) => { write.clear(); notify(''); setSelection({ id, action }); }} />
          <PageControls data={list.data} onPage={(page) => setFilters({ ...filters, page })} />
        </>}
      </div>
      {creating && <>
        <ReadState resource={categories} />
        <ProductForm categories={categories.data?.items ?? []} isManager={isManager} api={api} write={write} onCancel={back} onSaved={({ product }) => {
          setCreating(false);
          setSelection({ id: product.id, product });
          notify('Đã tạo sản phẩm.');
          list.reload();
        }} />
      </>}
      {selection && <ProductDetailPanel key={selection.id} api={api} selection={selection} categories={categories.data?.items ?? []} isManager={isManager} write={write} onBack={back} onChanged={list.reload} onDeleted={() => {
        back();
        notify('Đã xóa sản phẩm.');
        if (list.data?.items.length === 1 && list.data.page > 1) setFilters({ ...filters, page: list.data.page - 1 });
        else list.reload();
      }} notify={notify} onHistory={onHistory} />}
    </section>
  );
}
