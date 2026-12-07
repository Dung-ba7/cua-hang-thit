import { Minus, Plus } from 'lucide-react'
import { money, number } from '@/lib/format'
import { DENOMS } from '../mocks'
import { denomTotal } from '../utils'

/** Bảng kiểm đếm tiền theo mệnh giá. readOnly để hiển thị báo cáo. */
export default function DenominationTable({ counts, onChange, readOnly, totalLabel = 'Tổng tiền đếm' }) {
  const set = (d, v) => onChange?.({ ...counts, [d]: Math.max(0, v) })
  const total = denomTotal(counts)
  return (
    <div className="rounded-lg border border-line overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-surface-muted text-xs font-medium text-ink-muted">
            <th className="text-left px-4 py-2.5">Mệnh giá</th>
            <th className="text-center px-2 py-2.5">Số tờ</th>
            <th className="text-right px-4 py-2.5">Thành tiền</th>
          </tr>
        </thead>
        <tbody>
          {DENOMS.map((d) => {
            const n = Number(counts[d]) || 0
            return (
              <tr key={d} className="border-t border-line">
                <td className="px-4 py-1.5 num">{number(d)} ₫</td>
                <td className="px-2 py-1.5">
                  {readOnly ? (
                    <p className="num text-center">{n}</p>
                  ) : (
                    <div className="flex items-center justify-center gap-1">
                      <button type="button" className="size-11 rounded-md border border-line inline-flex items-center justify-center text-ink-muted hover:bg-canvas disabled:opacity-40" disabled={n <= 0} onClick={() => set(d, n - 1)} aria-label={`Bớt tờ ${number(d)}`}>
                        <Minus className="size-4" />
                      </button>
                      <input
                        inputMode="numeric"
                        value={n || ''}
                        placeholder="0"
                        onChange={(e) => set(d, Number(e.target.value.replace(/\D/g, '')) || 0)}
                        onFocus={(e) => e.target.select()}
                        className="num w-16 h-11 rounded-md border border-line text-center outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
                        aria-label={`Số tờ ${number(d)}`}
                      />
                      <button type="button" className="size-11 rounded-md border border-line inline-flex items-center justify-center text-ink-muted hover:bg-canvas" onClick={() => set(d, n + 1)} aria-label={`Thêm tờ ${number(d)}`}>
                        <Plus className="size-4" />
                      </button>
                    </div>
                  )}
                </td>
                <td className={`px-4 py-1.5 text-right num ${n ? 'text-ink' : 'text-ink-subtle'}`}>{money(d * n)}</td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-line bg-surface-muted">
            <td colSpan={2} className="px-4 py-3 font-semibold">
              {totalLabel}
            </td>
            <td className="px-4 py-3 text-right num text-xl font-bold">{money(total)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
