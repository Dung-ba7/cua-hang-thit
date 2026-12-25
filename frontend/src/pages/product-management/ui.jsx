import React, { cloneElement, useEffect, useId, useRef, useState } from 'react';

import { FIELD_LABELS } from './model.js';

export function useResource(load) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (!controller.signal.aborted) return load(controller.signal);
    }).then(
      (data) => {
        if (!controller.signal.aborted) setResult({ load, revision, data });
      },
      (error) => {
        if (!controller.signal.aborted) setResult({ load, revision, error });
      },
    );
    return () => controller.abort();
  }, [load, revision]);
  const current = result?.load === load && result.revision === revision ? result : null;
  return { data: current?.data, error: current?.error, loading: !current, reload: () => setRevision((value) => value + 1) };
}

export function useWrite() {
  const busy = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function run(task, onSuccess) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    let result;
    try {
      result = await task();
    } catch (failure) {
      setError(failure);
      return;
    } finally {
      busy.current = false;
      setPending(false);
    }
    onSuccess(result);
  }

  return { pending, error, run, clear: () => setError(null) };
}

export function ErrorNotice({ error, inlineFields = [], retry }) {
  if (!error) return null;
  const issues = (error.fieldErrors ?? []).filter(({ field }) => !inlineFields.includes(field));
  const count = error.details?.productCount;

  return (
    <div className="pm-error" role="alert">
      <p>{error.message || 'Không thể xử lý yêu cầu.'}</p>
      {Number.isInteger(count) && <p>Số sản phẩm còn thuộc danh mục: {count}</p>}

      {issues.length > 0 && <ul>{issues.map(({ field, message }, index) => <li key={`${field}-${index}`}>{FIELD_LABELS[field] ?? field}: {message}</li>)}</ul>}
      {retry && ![401, 403].includes(error.status) && <button type="button" onClick={retry}>Thử lại</button>}
    </div>
  );
}

export function ReadState({ resource }) {
  if (resource.loading) return <p role="status">Đang tải…</p>;
  return <ErrorNotice error={resource.error} retry={resource.reload} />;
}

export function Field({ label, name, error, hint, children }) {
  const id = useId();
  const issues = (error?.fieldErrors ?? []).filter((issue) => issue.field === name);
  const described = [hint && `${id}-hint`, issues.length > 0 && `${id}-errors`].filter(Boolean).join(' ') || undefined;
  return (
    <div className="pm-field">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, { id, name, 'aria-describedby': described, 'aria-invalid': issues.length > 0 || undefined })}
      {hint && <small id={`${id}-hint`}>{hint}</small>}
      {issues.length > 0 && <div className="pm-field-error" id={`${id}-errors`} role="alert">{issues.map(({ message }, index) => <div key={index}>{message}</div>)}</div>}
    </div>
  );
}

export function ChoiceField({ choices, placeholder, input = {}, ...field }) {
  return (
    <Field {...field}>
      <select {...input}>
        {placeholder && <option value="">{placeholder}</option>}
        {choices.map((choice) => {
          const { value, label } = typeof choice === 'string' ? { value: choice, label: choice } : choice;
          return <option key={value} value={value}>{label}</option>;
        })}
      </select>
    </Field>
  );
}

export function FormActions({ onCancel, pending, submitLabel = 'Lưu', disabled, danger }) {
  return (
    <div className="pm-actions">
      <button type="submit" className={danger ? 'pm-danger' : 'pm-primary'} disabled={disabled || pending}>{pending ? 'Đang lưu…' : submitLabel}</button>
      <button type="button" onClick={onCancel} disabled={pending}>Hủy</button>
    </div>
  );
}

export function PageControls({ data, onPage }) {
  const { page, total, pageSize } = data;
  const last = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="pm-actions pm-pagination">
      <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}>Trang trước</button>
      <span>Trang {page} / {last} · {total} kết quả</span>
      <button type="button" onClick={() => onPage(page + 1)} disabled={page >= last}>Trang sau</button>
    </div>
  );
}
