import { CASH_TYPES, DENOMS } from './mocks'

export const denomTotal = (counts = {}) => DENOMS.reduce((s, d) => s + d * (Number(counts[d]) || 0), 0)

/** Tách số tiền thành mệnh giá (tham lam) */
export function greedyDenoms(amount) {
  let left = Math.max(0, amount ?? 0)
  const out = {}
  for (const d of DENOMS) {
    out[d] = Math.floor(left / d)
    left -= out[d] * d
  }
  return out
}

/** Tổng hợp két: đầu ca + vào − ra */
export function cashSummary(openingCash, cashMoves) {
  const by = {}
  for (const k of Object.keys(CASH_TYPES)) by[k] = 0
  for (const m of cashMoves) by[m.type] = (by[m.type] ?? 0) + m.amount
  const cashIn = { sale_cash: by.sale_cash, topup: by.topup, other_in: by.other_in, cod_in: by.cod_in }
  const cashOut = { refund: by.refund, expense: by.expense, deposit: by.deposit }
  const totalIn = Object.values(cashIn).reduce((a, b) => a + b, 0)
  const totalOut = Object.values(cashOut).reduce((a, b) => a + b, 0)
  return { cashIn, cashOut, totalIn, totalOut, expected: openingCash + totalIn - totalOut }
}

export const diffTone = (d) => (d == null ? 'neutral' : d === 0 ? 'fresh' : Math.abs(d) <= 20000 ? 'warning' : 'danger')
export const diffLabel = (d) => (d == null ? '—' : d === 0 ? 'Khớp' : d < 0 ? 'Thiếu tiền' : 'Thừa tiền')
