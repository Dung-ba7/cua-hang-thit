import React, { useState } from 'react';

import {
  assignmentCategories, CATEGORY_INACTIVE, FIELD_LABELS, FILE_FIELDS, nextSaleStatus,
  priceUnit, productMultipart, PRODUCT_TYPES, saleActionLabel, STORAGE_TYPES, trayOnly,
} from './model.js';
import { ChoiceField, ErrorNotice, Field, FormActions } from './ui.jsx';

const documentTypes = { vetCertificate: 'kiểm dịch thú y', foodSafetyCertificate: 'an toàn thực phẩm' };
const textFields = [
  ['description', 2000], ['origin', 500], ['storageInstructions', 1000],
];

export function ProductForm({ product, categories, isManager, api, write, onCancel, onSaved }) {
  const editing = Boolean(product);
  const [productType, setType] = useState(product?.productType ?? '');
  const [unit, setUnit] = useState(product?.unit ?? '');
  const categoryChoices = assignmentCategories(categories, product?.category).map((category) => ({
    value: String(category.id),
    label: category.status === CATEGORY_INACTIVE ? `${category.name} (ngừng dùng — danh mục hiện tại)` : category.name,
  }));
  const canChooseCategory = categoryChoices.length > 0;
  const showPrice = isManager && !editing;

  function submit(event) {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    write.run(() => {
      const data = productMultipart(input, { product, isManager });
      return editing ? api.updateProduct(product.id, data) : api.createProduct(data);
    }, onSaved);
  }

  return (
    <section className="pm-card" aria-label={editing ? 'Chỉnh sửa hồ sơ' : 'Tạo sản phẩm'}>
      <h2>{editing ? 'Chỉnh sửa hồ sơ' : 'Tạo sản phẩm'}</h2>
      {editing && <p>Mã SKU: <strong>{product.code}</strong> (không thể sửa)</p>}
      <p>{editing ? 'Để trống ô chọn tệp nếu không muốn thay thế tệp hiện tại.' : 'Điền thông tin hồ sơ và chọn đủ ba tệp bắt buộc.'}</p>
      {!canChooseCategory && <p>Chưa có danh mục đang dùng. Hãy tạo hoặc dùng lại danh mục trước khi tạo sản phẩm.</p>}
      <ErrorNotice error={write.error} inlineFields={['name', 'categoryId', 'productType', 'unit', 'storageType', ...textFields.map(([field]) => field), ...Object.keys(FILE_FIELDS), ...(!editing ? ['code'] : []), ...(showPrice ? ['price', 'status'] : [])]} />
      <form onSubmit={submit}>
        <fieldset disabled={write.pending}>
          <div className="pm-grid">
            {!editing && <Field label="Mã SKU" name="code" error={write.error} hint="3–50 ký tự: chữ cái tiếng Anh, số, gạch nối hoặc gạch dưới.">
              <input required minLength={3} maxLength={50} pattern="[A-Za-z0-9_\-]{3,50}" />
            </Field>}
            <Field label="Tên sản phẩm" name="name" error={write.error}><input required maxLength={200} defaultValue={product?.name} /></Field>
            <ChoiceField label="Danh mục" name="categoryId" error={write.error} choices={categoryChoices} placeholder="Chọn danh mục" input={{ required: true, defaultValue: product ? String(product.category.id) : '' }} />
            <ChoiceField label="Loại sản phẩm" name="productType" error={write.error} choices={PRODUCT_TYPES} placeholder="Chọn loại sản phẩm" input={{
              required: true, value: productType, onChange: ({ target }) => { setType(target.value); if (trayOnly(target.value)) setUnit('khay'); },
            }} />
            <ChoiceField label="Đơn vị" name="unit" error={write.error} choices={trayOnly(productType) ? ['khay'] : ['kg', 'khay']} placeholder="Chọn đơn vị" input={{ required: true, value: unit, onChange: ({ target }) => setUnit(target.value) }} />
            <ChoiceField label="Kiểu bảo quản" name="storageType" error={write.error} choices={STORAGE_TYPES} placeholder="Chọn kiểu bảo quản" input={{ required: true, defaultValue: product?.storageType ?? '' }} />
          </div>
          {textFields.map(([name, maxLength]) => (
            <Field key={name} label={FIELD_LABELS[name]} name={name} error={write.error}>
              {name === 'origin' ? <input required maxLength={maxLength} defaultValue={product?.[name]} /> : <textarea required maxLength={maxLength} defaultValue={product?.[name]} rows={3} />}
            </Field>
          ))}
          <div className="pm-grid">
            {Object.entries(FILE_FIELDS).map(([name, { label, accept, maxMb }]) => {
              const currentFile = name === 'image' ? (product?.imageKey ? 'Đã có ảnh' : '')
                : product?.documents?.find(({ type }) => type === documentTypes[name])?.fileName;
              const hint = `${accept.replaceAll('.', '').toUpperCase().split(',').join(', ')} · Tối đa ${maxMb} MB${currentFile ? ` · Hiện tại: ${currentFile}` : ''}`;
              return <Field key={name} label={label} name={name} hint={hint} error={write.error}><input type="file" accept={accept} required={!editing} /></Field>;
            })}
          </div>
          {showPrice && <div className="pm-grid">
            <Field label={unit ? `Giá bán (đ/${priceUnit(unit)})` : 'Giá bán'} name="price" error={write.error} hint="Không bắt buộc. Sản phẩm chưa có giá sẽ tạm ngừng bán.">
              <input type="number" min={1} max={999999999} step={1} />
            </Field>
            <ChoiceField label="Trạng thái khi có giá" name="status" error={write.error} choices={['đang bán', 'tạm ngừng']} />
          </div>}
        </fieldset>
        <FormActions onCancel={onCancel} pending={write.pending} disabled={!canChooseCategory} submitLabel={editing ? 'Lưu hồ sơ' : 'Tạo sản phẩm'} />
      </form>
    </section>
  );
}

