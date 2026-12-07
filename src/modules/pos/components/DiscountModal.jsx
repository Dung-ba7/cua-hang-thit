import clsx from 'clsx'
import { useState } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Alert, Button, Field, Input, Modal, Money, ReasonModal, Select } from '@/components/ui'
import { money, number } from '@/lib/format'
import { useSession } from '@/lib/session'
import { DISCOUNT_LIMIT_PCT, DISCOUNT_REASONS } from '../mocks'
import { round100 } from '../utils'

/** Giảm giá trên hóa đơn theo hạn mức; vượt hạn mức cần quyền discount.override + lý do */
export default function DiscountModal({ subtotal, current, onClose, onApply }) {
  const { can, user } = useSession()
  const [type, setType] = useState(current?.type ?? 'pct')
  const [value, setValue] = useState(current?.value ?? 0)
  const [reason, setReason] = useState(current?.reason ?? '')
  const [askOverride, setAskOverride] = useState(false)

  const amount = Math.min(subtotal, type === 'pct' ? round100((subtotal * value) / 100) : value)
  const limit = round100((subtotal * DISCOUNT_LIMIT_PCT) / 100)
  const over = amount > limit
  const canOverride = can('discount.override')
  const valid = amount > 0 && reason && (!over || canOverride)

  const apply = (override) => onApply({ type, value, reason, amount, by: user.name, override: override ?? null })

  return (
    <>
      <Modal
        open={!askOverride}
        onClose={onClose}
        size="md"
        title="Giảm giá hóa đơn"
        subtitle={`Tạm tính ${money(subtotal)} · Hạn mức nhân viên ${DISCOUNT_LIMIT_PCT}% (${money(limit)})`}
        footer={
          <>
            {current && (
              <Button variant="danger" size="pos" onClick={() => onApply(null)}>
                Bỏ giảm giá
              </Button>
            )}
            <Button variant="secondary" size="pos" onClick={onClose}>
              Hủy
            </Button>
            <Button size="pos" disabled={!valid} onClick={() => (over ? setAskOverride(true) : apply())} title={over && !canOverride ? 'Cần quyền “Giảm giá vượt mức”' : undefined}>
              Áp dụng −<Money value={amount} />
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              ['pct', 'Theo %'],
              ['amount', 'Số tiền (₫)'],
            ].map(([id, label]) => (
              <button
                key={id}
                onClick={() => {
                  setType(id)
                  setValue(0)
                }}
                className={clsx('h-14 rounded-lg border text-sm font-medium', type === id ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}
              >
                {label}
              </button>
            ))}
          </div>
          <Input
            size="lg"
            inputMode="numeric"
            className="num"
            suffix={type === 'pct' ? '%' : '₫'}
            value={value ? number(value) : ''}
            onChange={(e) => {
              const v = Number(e.target.value.replace(/[^\d]/g, '')) || 0
              setValue(type === 'pct' ? Math.min(100, v) : v)
            }}
            placeholder={type === 'pct' ? 'Phần trăm giảm' : 'Số tiền giảm'}
          />
          <div className="flex flex-wrap gap-2">
            {(type === 'pct' ? [3, 5, 10, 15] : [5000, 10000, 20000, 50000]).map((v) => (
              <button key={v} onClick={() => setValue(v)} className="h-12 px-4 rounded-lg border border-line num text-sm hover:bg-surface-muted">
                {type === 'pct' ? `${v}%` : number(v)}
              </button>
            ))}
          </div>
          <Field label="Lý do giảm giá" required>
            <Select value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Chọn lý do" options={DISCOUNT_REASONS} className="!h-12" />
          </Field>
          {over &&
            (canOverride ? (
              <Alert tone="warning" title="Vượt hạn mức giảm giá">
                Giảm {money(amount)} vượt hạn mức {money(limit)}. Bạn có quyền duyệt vượt mức — hệ thống sẽ yêu cầu ghi lý do vào nhật ký.
              </Alert>
            ) : (
              <Alert tone="danger" title="Vượt hạn mức — cần Chủ tiệm">
                Tài khoản của bạn chỉ được giảm tối đa {DISCOUNT_LIMIT_PCT}% ({money(limit)}). Nhờ Chủ tiệm (quyền “Giảm giá vượt mức”) thao tác.
              </Alert>
            ))}
          <p className="text-xs text-ink-muted inline-flex items-center gap-1.5">
            <ShieldAlert className="size-3.5" />
            Mọi khoản giảm giá được ghi nhận người bán ({user.name}) và hiển thị trong báo cáo ca.
          </p>
        </div>
      </Modal>
      <ReasonModal
        open={askOverride}
        onClose={() => setAskOverride(false)}
        title="Duyệt giảm giá vượt hạn mức"
        description={`Giảm ${money(amount)} (vượt hạn mức ${money(limit)}). Thao tác được ghi nhật ký.`}
        reasons={['Khách sỉ / khách thân thiết lâu năm', 'Xử lý khiếu nại', 'Hàng cận hạn cần bán nhanh', 'Chương trình đặc biệt của cửa hàng']}
        confirmLabel="Duyệt & áp dụng"
        onConfirm={(r) => apply(r)}
      />
    </>
  )
}
