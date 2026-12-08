import { createContext, useCallback, useContext, useMemo, useState } from 'react'

// Trạng thái POS dùng chung giữa module pos và shifts (ca đang mở, bill hiện tại, bill treo, phiếu thu/chi, hóa đơn trong ca).
const PosCtx = createContext(null)

const DEMO_SHIFT = {
  id: 'CA-128',
  number: 128,
  storeId: 'st1',
  counter: 'Quầy 1',
  staff: 'Phạm Thị Lan',
  cashHolder: 'Phạm Thị Lan',
  openedAt: '2026-12-03T06:00:00',
  openingCash: 2000000,
  openingDiff: 0,
  handovers: [],
}

// Số liệu đã phát sinh trong ca demo trước khi mở màn hình (để KPI có dữ liệu).
const DEMO_BASE = {
  invoices: 33,
  revenue: 8040000,
  discount: 125000,
  byMethod: { cash: 3245000, transfer: 4180000, wallet: 615000 },
  countByMethod: { cash: 18, transfer: 12, wallet: 3 },
}
const ZERO_BASE = { invoices: 0, revenue: 0, discount: 0, byMethod: { cash: 0, transfer: 0, wallet: 0 }, countByMethod: { cash: 0, transfer: 0, wallet: 0 } }

const DEMO_EVENTS = [
  { id: 'EV-01', type: 'cancel', amount: 210000, reason: 'Khách không mua nữa', invoiceId: 'HD-POS-008796', at: '2026-12-03T07:48:00', by: 'Phạm Thị Lan' },
  { id: 'EV-02', type: 'refund', amount: 85000, method: 'cash', reason: 'Hàng không đạt chất lượng', invoiceId: 'HD-POS-008790', at: '2026-12-03T08:05:00', by: 'Phạm Thị Lan' },
]

const DEMO_CASH_MOVES = [
  { id: 'TM-01', type: 'sale_cash', amount: 3245000, note: '18 hóa đơn tiền mặt', at: '2026-12-03T09:00:00', by: 'Phạm Thị Lan' },
  { id: 'TM-02', type: 'topup', amount: 500000, note: 'Bổ sung tiền lẻ', at: '2026-12-03T07:10:00', by: 'Lê Thị Hòa' },
  { id: 'TM-03', type: 'cod_in', amount: 1245000, note: 'Shipper Huỳnh Gia Bảo nộp COD (BG-0312)', at: '2026-12-03T08:30:00', by: 'Phạm Thị Lan' },
  { id: 'TM-04', type: 'refund', amount: 85000, note: 'Hoàn tiền HD-POS-008790 (trả 1 khay)', at: '2026-12-03T08:05:00', by: 'Phạm Thị Lan' },
  { id: 'TM-05', type: 'expense', amount: 120000, note: 'Mua đá lạnh', at: '2026-12-03T07:30:00', by: 'Phạm Thị Lan' },
]

export const EMPTY_BILL = { lines: [], customerId: null, discount: null }

