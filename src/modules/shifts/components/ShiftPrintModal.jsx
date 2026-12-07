import { Download, Printer } from 'lucide-react'
import { Button, Modal, useToast } from '@/components/ui'
import { dateTime, money, number } from '@/lib/format'
import { store } from '@/mocks/data'
import { CASH_TYPES, DENOMS } from '../mocks'

function Row({ k, v, strong }) {
  return (
    <div className={`flex justify-between py-0.5 ${strong ? 'font-semibold' : ''}`}>
      <span>{k}</span>
      <span className="num">{v}</span>
    </div>
  )
}

/**
 * Xem trước biên bản đóng ca.
 * r: { id, number, counter, staff, cashHolder, openedAt, closedAt, openingCash, cashIn, cashOut, totalIn, totalOut,
 *      expected, actual, diff, diffReason, byMethod, bank, deposit, leave, denoms, approver, status }
 */
export default function ShiftPrintModal({ r, onClose }) {
  const toast = useToast()
  return (
    <Modal
      open
      onClose={onClose}
      size="lg"
      title="Biên bản đóng ca"
      subtitle="Xem trước khi in / xuất PDF"
      footer={
        <>
          <Button variant="secondary" icon={Download} onClick={() => toast(`Đã xuất BB-${r.id}.pdf`)}>
            Xuất PDF
          </Button>
          <Button icon={Printer} onClick={() => toast('Đã gửi biên bản tới máy in')}>
            In biên bản
          </Button>
        </>
      }
    >
      <div className="bg-white border border-line rounded-sm shadow-pop px-8 py-7 text-[13px] leading-relaxed">
        <div className="text-center mb-4">
          <p className="font-bold">{store.name.toUpperCase()}</p>
          <p className="text-ink-muted text-xs">{store.address}</p>
          <p className="text-lg font-bold mt-3">BIÊN BẢN ĐÓNG CA #{r.number}</p>
          <p className="text-xs text-ink-muted num">{r.id}</p>
        </div>
        <div className="grid grid-cols-2 gap-x-6 mb-3">
          <Row k="Quầy" v={r.counter} />
          <Row k="Nhân viên phụ trách" v={r.staff} />
          <Row k="Mở ca" v={dateTime(r.openedAt)} />
          <Row k="Đóng ca" v={r.closedAt ? dateTime(r.closedAt) : dateTime(new Date().toISOString())} />
          <Row k="Người giữ két" v={r.cashHolder} />
          <Row k="Người duyệt" v={r.approver ?? '……………'} />
        </div>
        <p className="font-semibold border-b border-line pb-1 mb-1">I. Tiền mặt trong két</p>
        <Row k="Tiền đầu ca" v={money(r.openingCash)} />
        {Object.entries(r.cashIn).map(([k, v]) => (
          <Row key={k} k={`+ ${CASH_TYPES[k].label}`} v={money(v)} />
        ))}
        {Object.entries(r.cashOut).map(([k, v]) => (
          <Row key={k} k={`− ${CASH_TYPES[k].label}`} v={money(v)} />
        ))}
        <Row k={`Tiền dự kiến = ${number(r.openingCash)} + ${number(r.totalIn)} − ${number(r.totalOut)}`} v={money(r.expected)} strong />
        <Row k="Tiền thực tế kiểm đếm" v={money(r.actual)} strong />
        <Row k={`Chênh lệch (thực tế − dự kiến)${r.diffReason ? ` · ${r.diffReason}` : ''}`} v={money(r.diff)} strong />
        {r.denoms && (
          <div className="grid grid-cols-3 gap-x-6 text-xs text-ink-muted mt-1">
            {DENOMS.filter((d) => r.denoms[d]).map((d) => (
              <span key={d} className="num">
                {number(d)} × {r.denoms[d]}
              </span>
            ))}
          </div>
        )}
        <p className="font-semibold border-b border-line pb-1 mb-1 mt-3">II. Thanh toán điện tử (đối soát riêng)</p>
        <Row k="Chuyển khoản — hệ thống / ngân hàng" v={`${money(r.byMethod.transfer)} / ${money(r.bank?.transfer ?? r.byMethod.transfer)}`} />
        <Row k="Ví / thẻ — hệ thống / đối tác" v={`${money(r.byMethod.wallet)} / ${money(r.bank?.wallet ?? r.byMethod.wallet)}`} />
        <p className="font-semibold border-b border-line pb-1 mb-1 mt-3">III. Xử lý tiền cuối ca</p>
        <Row k="Nộp về quỹ" v={money(r.deposit)} />
        <Row k="Để lại cho ca sau" v={money(r.leave)} />
        <div className="grid grid-cols-3 text-center mt-10 text-xs text-ink-muted">
          <span>Người đóng ca</span>
          <span>Người nhận bàn giao</span>
          <span>Chủ tiệm duyệt</span>
        </div>
        <div className="h-14" />
      </div>
    </Modal>
  )
}
