import { useMemo, useState } from 'react'
import { CalendarDays, Download, FileSpreadsheet, FileText, Lock } from 'lucide-react'
import { Button, Checkbox, Field, Input, Modal, useToast } from '@/components/ui'
import { useSession } from '@/lib/session'
import { TODAY } from '@/mocks/data'
import { date } from '@/lib/format'

export const RANGE_PRESETS = [
  { value: 'today', label: 'Hôm nay' },
  { value: 'yesterday', label: 'Hôm qua' },
  { value: '7d', label: '7 ngày qua' },
  { value: '30d', label: '30 ngày qua' },
  { value: 'month', label: 'Tháng này' },
  { value: 'custom', label: 'Tùy chọn…' },
]

const addDays = (iso, n) => {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Trạng thái bộ lọc báo cáo dùng chung: khoảng ngày */
export function useReportFilters(initial = '7d') {
  const [preset, setPreset] = useState(initial)
  const [from, setFrom] = useState(addDays(TODAY, -13))
  const [to, setTo] = useState(TODAY)
  const range = useMemo(() => {
    switch (preset) {
      case 'today': return { from: TODAY, to: TODAY }
      case 'yesterday': return { from: addDays(TODAY, -1), to: addDays(TODAY, -1) }
      case '7d': return { from: addDays(TODAY, -6), to: TODAY }
      case '30d': return { from: addDays(TODAY, -29), to: TODAY }
      case 'month': return { from: '2026-12-01', to: TODAY }
      default: return { from, to: to < from ? from : to }
    }
  }, [preset, from, to])
  const days = Math.max(1, Math.round((new Date(range.to) - new Date(range.from)) / 86400000) + 1)
  const label = days === 1 ? date(range.from) : `${date(range.from)} – ${date(range.to)}`
  return { preset, setPreset, from, setFrom, to, setTo, range, days, label }
}

/** Thanh lọc phía trên báo cáo */
export function ReportFilterBar({ f, children }) {
  return (
    <div className="flex flex-wrap items-center gap-2 mb-5">
      <div className="inline-flex items-center gap-1 bg-surface border border-line rounded-lg p-1">
        {RANGE_PRESETS.filter((p) => p.value !== 'custom').map((p) => (
          <button
            key={p.value}
            onClick={() => f.setPreset(p.value)}
            className={`h-7 px-2.5 rounded-md text-xs font-medium transition-colors ${f.preset === p.value ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink hover:bg-canvas'}`}
          >
            {p.label}
          </button>
        ))}
        <button
          onClick={() => f.setPreset('custom')}
          className={`h-7 px-2.5 rounded-md text-xs font-medium inline-flex items-center gap-1 ${f.preset === 'custom' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink hover:bg-canvas'}`}
        >
          <CalendarDays className="size-3.5" /> Tùy chọn
        </button>
      </div>
      {f.preset === 'custom' && (
        <div className="flex items-center gap-1.5">
          <Input type="date" size="sm" value={f.from} max={TODAY} onChange={(e) => f.setFrom(e.target.value)} className="w-36" aria-label="Từ ngày" />
          <span className="text-ink-subtle">→</span>
          <Input type="date" size="sm" value={f.to} max={TODAY} onChange={(e) => f.setTo(e.target.value)} className="w-36" aria-label="Đến ngày" />
        </div>
      )}
      {children}
      <span className="ml-auto text-xs text-ink-muted num">{f.label}</span>
    </div>
  )
}

/** Nút "Xuất báo cáo" + modal chọn định dạng; xuất theo quyền truy cập */
export function ExportButton({ report, sections = [], rangeLabel }) {
  const toast = useToast()
  const { can } = useSession()
  const [open, setOpen] = useState(false)
  const [format, setFormat] = useState('xlsx')
  const [picked, setPicked] = useState(sections.map((s) => s.id))
  const [busy, setBusy] = useState(false)
  const effective = picked.filter((id) => !sections.find((s) => s.id === id)?.perm || can(sections.find((s) => s.id === id).perm))
  const run = () => {
    setBusy(true)
    setTimeout(() => {
      setBusy(false)
      setOpen(false)
      toast(`Đã xuất “${report}” (${format.toUpperCase()}) · ${effective.length} mục`)
    }, 700)
  }
  return (
    <>
      <Button variant="secondary" icon={Download} onClick={() => setOpen(true)}>
        Xuất báo cáo
      </Button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Xuất báo cáo"
        subtitle={`${report} · ${rangeLabel}`}
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)}>Hủy</Button>
            <Button icon={Download} loading={busy} disabled={!effective.length} onClick={run}>Xuất file</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            {[
              { v: 'xlsx', l: 'Excel', i: FileSpreadsheet },
              { v: 'pdf', l: 'PDF', i: FileText },
              { v: 'csv', l: 'CSV', i: FileText },
            ].map((o) => (
              <button
                key={o.v}
                onClick={() => setFormat(o.v)}
                className={`flex flex-col items-center gap-1 rounded-lg border p-3 text-xs font-medium ${format === o.v ? 'border-primary bg-primary-soft text-primary' : 'border-line text-ink-muted hover:bg-surface-muted'}`}
              >
                <o.i className="size-5" />
                {o.l}
              </button>
            ))}
          </div>
          {sections.length > 0 && (
            <Field label="Nội dung xuất">
              <div className="space-y-2 mt-1">
                {sections.map((s) => {
                  const locked = s.perm && !can(s.perm)
                  return (
                    <div key={s.id} className="flex items-center justify-between">
                      <Checkbox
                        label={s.label}
                        disabled={locked}
                        checked={!locked && picked.includes(s.id)}
                        onChange={(e) => setPicked((p) => (e.target.checked ? [...p, s.id] : p.filter((x) => x !== s.id)))}
                      />
                      {locked && <span className="inline-flex items-center gap-1 text-[11px] text-ink-subtle"><Lock className="size-3" /> Không có quyền</span>}
                    </div>
                  )
                })}
              </div>
            </Field>
          )}
          <p className="text-xs text-ink-subtle">File chỉ chứa dữ liệu trong phạm vi quyền của bạn. Lượt xuất được ghi vào nhật ký thao tác.</p>
        </div>
      </Modal>
    </>
  )
}
