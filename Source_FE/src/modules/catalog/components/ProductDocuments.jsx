import { Field, Input } from '@/components/ui'
import { DOCUMENT_ACCEPT, DOCUMENT_URL_LIMIT, documentHref, PRODUCT_DOCUMENTS } from '../documents'

export default function ProductDocuments({ form, errors, set, lock, saving, uploadingDocument, uploadDocument }) {
  const disabled = saving || Boolean(uploadingDocument)
  return (
    <section className="space-y-3 border-t border-line pt-4">
      <h3 className="font-medium text-sm">Tài liệu sản phẩm công khai</h3>
      <p className="text-xs text-ink-muted">
        {lock
          ? 'Khách hàng có thể xem các tài liệu đính kèm.'
          : 'Không bắt buộc. Chỉ dùng tài liệu có thể chia sẻ công khai với khách hàng. Tệp có thể truy cập công khai ngay sau khi tải lên, nhưng chỉ đính kèm khi bạn tạo hoặc lưu sản phẩm.'}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {Object.entries(PRODUCT_DOCUMENTS).map(([field, label]) => {
          const value = form[field]
          const href = documentHref(value)
          return (
            <div key={field} className="min-w-0 space-y-2">
              {lock ? (
                <p className="text-xs font-medium text-ink-muted">{label}</p>
              ) : (
                <>
                  <Field label={label} error={errors[field]} hint="Nhập URL http:// hoặc https://, hoặc tải tệp lên.">
                    <Input value={value} onChange={set(field)} maxLength={DOCUMENT_URL_LIMIT} inputMode="url" placeholder="https://…" disabled={disabled} aria-invalid={Boolean(errors[field])} />
                  </Field>
                  <Field label={`Tải tệp: ${label}`} hint="JPG, PNG, WebP hoặc PDF, tối đa 5 MiB">
                    <input
                      type="file"
                      accept={DOCUMENT_ACCEPT}
                      disabled={disabled}
                      className="block w-full text-xs text-ink-muted file:mr-2 file:rounded-md file:border file:border-line file:bg-surface-muted file:px-2 file:py-1 disabled:opacity-50"
                      onChange={(event) => {
                        const file = event.currentTarget.files[0]
                        event.currentTarget.value = ''
                        if (file) uploadDocument(field, file)
                      }}
                    />
                  </Field>
                  {uploadingDocument === field && <p role="status" className="text-xs text-ink-muted">Đang tải tệp lên…</p>}
                </>
              )}
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">Mở tài liệu: {label} (tab mới)</a>
              ) : lock && (
                <p className="text-sm text-ink-muted">{value.trim() ? 'Không thể mở liên kết' : 'Chưa có tài liệu'}</p>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
