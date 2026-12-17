import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, CheckCheck, ClipboardCheck, FileText, MapPin, Phone, Send, Tag, Truck } from 'lucide-react'
import { Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, KeyValue, Money, PageHeader, ProductThumb, ReasonModal, Table, Tabs, Textarea, Timeline, useToast } from '@/components/ui'
import { lineAmount, optionOf, orderTotal, productOf, staffOf, unitPrice } from '@/mocks/data'
import { dateTime } from '@/lib/format'
import { useSession } from '@/lib/session'
import { cancelOrderApi, completePickupApi, confirmOrderApi, fetchInvoiceApi, fetchOrderDetailApi, issueInvoiceApi, nowIso, updateOrder, useOrder } from '../store'
import { FULFILLMENT, PAY_METHODS, activeLines, codAmount, comboParts, orderCustomer, paidAmount, pickSources, shortDate } from '../mocks'
import { ChannelTag, OrderBadges, PrintModal, SlotTag } from '../components/OrderBits'

export default function OrderDetailPage() {
  const { id } = useParams()
  const order = useOrder(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { can, user } = useSession()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [print, setPrint] = useState(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [invoice, setInvoice] = useState(null)

  useEffect(() => {
    if (id) fetchOrderDetailApi(id).catch(() => {})
  }, [id])

  // Hóa đơn chỉ dành cho Staff: các vai trò khác không gọi API hóa đơn
  useEffect(() => {
    if (!id || user?.role !== 'staff') return
    let alive = true
    fetchInvoiceApi(id)
      .then((inv) => {
        if (alive) setInvoice(inv)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [id, user?.role])

  if (!order)
    return (
      <Card>
        <EmptyState title={`Không tìm thấy đơn ${id}`} description="Đơn có thể đã bị xóa hoặc mã không đúng." action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>Về danh sách đơn</Button>} />
      </Card>
    )

  const cust = orderCustomer(order)
  const total = orderTotal(order)
  const paid = paidAmount(order)
  const balance = total - paid
  const closed = ['completed', 'cancelled', 'failed', 'returned'].includes(order.status)
  const isStaff = user.role === 'staff'
  const isManager = user.role === 'owner'
  const canFulfill = isStaff && order.status === 'preparing'
  const canCompletePickup = isStaff && order.fulfillment === 'pickup' && order.status === 'ready'
  // BE trả shipperName sẵn theo StaffId số; chỉ tra staffOf khi chạy dữ liệu mẫu (shipperId 'u6'…)
  const shipper = order.shipperName ?? staffOf(order.shipperId)?.name

  const confirm = async () => {
    setBusy(true)
    try {
      await confirmOrderApi(order.id)
      toast(`Đã xác nhận và bắt đầu chuẩn bị ${order.id}`)
    } catch (err) {
      toast(err?.message || 'Không xác nhận được đơn', 'danger')
    } finally {
      setBusy(false)
    }
  }
  const completePickup = async () => {
    setBusy(true)
    try {
      await completePickupApi(order.id, Math.max(0, balance))
      toast(`Đã xác nhận khách nhận đơn ${order.id}`)
      navigate('/app/orders', { replace: true })
    } catch (err) {
      toast(err?.message || 'Không thể hoàn tất đơn nhận tại tiệm', 'danger')
    } finally {
      setBusy(false)
    }
  }
  const cancel = async ({ reason, note: n }) => {
    setBusy(true)
    try {
      await cancelOrderApi(order.id, { reason, note: n || null })
      setCancelOpen(false)
      toast(`Đã hủy đơn ${order.id}${paid > 0 ? ' — tạo yêu cầu hoàn tiền' : ''}`, 'danger')
    } catch (err) {
      toast(err?.message || 'Không hủy được đơn', 'danger')
    } finally {
      setBusy(false)
    }
  }
  const printInvoice = async () => {
    setBusy(true)
    try {
      // Chưa xuất thì Backend cấp số; đã xuất thì trả về hóa đơn cũ. Sau đó mở trang in (trang in tự ghi lượt in)
      const issued = invoice ?? (await issueInvoiceApi(order.id))
      setInvoice(issued)
      setPrint(null)
      navigate(`/app/orders/${order.id}/invoice`)
    } catch (err) {
      toast(err?.message || 'Không xuất được hóa đơn', 'danger')
    } finally {
      setBusy(false)
    }
  }
  const addNote = () => {
    if (!note.trim()) return
    updateOrder(order.id, (o) => ({ notes: [...(o.notes ?? []), { at: nowIso(), by: user.name, text: note.trim() }] }))
    setNote('')
    toast('Đã thêm ghi chú nội bộ')
  }

  const lineRows = activeLines(order).map((l, i) => ({ ...l, _i: i }))
  const cols = [
    {
      key: 'product',
      header: 'Sản phẩm',
      render: (l) => {
        const p = productOf(l.productId)
        const opt = optionOf(p, l.optionId)
        return (
          <div className="flex items-center gap-3">
            <ProductThumb product={p} size="sm" />
            <div className="min-w-0">
              <p className="font-medium">{p?.name ?? l.productId}</p>
              {(opt || l.prep || l.deal) && (
                <p className="text-[11px] text-ink-muted mt-0.5 flex flex-wrap items-center gap-1.5">
                  {[opt?.label, l.prep].filter(Boolean).join(' · ')}
                  {l.deal && (
                    <Badge tone="warning" icon={Tag} className="text-[11px]">
                      Giá tốt −{l.deal.pct}%
                    </Badge>
                  )}
                </p>
              )}
              {p?.type === 'combo' && (
                <div className="text-[11px] text-ink-muted mt-0.5 space-y-0.5">
                  <p>Gồm: {comboParts(p)}</p>
                  {p.extras && <p>Kèm: {p.extras}</p>}
                </div>
              )}
              {l.picks?.length > 0 && (
                <p className="text-[11px] text-ink-subtle mt-0.5">
                  Lấy từ:{' '}
                  {pickSources(l.picks)
                    .map((s) => (s.batchId ? `${s.batchId} (HSD ${shortDate(s.expiry)})` : 'thiếu hàng'))
                    .join(', ')}
                </p>
              )}
            </div>
          </div>
        )
      },
    },
    {
      key: 'price',
      header: 'Đơn giá',
      align: 'right',
      render: (l) =>
        l.deal ? (
          <span className="inline-flex flex-col items-end leading-tight">
            {typeof l.unitPrice !== 'number' && (
              <Money value={unitPrice({ ...l, deal: undefined })} className="text-[11px] text-ink-subtle line-through" />
            )}
            <Money value={unitPrice(l)} className="text-[#B54708]" />
          </span>
        ) : (
          <Money value={unitPrice(l)} muted />
        ),
    },
    { key: 'qty', header: 'SL', align: 'right', render: (l) => <span className="num">{l.qty ?? 1}</span> },
    { key: 'amount', header: 'Thành tiền', align: 'right', render: (l) => <Money value={lineAmount(l)} strong /> },
  ]

  const history = [...(order.history ?? [])].sort((a, b) => new Date(b.at) - new Date(a.at))

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Đơn hàng', to: '/app/orders' }, { label: order.id }]}
        title={<span className="num">{order.id}</span>}
        badge={<OrderBadges order={order} labels showDelivery={isManager} />}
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
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>
              Quay lại
            </Button>
            {isStaff && order.status === 'new' && (
              <Button icon={CheckCheck} onClick={confirm} loading={busy} disabled={busy}>
                Xác nhận & chuẩn bị hàng
              </Button>
            )}
            {canFulfill && (
              <Button icon={ClipboardCheck} onClick={() => navigate(`/app/orders/${order.id}/fulfill`)}>
                Soạn hàng
              </Button>
            )}
            {canCompletePickup && (
              <Button icon={CheckCheck} onClick={completePickup} loading={busy} disabled={busy}>
                Khách đã nhận hàng
              </Button>
            )}
            {isStaff && order.status === 'new' && (
              <Button icon={ClipboardCheck} variant="secondary" disabled title="Xác nhận đơn trước khi soạn hàng">
                Soạn hàng
              </Button>
            )}
            {/* Hóa đơn: chỉ Staff, chỉ xuất sau khi hàng đã soạn xong; đơn chưa soạn xong thì khóa kèm lý do */}
            {isStaff && ['ready', 'delivering', 'completed'].includes(order.status) && (
              <Button variant="secondary" icon={FileText} onClick={() => setPrint('invoice')}>
                {invoice ? 'In lại hóa đơn' : 'In hóa đơn'}
              </Button>
            )}
            {isStaff && ['pay_pending', 'new', 'preparing'].includes(order.status) && (
              <Button variant="secondary" icon={FileText} disabled title="Đơn chưa soạn xong — chưa xuất được hóa đơn">
                In hóa đơn
              </Button>
            )}
            {!closed && can('order.cancel') && (
              <Button variant="danger" icon={Ban} onClick={() => setCancelOpen(true)}>
                Hủy
              </Button>
            )}
          </>
        }
      />

      {order.status === 'failed' && (
        <Alert tone="danger" title="Giao thất bại" className="mb-4" action={isManager && <Button size="sm" variant="secondary" onClick={() => navigate('/app/dispatch')}>Giao lại</Button>}>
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
            <div className="px-5 pt-4 pb-3">
              <h3 className="text-base font-semibold">Sản phẩm</h3>
              <p className="text-xs text-ink-muted">Giá cố định theo quy cách khách chọn</p>
            </div>
            <Table columns={cols} rows={lineRows} rowKey="_i" />
            <div className="border-t border-line px-5 py-3 flex flex-wrap justify-end gap-x-8 gap-y-1 text-sm">
              <span className="text-ink-muted">
                Phí giao <Money value={order.fee ?? 0} className="ml-1 text-ink" />
              </span>
              <span className="text-ink-muted">
                Tổng đơn <Money value={total} strong className="ml-1 text-ink text-base" />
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
            <CardHeader title="Khách hàng & giao nhận" />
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
                  </span>,
                ],
                order.fulfillment === 'delivery' && isManager && [
                  'Shipper',
                  shipper ? (
                    <span key="s" className="inline-flex items-center gap-1.5">
                      <Truck className="size-3.5 text-ink-subtle" />
                      {shipper}
                    </span>
                  ) : (
                    <Link key="s" to="/app/dispatch" className="text-primary text-sm hover:underline">
                      Chưa phân công — mở điều phối
                    </Link>
                  ),
                ],
                isManager && order.deliveredAt && ['Giao lúc', dateTime(order.deliveredAt)],
              ]}
            />
          </Card>

          <Card>
            <CardHeader title="Thanh toán" subtitle={`Phương thức: ${PAY_METHODS[order.payMethod] ?? '—'}`} />
            <div className="space-y-2.5 text-sm">
              <Row label="Tổng đơn" value={<Money value={total} strong />} />
              <Row label="Đã thanh toán" value={<Money value={paid} />} />
              <div className="border-t border-line pt-2.5">
                {order.status === 'cancelled' ? (
                  <Row label={<span className="font-medium text-ink">Phải hoàn khách</span>} value={<Money value={paid} strong />} />
                ) : balance >= 0 ? (
                  <Row label={<span className="font-medium text-ink">{order.payMethod === 'cod' ? 'Shipper thu COD' : 'Còn phải thu'}</span>} value={<Money value={order.payMethod === 'cod' ? codAmount(order) : balance} strong className="text-lg" />} />
                ) : (
                  <Row label={<span className="font-medium text-ink">Còn phải hoàn khách</span>} value={<Money value={-balance} strong className="text-lg text-fresh" />} />
                )}
              </div>
            </div>
            {isManager && (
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
            )}
          </Card>

          {isStaff && invoice && (
            <Card>
              <CardHeader title="Hóa đơn" subtitle={invoice.status === 'voided' ? 'Đã vô hiệu vì đơn bị hủy' : 'In lại không cấp số mới'} />
              <KeyValue
                items={[
                  ['Số hóa đơn', <span key="code" className="num">{invoice.code}</span>],
                  ['Ngày xuất', dateTime(invoice.issuedAt)],
                  ['Người xuất', invoice.issuedBy],
                  invoice.status === 'issued' && ['Số lần in', <span key="prints" className="num">{invoice.printCount}</span>],
                  invoice.status === 'issued' && invoice.lastPrintedAt && ['In lần cuối', dateTime(invoice.lastPrintedAt)],
                  invoice.status === 'voided' && ['Vô hiệu lúc', dateTime(invoice.voidedAt)],
                ]}
              />
            </Card>
          )}
        </div>
      </div>

      <ReasonModal
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        onConfirm={cancel}
        danger
        title={`Hủy đơn ${order.id}`}
        description={`Hàng trong đơn sẽ được cộng lại vào tồn kho.${paid > 0 ? ` Khoản đã thu ${paid.toLocaleString('vi-VN')} ₫ sẽ chuyển sang hoàn tiền.` : ''}`}
        reasons={['Khách yêu cầu hủy', 'Khách đổi lịch', 'Hết hàng / không đủ hàng', 'Ngoài vùng giao', 'Không liên lạc được khách']}
        confirmLabel="Hủy đơn"
      />
      <PrintModal open={!!print} onClose={() => setPrint(null)} order={order} invoice={invoice} busy={busy} onPrint={printInvoice} />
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
