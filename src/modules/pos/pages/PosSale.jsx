import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { BadgePercent, Ban, CreditCard, Minus, PauseCircle, Pencil, Plus, ScanBarcode, Search, ShoppingBasket, Trash2, UserRound, X } from 'lucide-react'
import { Badge, Button, EmptyState, Kbd, LotChip, Money, ProductThumb, ReasonModal, unitLabel, useToast } from '@/components/ui'
import { number, weight } from '@/lib/format'
import { usePos } from '@/lib/pos'
import { useSession } from '@/lib/session'
import { categories, customerOf, productOf, products } from '@/mocks/data'
import NoShiftPanel from '../components/NoShiftPanel'
import WeighModal from '../components/WeighModal'
import PaymentModal from '../components/PaymentModal'
import ReceiptModal from '../components/ReceiptModal'
import CustomerModal from '../components/CustomerModal'
import DiscountModal from '../components/DiscountModal'
import { nonLotStock, packTags, posLotOf } from '../mocks'
import { billTotals, fefoLot, isWeighed, lotAvailable, lotBlockReason, lotsFEFO, newKey, normalizeLine, stockOf, usageByLot } from '../utils'

const CATS = [{ id: 'all', name: 'Tất cả', icon: '🛒' }, ...categories]
const unitWord = (u) => ({ tray: 'khay', pack: 'gói', portion: 'phần' })[u] ?? 'sp'

function stockHint(p, left) {
  if (p.status === 'paused') return { text: 'Tạm ngưng bán', block: true }
  if (p.status === 'out') return { text: 'Hết hàng', block: true }
  if (left <= 0) {
    const ls = lotsFEFO(p.id)
    return { text: ls.length && ls.every((l) => lotBlockReason(l)) ? 'Lô đang khóa / thu hồi / hết hạn' : 'Hết hàng', block: true }
  }
  if (isWeighed(p)) return { text: `Còn ${weight(left)}`, low: left < 2000 }
  return { text: `Còn ${number(left)} ${unitWord(p.unit)}`, low: left < 5 }
}

