import { useMemo } from 'react'
import { usePos } from '@/lib/pos'
import { shiftsMock } from './mocks'
import { cashSummary } from './utils'

const fromStats = (st) => ({
  invoices: st.invoices,
  discount: st.discount,
  cancelled: st.cancelled,
  cancelledAmount: st.cancelledAmount,
  refunds: st.refunds,
  refundAmount: st.refundAmount,
  byMethod: st.byMethod,
  countByMethod: st.countByMethod,
  revenue: st.revenue,
})

/** Danh sách ca cho back-office: ca đang mở trên POS + ca vừa đóng + mock, đã áp dụng cập nhật (duyệt/điều chỉnh) */
export function useShifts() {
  const { shift, stats, cashMoves, sales, events, lastClosed, shiftPatches } = usePos()
  return useMemo(() => {
    const rows = []
    if (shift) {
      const sum = cashSummary(shift.openingCash, cashMoves)
      rows.push({
        ...shift,
        status: 'open',
        closedAt: null,
        ...fromStats(stats),
        cashIn: sum.cashIn,
        cashOut: sum.cashOut,
        totalIn: sum.totalIn,
        totalOut: sum.totalOut,
        expectedCash: sum.expected,
        actualCash: null,
        diff: null,
        cashMoves,
        sales,
        events,
        live: true,
      })
    }
    if (lastClosed) {
      rows.push({
        ...lastClosed,
        ...fromStats(lastClosed.stats),
        expectedCash: lastClosed.expected,
        actualCash: lastClosed.actual,
        denominations: lastClosed.denoms,
        live: true,
      })
    }
    const ids = new Set(rows.map((r) => r.id))
    rows.push(...shiftsMock.filter((s) => !ids.has(s.id)))
    return rows.map((r) => ({ ...r, ...(shiftPatches[r.id] ?? {}) }))
  }, [shift, stats, cashMoves, sales, events, lastClosed, shiftPatches])
}
