import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Download, History } from 'lucide-react'
import { Avatar, Badge, Button, Card, Drawer, EmptyState, FilterBar, KeyValue, PageHeader, Pagination, Select, Table, useToast } from '@/components/ui'
import { ROLES } from '@/lib/permissions'
import { date, dateTime, time } from '@/lib/format'
import { staffOf } from '@/mocks/data'
import { AUDIT_ACTIONS } from '../mocks'
import { RoleBadge, useAuditStore } from '../components/shared'

const SEVERITY = {
  'lot.lock': 'danger',
  'invoice.cancel': 'danger',
  'auth.login_failed': 'danger',
  'refund.create': 'warning',
  'stock.adjust': 'warning',
  'discount.override': 'warning',
  'lot.update': 'warning',
  'price.update': 'warning',
  'shift.approve': 'info',
  'role.update': 'primary',
  'staff.update': 'info',
  'store.config': 'info',
  'report.export': 'neutral',
  'account.lock': 'danger',
  'account.reset': 'warning',
}

const actorOf = (a) => {
  const s = a.actor ? staffOf(a.actor) : null
  return { name: s?.name ?? a.actorLabel ?? 'Hệ thống', role: s?.role ?? a.actorRole ?? null }
}

const fmtVal = (v) => (v === undefined ? '—' : JSON.stringify(v))

function DiffSide({ obj, side, keys, before, after }) {
  return (
    <div className="rounded-lg border border-line overflow-hidden">
      <div className={clsx('px-3 py-2 text-xs font-semibold border-b border-line', side === 'before' ? 'bg-danger-soft/60 text-[#B42318]' : 'bg-fresh-soft text-[#067647]')}>
        {side === 'before' ? 'Trước' : 'Sau'}
      </div>
      {obj == null ? (
        <p className="px-3 py-3 text-xs text-ink-subtle italic">Không có dữ liệu{side === 'before' ? ' (tạo mới / sự kiện)' : ''}</p>
      ) : (
        <pre className="num text-[12px] leading-6 py-2 overflow-x-auto">
          <div className="px-3 text-ink-subtle">{'{'}</div>
          {keys.map((k) => {
            const changed = JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k])
            const has = k in obj
            return (
              <div key={k} className={clsx('px-3', changed && (side === 'before' ? 'bg-danger-soft' : 'bg-fresh-soft'), !has && 'opacity-40')}>
                <span className="text-ink-subtle select-none">{changed ? (side === 'before' ? '− ' : '+ ') : '  '}</span>
                <span className="text-info">"{k}"</span>: <span className={clsx(changed && 'font-semibold')}>{has ? fmtVal(obj[k]) : '—'}</span>
              </div>
            )
          })}
          <div className="px-3 text-ink-subtle">{'}'}</div>
        </pre>
      )}
    </div>
  )
}

/** So sánh trước/sau theo từng khóa, hiển thị song song */
function JsonDiff({ before, after }) {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])]
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      <DiffSide obj={before} side="before" keys={keys} before={before} after={after} />
      <DiffSide obj={after} side="after" keys={keys} before={before} after={after} />
    </div>
  )
}

const PAGE = 10

