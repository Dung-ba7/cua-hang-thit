import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BadgePercent, Copy, Pause, Play, Plus, Receipt, RefreshCw, Square, Ticket, TrendingDown } from 'lucide-react'
import {
  Alert, Badge, Button, Card, Drawer, EmptyState, FilterBar, IconButton, KeyValue, MaterialIcon, Money, PageHeader,
  Progress, ReasonModal, Select, StatCard, StatusBadge, Table, Tabs, Timeline, useToast,
} from '@/components/ui'
import { api } from '@/lib/api'
import { useSession } from '@/lib/session'
import { date, dateTime, number } from '@/lib/format'
import { CUSTOMER_GROUPS, PROMO_CHANNELS, PROMO_STATUS, PROMO_TYPES, STACK_RULES, conditionText, valueText } from '../mocks'
import PromoTicket from '../components/PromoTicket'

const period = (p) => (
  <span className="num text-xs whitespace-nowrap">
    {date(p.start).slice(0, 5)} – {date(p.end)}
  </span>
)

function Usage({ p }) {
  if (!p.usageLimit)
    return (
      <div className="text-right">
        <span className="num">{number(p.used)}</span>
        <span className="text-xs text-ink-subtle"> / không giới hạn</span>
      </div>
    )
  const ratio = p.used / p.usageLimit
  return (
    <div className="w-32 ml-auto">
      <div className="flex justify-between text-xs mb-1">
        <span className="num font-medium">{number(p.used)}</span>
        <span className="num text-ink-subtle">/ {number(p.usageLimit)}</span>
      </div>
      <Progress value={p.used} max={p.usageLimit} tone={ratio >= 1 ? 'danger' : ratio > 0.8 ? 'warning' : 'fresh'} />
    </div>
  )
}

