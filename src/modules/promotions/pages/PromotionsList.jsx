import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { BadgePercent, Copy, Pause, Play, Plus, Receipt, Square, Ticket, TrendingDown, AlertTriangle } from 'lucide-react'
import {
  PageHeader, Card, FilterBar, Table, Tabs, Select, Badge, StatusBadge, Button, IconButton, StatCard, Progress, Drawer,
  KeyValue, EmptyState, Money, Alert, LotChip, ReasonModal, Timeline, useToast,
} from '@/components/ui'
import { useSession } from '@/lib/session'
import { date, dateTime, number } from '@/lib/format'
import { lotOf, productOf } from '@/mocks/data'
import { PROMO_TYPES, PROMO_STATUS, PROMO_CHANNELS, CUSTOMER_GROUPS, STACK_RULES, valueText, conditionText, SELLABLE } from '../mocks'
import { usePromotions, nextPromoId } from '../components/store'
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
  const { can, user } = useSession()
  const [list, setList] = usePromotions()
  const [q, setQ] = useState('')
  const [type, setType] = useState('')
  const [tab, setTab] = useState('all')
  const [openId, setOpenId] = useState(null)
  const [endId, setEndId] = useState(null)
  const canEdit = can('discount.override') || can('store.config')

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
  const running = count('running')
  const usedToday = list.reduce((s, p) => s + (p.usedToday ?? 0), 0)
  const discountMonth = list.filter((p) => p.status !== 'ended').reduce((s, p) => s + p.discountTotal, 0)

  const update = (id, patch) => setList((l) => l.map((p) => (p.id === id ? { ...p, ...patch } : p)))
  const togglePause = (p) => {
    const next = p.status === 'paused' ? 'running' : 'paused'
    update(p.id, { status: next })
    toast(next === 'paused' ? `Đã tạm dừng “${p.name}”` : `Đã chạy lại “${p.name}”`)
  }
  const duplicate = (p) => {
    const id = nextPromoId()
    setList((l) => [{ ...p, id, name: `${p.name} (bản sao)`, code: p.code ? `${p.code}2` : null, status: 'draft', used: 0, usedToday: 0, discountTotal: 0, createdBy: user.name }, ...l])
    toast(`Đã nhân bản thành ${id} (nháp)`)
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
    { key: 'type', header: 'Loại', render: (p) => <Badge tone={PROMO_TYPES[p.type].tone} dot={false}>{PROMO_TYPES[p.type].icon} {PROMO_TYPES[p.type].label}</Badge> },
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
              disabled={!canEdit}
              onClick={() => togglePause(p)}
            />
          )}
          <IconButton size="sm" icon={Copy} label="Nhân bản" onClick={() => duplicate(p)} />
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
        subtitle="Mã giảm giá, combo, ưu đãi theo đơn, phí ship, giá sỉ và giảm giá hàng gần hết hạn"
        breadcrumbs={[{ label: 'Khách hàng' }, { label: 'Khuyến mãi' }]}
        actions={
          <Button icon={Plus} onClick={() => navigate('/app/promotions/new')} disabled={!canEdit} title={canEdit ? undefined : 'Cần quyền giảm giá / cấu hình cửa hàng'}>
            Tạo khuyến mãi
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Đang chạy" value={running} icon={BadgePercent} tone="fresh" hint={`${count('scheduled')} lên lịch`} />
        <StatCard label="Lượt dùng hôm nay" value={number(usedToday)} icon={Ticket} tone="info" delta={12} hint="so với hôm qua" />
        <StatCard label="Tổng giảm tháng này" value={<Money value={discountMonth} />} icon={TrendingDown} tone="warning" hint="đã trừ vào doanh thu" />
        <StatCard label="Đơn có khuyến mãi" value="38,4%" icon={Receipt} tone="primary" delta={3.1} hint="tỷ lệ đơn" />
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
              title="Không có chương trình phù hợp"
              description="Thử đổi bộ lọc hoặc tạo chương trình khuyến mãi mới."
              action={<Button size="sm" icon={Plus} onClick={() => navigate('/app/promotions/new')}>Tạo khuyến mãi</Button>}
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
                <Button variant="danger" icon={Square} disabled={!canEdit} onClick={() => setEndId(open.id)}>
                  Kết thúc sớm
                </Button>
              )}
              <Button variant="secondary" icon={Copy} onClick={() => duplicate(open)}>
                Nhân bản
              </Button>
              {['running', 'paused'].includes(open.status) && (
                <Button icon={open.status === 'paused' ? Play : Pause} disabled={!canEdit} onClick={() => togglePause(open)}>
                  {open.status === 'paused' ? 'Chạy lại' : 'Tạm dừng'}
                </Button>
              )}
              {open.status === 'draft' && (
                <Button icon={Play} disabled={!canEdit} onClick={() => { update(open.id, { status: 'scheduled' }); toast('Đã kích hoạt — chương trình sẽ chạy theo lịch') }}>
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
        reasons={['Hết ngân sách', 'Sai cấu hình', 'Hết hàng áp dụng', 'Lô bị khóa / thu hồi']}
        confirmLabel="Kết thúc"
        onConfirm={({ reason }) => {
          update(endTarget.id, { status: 'ended', end: '2026-12-03T09:00' })
          toast(`Đã kết thúc “${endTarget.name}” — ${reason}`)
          setEndId(null)
        }}
      />
    </>
  )
}