export default function PosSale() {
  const pos = usePos()
  const { shift, bill, setBill, clearBill, setHeldBills, recordSale, logEvent, nextInvoiceId } = pos
  const { can, user } = useSession()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [scan, setScan] = useState('')
  const [cat, setCat] = useState('all')
  const [weigh, setWeigh] = useState(null) // { product, line? }
  const [modal, setModal] = useState(null) // pay | customer | discount | cancel
  const [receipt, setReceipt] = useState(null)
  const searchRef = useRef(null)
  const scanRef = useRef(null)

  const { lines, subtotal, discountAmount, total } = useMemo(() => billTotals(bill), [bill])
  const usage = useMemo(() => usageByLot(lines), [lines])
  const customer = bill.customerId ? customerOf(bill.customerId) : null

  const shown = products.filter((p) => (cat === 'all' || p.category === cat) && (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase())))

  const setLines = (fn) => setBill((b) => ({ ...b, lines: fn(b.lines.map(normalizeLine)) }))

  const addUnit = (p, lotId, extra = {}) => {
    const key = lotId ?? `nolot-${p.id}`
    const left = stockOf(p.id, usage)
    if (lotId) {
      const lot = posLotOf(lotId)
      if (lotAvailable(lot) - (usage[lotId] ?? 0) <= 0) return toast(`Lô ${lotId} đã hết hàng`, 'danger')
    } else if (left <= 0) return toast(`${p.name} đã hết hàng`, 'danger')
    setLines((ls) => {
      const i = ls.findIndex((l) => l.productId === p.id && (l.lotId ?? `nolot-${p.id}`) === key)
      if (i >= 0) return ls.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l))
      return [...ls, normalizeLine({ key: newKey(), productId: p.id, lotId, qty: 1, price: p.price, source: 'tap', ...extra })]
    })
    toast(`+1 ${p.name}`)
  }

  const pickProduct = (p) => {
    if (isWeighed(p)) return setWeigh({ product: p })
    const lot = nonLotStock[p.id] != null ? null : fefoLot(p.id, usage)
    if (nonLotStock[p.id] == null && !lot) return toast(`${p.name} không còn lô bán được`, 'danger')
    addUnit(p, lot?.id ?? null)
  }

  const onScan = (e) => {
    e.preventDefault()
    const code = scan.trim().toUpperCase()
    if (!code) return
    setScan('')
    const tag = packTags[code]
    if (tag) {
      const p = productOf(tag.productId)
      const lot = posLotOf(tag.lotId)
      const reason = lotBlockReason(lot)
      if (reason) return toast(`Tem ${code}: ${reason} — không được bán`, 'danger')
      if (lines.some((l) => l.packCode === code)) return toast(`Tem ${code} đã có trong hóa đơn`, 'danger')
      setLines((ls) => [...ls, normalizeLine({ key: newKey(), productId: p.id, lotId: lot.id, weight: tag.weight, gross: tag.weight, tare: 'none', price: p.price, source: 'pack', packCode: code })])
      return toast(`Đã thêm gói ${p.name} ${weight(tag.weight)} · lô ${lot.id}`)
    }
    const lot = posLotOf(code)
    if (lot) {
      const p = productOf(lot.productId)
      const reason = lotBlockReason(lot)
      if (reason) return toast(`Lô ${code}: ${reason}`, 'danger')
      if (isWeighed(p)) return setWeigh({ product: p, line: { lotId: lot.id } })
      return addUnit(p, lot.id)
    }
    const bySku = products.find((p) => p.sku === code)
    if (bySku) return pickProduct(bySku)
    toast(`Không nhận diện được mã “${code}”`, 'danger')
  }

  const confirmWeigh = (line) => {
    const p = productOf(line.productId)
    setLines((ls) => (line.key && ls.some((l) => l.key === line.key) ? ls.map((l) => (l.key === line.key ? normalizeLine(line) : l)) : [...ls, normalizeLine({ ...line, key: newKey() })]))
    toast(`${line.key ? 'Đã cập nhật' : 'Đã thêm'} ${p.name} ${weight(line.weight)}`)
    setWeigh(null)
  }

  const hold = () => {
    if (!lines.length) return toast('Hóa đơn đang trống', 'danger')
    const label = customer ? customer.name : `Khách lẻ ${new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`
    setHeldBills((hs) => [{ id: `HOLD-${String(Date.now() % 100000).padStart(5, '0')}`, label, createdAt: new Date().toISOString(), lines, customerId: bill.customerId, discount: bill.discount, by: user.name }, ...hs])
    clearBill()
    toast(`Đã giữ hóa đơn “${label}” — xem ở tab Hóa đơn treo`)
  }

  const openPay = () => {
    if (!lines.length) return toast('Chưa có sản phẩm trong hóa đơn', 'danger')
    setModal('pay')
  }

  const onPaid = ({ payments, tendered, change }) => {
    const sale = {
      id: nextInvoiceId,
      at: new Date().toISOString(),
      lines,
      subtotal,
      discountAmount,
      discount: bill.discount,
      total,
      payments,
      tendered,
      change,
      customerId: bill.customerId,
      by: user.name,
      counter: shift.counter,
      shiftId: shift.id,
      shiftNumber: shift.number,
    }
    recordSale(sale)
    clearBill()
    setModal(null)
    setReceipt(sale)
    toast(`Đã thanh toán ${sale.id}`)
  }

  const cancelBill = ({ reason, note }) => {
    logEvent({ type: 'cancel', amount: total, reason, note, by: user.name, invoiceId: nextInvoiceId })
    clearBill()
    setModal(null)
    toast('Đã hủy hóa đơn và ghi nhật ký')
  }

  // Phím tắt: F2 tìm, F4 giữ, F9 thanh toán, Esc xóa ô tìm
  const keysRef = useRef()
  useEffect(() => {
    keysRef.current = { hold, openPay, busy: !!(modal || weigh || receipt) }
  })
  useEffect(() => {
    const h = (e) => {
      const k = keysRef.current
      if (!k) return
      if (e.key === 'F2') {
        e.preventDefault()
        if (!k.busy) searchRef.current?.focus()
      } else if (e.key === 'F4') {
        e.preventDefault()
        if (!k.busy) k.hold()
      } else if (e.key === 'F9') {
        e.preventDefault()
        if (!k.busy) k.openPay()
      } else if (e.key === 'Escape' && !k.busy) {
        setQ('')
        document.activeElement?.blur?.()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [])

  if (!shift) return <NoShiftPanel />

  const canCancel = can('invoice.cancel')

  return (
    <div className="h-full flex min-h-0">
      {/* Trái: sản phẩm */}
      <section className="w-[60%] flex flex-col min-h-0 border-r border-line">
        <div className="p-3 grid grid-cols-2 gap-3 bg-surface border-b border-line">
          <div className="relative">
            <Search className="size-5 text-ink-subtle absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm sản phẩm, SKU…"
              className="w-full h-14 rounded-lg border border-line bg-surface pl-11 pr-14 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2">{q ? <button onClick={() => setQ('')} aria-label="Xóa tìm kiếm" className="size-8 inline-flex items-center justify-center text-ink-muted"><X className="size-4" /></button> : <Kbd>F2</Kbd>}</span>
          </div>
          <form onSubmit={onScan} className="relative">
            <ScanBarcode className="size-5 text-primary absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={scanRef}
              value={scan}
              onChange={(e) => setScan(e.target.value)}
              placeholder="Quét mã / tem gói cân sẵn (VD: PK-1203-0142)"
              className="num w-full h-14 rounded-lg border-2 border-dashed border-primary/40 bg-primary-soft/40 pl-11 pr-3 text-sm outline-none focus:border-primary focus:bg-surface"
            />
          </form>
        </div>
        <div className="flex gap-2 px-3 py-2.5 overflow-x-auto scrollbar-thin bg-surface border-b border-line">
          {CATS.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={clsx('h-12 shrink-0 px-4 rounded-full border text-sm font-medium inline-flex items-center gap-2', cat === c.id ? 'bg-ink text-white border-ink' : 'border-line bg-surface hover:bg-surface-muted')}
            >
              <span className="text-lg">{c.icon}</span>
              {c.name}
            </button>
          ))}
        </div>
        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin p-3">
          {shown.length === 0 ? (
            <EmptyState icon={Search} title="Không tìm thấy sản phẩm" description="Thử từ khóa khác hoặc quét mã tem." />
          ) : (
            <div className="grid grid-cols-3 xl:grid-cols-4 gap-3">
              {shown.map((p) => {
                const hint = stockHint(p, stockOf(p.id, usage))
                const nearExp = posLotOf(fefoLot(p.id, usage)?.id)?.status === 'near_expiry'
                return (
                  <button
                    key={p.id}
                    disabled={hint.block}
                    onClick={() => pickProduct(p)}
                    className={clsx(
                      'relative text-left rounded-xl border p-3 min-h-36 flex flex-col transition-all',
                      hint.block ? 'bg-canvas border-line opacity-60 cursor-not-allowed' : 'bg-surface border-line hover:border-primary hover:shadow-pop active:scale-[0.98]',
                    )}
                  >
                    <div className="flex items-start justify-between">
                      <span className="text-4xl leading-none">{p.image}</span>
                      {isWeighed(p) ? <Badge tone="info" dot={false}>Cân</Badge> : <Badge dot={false}>{unitWord(p.unit)}</Badge>}
                    </div>
                    <p className="font-semibold mt-2 leading-snug line-clamp-2">{p.name}</p>
                    <p className="mt-auto pt-1">
                      <span className="num font-bold text-primary">{number(p.price)} ₫</span>
                      <span className="text-xs text-ink-muted">{unitLabel(p.unit)}</span>
                    </p>
                    <p className={clsx('text-xs mt-0.5', hint.block ? 'text-danger font-medium' : hint.low ? 'text-warning font-medium' : 'text-ink-muted')}>
                      {hint.text}
                      {!hint.block && nearExp && <span className="text-warning"> · lô gần hạn</span>}
                    </p>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </section>

      {/* Phải: hóa đơn */}
      <section className="w-[40%] flex flex-col min-h-0 bg-surface">
        <div className="px-4 py-3 border-b border-line flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-xs text-ink-muted">Hóa đơn{bill.resumedFrom ? ` · tiếp tục từ ${bill.resumedFrom}` : ''}</p>
            <p className="num font-semibold">{nextInvoiceId}</p>
          </div>
          <button
            onClick={() => setModal('customer')}
            className={clsx('h-14 min-w-0 max-w-[60%] px-3 rounded-lg border inline-flex items-center gap-2 text-sm', customer ? 'border-fresh/40 bg-fresh-soft' : 'border-dashed border-line hover:bg-surface-muted text-ink-muted')}
          >
            <UserRound className="size-5 shrink-0" />
            {customer ? (
              <span className="text-left min-w-0">
                <span className="block font-medium text-ink truncate">{customer.name}</span>
                <span className="block num text-xs text-ink-muted">{customer.phone}</span>
              </span>
            ) : (
              'Gắn khách (SĐT)'
            )}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto scrollbar-thin">
          {lines.length === 0 ? (
            <EmptyState icon={ShoppingBasket} title="Chưa có sản phẩm" description="Chạm sản phẩm bên trái để cân, hoặc quét tem gói cân sẵn." className="h-full" />
          ) : (
            <ul className="divide-y divide-line">
              {lines.map((l, i) => {
                const p = productOf(l.productId)
                const lot = l.lotId ? posLotOf(l.lotId) : null
                return (
                  <li key={l.key} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="num text-xs text-ink-subtle w-4">{i + 1}</span>
                    <ProductThumb product={p} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium truncate">{p.name}</p>
                      <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                        {lot ? <LotChip lot={lot} /> : <span className="text-[11px] text-ink-subtle">Không quản lý lô</span>}
                        {l.source === 'pack' && <Badge tone="info" dot={false}>Tem {l.packCode}</Badge>}
                        {l.source === 'manual' && <Badge tone="warning" dot={false}>Cân tay</Badge>}
                      </div>
                      <p className="num text-xs text-ink-muted mt-0.5">
                        {isWeighed(p) ? `${weight(l.weight)} × ${number(l.price)} ₫/kg` : `${number(l.price)} ₫${unitLabel(p.unit)}`}
                      </p>
                    </div>
                    {!isWeighed(p) && (
                      <div className="flex items-center rounded-lg border border-line">
                        <button className="size-12 inline-flex items-center justify-center text-ink-muted hover:bg-canvas disabled:opacity-40" disabled={l.qty <= 1} onClick={() => setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, qty: x.qty - 1 } : x)))} aria-label="Giảm">
                          <Minus className="size-4" />
                        </button>
                        <span className="num w-7 text-center font-semibold">{l.qty}</span>
                        <button className="size-12 inline-flex items-center justify-center text-ink-muted hover:bg-canvas" onClick={() => addUnit(p, l.lotId)} aria-label="Tăng">
                          <Plus className="size-4" />
                        </button>
                      </div>
                    )}
                    <Money value={l.amount} strong className="w-24 text-right" />
                    <div className="flex">
                      {isWeighed(p) && l.source !== 'pack' && (
                        <button className="size-14 inline-flex items-center justify-center rounded-md text-ink-muted hover:bg-canvas" onClick={() => setWeigh({ product: p, line: l })} aria-label="Sửa dòng" title="Cân lại / đổi lô">
                          <Pencil className="size-4" />
                        </button>
                      )}
                      <button className="size-14 inline-flex items-center justify-center rounded-md text-danger hover:bg-danger-soft" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Xóa dòng" title="Hủy món">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>

        <div className="border-t border-line p-4 space-y-3 bg-surface-muted">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-ink-muted">Tạm tính ({lines.length} dòng)</span>
              <Money value={subtotal} />
            </div>
            <div className="flex justify-between items-center">
              <button onClick={() => (lines.length ? setModal('discount') : toast('Chưa có sản phẩm để giảm giá', 'danger'))} className="inline-flex items-center gap-1.5 text-primary font-medium h-8">
                <BadgePercent className="size-4" />
                {bill.discount ? `Giảm giá${bill.discount.type === 'pct' ? ` ${bill.discount.value}%` : ''} · ${bill.discount.reason}` : 'Thêm giảm giá'}
                {bill.discount?.override && <Badge tone="warning" dot={false}>Vượt mức</Badge>}
              </button>
              <span className="num text-fresh">{discountAmount ? `−${number(discountAmount)} ₫` : '—'}</span>
            </div>
          </div>
          <div className="flex items-end justify-between border-t border-line pt-3">
            <span className="text-sm font-medium text-ink-muted">Khách cần trả</span>
            <span className="num text-4xl xl:text-5xl font-bold text-ink">
              {number(total)}
              <span className="text-2xl ml-1">₫</span>
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="pos" icon={PauseCircle} onClick={hold} disabled={!lines.length}>
              Giữ hóa đơn <Kbd>F4</Kbd>
            </Button>
            <Button
              variant="danger"
              size="pos"
              icon={Ban}
              disabled={!lines.length || !canCancel}
              title={!canCancel ? 'Cần quyền “Hủy hóa đơn” (chỉ Chủ tiệm). Có thể xóa từng dòng hoặc giữ hóa đơn.' : undefined}
              onClick={() => setModal('cancel')}
            >
              Hủy hóa đơn
            </Button>
          </div>
          <Button size="xl" block icon={CreditCard} onClick={openPay} disabled={!lines.length} className="!h-[72px] text-xl">
            Thanh toán <Kbd>F9</Kbd>
          </Button>
        </div>
      </section>

      {weigh && <WeighModal product={weigh.product} line={weigh.line} usage={usageByLot(lines, weigh.line?.key)} onClose={() => setWeigh(null)} onConfirm={confirmWeigh} />}
      {modal === 'pay' && <PaymentModal total={total} billId={nextInvoiceId} onClose={() => setModal(null)} onPaid={onPaid} />}
      {modal === 'customer' && (
        <CustomerModal
          currentId={bill.customerId}
          onClose={() => setModal(null)}
          onPick={(id) => {
            setBill((b) => ({ ...b, customerId: id }))
            setModal(null)
            toast(id ? `Đã gắn khách ${customerOf(id).name}` : 'Đã bỏ gắn khách')
          }}
        />
      )}
      {modal === 'discount' && (
        <DiscountModal
          subtotal={subtotal}
          current={bill.discount}
          onClose={() => setModal(null)}
          onApply={(d) => {
            setBill((b) => ({ ...b, discount: d }))
            setModal(null)
            toast(d ? `Đã áp dụng giảm ${number(d.amount)} ₫` : 'Đã bỏ giảm giá')
          }}
        />
      )}
      <ReasonModal
        open={modal === 'cancel'}
        onClose={() => setModal(null)}
        title="Hủy hóa đơn"
        description={`Hủy toàn bộ hóa đơn ${nextInvoiceId} (${number(total)} ₫). Thao tác được ghi vào báo cáo ca.`}
        reasons={['Khách không mua nữa', 'Nhập sai sản phẩm', 'Khách đổi ý sau khi cân', 'Lỗi thanh toán']}
        confirmLabel="Hủy hóa đơn"
        danger
        onConfirm={cancelBill}
      />
      {receipt && <ReceiptModal sale={receipt} onClose={() => setReceipt(null)} />}
    </div>
  )
}
