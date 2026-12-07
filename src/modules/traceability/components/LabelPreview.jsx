import clsx from 'clsx'
import { QRCodeSVG } from 'qrcode.react'
import { date, money, weight } from '@/lib/format'
import { SHOP, traceUrl } from '../mocks'

const STORAGE_SHORT = { chilled: 'Bảo quản 0–4°C', frozen: 'Bảo quản ≤ −18°C', ambient: 'Nơi khô ráo' }

/**
 * Tem in mô phỏng giấy nhiệt. template: {w,h} (mm). fields: {packedAt, expiry, storage, weight, unitPrice, amount}
 * data: { code, mode, product, packedAt, expiry, weight, unitPrice, storage }
 */
export default function LabelPreview({ template, data, fields, scale = 6, className, invalid }) {
  const W = template.w * scale
  const H = template.h * scale
  const s = H / 180 // hệ số chữ (1 ứng với tem cao 30 mm @6px)
  const fs = (n) => ({ fontSize: `${n * s}px`, lineHeight: 1.2 })
  const qr = Math.round(Math.min(H - 24 * s, W * 0.42))
  const isPack = data.mode === 'pack'
  const amount = isPack && data.weight && data.unitPrice ? Math.round((data.weight / 1000) * data.unitPrice) : null
  return (
    <div
      className={clsx('relative bg-white text-black shadow-pop rounded-[3px] border border-black/10 overflow-hidden select-none', className)}
      style={{ width: W, height: H, padding: 8 * s, fontFamily: 'var(--font-sans)' }}
    >
      {/* răng cưa giấy cuộn */}
      <span className="absolute inset-x-0 top-0 h-[3px] bg-[repeating-linear-gradient(90deg,transparent_0_6px,rgba(0,0,0,.06)_6px_8px)]" />
      <div className="flex h-full gap-[6px]">
        <div className="flex-1 min-w-0 flex flex-col">
          <p className="font-bold uppercase tracking-wide truncate" style={fs(8.5)}>
            {SHOP.name}
          </p>
          <p className="font-bold truncate mt-[1px]" style={fs(12)}>
            {data.product?.name ?? 'Chọn sản phẩm'}
          </p>
          <p className="num font-semibold truncate" style={fs(9.5)}>
            {isPack ? 'Mã gói' : 'Mã lô'}: {data.code ?? '—'}
          </p>
          <div className="mt-auto space-y-[1px]">
            {fields.packedAt && (
              <p className="truncate" style={fs(8.5)}>
                NĐG: <span className="num">{data.packedAt ? date(data.packedAt) : '—'}</span>
              </p>
            )}
            {fields.expiry && (
              <p className="font-bold truncate" style={fs(9.5)}>
                HSD: <span className="num">{data.expiry ? date(data.expiry) : '—'}</span>
              </p>
            )}
            {fields.storage && (
              <p className="truncate" style={fs(8)}>
                {STORAGE_SHORT[data.storage] ?? '—'}
              </p>
            )}
            {isPack && (fields.weight || fields.unitPrice || fields.amount) && (
              <div className="border-t border-black/70 pt-[2px] mt-[2px] flex flex-wrap gap-x-[6px]" style={fs(8.5)}>
                {fields.weight && (
                  <span>
                    KL: <b className="num">{weight(data.weight)}</b>
                  </span>
                )}
                {fields.unitPrice && (
                  <span>
                    ĐG: <span className="num">{money(data.unitPrice)}/kg</span>
                  </span>
                )}
                {fields.amount && amount != null && (
                  <span className="font-bold">
                    TT: <span className="num">{money(amount)}</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
        <div className="flex flex-col items-center justify-center shrink-0">
          {data.code ? <QRCodeSVG value={traceUrl(data.code)} size={qr} level="M" marginSize={0} /> : <div style={{ width: qr, height: qr }} className="bg-black/5" />}
          <p className="mt-[2px] text-center" style={fs(6.5)}>
            Quét để truy xuất
          </p>
        </div>
      </div>
      {invalid && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/70">
          <span className="rotate-[-12deg] border-2 border-danger text-danger font-bold px-2 py-0.5 rounded" style={fs(14)}>
            {invalid}
          </span>
        </div>
      )}
    </div>
  )
}