export default function PromotionsList() {
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const [list, setList] = useState([])
  const [summary, setSummary] = useState({ running: 0, scheduled: 0, usedToday: 0, discountMonth: 0, promoOrderRate: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [tab, setTab] = useState('all')
  const [openId, setOpenId] = useState(null)
  const [endId, setEndId] = useState(null)
  const canEdit = can('promo.edit')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api.get('/promotions')
      setList(res.items ?? [])
      setSummary(res.summary ?? { running: 0, scheduled: 0, usedToday: 0, discountMonth: 0, promoOrderRate: 0 })
    } catch (err) {
      setError(err.message || 'Không tải được danh sách khuyến mãi')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    api
      .get('/promotions')
      .then((res) => {
        if (!cancelled) {
          setList(res.items ?? [])
          setSummary(res.summary ?? { running: 0, scheduled: 0, usedToday: 0, discountMonth: 0, promoOrderRate: 0 })
          setError(null)
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Không tải được danh sách khuyến mãi')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const filtered = useMemo(
    () =>
      list.filter(
        (p) =>
          (tab === 'all' || p.status === tab) &&
          (!type || p.type === type) &&
          (!q || `${p.name} ${p.code ?? ''} ${p.id}`.toLowerCase().includes(q.toLowerCase())),
      ),
    [list, tab, type, q],
  )

  const count = (s) => list.filter((p) => p.status === s).length

  const replaceRow = (updated) => {
    setList((l) => l.map((p) => (p.promoId === updated.promoId ? updated : p)))
  }

  const changeStatus = async (p, action, reason) => {
    setBusyId(p.promoId)
    try {
      const updated = await api.patch(`/promotions/${p.promoId}/status`, { action, reason })
      replaceRow(updated)
      const msg = {
        pause: `Đã tạm dừng “${p.name}”`,
        resume: `Đã chạy lại “${p.name}”`,
        activate: `Đã kích hoạt “${p.name}”`,
        end: `Đã kết thúc “${p.name}” — ${reason}`,
      }[action]
      toast(msg)
      await load()
    } catch (err) {
      toast(err.message || 'Không cập nhật được trạng thái', 'danger')
    } finally {
      setBusyId(null)
    }
  }

  const duplicate = async (p) => {
    setBusyId(p.promoId)
    try {
      const created = await api.post(`/promotions/${p.promoId}/duplicate`)
      setList((l) => [created, ...l])
      toast(`Đã nhân bản thành ${created.id} (nháp)`)
    } catch (err) {
      toast(err.message || 'Không nhân bản được chương trình', 'danger')
    } finally {
      setBusyId(null)
    }
  }

  const open = list.find((p) => p.id === openId)
  const endTarget = list.find((p) => p.id === endId)

  const columns = [
    {
      key: 'name',
      header: 'Chương trình',
      render: (p) => (
        <div className="min-w-0">
          <p className="font-medium text-ink">{p.name}</p>
          <p className="text-xs text-ink-subtle mt-0.5">
            <span className="num">{p.id}</span>
            {p.code && (
              <>
                {' · '}Mã <span className="num font-semibold text-primary">{p.code}</span>
              </>
            )}
          </p>
        </div>
      ),
    },
    {
      key: 'type',
      header: 'Loại',
      render: (p) => (
        <Badge tone={PROMO_TYPES[p.type]?.tone ?? 'neutral'} dot={false}>
          {PROMO_TYPES[p.type]?.icon && <MaterialIcon name={PROMO_TYPES[p.type].icon} className="size-3.5" />} {PROMO_TYPES[p.type]?.label ?? p.type}
        </Badge>
      ),
    },
    { key: 'value', header: 'Giá trị', align: 'right', render: (p) => <span className="num font-semibold whitespace-nowrap">{valueText(p)}</span> },
    { key: 'cond', header: 'Điều kiện', render: (p) => <span className="text-xs text-ink-muted line-clamp-2 max-w-64 block">{conditionText(p)}</span> },
    { key: 'period', header: 'Thời gian', render: period },
    { key: 'usage', header: 'Lượt dùng', align: 'right', render: (p) => <Usage p={p} /> },
    { key: 'status', header: 'Trạng thái', render: (p) => <StatusBadge map={PROMO_STATUS} value={p.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {['running', 'paused'].includes(p.status) && (
            <IconButton
              size="sm"
              icon={p.status === 'paused' ? Play : Pause}
              label={canEdit ? (p.status === 'paused' ? 'Chạy lại' : 'Tạm dừng') : 'Không có quyền sửa khuyến mãi'}
              disabled={!canEdit || busyId === p.promoId}
              onClick={() => changeStatus(p, p.status === 'paused' ? 'resume' : 'pause')}
            />
          )}
          <IconButton size="sm" icon={Copy} label="Nhân bản" disabled={!canEdit || busyId === p.promoId} onClick={() => duplicate(p)} />
        </div>
      ),
    },
  ]

  const tabs = [
    { id: 'all', label: 'Tất cả', count: list.length },
    ...Object.entries(PROMO_STATUS).map(([id, s]) => ({ id, label: s.label, count: count(id) })),
  ]

  return (
    <>
      <PageHeader
        title="Khuyến mãi"
        subtitle="Mã giảm giá, ưu đãi theo đơn và phí giao hàng"
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Khuyến mãi' }]}
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={load} loading={loading}>Làm mới</Button>
            <Button icon={Plus} onClick={() => navigate('/app/promotions/new')} disabled={!canEdit} title={canEdit ? undefined : 'Cần quyền giảm giá / cấu hình cửa hàng'}>
              Tạo khuyến mãi
            </Button>
          </>
        }
      />

      {error && (
        <Alert tone="danger" className="mb-6" title="Không tải được khuyến mãi" action={<Button size="sm" variant="secondary" onClick={load}>Thử lại</Button>}>
          {error}
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Đang chạy" value={summary.running} icon={BadgePercent} tone="fresh" hint={`${summary.scheduled} lên lịch`} />
        <StatCard label="Lượt dùng hôm nay" value={number(summary.usedToday)} icon={Ticket} tone="info" hint="đơn áp dụng hôm nay" />
        <StatCard label="Tổng giảm tháng này" value={<Money value={summary.discountMonth} />} icon={TrendingDown} tone="warning" hint="đã trừ vào doanh thu" />
        <StatCard label="Đơn có khuyến mãi" value={`${number(summary.promoOrderRate, 1)}%`} icon={Receipt} tone="primary" hint="tỷ lệ đơn" />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-2">
          <Tabs tabs={tabs} value={tab} onChange={setTab} />
        </div>
        <FilterBar search={q} onSearch={setQ} placeholder="Tìm theo tên, mã giảm giá, mã KM…">
          <Select size="sm" className="w-56" value={type} onChange={(e) => setType(e.target.value)} placeholder="Tất cả loại" options={Object.entries(PROMO_TYPES).map(([value, t]) => ({ value, label: t.label }))} />
          {(q || type || tab !== 'all') && (
            <Button variant="ghost" size="sm" onClick={() => { setQ(''); setType(''); setTab('all') }}>
              Xóa lọc
            </Button>
          )}
        </FilterBar>
        <Table
          columns={columns}
          rows={filtered}
          onRowClick={(p) => setOpenId(p.id)}
          rowClassName={(p) => (p.status === 'ended' ? 'opacity-60' : undefined)}
          empty={
            <EmptyState
              icon={BadgePercent}
              title={loading ? 'Đang tải danh sách khuyến mãi…' : 'Không có chương trình phù hợp'}
              description="Thử đổi bộ lọc hoặc tạo chương trình khuyến mãi mới."
              action={!loading && canEdit && <Button size="sm" icon={Plus} onClick={() => navigate('/app/promotions/new')}>Tạo khuyến mãi</Button>}
            />
          }
        />
      </Card>

      <Drawer
        open={!!open}
        onClose={() => setOpenId(null)}
        title={open?.name}
        subtitle={open && <span className="flex items-center gap-2"><span className="num">{open.id}</span><StatusBadge map={PROMO_STATUS} value={open.status} /></span>}
        footer={
          open && (
            <>
              {['running', 'scheduled', 'paused'].includes(open.status) && (
                <Button variant="danger" icon={Square} disabled={!canEdit || busyId === open.promoId} onClick={() => setEndId(open.id)}>
                  Kết thúc sớm
                </Button>
              )}
              <Button variant="secondary" icon={Copy} disabled={!canEdit || busyId === open.promoId} onClick={() => duplicate(open)}>
                Nhân bản
              </Button>
              {['running', 'paused'].includes(open.status) && (
                <Button icon={open.status === 'paused' ? Play : Pause} disabled={!canEdit || busyId === open.promoId} onClick={() => changeStatus(open, open.status === 'paused' ? 'resume' : 'pause')}>
                  {open.status === 'paused' ? 'Chạy lại' : 'Tạm dừng'}
                </Button>
              )}
              {open.status === 'draft' && (
                <Button icon={Play} disabled={!canEdit || busyId === open.promoId} onClick={() => changeStatus(open, 'activate')}>
                  Kích hoạt
                </Button>
              )}
            </>
          )
        }
      >
        {open && <PromoDetail p={open} />}
      </Drawer>

      <ReasonModal
        open={!!endTarget}
        onClose={() => setEndId(null)}
        danger
        title="Kết thúc khuyến mãi sớm"
        description={endTarget && `“${endTarget.name}” sẽ ngừng áp dụng ngay cho mọi kênh. Đơn đã áp dụng giữ nguyên ưu đãi.`}
        reasons={['Hết ngân sách', 'Sai cấu hình', 'Hết hàng áp dụng']}
        confirmLabel="Kết thúc"
        onConfirm={async ({ reason, note }) => {
          const target = endTarget
          setEndId(null)
          await changeStatus(target, 'end', note ? `${reason}: ${note}` : reason)
        }}
      />
    </>
  )
}

function PromoDetail({ p }) {
  return (
    <div className="space-y-5">
      <PromoTicket promo={p} />

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg bg-surface-muted border border-line p-3">
          <p className="text-xs text-ink-muted">Lượt dùng</p>
          <p className="num text-lg font-bold">{number(p.used)}</p>
        </div>
        <div className="rounded-lg bg-surface-muted border border-line p-3">
          <p className="text-xs text-ink-muted">Hôm nay</p>
          <p className="num text-lg font-bold">{number(p.usedToday)}</p>
        </div>
        <div className="rounded-lg bg-surface-muted border border-line p-3">
          <p className="text-xs text-ink-muted">Tổng đã giảm</p>
          <p className="text-lg font-bold"><Money value={p.discountTotal} /></p>
        </div>
      </div>

      <KeyValue
        cols={2}
        items={[
          ['Loại', PROMO_TYPES[p.type]?.label ?? p.type],
          ['Giá trị', <span className="num font-semibold" key="v">{valueText(p)}</span>],
          ['Đơn tối thiểu', p.minOrder ? <Money value={p.minOrder} key="m" /> : 'Không yêu cầu'],
          ['Giảm tối đa', p.maxDiscount ? <Money value={p.maxDiscount} key="x" /> : 'Không giới hạn'],
          ['Danh mục áp dụng', p.applyCategoryName || 'Tất cả danh mục'],
          ['Yêu cầu combo', p.requiresCombo ? 'Có Set/Combo' : 'Không yêu cầu'],
          ['Bắt đầu', <span className="num" key="s">{dateTime(p.start)}</span>],
          ['Kết thúc', <span className="num" key="e">{dateTime(p.end)}</span>],
          ['Giới hạn tổng', p.usageLimit ? <span className="num" key="u">{number(p.usageLimit)} lượt</span> : 'Không giới hạn'],
          ['Mỗi khách', p.perCustomer ? <span className="num" key="pc">{p.perCustomer} lượt</span> : 'Không giới hạn'],
          ['Kênh', p.channels.map((c) => PROMO_CHANNELS[c] ?? c).join(', ')],
          ['Nhóm khách', p.customerGroup ? CUSTOMER_GROUPS[p.customerGroup] : 'Tất cả khách'],
          ['Kết hợp ưu đãi', STACK_RULES[p.stack] ?? p.stack],
          ['Độ ưu tiên', <span className="num" key="pr">{p.priority}</span>],
        ]}
      />

      <div>
        <p className="text-xs font-medium text-ink-muted mb-2">Nhật ký</p>
        <Timeline
          items={[
            p.status === 'paused' && { title: 'Tạm dừng', time: dateTime(p.start), tone: 'warning', description: p.createdBy },
            p.status === 'ended' && { title: 'Kết thúc', time: dateTime(p.end), tone: 'neutral', icon: AlertTriangle, description: p.endedReason || undefined },
            p.status !== 'draft' && { title: 'Kích hoạt', time: dateTime(p.start), tone: 'fresh', description: p.createdBy },
            { title: 'Tạo chương trình', time: dateTime(p.createdAt || p.start), tone: 'info', description: p.createdBy },
          ].filter(Boolean)}
        />
      </div>
    </div>
  )
}
