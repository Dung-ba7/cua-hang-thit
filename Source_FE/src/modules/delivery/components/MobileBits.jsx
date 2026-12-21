import clsx from 'clsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, ChevronLeft, X } from 'lucide-react'

/** Bottom sheet cho app shipper (nằm trong khung 420px) */
export function BottomSheet({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return
    const h = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex justify-center items-end">
      <div className="absolute inset-0 bg-ink/40" onClick={onClose} />
      <div role="dialog" aria-modal="true" className="relative w-full max-w-[420px] bg-surface rounded-t-2xl shadow-modal flex flex-col max-h-[88vh]">
        <div className="flex justify-center pt-2">
          <span className="h-1 w-10 rounded-full bg-line" />
        </div>
        <div className="flex items-center justify-between px-4 pt-2 pb-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button onClick={onClose} className="size-10 -mr-2 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-canvas" aria-label="Đóng">
            <X className="size-5" />
          </button>
        </div>
        <div className="px-4 pb-4 overflow-y-auto">{children}</div>
        {footer && <div className="px-4 py-3 border-t border-line flex gap-2">{footer}</div>}
      </div>
    </div>
  )
}

/** Thanh tiêu đề trang con trên mobile */
export function MobileTopBar({ title, back, right, subtitle }) {
  return (
    <header className="sticky top-0 z-10 bg-surface border-b border-line h-14 px-2 flex items-center gap-1">
      {back ? (
        <Link to={back} className="size-11 inline-flex items-center justify-center rounded-md text-ink hover:bg-canvas" aria-label="Quay lại">
          <ChevronLeft className="size-5" />
        </Link>
      ) : (
        <span className="w-2" />
      )}
      <div className="flex-1 min-w-0">
        <p className="font-semibold truncate leading-tight">{title}</p>
        {subtitle && <p className="text-[11px] text-ink-muted truncate">{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}

/** CTA cố định phía trên thanh tab của ShipperLayout */
export function StickyCta({ children, className }) {
  return (
    <>
      <div className="h-24" />
      <div className={clsx('fixed bottom-16 w-full max-w-[420px] z-10 bg-surface/95 backdrop-blur border-t border-line px-4 py-3 flex gap-2', className)}>{children}</div>
    </>
  )
}

// Đọc nguyên file ảnh thành data URL — giữ đúng chất lượng và định dạng gốc để gửi lên server.
// [Sửa nhanh] Muốn NÉN ảnh cho nhẹ trước khi gửi: thay hàm này bằng cách vẽ qua <canvas> rồi
//            canvas.toDataURL('image/jpeg', 0.7) với cạnh dài tối đa (vd 1280). Nén thì file nhỏ hẳn,
//            nhưng mất chất lượng gốc và check cỡ ở server sẽ thấy ảnh đã nén chứ không phải ảnh gốc.
function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = () => reject(new Error('Không đọc được ảnh'))
    reader.readAsDataURL(file)
  })
}

/** Ô chụp/chọn ảnh bằng chứng. onTake nhận data URL ảnh (đã thu nhỏ). */
export function PhotoProof({ taken, onTake, label = 'Chụp ảnh bằng chứng' }) {
  const inputRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const preview = typeof taken === 'string' && taken.startsWith('data:') ? taken : null

  const onPick = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // cho phép chọn lại cùng một file
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('File bạn chọn không phải ảnh. Vui lòng chọn ảnh (JPG, PNG…).')
      return
    }
    // Đây CHỈ là lớp UX (báo sớm cho người dùng); chốt thật ở server (delivery.service.js). Đổi thì sửa cả 2 cho khớp.
    // [Sửa nhanh] Đổi giới hạn cỡ ảnh ở FE (vd 5MB).
    //   Trước: if (file.size > 20_000_000) { setError('Ảnh quá lớn, tối đa 20MB'); return }
    //   Sau:   if (file.size > 5_000_000)  { setError('Ảnh quá lớn, tối đa 5MB');  return }
    if (file.size > 20_000_000) {
      setError('Ảnh quá lớn, tối đa 20MB')
      return
    }
    setError('')
    setBusy(true)
    try {
      onTake?.(await fileToDataUrl(file))
    } catch {
      setError('Không đọc được ảnh, vui lòng thử ảnh khác.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {/* [Sửa nhanh] Cho chọn ảnh từ thư viện (không ép camera): bỏ thuộc tính capture.
            Trước: <input ... accept="image/*" capture="environment" ... />
            Sau:   <input ... accept="image/*" ... />
          Giới hạn định dạng: đổi accept="image/*" thành accept="image/png,image/jpeg". */}
      <input ref={inputRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={onPick} />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className={clsx(
          'w-full h-32 rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1 text-sm overflow-hidden',
          preview || taken ? 'border-fresh bg-fresh-soft text-[#067647]' : 'border-line bg-canvas text-ink-muted',
        )}
      >
        {busy ? (
          <span>Đang xử lý ảnh…</span>
        ) : preview ? (
          <img src={preview} alt="Ảnh bằng chứng giao hàng" className="h-full w-full object-cover" />
        ) : taken ? (
          <span className="font-medium">Đã chụp 1 ảnh · chạm để chụp lại</span>
        ) : (
          <>
            <Camera className="size-7" />
            <span>{label}</span>
          </>
        )}
      </button>
      {/* [Sửa nhanh] Thêm nút xóa ảnh đã chọn — THÊM ngay trên dòng {error && ...} (gọi onTake(null) để bỏ ảnh, chọn lại):
          {taken && <button type="button" onClick={() => onTake?.(null)} className="text-danger text-xs mt-1">Xóa ảnh, chụp lại</button>} */}
      {error && <p className="text-danger text-sm mt-1">{error}</p>}
    </>
  )
}