function PromoDetail({ p }) {
  const blockedLots = (p.lotIds ?? []).map(lotOf).filter((l) => l && !SELLABLE.includes(l.status))
  return (
    <div className="space-y-5">
      <PromoTicket promo={p} />

      {p.type === 'near_expiry' && (
        <Alert tone={blockedLots.length ? 'danger' : 'warning'} title="Chỉ áp dụng khi lô còn được phép bán">
          {blockedLots.length
            ? `Lô ${blockedLots.map((l) => l.id).join(', ')} đã hết hạn / bị khóa / thu hồi — ưu đãi tự tắt cho lô này.`
            : 'Ưu đãi tự tắt khi lô hết hạn, bị khóa hoặc thu hồi. Không bán hàng quá HSD dù đang khuyến mãi.'}
        </Alert>
      )}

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
          ['Loại', PROMO_TYPES[p.type].label],
          ['Giá trị', <span className="num font-semibold" key="v">{valueText(p)}</span>],
          ['Đơn tối thiểu', p.minOrder ? <Money value={p.minOrder} key="m" /> : 'Không yêu cầu'],
          ['Giảm tối đa', p.maxDiscount ? <Money value={p.maxDiscount} key="x" /> : 'Không giới hạn'],
          ['Bắt đầu', <span className="num" key="s">{dateTime(p.start)}</span>],
          ['Kết thúc', <span className="num" key="e">{dateTime(p.end)}</span>],
          ['Giới hạn tổng', p.usageLimit ? <span className="num" key="u">{number(p.usageLimit)} lượt</span> : 'Không giới hạn'],
          ['Mỗi khách', p.perCustomer ? <span className="num" key="pc">{p.perCustomer} lượt</span> : 'Không giới hạn'],
          ['Kênh', p.channels.map((c) => PROMO_CHANNELS[c]).join(', ')],
          ['Nhóm khách', p.groups.length ? p.groups.map((g) => CUSTOMER_GROUPS[g]).join(', ') : 'Tất cả khách'],
          ['Kết hợp ưu đãi', STACK_RULES[p.stack]],
          ['Độ ưu tiên', <span className="num" key="pr">{p.priority}</span>],
        ]}
      />

      {p.comboItems && (
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Thành phần combo</p>
          <ul className="divide-y divide-line border border-line rounded-lg">
            {p.comboItems.map((it) => {
              const pr = productOf(it.productId)
              return (
                <li key={it.productId} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{pr?.image} {pr?.name}</span>
                  <span className="num text-ink-muted">{it.weight ? `${it.weight} g` : `x${it.qty}`}</span>
                </li>
              )
            })}
            <li className="flex items-center justify-between px-3 py-2 text-sm font-semibold bg-surface-muted">
              <span>Giá combo</span>
              <Money value={p.comboPrice} />
            </li>
          </ul>
        </div>
      )}

      {p.wholesalePrices && (
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Bảng giá sỉ</p>
          <ul className="divide-y divide-line border border-line rounded-lg">
            {p.wholesalePrices.map((w) => {
              const pr = productOf(w.productId)
              return (
                <li key={w.productId} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span>{pr?.name}</span>
                  <span className="text-right">
                    <span className="num text-xs text-ink-subtle line-through mr-2">{number(pr?.price)} ₫</span>
                    <Money value={w.price} strong />
                    <span className="text-xs text-ink-subtle">/kg</span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>
      )}

      {p.lotIds && (
        <div>
          <p className="text-xs font-medium text-ink-muted mb-2">Lô áp dụng</p>
          <div className="flex flex-wrap gap-2">
            {p.lotIds.map((id) => (
              <LotChip key={id} lot={lotOf(id)} to={`/app/trace?q=${id}`} />
            ))}
          </div>
          {p.tiers && (
            <p className="text-xs text-ink-muted mt-2">
              Bậc giảm: {p.tiers.map((t) => `còn ≤ ${t.hoursLeft} giờ: −${t.pct}%`).join(' · ')}
            </p>
          )}
        </div>
      )}

      <div>
        <p className="text-xs font-medium text-ink-muted mb-2">Nhật ký</p>
        <Timeline
          items={[
            p.status === 'paused' && { title: 'Tạm dừng', time: '08:15 03/12', tone: 'warning', description: 'Trần Văn Phúc · Hết hàng sườn non lô cũ' },
            p.status === 'ended' && { title: 'Kết thúc', time: dateTime(p.end), tone: 'neutral', icon: AlertTriangle },
            p.status !== 'draft' && { title: 'Kích hoạt', time: dateTime(p.start), tone: 'fresh', description: p.createdBy },
            { title: 'Tạo chương trình', time: date(p.start), tone: 'info', description: p.createdBy },
          ].filter(Boolean)}
        />
      </div>
    </div>
  )
}
