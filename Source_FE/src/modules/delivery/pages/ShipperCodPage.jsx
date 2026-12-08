import clsx from 'clsx'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { CheckCircle2, Clock, HandCoins, Info } from 'lucide-react'
import { Badge, Button, EmptyState, Money, useToast } from '@/components/ui'
import { dateTime, time } from '@/lib/format'
import { nowIso, ordersStore, useOrders } from '@/modules/orders/store'
import { codAmount, orderCustomer } from '@/modules/orders/mocks'
import { ME, addHandover, codSummary, handoverExpected, handoverReceived, nextHandoverId, shipperOf, useHandovers } from '../mocks'
import { BottomSheet, MobileTopBar, StickyCta } from '../components/MobileBits'

export default function ShipperCodPage() {
  const orders = useOrders()
  const handovers = useHandovers()
  const toast = useToast()
  const me = shipperOf(ME)
  const cod = codSummary(ME, orders, handovers)
  const pendingIds = new Set(handovers.filter((h) => h.status === 'pending').map((h) => h.id))
  const notSubmitted = cod.unsubmittedOrders.filter((o) => !pendingIds.has(o.handoverId))
  const [sheet, setSheet] = useState(false)
  const [sel, setSel] = useState(null)
  const [created, setCreated] = useState(null)
  const selected = sel ?? notSubmitted.map((o) => o.id)
  const selTotal = notSubmitted.filter((o) => selected.includes(o.id)).reduce((s, o) => s + codAmount(o), 0)
  const myHandovers = handovers.filter((h) => h.shipperId === ME)
  const showH = created ? handovers.find((h) => h.id === created) : null

  const createHandover = () => {
    const id = nextHandoverId()
    addHandover({ id, shipperId: ME, createdAt: nowIso(), orderIds: selected, expected: selTotal, received: null, receivedBy: null, status: 'pending' })
    ordersStore.set((list) => list.map((o) => (selected.includes(o.id) ? { ...o, handoverId: id } : o)))
    setCreated(id)
    setSel(null)
    toast(`Đã tạo mã bàn giao ${id}`)
  }

  return (
    <>
      <MobileTopBar title="Ví COD" subtitle={`${me.name} · hôm nay 03/12`} />
      <div className="p-4 space-y-3">
        <div className="rounded-xl bg-ink text-white p-4">
          <p className="text-xs text-white/60">COD đang giữ</p>
          <p className="num text-4xl font-bold mt-1">{cod.held.toLocaleString('vi-VN')} ₫</p>
          <div className="grid grid-cols-3 gap-2 mt-4 text-xs">
            <div>
              <p className="text-white/60">Phải thu</p>
              <Money value={cod.due} className="font-semibold" />
            </div>
            <div>
              <p className="text-white/60">Đã thu</p>
              <Money value={cod.collected} className="font-semibold" />
            </div>
            <div>
              <p className="text-white/60">Đã nộp</p>
              <Money value={cod.submitted} className="font-semibold text-[#6CE9A6]" />
            </div>
          </div>
          {cod.pendingHandover > 0 && (
            <p className="text-xs mt-3 inline-flex items-center gap-1.5 text-white/80">
              <Clock className="size-3.5" /> <Money value={cod.pendingHandover} /> đang chờ cửa hàng xác nhận
            </p>
          )}
        </div>

        <section className="rounded-xl bg-surface border border-line">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between">
            <p className="text-sm font-semibold">Đã thu, chưa nộp</p>
            <span className="num text-xs text-ink-muted">{notSubmitted.length} đơn</span>
          </div>
          {notSubmitted.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Không còn COD chưa nộp" description="Mọi khoản đã thu đều đã tạo biên bản bàn giao." />
          ) : (
            <ul className="divide-y divide-line">
              {notSubmitted.map((o) => (
                <li key={o.id} className="px-4 py-3 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <Link to={`/shipper/orders/${o.id}`} className="num text-sm font-semibold">
                      {o.id}
                    </Link>
                    <p className="text-xs text-ink-muted truncate">
                      {orderCustomer(o).name} · thu lúc {time(o.deliveredAt)}
                    </p>
                  </div>
                  <Money value={codAmount(o)} strong />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-xl bg-surface border border-line">
          <div className="px-4 py-3 border-b border-line">
            <p className="text-sm font-semibold">Lịch sử bàn giao</p>
          </div>
          {myHandovers.length === 0 ? (
            <EmptyState title="Chưa có biên bản bàn giao" />
          ) : (
            <ul className="divide-y divide-line">
              {myHandovers.map((h) => {
                const exp = handoverExpected(h, orders)
                const rec = h.status === 'confirmed' ? handoverReceived(h, orders) : null
                return (
                  <li key={h.id}>
                    <button className="w-full text-left px-4 py-3 flex items-center gap-3" onClick={() => h.status === 'pending' && setCreated(h.id)}>
                      <span className={clsx('size-9 rounded-full inline-flex items-center justify-center shrink-0', h.status === 'pending' ? 'bg-info-soft text-info' : 'bg-fresh-soft text-fresh')}>{h.status === 'pending' ? <Clock className="size-4" /> : <CheckCircle2 className="size-4" />}</span>
                      <div className="flex-1 min-w-0">
                        <p className="num text-sm font-semibold">{h.id}</p>
                        <p className="text-xs text-ink-muted">
                          {h.orderIds.length} đơn · {h.status === 'pending' ? `tạo ${time(h.createdAt)} — chạm để xem mã QR` : `cửa hàng nhận ${dateTime(h.confirmedAt)}`}
                        </p>
                        {h.note && <p className="text-[11px] text-danger">{h.note}</p>}
                      </div>
                      <div className="text-right">
                        <Money value={rec ?? exp} strong />
                        <div>{h.status === 'pending' ? <Badge tone="info">Chờ xác nhận</Badge> : <Badge tone="fresh">Đã nộp</Badge>}</div>
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <p className="text-[11px] text-ink-subtle flex gap-1.5">
          <Info className="size-3.5 shrink-0" /> Tiền COD đang giữ là trách nhiệm của shipper cho tới khi cửa hàng xác nhận đã nhận tiền.
        </p>
      </div>

      <StickyCta>
        <Button size="touch" block icon={HandCoins} onClick={() => setSheet(true)} disabled={notSubmitted.length === 0}>
          Nộp COD về cửa hàng
        </Button>
      </StickyCta>

      <BottomSheet
        open={sheet && !showH}
        onClose={() => setSheet(false)}
        title="Nộp COD về cửa hàng"
        footer={
          <Button size="touch" block onClick={createHandover} disabled={!selected.length}>
            Tạo mã bàn giao · <Money value={selTotal} />
          </Button>
        }
      >
        <p className="text-sm text-ink-muted mb-3">Chọn các đơn nộp lần này. Hệ thống tạo mã bàn giao + QR để nhân viên cửa hàng quét và đếm tiền.</p>
        <ul className="rounded-lg border border-line divide-y divide-line">
          {notSubmitted.map((o) => (
            <li key={o.id}>
              <label className="flex items-center gap-3 px-3 py-3 cursor-pointer">
                <input type="checkbox" className="size-5 accent-primary" checked={selected.includes(o.id)} onChange={() => setSel(selected.includes(o.id) ? selected.filter((x) => x !== o.id) : [...selected, o.id])} />
                <span className="num text-sm flex-1">{o.id}</span>
                <Money value={codAmount(o)} />
              </label>
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between mt-3 rounded-lg bg-surface-muted p-3">
          <span className="text-sm text-ink-muted">Tổng nộp</span>
          <Money value={selTotal} strong className="text-2xl" />
        </div>
      </BottomSheet>

      <BottomSheet
        open={!!showH}
        onClose={() => {
          setCreated(null)
          setSheet(false)
        }}
        title={`Mã bàn giao ${showH?.id ?? ''}`}
        footer={
          <Button
            size="touch"
            variant="secondary"
            block
            onClick={() => {
              setCreated(null)
              setSheet(false)
            }}
          >
            Xong
          </Button>
        }
      >
        {showH && (
          <div className="flex flex-col items-center text-center">
            <div className="p-3 rounded-xl border border-line bg-white">
              <QRCodeSVG value={`FRESHMEAT|${showH.id}|${ME}|${handoverExpected(showH, orders)}`} size={200} level="M" />
            </div>
            <p className="num text-2xl font-bold mt-3 tracking-wider">{showH.id}</p>
            <Money value={handoverExpected(showH, orders)} className="text-xl font-semibold mt-1" />
            <p className="text-xs text-ink-muted mt-1">{showH.orderIds.length} đơn · tạo lúc {time(showH.createdAt)}</p>
            <Badge tone={showH.status === 'pending' ? 'info' : 'fresh'} className="mt-3">
              {showH.status === 'pending' ? 'Chờ cửa hàng xác nhận' : 'Cửa hàng đã nhận'}
            </Badge>
            <p className="text-sm text-ink-muted mt-4">Đưa mã này cho nhân viên cửa hàng, đếm tiền cùng nhân viên và chờ xác nhận trên hệ thống.</p>
          </div>
        )}
      </BottomSheet>
    </>
  )
}
