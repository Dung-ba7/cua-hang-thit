import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, FileText, Printer } from 'lucide-react'
import { Button, Card, EmptyState } from '@/components/ui'
import Forbidden from '@/components/Forbidden'
import { useSession } from '@/lib/session'
import { logInvoicePrintApi, useOrder } from '../store'
import { InvoiceSheet } from '../components/InvoiceSheet'

/**
 * Trang in hóa đơn — chỉ Staff, vào từ màn chi tiết đơn.
 * Mở trang hoặc bấm in lại đều ghi một lượt trước khi hiện hộp thoại in.
 * Khi in chỉ có nội dung hóa đơn: sidebar, topbar và thanh nút được ẩn bằng các class `print:hidden`.
 */
export default function InvoicePrintPage() {
  const { id } = useParams()
  return <InvoicePrint key={id} id={id} />
}

function InvoicePrint({ id }) {
  const navigate = useNavigate()
  const { role, store } = useSession()
  const order = useOrder(id)
  const orderReady = Boolean(order)
  const [invoice, setInvoice] = useState(null)
  const [error, setError] = useState(null)
  const [printing, setPrinting] = useState(false)
  const isStaff = role === 'staff'
  const initialPrintStarted = useRef(false)
  const inFlight = useRef(false)
  const active = useRef(false)

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  const requestPrint = useCallback(async () => {
    if (!id || !isStaff || !orderReady || inFlight.current) return
    inFlight.current = true
    setPrinting(true)
    setError(null)
    try {
      const printedInvoice = await logInvoicePrintApi(id)
      if (!active.current) return
      // Lần đầu phải render nội dung hóa đơn trước khi trình duyệt tạo bản in.
      flushSync(() => setInvoice(printedInvoice))
      await document.fonts?.ready
      if (active.current) window.print()
    } catch (err) {
      if (active.current) setError(err?.message || 'Không ghi được lượt in hóa đơn')
    } finally {
      inFlight.current = false
      if (active.current) setPrinting(false)
    }
  }, [id, isStaff, orderReady])

  useEffect(() => {
    if (!id || !isStaff || !orderReady || initialPrintStarted.current) return
    // StrictMode dọn bộ hẹn giờ đầu tiên trước khi chạy lại effect.
    const timer = setTimeout(() => {
      initialPrintStarted.current = true
      void requestPrint()
    }, 300)
    return () => clearTimeout(timer)
  }, [id, isStaff, orderReady, requestPrint])

  if (!isStaff) return <Forbidden />

  if (error && !invoice) {
    return (
      <Card>
        <EmptyState
          icon={FileText}
          title="Không mở được hóa đơn"
          description={error}
          action={
            <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(`/app/orders/${id}`)}>
              Về chi tiết đơn
            </Button>
          }
        />
      </Card>
    )
  }

  if (!order || !invoice) {
    return (
      <Card>
        <EmptyState icon={FileText} title="Đang tải hóa đơn…" />
      </Card>
    )
  }

  return (
    <div>
      <div className="print:hidden mb-4 flex flex-wrap items-center gap-2">
        <Button icon={Printer} loading={printing} onClick={requestPrint}>
          In hóa đơn
        </Button>
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(`/app/orders/${id}`)}>
          Về chi tiết đơn
        </Button>
        <p className="ml-auto text-sm text-ink-muted">
          Hóa đơn <span className="num text-ink">{invoice.code}</span> · đã in <span className="num text-ink">{invoice.printCount}</span> lần
        </p>
      </div>
      {error && <p role="alert" className="print:hidden mb-3 text-sm text-danger">{error}</p>}
      <div className="mx-auto max-w-xl">
        <InvoiceSheet order={order} store={store} invoice={invoice} />
      </div>
    </div>
  )
}
