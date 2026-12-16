import clsx from 'clsx'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Check, FileText, Tag } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, Checkbox, EmptyState, Field, Money, PageHeader, ProductThumb, Progress, Textarea, useToast } from '@/components/ui'
import { orderTotal, productOf } from '@/mocks/data'
import { formatStock, stockStore } from '@/modules/inventory/store'
import { useSession } from '@/lib/session'
import { completePickupApi, markItemPickedApi, markOrderReadyApi, useOrder, useStore } from '../store'
import { orderCustomer, orderPickLines, paidAmount, pickAmount, pickItems, shortAmount } from '../mocks'
import { OrderBadges, PickSources, SlotTag } from '../components/OrderBits'

/**
 * Danh sách món cần soạn: mỗi dòng đơn một món, combo tách thành từng thành phần. key = "dòng:món".
 * Mỗi món kèm `picks` (lấy từ lần nhập nào) — đã chốt lúc tạo đơn, hoặc gợi ý FEFO với đơn cũ.
 */
const buildChecklist = (order, stockState) =>
  orderPickLines(order, stockState).flatMap((line, i) => pickItems(line).map((it, j) => ({ ...it, key: `${i}:${j}`, line, product: productOf(it.productId), first: j === 0 })))

export default function FulfillPage() {
  const { id } = useParams()
  const order = useOrder(id)
  const navigate = useNavigate()
  const toast = useToast()
  const { role } = useSession()
  const canFulfill = role === 'staff'
  const stockState = useStore(stockStore)
  const [pickedOverrides, setPickedOverrides] = useState({})
  const [packNote, setPackNote] = useState(order?.packingNote ?? order?.packNote ?? '')
  const [busy, setBusy] = useState(false)

  if (!order)
    return (
      <Card>
        <EmptyState title={`Không tìm thấy đơn ${id}`} action={<Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>Về danh sách đơn</Button>} />
      </Card>
    )

  const cust = orderCustomer(order)
  const locked = !canFulfill || ['ready', 'delivering', 'completed', 'cancelled', 'failed', 'returned'].includes(order.status)
  const items = buildChecklist(order, stockState)
  const shortItems = items.filter((it) => shortAmount(it.picks) > 0)
  const hasPickedOverride = (key) => Object.prototype.hasOwnProperty.call(pickedOverrides, key)
  const isItemDone = (it) => {
    if (locked) return true
    if (hasPickedOverride(it.key)) return pickedOverrides[it.key]
    // Một dòng combo chỉ có một cờ IsPicked chung ở backend, không dùng cờ đó để tích sẵn mọi thành phần.
    return it.combo ? false : Boolean(it.line?.picked)
  }
  const doneCount = locked ? items.length : items.filter(isItemDone).length
  const allDone = items.length > 0 && doneCount === items.length
  const total = orderTotal(order)
  const balance = total - paidAmount(order)

  const toggle = async (it, on) => {
    const previous = isItemDone(it)
    const lineItems = it.line?.orderItemId ? items.filter((candidate) => candidate.line?.orderItemId === it.line.orderItemId) : [it]
    const nextOverrides = { ...pickedOverrides }
    lineItems.forEach((candidate) => {
      nextOverrides[candidate.key] = candidate.key === it.key ? on : isItemDone(candidate)
    })
    setPickedOverrides(nextOverrides)

    if (!it.line?.orderItemId) return

    const linePicked = lineItems.every((candidate) => nextOverrides[candidate.key])

    // Combo dùng chung một OrderItem ở backend: chỉ chốt dòng khi staff đã tích đủ từng thành phần.
    if (linePicked === Boolean(it.line.picked)) return

    try {
      await markItemPickedApi(it.line.orderItemId, linePicked)
    } catch (err) {
      setPickedOverrides((current) => ({ ...current, [it.key]: previous }))
      toast(err?.message || 'Không cập nhật được trạng thái soạn', 'danger')
    }
  }

  const markReady = async () => {
    setBusy(true)
    try {
      await markOrderReadyApi(order.id, packNote)
      toast(`${order.id} sẵn sàng ${order.fulfillment === 'delivery' ? 'giao' : 'cho khách nhận'}`)
      navigate('/app/orders', { replace: true })
    } catch (err) {
      toast(err?.message || 'Không thể hoàn tất soạn hàng', 'danger')
    } finally {
      setBusy(false)
    }
  }

  const completePickup = async () => {
    setBusy(true)
    try {
      await completePickupApi(order.id, Math.max(0, balance))
      toast(`Đã hoàn tất nhận tại tiệm cho ${order.id}`)
      navigate('/app/orders', { replace: true })
    } catch (err) {
      toast(err?.message || 'Không thể hoàn tất nhận tại tiệm', 'danger')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader
        breadcrumbs={[{ label: 'Đơn hàng', to: '/app/orders' }, { label: order.id, to: `/app/orders/${order.id}` }, { label: 'Soạn hàng' }]}
        title={`Soạn hàng ${order.id}`}
        badge={<OrderBadges order={order} />}
        subtitle={
          <span className="inline-flex items-center gap-2 flex-wrap">
            {cust.name} · {order.fulfillment === 'delivery' ? 'Giao hàng' : 'Nhận tại tiệm'} <SlotTag slot={order.slot} />
          </span>
        }
        actions={
          <>
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate('/app/orders')}>
              Quay lại
            </Button>
            <Button variant="secondary" icon={FileText} onClick={() => navigate(`/app/orders/${order.id}`)}>
              Chi tiết đơn
            </Button>
          </>
        }
      />

      {!canFulfill && (
        <Alert tone="info" title="Chế độ chỉ xem" className="mb-4">
          Manager chỉ theo dõi tiến độ và điều phối Shipper. Chỉ Staff được xác nhận và chuẩn bị hàng.
        </Alert>
      )}
      {canFulfill && locked && (
        <Alert tone="info" title="Đơn đã soạn xong" className="mb-4">
          Đơn ở trạng thái không thể soạn lại. Xem ở trang chi tiết đơn.
        </Alert>
      )}
      {cust.note && (
        <Alert tone="warning" title="Lưu ý của khách" className="mb-4">
          {cust.note}
        </Alert>
      )}
      {!locked && shortItems.length > 0 && (
        <Alert tone="danger" title="Thiếu hàng" className="mb-4">
          {shortItems.map((it) => `${it.product?.name} (thiếu ${pickAmount(it.product, shortAmount(it.picks))})`).join(', ')} không đủ tồn để soạn. Liên hệ khách để đổi sản phẩm hoặc hủy đơn.
        </Alert>
      )}

      <div className="grid lg:grid-cols-3 gap-5 items-start">
        <div className="lg:col-span-2 space-y-4">
          <Card padded={false}>
            <div className="px-5 pt-4 pb-3">
              <h3 className="text-base font-semibold">Danh sách soạn hàng</h3>
              <p className="text-xs text-ink-muted">Đánh dấu từng món sau khi đã cắt, sơ chế và đóng gói</p>
            </div>
            <ul className="divide-y divide-line border-t border-line">
              {items.map((it) => {
                const combo = it.combo
                const checked = isItemDone(it)
                return (
                  <li key={it.key}>
                    {combo && it.first && (
                      <div className="px-5 pt-3 pb-1 flex items-center gap-2 flex-wrap bg-surface-muted/60">
                        <span className="font-semibold text-sm">{combo.name}</span>
                        <span className="num text-xs text-ink-muted">× {it.line.qty ?? 1} set</span>
                        {combo.extras && <span className="text-xs text-ink-muted">· Kèm: {combo.extras}</span>}
                      </div>
                    )}
                    <div className={clsx('px-5 py-3 flex items-center gap-3', combo && 'pl-9', checked && 'bg-fresh-soft/40')}>
                      <ProductThumb product={it.product} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className={clsx('font-medium', checked && 'text-ink-muted')}>{it.label}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap text-xs text-ink-muted">
                          {combo ? <span>thuộc {combo.name}</span> : <span className="num">× {it.line.qty ?? 1}</span>}
                          <span>·</span>
                          <span className="num">Cần {formatStock(it.product, it.amount)}</span>
                          {it.deal && (
                            <Badge tone="warning" icon={Tag}>
                              Giá tốt −{it.deal.pct}% · lấy hàng cận hạn
                            </Badge>
                          )}
                        </div>
                        <PickSources item={it} />
                      </div>
                      <Checkbox label="Đã soạn" checked={checked} disabled={locked} onChange={(e) => toggle(it, e.target.checked)} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </Card>
          <Card>
            <Field label="Ghi chú đóng gói">
              <Textarea value={packNote} onChange={(e) => setPackNote(e.target.value)} rows={2} placeholder="VD: chia 2 túi, để riêng nội tạng, thêm đá gel…" disabled={locked} />
            </Field>
          </Card>
        </div>

        <div className="space-y-4 lg:sticky lg:top-4">
          <Card>
            <CardHeader title="Tiến độ soạn" subtitle={`Đã soạn ${doneCount}/${items.length} món`} />
            <Progress value={doneCount} max={items.length || 1} tone={allDone ? 'fresh' : 'warning'} />
            <div className="mt-4 space-y-2.5 text-sm">
              <Row label="Tổng đơn" value={<Money value={total} strong />} />
              <Row label="Đã thanh toán" value={<Money value={paidAmount(order)} />} />
              <div className="border-t border-line pt-2.5">
                <Row label={<span className="font-medium text-ink">{order.payMethod === 'cod' ? 'Shipper thu COD' : 'Còn phải thu'}</span>} value={<Money value={Math.max(0, balance)} strong className="text-lg" />} />
              </div>
            </div>
            {canFulfill && (
              <Button block variant="fresh" size="lg" icon={Check} className="mt-4" loading={busy} onClick={markReady} disabled={locked || !allDone || busy} title={!allDone ? 'Đánh dấu "Đã soạn" cho tất cả món' : undefined}>
                Sẵn sàng
              </Button>
            )}
            {canFulfill && order.fulfillment === 'pickup' && order.status === 'ready' && (
              <Button block size="lg" icon={Check} className="mt-3" loading={busy} onClick={completePickup} disabled={busy}>
                Xác nhận khách đã nhận hàng
              </Button>
            )}
          </Card>
        </div>
      </div>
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