export default function AuditLog() {
  const toast = useToast()
  const [all] = useAuditStore()
  // Chủ tiệm xem toàn bộ nhật ký của cửa hàng: nghiệp vụ, đăng nhập, phân quyền.
  const log = all
  const actionOptions = Object.entries(AUDIT_ACTIONS).map(([v, l]) => ({ value: v, label: l }))
  const [q, setQ] = useState('')
  const [actor, setActor] = useState('')
  const [action, setAction] = useState('')
  const [period, setPeriod] = useState('all')
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)

  const actors = useMemo(() => [...new Set(log.map((a) => actorOf(a).name))], [log])
  const rows = useMemo(
    () =>
      log
        .filter((a) => !actor || actorOf(a).name === actor)
        .filter((a) => !action || a.action === action)
        .filter((a) => period === 'all' || (period === 'today' ? a.at.startsWith('2026-12-03') : a.at >= '2026-12-02'))
        .filter((a) => !q || `${a.target} ${a.reason} ${a.id}`.toLowerCase().includes(q.toLowerCase())),
    [log, actor, action, period, q],
  )
  const total = Math.max(1, Math.ceil(rows.length / PAGE))
  const pageRows = rows.slice((page - 1) * PAGE, page * PAGE)
  const reset = (fn) => (v) => { fn(v); setPage(1) }

  return (
    <>
      <PageHeader
        title="Nhật ký thao tác"
        breadcrumbs={[{ label: 'Quản lý cửa hàng' }, { label: 'Nhật ký thao tác' }]}
        subtitle="Thao tác quan trọng (giá, kho, lô, hoàn tiền, ca, nhân viên, phân quyền, đăng nhập) kèm lý do và dữ liệu trước/sau. Nhật ký không thể sửa hoặc xóa."
        actions={<Button variant="secondary" icon={Download} onClick={() => toast(`Đã xuất ${rows.length} dòng nhật ký (.csv)`)}>Xuất nhật ký</Button>}
      />
      <Card padded={false}>
        <FilterBar search={q} onSearch={reset(setQ)} placeholder="Đối tượng, lý do, mã…">
          <Select size="sm" className="w-36" value={period} onChange={(e) => reset(setPeriod)(e.target.value)} options={[{ value: 'today', label: 'Hôm nay' }, { value: '2d', label: '2 ngày qua' }, { value: 'all', label: 'Tất cả' }]} />
          <Select size="sm" className="w-44" value={actor} onChange={(e) => reset(setActor)(e.target.value)} placeholder="Mọi người thực hiện" options={actors} />
          <Select size="sm" className="w-44" value={action} onChange={(e) => reset(setAction)(e.target.value)} placeholder="Mọi thao tác" options={actionOptions} />
        </FilterBar>
        <Table
          rows={pageRows}
          onRowClick={setOpen}
          empty={<EmptyState icon={History} title="Không có bản ghi phù hợp" description="Thử đổi khoảng thời gian hoặc bộ lọc." />}
          columns={[
            { key: 'at', header: 'Thời gian', render: (a) => <div className="num text-xs"><div className="font-medium text-ink">{time(a.at)}</div><div className="text-ink-subtle">{date(a.at)}</div></div> },
            { key: 'actor', header: 'Người thực hiện', render: (a) => { const x = actorOf(a); return <span className="flex items-center gap-2"><Avatar name={x.name} size="sm" /><span className="text-sm whitespace-nowrap">{x.name}</span></span> } },
            { key: 'role', header: 'Vai trò', render: (a) => { const r = actorOf(a).role; return r ? <RoleBadge role={r} /> : <span className="text-xs text-ink-subtle">—</span> } },
            { key: 'action', header: 'Thao tác', render: (a) => <Badge tone={SEVERITY[a.action]}>{AUDIT_ACTIONS[a.action] ?? a.action}</Badge> },
            { key: 'target', header: 'Đối tượng', render: (a) => <span className="text-sm">{a.target}</span> },
            { key: 'reason', header: 'Lý do', render: (a) => <span className="block max-w-64 truncate text-xs text-ink-muted" title={a.reason}>{a.reason || '—'}</span> },
          ]}
        />
        <Pagination page={page} total={total} count={rows.length} onChange={setPage} />
      </Card>

      <Drawer
        open={!!open}
        onClose={() => setOpen(null)}
        width="max-w-3xl"
        title={open ? AUDIT_ACTIONS[open.action] : ''}
        subtitle={open && <span className="num">{open.id} · {dateTime(open.at)}</span>}
        footer={<Button variant="secondary" onClick={() => setOpen(null)}>Đóng</Button>}
      >
        {open && (
          <div className="space-y-6">
            <KeyValue
              cols={3}
              items={[
                ['Người thực hiện', actorOf(open).name],
                ['Vai trò', actorOf(open).role ? ROLES[actorOf(open).role].label : null],
                ['Đối tượng', open.target],
                ['Thời gian', dateTime(open.at)],
                ['Địa chỉ IP', <span key="ip" className="num">{open.ip}</span>],
              ]}
            />
            <div>
              <p className="text-xs font-medium text-ink-muted mb-1.5">Lý do</p>
              <p className="rounded-md bg-surface-muted border border-line px-3 py-2 text-sm">{open.reason || <span className="italic text-ink-subtle">Không có</span>}</p>
            </div>
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-medium text-ink-muted">Dữ liệu trước / sau</p>
                <span className="text-[11px] text-ink-subtle">Dòng tô màu = trường thay đổi</span>
              </div>
              <JsonDiff before={open.before} after={open.after} />
            </div>
          </div>
        )}
      </Drawer>
    </>
  )
}