export function ProductActionForm({ action, product, api, write, onCancel, onSaved }) {
  const changingPrice = action === 'price';
  const deleting = action === 'delete';
  const status = nextSaleStatus(product.displayStatus);
  const suspending = action === 'status' && status === 'tạm ngừng';
  const cannotOpen = action === 'status' && !suspending && !product.price;
  const label = changingPrice ? (product.price == null ? 'Đặt giá bán' : 'Đổi giá bán') : deleting ? 'Xóa sản phẩm' : saleActionLabel(product.displayStatus);

  function submit(event) {
    event.preventDefault();
    if (cannotOpen) return;
    const input = new FormData(event.currentTarget);
    write.run(() => {
      if (changingPrice) return api.updatePrice(product.id, Number(input.get('price')));
      if (deleting) return api.deleteProduct(product.id);
      return api.updateProductStatus(product.id, status, input.get('reason')?.trim());
    }, onSaved);
  }

  return (
    <form className="pm-card pm-action-form" onSubmit={submit} aria-label={label}>
      <h3>{label}</h3>
      {deleting && <p>Xóa vĩnh viễn {product.name} ({product.code})? Không thể hoàn tác.</p>}
      {action === 'status' && !cannotOpen && <p>{label} sản phẩm {product.name}?</p>}
      {cannotOpen && <p>Cần đặt giá bán trước khi mở bán.</p>}
      <ErrorNotice error={write.error} inlineFields={changingPrice ? ['price'] : suspending ? ['reason'] : []} />
      <fieldset disabled={write.pending}>
        {changingPrice && <Field label={`Giá bán (đ/${priceUnit(product.unit)})`} name="price" error={write.error}>
          <input type="number" required min={1} max={999999999} step={1} defaultValue={product.price ?? ''} />
        </Field>}
        {suspending && <Field label="Lý do (không bắt buộc)" name="reason" error={write.error}><textarea maxLength={500} rows={2} /></Field>}
      </fieldset>
      <FormActions onCancel={onCancel} pending={write.pending} disabled={cannotOpen} submitLabel={label} danger={deleting} />
    </form>
  );
}
