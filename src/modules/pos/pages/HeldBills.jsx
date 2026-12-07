import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Clock, PauseCircle, Play, Trash2, UserRound } from 'lucide-react'
import { Badge, Button, ConfirmDialog, EmptyState, LotChip, Money, ProductThumb, useToast } from '@/components/ui'
import { number, time, weight } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { customerOf, productOf } from '@/mocks/data'
import { posLotOf } from '../mocks'
import { billTotals, isWeighed } from '../utils'

const minutesAgo = (iso) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))

export default function HeldBills() {
  const { heldBills, setHeldBills, resumeHeld, bill } = usePos()
  const navigate = useNavigate()
  const toast = useToast()
  const [confirm, setConfirm] = useState(null) // { type: 'resume'|'delete', id }

  const doResume = (id) => {
    resumeHeld(id)
    toast(bill.lines.length ? 'Đã mở hóa đơn treo; hóa đơn đang dở được tự giữ lại' : 'Đã mở lại hóa đơn treo')
    navigate('/pos')
  }

  const askResume = (id) => (bill.lines.length ? setConfirm({ type: 'resume', id }) : doResume(id))

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto p-6">
        <div className="flex items-end justify-between mb-5">
          <div>
            <h1 className="text-2xl font-bold">Hóa đơn treo</h1>
            <p className="text-sm text-ink-muted mt-1">Hóa đơn tạm giữ trong ca (F4 ở màn bán hàng). Cần xử lý hết trước khi đóng ca.</p>
          </div>
          <Badge tone={heldBills.length ? 'warning' : 'fresh'}>{heldBills.length} hóa đơn</Badge>
        </div>

        {heldBills.length === 0 ? (
          <div className="bg-surface border border-line rounded-xl">
            <EmptyState icon={PauseCircle} title="Không có hóa đơn treo" description="Nhấn F4 hoặc “Giữ hóa đơn” khi khách cần chờ hoặc lấy thêm hàng." action={<Button size="pos" onClick={() => navigate('/pos')}>Về màn bán hàng</Button>} />
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {heldBills.map((h) => {
              const { lines, total, discountAmount } = billTotals({ lines: h.lines, discount: h.discount })
              const c = h.customerId ? customerOf(h.customerId) : null
              const mins = minutesAgo(h.createdAt)
              return (
                <div key={h.id} className="bg-surface border border-line rounded-xl flex flex-col">
                  <div className="flex items-start justify-between gap-3 px-4 pt-4">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{h.label}</p>
                      <p className="text-xs text-ink-muted mt-0.5 flex items-center gap-2">
                        <span className="num">{h.id}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="size-3" />
                          {time(h.createdAt)}
                        </span>
                        {c && (
                          <span className="inline-flex items-center gap-1">
                            <UserRound className="size-3" />
                            {c.name}
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge tone={mins > 30 ? 'danger' : 'warning'}>{mins > 30 ? `Treo ${mins > 600 ? 'lâu' : `${mins} phút`}` : 'Đang chờ'}</Badge>
                  </div>
                  <ul className="px-4 py-3 space-y-2 flex-1">
                    {lines.map((l) => {
                      const p = productOf(l.productId)
                      return (
                        <li key={l.key} className="flex items-center gap-2.5 text-sm">
                          <ProductThumb product={p} size="sm" />
                          <div className="flex-1 min-w-0">
                            <p className="truncate">{p?.name}</p>
                            {l.lotId && <LotChip lot={posLotOf(l.lotId)} />}
                          </div>
                          <span className="num text-ink-muted">{isWeighed(p) ? weight(l.weight) : `× ${l.qty}`}</span>
                          <Money value={l.amount} className="w-24 text-right" />
                        </li>
                      )
                    })}
                  </ul>
                  <div className="flex items-center justify-between px-4 py-3 border-t border-line bg-surface-muted rounded-b-xl gap-2">
                    <div>
                      <p className="text-xs text-ink-muted">Tạm tính{discountAmount ? ` (đã giảm ${number(discountAmount)} ₫)` : ''}</p>
                      <p className="num text-2xl font-bold">
                        <Money value={total} />
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="danger" size="pos" icon={Trash2} onClick={() => setConfirm({ type: 'delete', id: h.id })} aria-label="Xóa hóa đơn treo" />
                      <Button size="pos" icon={Play} onClick={() => askResume(h.id)}>
                        Tiếp tục
                      </Button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirm?.type === 'resume'}
        onClose={() => setConfirm(null)}
        title="Mở lại hóa đơn treo?"
        description={`Màn bán hàng đang có hóa đơn dở (${bill.lines.length} dòng). Hóa đơn đó sẽ được tự động giữ lại để không mất dữ liệu.`}
        confirmLabel="Giữ hóa đơn dở & mở"
        onConfirm={() => {
          const id = confirm.id
          setConfirm(null)
          doResume(id)
        }}
      />
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        onClose={() => setConfirm(null)}
        title="Xóa hóa đơn treo?"
        description="Hàng trong hóa đơn sẽ được trả lại tồn bán. Hóa đơn treo chưa thanh toán nên không ảnh hưởng tiền trong két."
        confirmLabel="Xóa hóa đơn treo"
        danger
        onConfirm={() => {
          setHeldBills((hs) => hs.filter((h) => h.id !== confirm.id))
          setConfirm(null)
          toast('Đã xóa hóa đơn treo')
        }}
      />
    </div>
  )
}
