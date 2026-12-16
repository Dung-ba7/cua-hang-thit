import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, FileText, Printer } from 'lucide-react'
import { Button, Card, EmptyState } from '@/components/ui'
import Forbidden from '@/components/Forbidden'
import { useSession } from '@/lib/session'
import { logInvoicePrintApi, useOrder } from '../store'
import { InvoiceSheet } from '../components/InvoiceSheet'

/**
 * Trang in hóa đơn — chỉ Staff, vào từ màn chi tiết đơn.
 * Mở trang là ghi một lượt in rồi hiện hộp thoại in của trình duyệt.
 * Khi in chỉ có nội dung hóa đơn: sidebar, topbar và thanh nút được ẩn bằng các class `print:hidden`.
 */
export default function InvoicePrintPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { role, store } = useSession()
  const order = useOrder(id)
  const [invoice, setInvoice] = useState(null)
  const [error, setError] = useState(null)
  const isStaff = role === 'staff'
  // StrictMode chạy hiệu ứng hai lần lúc mở trang ở chế độ dev → mỗi đơn chỉ được ghi một lượt in
  const loggedOrder = useRef(null)
  const openedDialog = useRef(false)

  useEffect(() => {
    if (!id || !isStaff || loggedOrder.current === id) return
    loggedOrder.current = id
    logInvoicePrintApi(id)
      .then(setInvoice)
      .catch((err) => setError(err?.message || 'Không ghi được lượt in hóa đơn'))
  }, [id, isStaff])

  useEffect(() => {
    if (!order || !invoice || openedDialog.current) return
    // Chờ một nhịp để bố cục và font kịp ổn định trước khi trình duyệt bắt đầu in
    const timer = setTimeout(() => {
      openedDialog.current = true
      window.print()
    }, 300)
    return () => clearTimeout(timer)
  }, [order, invoice])

  if (!isStaff) return <Forbidden />

  if (error) {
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
        <Button icon={Printer} onClick={() => window.print()}>
          In hóa đơn
        </Button>
        <Button variant="secondary" icon={ArrowLeft} onClick={() => navigate(`/app/orders/${id}`)}>
          Về chi tiết đơn
        </Button>
        <p className="ml-auto text-sm text-ink-muted">
          Hóa đơn <span className="num text-ink">{invoice.code}</span> · đã in <span className="num text-ink">{invoice.printCount}</span> lần
        </p>
      </div>
      <div className="mx-auto max-w-xl">
        <InvoiceSheet order={order} store={store} invoice={invoice} />
      </div>
    </div>
  )
}
