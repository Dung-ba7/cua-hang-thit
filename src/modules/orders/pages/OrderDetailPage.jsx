import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, CheckCheck, FileText, MapPin, Phone, Printer, QrCode, Scale, Send, Tag, Truck } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, KeyValue, LotChip, Money, PageHeader, ProductThumb, ReasonModal, Table, Tabs, Textarea, Timeline, Weight, WeightDiff, useToast } from '@/components/ui'
import { productOf, staffOf } from '@/mocks/data'
import { dateTime, time } from '@/lib/format'
import { useSession } from '@/lib/session'
import { nowIso, updateOrder, useOrder } from '../store'
import { FULFILLMENT, PAY_METHODS, POLICY, codAmount, findLot, finalTotal, isFinal, isKg, linePortions, orderCustomer, paidAmount, provisionalLine, provisionalTotal } from '../mocks'
import { ChannelTag, LabelPreviewModal, OrderBadges, PrintModal, SlotTag, labelsForOrder } from '../components/OrderBits'
import { lineAmount } from '@/mocks/data'

export default function OrderDetailPage() {
  const { id } = useParams()
  const order = useOrder(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [print, setPrint] = useState(null)
  const [note, setNote] = useState('')

  if (!order)
    return (
      <Card>
        <EmptyState title={`Không tìm thấy đơn ${id}`} description="Đơn có thể đã bị xóa hoặc mã không đúng." action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>Về danh sách đơn</Button>} />
      </Card>
    )

  const cust = orderCustomer(order)
  const final = isFinal(order)
  const provisional = provisionalTotal(order)
  const total = final ? finalTotal(order) : provisional
  const paid = paidAmount(order)
  const balance = total - paid
  const closed = ['completed', 'cancelled', 'failed', 'returned'].includes(order.status)
  const canFulfill = ['confirmed', 'preparing', 'awaiting_customer'].includes(order.status)
  const shipper = staffOf(order.shipperId)

  const confirm = () => {
    updateOrder(order.id, { status: 'confirmed' }, { title: 'Xác nhận & giữ tồn', description: 'Đã giữ hàng theo lô FEFO', tone: 'info' }, user.name)
    toast(`Đã xác nhận ${order.id} và giữ tồn`)
  }
  const cancel = ({ reason, note: n }) => {
    updateOrder(
      order.id,
      (o) => ({ status: 'cancelled', delivery: o.fulfillment === 'delivery' ? 'none' : o.delivery, payment: o.deposit > 0 ? 'partial_refund' : o.payment, cancelReason: reason }),
      { title: 'Hủy đơn', description: `${reason}${n ? ` — ${n}` : ''}. Đã nhả tồn đã giữ.`, tone: 'danger' },
      user.name,
    )
    setCancelOpen(false)
    toast(`Đã hủy đơn ${order.id}${order.deposit > 0 ? ' — tạo yêu cầu hoàn tiền tạm thu' : ''}`, 'danger')
  }
  const addNote = () => {
    if (!note.trim()) return
    updateOrder(order.id, (o) => ({ notes: [...(o.notes ?? []), { at: nowIso(), by: user.name, text: note.trim() }] }))
    setNote('')
    toast('Đã thêm ghi chú nội bộ')
  }

  const lineRows = order.lines.map((l, i) => ({ ...l, _i: i }))
  const cols = [
    {
      key: 'product',
      header: 'Sản phẩm',
      render: (l) => {
        const p = productOf(l.productId)
        return (
          <div className="flex items-center gap-3">
            <ProductThumb product={p} size="sm" />
            <div>
              <p className={l.removed ? 'line-through text-ink-subtle font-medium' : 'font-medium'}>{p?.name}</p>
              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                {l.prep && <span className="text-[11px] text-ink-muted">{l.prep}</span>}
                {l.substituteFor && <Badge tone="warning">Thay cho {productOf(l.substituteFor)?.name}</Badge>}
                {l.removed && <Badge tone="neutral">Bỏ dòng{l.note ? ` · ${l.note}` : ''}</Badge>}
              </div>
            </div>
          </div>
        )
      },
    },
    {
      key: 'lots',
      header: 'Lô xuất',
      render: (l) => {
        const portions = linePortions(l)
        if (!portions.length) return <LotChip lot={null} />
        return (
          <div className="space-y-1">
            {portions.map((pt, j) => (
              <div key={j} className="flex items-center gap-2">
                <LotChip lot={findLot(pt.lotId)} to={`/app/trace?q=${pt.lotId}`} />
                {portions.length > 1 && <Weight grams={pt.weight} className="text-xs text-ink-muted" />}
              </div>
            ))}
          </div>
        )
      },
    },
    {
      key: 'qty',
      header: 'Đặt → Thực tế',
      render: (l) => (isKg(l) ? <WeightDiff ordered={l.orderedWeight} actual={l.actualWeight} threshold={POLICY.weightTolerance} /> : <span className="num">x{l.qty ?? 1}</span>),
    },
    { key: 'price', header: 'Đơn giá', align: 'right', render: (l) => <Money value={productOf(l.productId)?.price} muted /> },
    {
      key: 'amount',
      header: 'Thành tiền',
      align: 'right',
      render: (l) => {
        if (l.removed) return <Money value={0} muted />
        const prov = provisionalLine(l)
        const act = lineAmount(l)
        const weighed = !isKg(l) || l.actualWeight != null
        return (
          <div className="leading-tight">
            <Money value={act} strong={weighed} muted={!weighed} />
            {isKg(l) && weighed && act !== prov && (
              <div className="text-[11px] text-ink-subtle num">
                tạm tính <Money value={prov} />
              </div>
            )}
            {!weighed && <div className="text-[11px] text-warning">Chưa cân</div>}
          </div>
        )
      },
    },
  ]

  const history = [...(order.history ?? [])].sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Đơn hàng', to: '/app/orders' }, { label: order.id }]}
        title={<span className="num">{order.id}</span>}
        badge={<OrderBadges order={order} labels />}
        subtitle={
          <span className="inline-flex items-center gap-3 flex-wrap">
            <ChannelTag channel={order.channel} />
            <span>Tạo lúc {dateTime(order.createdAt)}</span>
            <span>{FULFILLMENT[order.fulfillment]}</span>
            {order.slot && <SlotTag slot={order.slot} />}
          </span>
        }
        actions={
          <>
            {order.status === 'new' && (
              <Button icon={CheckCheck} onClick={confirm}>
                Xác nhận & giữ tồn
              </Button>
            )}
            {canFulfill && (
              <Button icon={Scale} variant={order.status === 'new' ? 'secondary' : 'primary'} onClick={() => navigate(`/app/orders/${order.id}/fulfill`)}>
                Soạn hàng
              </Button>
            )}
            {order.status === 'new' && (
              <Button icon={Scale} variant="secondary" disabled title="Xác nhận & giữ tồn trước khi soạn hàng">
                Soạn hàng
              </Button>
            )}
            <Button variant="secondary" icon={FileText} onClick={() => setPrint('invoice')}>
              In hóa đơn
            </Button>
            <Button variant="secondary" icon={Printer} onClick={() => setPrint('picklist')}>
              Phiếu soạn
            </Button>
            <Button variant="secondary" icon={QrCode} onClick={() => setPrint('labels')}>
              In tem
            </Button>
            {!closed && (
              <Button variant="danger" icon={Ban} disabled={!can('invoice.cancel')} title={!can('invoice.cancel') ? 'Cần quyền Hủy hóa đơn (chỉ Chủ tiệm)' : undefined} onClick={() => setCancelOpen(true)}>
                Hủy
              </Button>
            )}
          </>
        }
      />

      {order.status === 'awaiting_customer' && (
        <Alert tone="warning" title="Đang chờ khách xác nhận chênh lệch" className="mb-4" action={<Button size="sm" variant="secondary" onClick={() => navigate('/app/weight-confirmations')}>Mở hàng chờ</Button>}>
          {order.confirmation?.message ?? 'Chênh lệch vượt ngưỡng chính sách'} · gửi qua {order.confirmation?.channel ?? 'SMS'} lúc {time(order.confirmation?.sentAt)}
        </Alert>
      )}
      {order.status === 'failed' && (
        <Alert tone="danger" title="Giao thất bại" className="mb-4" action={<Button size="sm" variant="secondary" onClick={() => navigate('/app/dispatch')}>Giao lại</Button>}>
          {order.failReason}
        </Alert>
      )}
      {order.status === 'cancelled' && order.cancelReason && (
        <Alert tone="info" title="Đơn đã hủy" className="mb-4">
          Lý do: {order.cancelReason}
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card padded={false}>
            <div className="flex items-center justify-between px-5 pt-4 pb-3">
              <div>
                <h3 className="text-base font-semibold">Sản phẩm</h3>
                <p className="text-xs text-ink-muted">Một dòng có thể xuất từ nhiều lô — chênh lệch vượt ±{POLICY.weightTolerance}% tô cam</p>
              </div>
              {canFulfill && (
                <Button size="sm" variant="secondary" icon={Scale} onClick={() => navigate(`/app/orders/${order.id}/fulfill`)}>
                  Cân & chọn lô
                </Button>
              )}
            </div>
            <Table columns={cols} rows={lineRows} rowKey="_i" />
            <div className="border-t border-line px-5 py-3 flex flex-wrap justify-end gap-x-8 gap-y-1 text-sm">
              <span className="text-ink-muted">
                Phí giao <Money value={order.fee ?? 0} className="ml-1 text-ink" />
              </span>
              <span className="text-ink-muted">
                Tạm tính <Money value={provisional} className="ml-1 text-ink" />
              </span>
              <span className="text-ink-muted">
                {final ? 'Đã chốt' : 'Chưa chốt'} <Money value={final ? finalTotal(order) : null} strong className="ml-1 text-ink text-base" />
              </span>
            </div>
          </Card>

          <Card>
            <Tabs
              tabs={[
                {
                  id: 'history',
                  label: 'Lịch sử trạng thái',
                  count: history.length,
                  content: <Timeline items={history.map((h) => ({ title: h.title, time: dateTime(h.at), description: [h.description, h.by && `bởi ${h.by}`].filter(Boolean).join(' · '), tone: h.tone }))} />,
                },
                {
                  id: 'notes',
                  label: 'Ghi chú nội bộ',
                  count: order.notes?.length ?? 0,
                  content: (
                    <div className="space-y-3">
                      {(order.notes ?? []).length === 0 && <p className="text-sm text-ink-subtle">Chưa có ghi chú nội bộ.</p>}
                      {(order.notes ?? []).map((n, i) => (
                        <div key={i} className="flex gap-3">
                          <Avatar name={n.by} size="sm" />
                          <div className="flex-1 rounded-md bg-surface-muted border border-line px-3 py-2">
                            <p className="text-xs text-ink-muted">
                              <span className="font-medium text-ink">{n.by}</span> · {dateTime(n.at)}
                            </p>
                            <p className="text-sm mt-0.5">{n.text}</p>
                          </div>
                        </div>
                      ))}
                      <div className="flex gap-2 items-end pt-2">
                        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú chỉ nhân viên thấy (không hiện cho khách)…" className="flex-1" />
                        <Button icon={Send} onClick={addNote} disabled={!note.trim()}>
                          Thêm
                        </Button>
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader title="Khách hàng & giao nhận" actions={order.customerId && <Link to={`/app/customers/${order.customerId}`} className="text-xs text-primary hover:underline">Hồ sơ</Link>} />
            <div className="flex items-center gap-3 mb-4">
              <Avatar name={cust.name} />
              <div className="min-w-0">
                <p className="font-medium truncate">{cust.name}</p>
                <p className="num text-xs text-ink-muted inline-flex items-center gap-1">
                  <Phone className="size-3" />
                  {cust.phone}
                </p>
              </div>
            </div>
            {cust.note && <p className="text-xs rounded-md bg-warning-soft text-[#B54708] px-3 py-2 mb-4">Lưu ý: {cust.note}</p>}
            <KeyValue
              items={[
                ['Hình thức', FULFILLMENT[order.fulfillment]],
                ['Khung giờ', order.slot],
                order.fulfillment === 'delivery' && [
                  'Địa chỉ',
                  <span key="a" className="inline-flex items-start gap-1">
                    <MapPin className="size-3.5 mt-0.5 shrink-0 text-ink-subtle" />
                    {order.address}
                    {order.distanceKm != null && <span className="num text-ink-muted whitespace-nowrap"> · {order.distanceKm} km</span>}
                  </span>,
                ],
                order.fulfillment === 'delivery' && [
                  'Shipper',
                  shipper ? (
                    <span key="s" className="inline-flex items-center gap-1.5">
                      <Truck className="size-3.5 text-ink-subtle" />
                      {shipper.name}
                    </span>
                  ) : (
                    <Link key="s" to="/app/dispatch" className="text-primary text-sm hover:underline">
                      Chưa phân công — mở điều phối
                    </Link>
                  ),
                ],
                order.deliveredAt && ['Giao lúc', dateTime(order.deliveredAt)],
              ]}
            />
          </Card>

          <Card>
            <CardHeader title="Thanh toán" subtitle={`Phương thức: ${PAY_METHODS[order.payMethod] ?? '—'}`} />
            <div className="space-y-2.5 text-sm">
              <Row label="Tạm tính (theo đặt)" value={<Money value={provisional} />} />
              <Row label="Số chốt (theo cân)" value={final ? <Money value={finalTotal(order)} strong /> : <span className="text-xs text-warning">Chưa cân đủ</span>} />
              {final && finalTotal(order) !== provisional && (
                <Row label="Chênh lệch sau cân" value={<span className={finalTotal(order) > provisional ? 'text-warning' : 'text-fresh'}><Money value={finalTotal(order) - provisional} /></span>} />
              )}
              <Row label={order.payment === 'deposit' ? 'Đã tạm thu' : 'Đã thanh toán'} value={<Money value={paid} />} />
              <div className="border-t border-line pt-2.5">
                {order.status === 'cancelled' ? (
                  <Row label={<span className="font-medium text-ink">Phải hoàn khách</span>} value={<Money value={paid} strong />} />
                ) : balance >= 0 ? (
                  <Row label={<span className="font-medium text-ink">{order.payMethod === 'cod' ? 'Shipper thu COD' : 'Còn phải thu'}</span>} value={<Money value={order.payMethod === 'cod' ? codAmount(order) : balance} strong className="text-lg" />} />
                ) : (
                  <Row label={<span className="font-medium text-ink">Còn phải hoàn khách</span>} value={<Money value={-balance} strong className="text-lg text-fresh" />} />
                )}
                {!final && <p className="text-[11px] text-ink-subtle mt-1">Số cuối cùng sẽ chốt sau khi cân thực tế.</p>}
              </div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button size="sm" variant="secondary" icon={Tag} onClick={() => navigate('/app/payments')}>
                Giao dịch
              </Button>
              {balance < 0 && (
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/refunds')}>
                  Tạo hoàn tiền
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>

      <ReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancel}
        danger
        title={`Hủy đơn ${order.id}`}
        description={`Tồn đã giữ sẽ được nhả lại.${paid > 0 ? ` Khoản đã thu ${paid.toLocaleString('vi-VN')} ₫ sẽ chuyển sang hoàn tiền.` : ''}`}
        reasons={['Khách yêu cầu hủy', 'Khách đổi lịch', 'Hết hàng / không đủ hàng', 'Ngoài vùng giao', 'Không liên lạc được khách']}
        confirmLabel="Hủy đơn"
      />
      <PrintModal open={print === 'invoice' || print === 'picklist'} onClose={() => setPrint(null)} order={order} type={print} />
      <LabelPreviewModal open={print === 'labels'} onClose={() => setPrint(null)} labels={labelsForOrder(order).filter((l) => l.lotId)} orderId={order.id} />
    </>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-muted">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  )
}
