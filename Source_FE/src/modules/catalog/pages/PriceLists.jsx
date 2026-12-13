import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { CalendarClock, Copy, Lock, Percent, Play, Plus, Save, Tags, X } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, CardHeader, ConfirmDialog, EmptyState, Field, FilterBar, IconButton, Input, Modal, Money, PageHeader,
  ProductThumb, ReasonModal, Select, StatCard, StatusBadge, Table, unitLabel, useToast,
} from '@/components/ui'
import { date, diffPct, money, number, pct } from '@/lib/format'
import { useSession } from '@/lib/session'
import { lineLabel, optionOf, productOf, TODAY } from '@/mocks/data'
import {
  CHANNEL_OPTIONS, channelLabel, costOf, GROUP_OPTIONS, groupLabel, initialPriceLists, initialScheduledPrices, listPriceOf, PRICE_LIST_STATUS,
  PRICE_REASONS, priceKey,
} from '../mocks'

const roundK = (v) => Math.round(v / 1000) * 1000

export default function PriceLists() {
  const toast = useToast()
  const { can, user } = useSession()
  const canPrice = can('price.edit')
  const lockTitle = canPrice ? undefined : 'Bạn không có quyền sửa giá bán (price.edit)'

  const [lists, setLists] = useState(initialPriceLists)
  const [scheduled, setScheduled] = useState(initialScheduledPrices)
  const [selectedId, setSelectedId] = useState('BG-LE')
  const [channelFilter, setChannelFilter] = useState('')
  const [groupFilter, setGroupFilter] = useState('')
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState({})
  const [effective, setEffective] = useState(TODAY)
  const [reasonOpen, setReasonOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [bulkOpen, setBulkOpen] = useState(false)
  const [activateOpen, setActivateOpen] = useState(false)
  const [cancelSch, setCancelSch] = useState(null)

  const visibleLists = lists.filter((l) => (!channelFilter || l.channel === channelFilter) && (!groupFilter || l.group === groupFilter))
  const list = lists.find((l) => l.id === selectedId)
  const schedOf = (listId, key) => scheduled.find((s) => s.listId === listId && priceKey(s) === key)

  const rows = useMemo(() => {
    if (!list) return []
    const q = search.trim().toLowerCase()
    // Mỗi dòng = 1 sản phẩm (sơ chế sẵn / combo) hoặc 1 quy cách của hàng cắt
    return list.items
      .map((it) => {
        const product = productOf(it.productId)
        return { ...it, id: priceKey(it), product, option: optionOf(product, it.optionId), base: listPriceOf(it), cost: costOf(it) }
      })
      .filter((r) => r.product && (!q || `${r.product.name} ${r.product.sku} ${r.option?.label ?? ''}`.toLowerCase().includes(q)))
  }, [list, search])

  const itemOf = (key) => list?.items.find((i) => priceKey(i) === key)

  const changed = Object.entries(draft).filter(([key, v]) => Number(v) > 0 && itemOf(key)?.price !== Number(v))

  const selectList = (id) => {
    setSelectedId(id)
    setDraft({})
    setSearch('')
  }

  const commit = ({ reason, note }) => {
    const future = effective > TODAY
    const why = note ? `${reason} — ${note}` : reason
    if (future) {
      setScheduled((s) => [
        ...s.filter((x) => !(x.listId === list.id && changed.some(([key]) => key === priceKey(x)))),
        ...changed.map(([key, v]) => {
          const it = itemOf(key)
          return { id: `sch-${key}-${Date.now()}`, listId: list.id, productId: it.productId, optionId: it.optionId, oldPrice: it.price, newPrice: Number(v), effectiveFrom: effective, by: user.name, reason: why }
        }),
      ])
      toast(`Đã lên lịch ${changed.length} giá mới từ ${date(effective)}`)
    } else {
      const map = Object.fromEntries(changed.map(([key, v]) => [key, Number(v)]))
      setLists((ls) => ls.map((l) => (l.id === list.id ? { ...l, items: l.items.map((i) => (map[priceKey(i)] ? { ...i, price: map[priceKey(i)] } : i)) } : l)))
      toast(`Đã cập nhật ${changed.length} giá trong “${list.name}”`)
    }
    setDraft({})
    setReasonOpen(false)
  }

  const applyNow = (s) => {
    setLists((ls) => ls.map((l) => (l.id === s.listId ? { ...l, items: l.items.map((i) => (priceKey(i) === priceKey(s) ? { ...i, price: s.newPrice } : i)) } : l)))
    setScheduled((x) => x.filter((y) => y.id !== s.id))
    toast(`Đã áp dụng ngay giá mới cho ${lineLabel(s)}`)
  }

  const upcoming = [...scheduled].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))

  return (
    <div>
      <PageHeader
        title="Bảng giá"
        subtitle="Giá bán theo kênh và nhóm khách — thịt cắt theo từng quy cách, hàng sơ chế sẵn / set theo sản phẩm; lên lịch giá tương lai."
        breadcrumbs={[{ label: 'Sản phẩm', to: '/app/products' }, { label: 'Bảng giá' }]}
        actions={
          <Button icon={Plus} disabled={!canPrice} title={lockTitle} onClick={() => setCreateOpen(true)}>
            Tạo bảng giá
          </Button>
        }
      />

      {!canPrice && (
        <Alert tone="warning" title="Chế độ chỉ xem" className="mb-6">
          Vai trò hiện tại không có quyền <span className="font-medium">Sửa giá bán</span>. Các ô giá và thao tác lên lịch bị khóa.
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Bảng giá đang áp dụng" value={lists.filter((l) => l.status === 'active').length} icon={Tags} tone="fresh" />
        <StatCard label="Bảng giá nháp" value={lists.filter((l) => l.status === 'draft').length} icon={Tags} />
        <StatCard label="Giá đã lên lịch" value={scheduled.length} icon={CalendarClock} tone="info" hint={upcoming[0] ? `gần nhất ${date(upcoming[0].effectiveFrom)}` : undefined} />
        <StatCard label="Kênh × nhóm khách" value={`${CHANNEL_OPTIONS.length} × ${GROUP_OPTIONS.length}`} icon={Percent} hint="Website / Đơn đặt · Lẻ / Sỉ" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <Card padded={false}>
          <div className="p-4 border-b border-line flex gap-2">
            <Select size="sm" value={channelFilter} onChange={(e) => setChannelFilter(e.target.value)} placeholder="Mọi kênh" options={CHANNEL_OPTIONS} />
            <Select size="sm" value={groupFilter} onChange={(e) => setGroupFilter(e.target.value)} placeholder="Mọi nhóm khách" options={GROUP_OPTIONS} />
          </div>
          {visibleLists.length === 0 ? (
            <EmptyState icon={Tags} title="Không có bảng giá" description="Không có bảng giá phù hợp bộ lọc." />
          ) : (
            <ul className="divide-y divide-line">
              {visibleLists.map((l) => {
                const nSch = scheduled.filter((s) => s.listId === l.id).length
                return (
                  <li key={l.id}>
                    <button type="button" onClick={() => selectList(l.id)} className={clsx('w-full text-left px-4 py-3 transition', l.id === selectedId ? 'bg-primary-soft/50 border-l-2 border-primary' : 'hover:bg-surface-muted border-l-2 border-transparent')}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium text-ink">{l.name}</p>
                        <StatusBadge map={PRICE_LIST_STATUS} value={l.status} />
                      </div>
                      <p className="text-xs text-ink-muted mt-1">
                        {channelLabel(l.channel)} · {groupLabel(l.group)}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5 text-xs text-ink-subtle">
                        <span className="num">{new Set(l.items.map((i) => i.productId)).size} SP · {l.items.length} giá</span>·<span>Từ {date(l.effectiveFrom)}</span>
                        {nSch > 0 && (
                          <Badge tone="info" icon={CalendarClock}>
                            {nSch} sắp đổi
                          </Badge>
                        )}
                        {l.isDefault && <Badge dot={false}>Mặc định</Badge>}
                      </div>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        <Card padded={false} className="lg:col-span-2">
          {!list ? (
            <EmptyState icon={Tags} title="Chọn một bảng giá" description="Chọn bảng giá bên trái để xem và chỉnh giá." />
          ) : (
            <>
              <div className="p-5 border-b border-line">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">{list.name}</h2>
                      <StatusBadge map={PRICE_LIST_STATUS} value={list.status} />
                    </div>
                    <p className="text-xs text-ink-muted mt-1">
                      <span className="num">{list.id}</span> · {channelLabel(list.channel)} · {groupLabel(list.group)} · hiệu lực từ {date(list.effectiveFrom)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {list.status === 'draft' && (
                      <Button size="sm" variant="fresh" icon={Play} disabled={!canPrice} title={lockTitle} onClick={() => setActivateOpen(true)}>
                        Kích hoạt
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" icon={Percent} disabled={!canPrice} title={lockTitle} onClick={() => setBulkOpen(true)}>
                      Điều chỉnh theo %
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={Copy}
                      disabled={!canPrice}
                      title={lockTitle}
                      onClick={() => {
                        const id = `BG-${Date.now().toString().slice(-4)}`
                        setLists((ls) => [...ls, { ...list, id, name: `${list.name} (bản sao)`, status: 'draft', isDefault: false, items: list.items.map((i) => ({ ...i })) }])
                        selectList(id)
                        toast('Đã sao chép thành bảng giá nháp')
                      }}
                    >
                      Sao chép
                    </Button>
                  </div>
                </div>
              </div>
              <FilterBar search={search} onSearch={setSearch} placeholder="Tìm sản phẩm trong bảng giá…" className="!border-b" actions={!canPrice && <span className="text-xs text-ink-subtle inline-flex items-center gap-1"><Lock className="size-3" /> Chỉ xem</span>} />
              <Table
                dense
                rows={rows}
                columns={[
                  {
                    key: 'p',
                    header: 'Sản phẩm',
                    render: (r) => (
                      <Link to={`/app/products/${r.productId}`} className="flex items-center gap-2.5 min-w-48 hover:text-primary">
                        <ProductThumb product={r.product} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {r.product.name}
                            {r.option && (
                              <Badge dot={false} className="ml-1.5 align-middle">
                                {r.option.label}
                              </Badge>
                            )}
                          </p>
                          <p className="num text-[11px] text-ink-subtle">
                            {r.product.sku}
                            {!r.option && ` · ${unitLabel(r.product.unit).replace('/', '1 ')}`}
                          </p>
                        </div>
                      </Link>
                    ),
                  },
                  { key: 'base', header: 'Giá niêm yết', align: 'right', render: (r) => <Money value={r.base} muted /> },
                  {
                    key: 'price',
                    header: 'Giá bảng',
                    align: 'right',
                    render: (r) =>
                      canPrice ? (
                        <div className="w-32 ml-auto">
                          <Input
                            size="sm"
                            type="number"
                            value={draft[r.id] ?? r.price}
                            onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                            className={clsx('num text-right', draft[r.id] != null && Number(draft[r.id]) !== r.price && 'border-warning bg-warning-soft')}
                          />
                        </div>
                      ) : (
                        <Money value={r.price} strong />
                      ),
                  },
                  {
                    key: 'diff',
                    header: 'So niêm yết',
                    align: 'right',
                    render: (r) => {
                      const d = diffPct(r.base, Number(draft[r.id] ?? r.price))
                      return <span className={clsx('num text-xs', Math.abs(d) < 0.05 ? 'text-ink-subtle' : d > 0 ? 'text-ink' : 'text-info')}>{pct(d)}</span>
                    },
                  },
                  {
                    key: 'margin',
                    header: 'Biên LN',
                    align: 'right',
                    render: (r) => {
                      const v = Number(draft[r.id] ?? r.price)
                      const m = v ? ((v - r.cost) / v) * 100 : 0
                      return (
                        <Can perm="cost.view" mode="mask">
                          <span className={clsx('num text-xs font-medium', m < 20 ? 'text-danger' : m < 25 ? 'text-warning' : 'text-fresh')}>{number(m, 1)}%</span>
                        </Can>
                      )
                    },
                  },
                  {
                    key: 'sch',
                    header: 'Lên lịch',
                    render: (r) => {
                      const s = schedOf(list.id, r.id)
                      if (!s) return <span className="text-xs text-ink-subtle">—</span>
                      return (
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
                          <Badge tone="info" icon={CalendarClock}>{date(s.effectiveFrom).slice(0, 5)}</Badge>
                          <Money value={s.newPrice} strong />
                        </span>
                      )
                    },
                  },
                ]}
                empty={<EmptyState title="Không có sản phẩm" description={search ? 'Không có sản phẩm khớp từ khóa.' : 'Bảng giá chưa có sản phẩm.'} />}
              />
              {canPrice && changed.length > 0 && (
                <div className="flex flex-wrap items-end gap-3 p-4 border-t border-line bg-warning-soft/50 rounded-b-lg">
                  <p className="text-sm mr-auto">
                    <span className="font-semibold num">{changed.length}</span> giá đã thay đổi
                  </p>
                  <Field label="Áp dụng từ ngày">
                    <Input size="sm" type="date" min={TODAY} value={effective} onChange={(e) => setEffective(e.target.value)} className="w-40" />
                  </Field>
                  <Button size="sm" variant="ghost" onClick={() => setDraft({})}>
                    Bỏ thay đổi
                  </Button>
                  <Button size="sm" icon={effective > TODAY ? CalendarClock : Save} onClick={() => setReasonOpen(true)}>
                    {effective > TODAY ? 'Lên lịch giá mới' : 'Lưu giá'}
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      <Card padded={false} className="mt-6">
        <div className="p-5 pb-0">
          <CardHeader title="Giá đã lên lịch" subtitle="Tự động áp dụng vào 00:00 ngày hiệu lực. Có thể hủy hoặc áp dụng sớm." />
        </div>
        <Table
          rows={upcoming}
          columns={[
            { key: 'eff', header: 'Áp dụng từ', render: (s) => <Badge tone="info" icon={CalendarClock}>{date(s.effectiveFrom)}</Badge> },
            { key: 'list', header: 'Bảng giá', render: (s) => <button type="button" className="text-left hover:text-primary" onClick={() => selectList(s.listId)}>{lists.find((l) => l.id === s.listId)?.name ?? s.listId}</button> },
            { key: 'p', header: 'Sản phẩm / quy cách', render: (s) => lineLabel(s) },
            {
              key: 'chg',
              header: 'Giá hiện tại → mới',
              align: 'right',
              render: (s) => (
                <span className="whitespace-nowrap">
                  <Money value={s.oldPrice} muted /> → <Money value={s.newPrice} strong />{' '}
                  <span className={clsx('num text-xs', s.newPrice > s.oldPrice ? 'text-warning' : 'text-fresh')}>({pct(diffPct(s.oldPrice, s.newPrice))})</span>
                </span>
              ),
            },
            { key: 'by', header: 'Người tạo', render: (s) => <span className="whitespace-nowrap">{s.by}</span> },
            { key: 'reason', header: 'Lý do', render: (s) => <span className="text-xs text-ink-muted">{s.reason}</span> },
            {
              key: 'act',
              header: '',
              align: 'right',
              render: (s) => (
                <div className="flex justify-end gap-1">
                  <Button size="xs" variant="secondary" disabled={!canPrice} title={lockTitle} onClick={() => applyNow(s)}>
                    Áp dụng ngay
                  </Button>
                  <IconButton size="sm" icon={X} label="Hủy giá đã lên lịch" disabled={!canPrice} onClick={() => setCancelSch(s)} />
                </div>
              ),
            },
          ]}
          empty={<EmptyState icon={CalendarClock} title="Không có giá nào được lên lịch" description="Chỉnh giá trong bảng giá và chọn ngày áp dụng trong tương lai để lên lịch." />}
        />
      </Card>

      <ReasonModal
        open={reasonOpen}
        onClose={() => setReasonOpen(false)}
        onConfirm={commit}
        title="Xác nhận thay đổi giá"
        description={list ? `${changed.length} giá trong “${list.name}” sẽ ${effective > TODAY ? `áp dụng từ ${date(effective)}` : 'áp dụng ngay'}.` : ''}
        reasons={PRICE_REASONS}
        confirmLabel={effective > TODAY ? 'Lên lịch' : 'Lưu giá'}
      />
      {bulkOpen && list && (
        <BulkAdjustModal
          list={list}
          onClose={() => setBulkOpen(false)}
          onApply={(percent, rounding) => {
            const next = {}
            list.items.forEach((i) => {
              const v = i.price * (1 + percent / 100)
              next[priceKey(i)] = rounding ? roundK(v) : Math.round(v)
            })
            setDraft(next)
            setBulkOpen(false)
            toast(`Đã tính giá mới ${pct(percent)} — kiểm tra rồi bấm Lưu`)
          }}
        />
      )}
      {createOpen && (
        <CreateListModal
          lists={lists}
          onClose={() => setCreateOpen(false)}
          onCreate={(l) => {
            setLists((ls) => [...ls, l])
            selectList(l.id)
            setCreateOpen(false)
            toast(`Đã tạo bảng giá “${l.name}”`)
          }}
        />
      )}
      <ConfirmDialog
        open={activateOpen}
        onClose={() => setActivateOpen(false)}
        title="Kích hoạt bảng giá?"
        description={list ? `“${list.name}” sẽ ${list.effectiveFrom > TODAY ? `tự động áp dụng từ ${date(list.effectiveFrom)}` : 'áp dụng ngay'} cho ${channelLabel(list.channel)} · ${groupLabel(list.group)}.` : ''}
        confirmLabel="Kích hoạt"
        onConfirm={() => {
          setLists((ls) => ls.map((l) => (l.id === list.id ? { ...l, status: l.effectiveFrom > TODAY ? 'scheduled' : 'active' } : l)))
          setActivateOpen(false)
          toast('Đã kích hoạt bảng giá')
        }}
      />
      <ConfirmDialog
        open={!!cancelSch}
        onClose={() => setCancelSch(null)}
        danger
        title="Hủy giá đã lên lịch?"
        description={cancelSch ? `Giá ${money(cancelSch.newPrice)} cho ${lineLabel(cancelSch)} dự kiến từ ${date(cancelSch.effectiveFrom)} sẽ bị hủy.` : ''}
        confirmLabel="Hủy giá"
        onConfirm={() => {
          setScheduled((s) => s.filter((x) => x.id !== cancelSch.id))
          setCancelSch(null)
          toast('Đã hủy giá đã lên lịch')
        }}
      />
    </div>
  )
}

function BulkAdjustModal({ list, onClose, onApply }) {
  const [percent, setPercent] = useState(5)
  const [rounding, setRounding] = useState(true)
  const sample = list.items.slice(0, 3)
  return (
    <Modal
      open
      onClose={onClose}
      title="Điều chỉnh giá theo %"
      subtitle={list.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button disabled={!Number(percent)} onClick={() => onApply(Number(percent), rounding)}>
            Tính giá mới
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Tăng / giảm" hint="Số âm để giảm giá. Giá mới chưa được lưu cho đến khi bạn xác nhận.">
          <Input type="number" value={percent} onChange={(e) => setPercent(e.target.value)} suffix="%" className="num" />
        </Field>
        <Select
          value={rounding ? 'k' : 'none'}
          onChange={(e) => setRounding(e.target.value === 'k')}
          options={[
            { value: 'k', label: 'Làm tròn đến 1.000 ₫' },
            { value: 'none', label: 'Không làm tròn' },
          ]}
        />
        <div className="rounded-lg border border-line divide-y divide-line">
          {sample.map((i) => {
            const v = i.price * (1 + (Number(percent) || 0) / 100)
            return (
              <div key={priceKey(i)} className="flex justify-between px-3 py-2 text-sm">
                <span>{lineLabel(i)}</span>
                <span>
                  <Money value={i.price} muted /> → <Money value={rounding ? roundK(v) : v} strong />
                </span>
              </div>
            )
          })}
          {list.items.length > 3 && <p className="px-3 py-2 text-xs text-ink-subtle">… và {list.items.length - 3} dòng giá khác</p>}
        </div>
      </div>
    </Modal>
  )
}

function CreateListModal({ lists, onClose, onCreate }) {
  const [f, setF] = useState({ name: '', channel: 'web', group: 'retail', effectiveFrom: TODAY, source: lists[0]?.id ?? '', adjust: 0 })
  const [touched, setTouched] = useState(false)
  const s = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const src = lists.find((l) => l.id === f.source)
  const dup = lists.find((l) => l.status === 'active' && l.channel === f.channel && l.group === f.group)
  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title="Tạo bảng giá"
      subtitle="Bảng giá mới được tạo ở trạng thái Nháp; kích hoạt khi đã kiểm tra."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            onClick={() => {
              setTouched(true)
              if (!f.name.trim() || !src) return
              const k = 1 + (Number(f.adjust) || 0) / 100
              onCreate({
                id: `BG-${Date.now().toString().slice(-4)}`,
                name: f.name.trim(),
                channel: f.channel,
                group: f.group,
                status: 'draft',
                effectiveFrom: f.effectiveFrom,
                items: src.items.map((i) => ({ ...i, price: roundK(i.price * k) })),
              })
            }}
          >
            Tạo bảng giá
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên bảng giá" required className="sm:col-span-2" error={touched && !f.name.trim() ? 'Nhập tên bảng giá' : undefined}>
          <Input autoFocus value={f.name} onChange={s('name')} placeholder="VD: Giá sỉ nhà hàng 2027" />
        </Field>
        <Field label="Kênh bán">
          <Select value={f.channel} onChange={s('channel')} options={CHANNEL_OPTIONS} />
        </Field>
        <Field label="Nhóm khách">
          <Select value={f.group} onChange={s('group')} options={GROUP_OPTIONS} />
        </Field>
        <Field label="Sao chép giá từ">
          <Select value={f.source} onChange={s('source')} options={lists.map((l) => ({ value: l.id, label: l.name }))} />
        </Field>
        <Field label="Điều chỉnh so với bảng nguồn" hint="Làm tròn đến 1.000 ₫">
          <Input type="number" value={f.adjust} onChange={s('adjust')} suffix="%" className="num" />
        </Field>
        <Field label="Hiệu lực từ">
          <Input type="date" min={TODAY} value={f.effectiveFrom} onChange={s('effectiveFrom')} />
        </Field>
      </div>
      {dup && (
        <Alert tone="info" className="mt-4">
          Đã có bảng giá đang áp dụng cho tổ hợp này: <span className="font-medium">{dup.name}</span>. Khi kích hoạt, bảng mới sẽ được ưu tiên từ ngày hiệu lực.
        </Alert>
      )}
    </Modal>
  )
}
