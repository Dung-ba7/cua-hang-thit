// Tra cứu đơn: mã đơn + SĐT (không cần đăng nhập). Khách đã đăng nhập thấy thêm các đơn gần đây.
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PackageSearch, ChevronRight, User } from 'lucide-react'
import { Button, Card, Field, Input, Notice } from '@/components/ui'
import { StatusBadge } from '@/components/shop'
import { useOrders, lookupOrderApi, ordersOf, orderTotal, useSyncCustomerOrders } from '@/lib/orders'
import { useCustomer } from '@/lib/session'
import { money, dateTime, normalizePhone, isPhone } from '@/lib/format'

export default function TrackOrder() {
  const navigate = useNavigate()
  const orders = useOrders()
  const me = useCustomer()
  useSyncCustomerOrders(me?.phone)
  const [code, setCode] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (!code.trim() || !phone.trim()) return setError('Vui lòng nhập mã đơn và số điện thoại')
    if (!isPhone(phone)) return setError('Số điện thoại gồm 10 số, bắt đầu bằng 0')
    setLoading(true)
    try {
      const o = await lookupOrderApi(code, phone)
      if (!o) return setError('Không tìm thấy đơn khớp mã và số điện thoại')
      navigate(`/don-hang/${o.id}?sdt=${normalizePhone(phone)}`)
    } catch (err) {
      setError(err?.message || 'Không tìm thấy đơn khớp mã và số điện thoại')
    } finally {
      setLoading(false)
    }
  }

  const recent = me ? ordersOf(orders, me.phone).slice(0, 3) : []

  return (
    <div className="mx-auto max-w-xl space-y-5 px-4 py-8 sm:py-12">
      <div className="text-center">
        <div className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-primary-soft text-primary"><PackageSearch className="size-7" /></div>
        <h1 className="text-2xl font-bold sm:text-3xl">Tra cứu đơn hàng</h1>
        <p className="mt-1 text-sm text-ink-muted">Nhập mã đơn và số điện thoại đặt hàng — không cần đăng nhập.</p>
      </div>

      <Card className="p-5">
        <form onSubmit={submit} noValidate className="space-y-4">
          <Field label="Mã đơn hàng" required>
            <Input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError('') }} placeholder="DH-24120315" className="font-mono uppercase" autoComplete="off" />
          </Field>
          <Field label="Số điện thoại đặt hàng" required>
            <Input value={phone} onChange={(e) => { setPhone(e.target.value); setError('') }} placeholder="0912 345 678" inputMode="tel" autoComplete="tel" />
          </Field>
          {error && <Notice tone="danger">{error}</Notice>}
          <Button type="submit" block size="lg" loading={loading}>Tra cứu</Button>
        </form>
        <p className="mt-4 text-center text-xs text-ink-subtle">
          Thử{' '}
          <button type="button" className="font-mono font-semibold text-primary hover:underline" onClick={() => { setCode('DH-24120315'); setPhone('0912 345 678'); setError('') }}>
            DH-24120315 · 0912 345 678
          </button>
        </p>
      </Card>

      {me ? (
        <Card className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-bold">Đơn gần đây của bạn</h2>
            <Link to="/tai-khoan" className="text-sm font-medium text-primary hover:underline">Tất cả đơn</Link>
          </div>
          {recent.length ? (
            <ul className="divide-y divide-line">
              {recent.map((o) => (
                <li key={o.id}>
                  <Link to={`/don-hang/${o.id}`} className="flex items-center gap-3 py-3 hover:text-primary">
                    <div className="min-w-0 flex-1">
                      <p className="num font-semibold">{o.id}</p>
                      <p className="text-xs text-ink-muted">{dateTime(o.createdAt)} · {money(orderTotal(o))}</p>
                    </div>
                    <StatusBadge status={o.status} />
                    <ChevronRight className="size-4 text-ink-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">Bạn chưa có đơn hàng nào.</p>
          )}
        </Card>
      ) : (
        <Notice tone="neutral" icon={User}>
          <Link to="/dang-nhap?next=/tai-khoan" className="font-semibold text-primary hover:underline">Đăng nhập</Link> để xem tất cả đơn đã đặt bằng số điện thoại của bạn.
        </Notice>
      )}
    </div>
  )
}