export function PosProvider({ children }) {
  const [shift, setShift] = useState(DEMO_SHIFT)
  const [base, setBase] = useState(DEMO_BASE)
  const [bill, setBill] = useState(EMPTY_BILL)
  const [heldBills, setHeldBills] = useState([
    { id: 'HOLD-01', label: 'Khách áo xanh', createdAt: '2026-12-03T08:52:00', lines: [{ productId: 'p05', weight: 350 }, { productId: 'p16', qty: 1 }] },
  ])
  // Biến động tiền mặt trong ca: type: sale_cash | topup | other_in | cod_in | refund | expense | deposit
  const [cashMoves, setCashMoves] = useState(DEMO_CASH_MOVES)
  const [sales, setSales] = useState([]) // hóa đơn POS hoàn tất trong phiên
  const [events, setEvents] = useState(DEMO_EVENTS) // hủy / hoàn tiền trong ca
  const [lastClosed, setLastClosed] = useState(null)
  const [shiftPatches, setShiftPatches] = useState({}) // cập nhật ca ở back-office (duyệt, điều chỉnh)

  const addCashMove = useCallback(
    (m) => setCashMoves((s) => [{ id: `TM-${String(s.length + 1).padStart(2, '0')}-${Date.now() % 10000}`, at: new Date().toISOString(), ...m }, ...s]),
    [],
  )

  const stats = useMemo(() => {
    const byMethod = { ...base.byMethod }
    const countByMethod = { ...base.countByMethod }
    let revenue = base.revenue
    let discount = base.discount
    for (const s of sales) {
      revenue += s.total
      discount += s.discountAmount ?? 0
      for (const p of s.payments) {
        byMethod[p.method] = (byMethod[p.method] ?? 0) + p.amount
        countByMethod[p.method] = (countByMethod[p.method] ?? 0) + 1
      }
    }
    const cancels = events.filter((e) => e.type === 'cancel')
    const refunds = events.filter((e) => e.type === 'refund')
    return {
      invoices: base.invoices + sales.length,
      revenue,
      discount,
      byMethod,
      countByMethod,
      cancelled: cancels.length,
      cancelledAmount: cancels.reduce((a, e) => a + e.amount, 0),
      refunds: refunds.length,
      refundAmount: refunds.reduce((a, e) => a + e.amount, 0),
    }
  }, [base, sales, events])

  const value = useMemo(
    () => ({
      shift,
      stats,
      openShift: (data) => {
        const number = (shift?.number ?? lastClosed?.number ?? DEMO_SHIFT.number) + 1
        setShift({ ...DEMO_SHIFT, id: `CA-${number}`, number, openedAt: new Date().toISOString(), handovers: [], ...data })
        setBase(ZERO_BASE)
        setCashMoves([])
        setSales([])
        setEvents([])
        setBill(EMPTY_BILL)
      },
      updateShift: (patch) => setShift((s) => (s ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s)),
      closeShift: (summary = {}) => {
        if (shift) setLastClosed({ ...shift, ...summary, stats, cashMoves, sales, events, closedAt: new Date().toISOString() })
        setShift(null)
        setBill(EMPTY_BILL)
      },
      lastClosed,
      bill,
      setBill,
      clearBill: () => setBill(EMPTY_BILL),
      heldBills,
      setHeldBills,
      /** Lấy bill treo ra bill hiện tại (bill đang dở được treo lại nếu có dòng) */
      resumeHeld: (id) => {
        const h = heldBills.find((b) => b.id === id)
        if (!h) return
        setHeldBills((list) => {
          const rest = list.filter((b) => b.id !== id)
          if (bill.lines.length) rest.unshift({ id: `HOLD-${Date.now() % 100000}`, label: 'Hóa đơn đang dở (tự giữ)', createdAt: new Date().toISOString(), ...bill })
          return rest
        })
        setBill({ lines: h.lines, customerId: h.customerId ?? null, discount: h.discount ?? null, resumedFrom: h.id })
      },
      cashMoves,
      addCashMove,
      sales,
      nextInvoiceId: `HD-POS-${String(8813 + sales.length).padStart(6, '0')}`,
      /** Ghi nhận hóa đơn đã thanh toán; phần tiền mặt tự ghi vào biến động két */
      recordSale: (sale) => {
        setSales((s) => [...s, sale])
        const cash = sale.payments.filter((p) => p.method === 'cash').reduce((a, p) => a + p.amount, 0)
        if (cash > 0) addCashMove({ type: 'sale_cash', amount: cash, note: `Bán tiền mặt ${sale.id}`, by: sale.by })
      },
      events,
      logEvent: (e) => setEvents((s) => [{ id: `EV-${String(s.length + 1).padStart(2, '0')}`, at: new Date().toISOString(), ...e }, ...s]),
      shiftPatches,
      patchShift: (id, patch) => setShiftPatches((s) => ({ ...s, [id]: { ...(s[id] ?? {}), ...patch } })),
    }),
    [shift, stats, lastClosed, bill, heldBills, cashMoves, addCashMove, sales, events, shiftPatches],
  )
  return <PosCtx.Provider value={value}>{children}</PosCtx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const usePos = () => useContext(PosCtx)
