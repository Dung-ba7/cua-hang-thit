import clsx from 'clsx'
import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AlertTriangle, CircleCheck, Info, X } from 'lucide-react'
import { Button, Field, Select, Textarea } from './primitives'

function useEsc(open, onClose) {
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
}

/** Modal giữa màn hình. size: sm|md|lg|xl */
export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md' }) {
  useEsc(open, onClose)
  if (!open) return null
  const w = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' }[size]
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div role="dialog" aria-modal="true" className={clsx('relative w-full bg-surface rounded-xl shadow-modal flex flex-col max-h-[90vh]', w)}>
        <div className="flex items-start justify-between gap-4 px-5 pt-5 pb-3">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="size-8 -mr-2 -mt-1 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-canvas" aria-label="Đóng">
            <X className="size-4" />
          </button>
        </div>
        <div className="px-5 pb-5 overflow-y-auto">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-5 py-4 border-t border-line bg-surface-muted rounded-b-xl">{footer}</div>}
      </div>
    </div>
  )
}

/** Drawer bên phải để xem nhanh */
export function Drawer({ open, onClose, title, subtitle, children, footer, width = 'max-w-xl' }) {
  useEsc(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-ink/30" onClick={onClose} />
      <aside className={clsx('absolute right-0 top-0 h-full w-full bg-surface shadow-modal flex flex-col', width)}>
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-line">
          <div>
            <h2 className="text-lg font-semibold">{title}</h2>
            {subtitle && <div className="text-xs text-ink-muted mt-0.5">{subtitle}</div>}
          </div>
          <button onClick={onClose} className="size-8 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-canvas" aria-label="Đóng">
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 px-5 py-4 border-t border-line">{footer}</div>}
      </aside>
    </div>
  )
}

/**
 * Modal bắt buộc nhập lý do cho thao tác nhạy cảm (được ghi nhật ký).
 * onConfirm({ reason, note })
 */
export function ReasonModal({ open, onClose, onConfirm, title = 'Xác nhận thao tác', description, reasons = [], confirmLabel = 'Xác nhận', danger }) {
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const valid = reason && (reason !== 'Khác' || note.trim())
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant={danger ? 'danger-solid' : 'primary'}
            disabled={!valid}
            onClick={() => {
              onConfirm?.({ reason, note })
              setReason('')
              setNote('')
            }}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {description && <p className="text-sm text-ink-muted mb-4">{description}</p>}
      <div className="space-y-3">
        <Field label="Lý do" required>
          <Select value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={[...reasons, 'Khác']} />
        </Field>
        <Field label="Ghi chú" hint="Thao tác sẽ được ghi vào nhật ký kèm người thực hiện và thời gian.">
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mô tả chi tiết…" />
        </Field>
      </div>
    </Modal>
  )
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel = 'Xác nhận', danger }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button variant={danger ? 'danger-solid' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-ink-muted">{description}</p>
    </Modal>
  )
}

/** Banner cảnh báo/thông tin trong trang. tone: info|warning|danger|fresh */
export function Alert({ tone = 'info', title, children, action, className }) {
  const styles = {
    info: ['bg-info-soft border-info/20 text-[#175CD3]', Info],
    warning: ['bg-warning-soft border-warning/25 text-[#B54708]', AlertTriangle],
    danger: ['bg-danger-soft border-danger/25 text-[#B42318]', AlertTriangle],
    fresh: ['bg-fresh-soft border-fresh/25 text-[#067647]', CircleCheck],
  }[tone]
  const Icon = styles[1]
  return (
    <div className={clsx('flex items-start gap-3 rounded-lg border px-4 py-3', styles[0], className)}>
      <Icon className="size-5 shrink-0 mt-px" />
      <div className="flex-1 min-w-0 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={clsx(title && 'mt-0.5', 'text-ink-muted')}>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

const ToastCtx = globalThis.__fm_toast_ctx__ ?? (globalThis.__fm_toast_ctx__ = createContext(() => {}))

export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const push = useCallback((message, tone = 'fresh') => {
    const id = Math.random()
    setItems((s) => [...s, { id, message, tone }])
    setTimeout(() => setItems((s) => s.filter((t) => t.id !== id)), 3200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className="flex items-center gap-2.5 rounded-lg bg-ink text-white px-4 py-3 shadow-modal text-sm min-w-64">
            {t.tone === 'danger' ? <AlertTriangle className="size-4 text-danger" /> : <CircleCheck className="size-4 text-fresh" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}

/** const toast = useToast(); toast('Đã lưu') ; toast('Lỗi', 'danger') */
// eslint-disable-next-line react-refresh/only-export-components
export const useToast = () => useContext(ToastCtx)
