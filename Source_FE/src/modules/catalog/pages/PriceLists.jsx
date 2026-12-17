import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { Archive, Copy, Lock, Percent, Play, Plus, Save, Star, Tags } from 'lucide-react'
import {
  Alert, Badge, Button, Can, Card, ConfirmDialog, EmptyState, Field, FilterBar, Input, Modal, Money, PageHeader, ProductThumb, ReasonModal,
  Select, StatCard, StatusBadge, Table, unitLabel, useToast,
} from '@/components/ui'
import { date, diffPct, number, pct } from '@/lib/format'
import { productEmoji } from '@/lib/look'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { priceListsApi } from '../api'
import { channelLabel, isPositiveVnd, optionPrice, parseVnd, PRICE_LIST_STATUS, PRICE_REASONS } from '../mocks'

const adjustedPrice = (item, percent, rounding) => {
  const v = item.price * (1 + percent / 100)
  return rounding && item.type !== 'cut' ? Math.max(1000, Math.round(v / 1000) * 1000) : Math.max(1, Math.round(v))
}
/** Ngày hôm nay theo máy (YYYY-MM-DD) — bảng giá dùng ngày thật như database */
const today = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const lineName = (it) => it.type === 'cut' ? `${it.name} · giá / 100 g` : it.name
const priceValue = (item, raw) => item?.type === 'cut' ? parseVnd(raw) : Number(raw)

export default function PriceLists() {
  const toast = useToast()
  const { can } = useSession()
  const canPrice = can('price.edit')
  const lockTitle = canPrice ? undefined : 'Bạn không có quyền sửa giá bán (price.edit)'

  const lists = useLoad(() => priceListsApi.list(), [])
  const all = useMemo(() => lists.data ?? [], [lists.data])
  const [pickedId, setPickedId] = useState(null)
  const selectedId = pickedId ?? (all.find((l) => l.isDefault) ?? all[0])?.id ?? null
  const detail = useLoad(() => (selectedId ? priceListsApi.get(selectedId) : Promise.resolve(null)), [selectedId])
  const list = detail.data?.id === selectedId ? detail.data : null

  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState({})
  const [reasonOpen, setReasonOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(null) // null | { source?: list }
  const [bulkOpen, setBulkOpen] = useState(false)
  const [confirm, setConfirm] = useState(null) // 'activate' | 'archive'
  const [busy, setBusy] = useState(false)

  const visibleLists = all
  const editable = canPrice && list && list.status !== 'archived'

  const rows = useMemo(() => {
    if (!list) return []
    const q = search.trim().toLowerCase()
    // Mỗi dòng là một sản phẩm; với thịt cắt vẫn có thể tìm theo tên quy cách.
    return list.items.filter((r) => !q || `${r.name} ${r.sku} ${(r.options ?? []).map((o) => o.label).join(' ')}`.toLowerCase().includes(q))
  }, [list, search])

  const itemOf = (id) => list?.items.find((i) => i.id === Number(id))
  const validDraftPrice = (id, v) => {
    const item = itemOf(id)
    const price = priceValue(item, v)
    return item?.type === 'cut' ? isPositiveVnd(price) : price > 0
  }
  const changed = Object.entries(draft).filter(([id, v]) => validDraftPrice(id, v) && itemOf(id)?.price !== priceValue(itemOf(id), v))
  const invalid = Object.entries(draft).some(([id, v]) => !validDraftPrice(id, v))

  const selectList = (id) => {
    setPickedId(id)
    setDraft({})
    setSearch('')
  }

  /** Chạy thao tác API, báo lỗi bằng toast; trả kết quả hoặc undefined */
  const run = async (fn) => {
    setBusy(true)
    try {
      return await fn()
    } catch (e) {
      toast(e.message, 'danger')
    } finally {
      setBusy(false)
    }
  }

  const commit = async ({ reason, note }) => {
    const saved = await run(() =>
      priceListsApi.updatePrices(list.id, changed.map(([id, v]) => ({ id: Number(id), price: priceValue(itemOf(id), v) })), note ? `${reason} — ${note}` : reason),
    )
    setReasonOpen(false)
    if (!saved) return
    detail.setData(saved)
    setDraft({})
    toast(`Đã cập nhật ${changed.length} giá trong “${list.name}”`)
  }

  const action = async (kind) => {
    const fn = { activate: priceListsApi.activate, default: priceListsApi.setDefault, archive: priceListsApi.archive }[kind]
    const saved = await run(() => fn(list.id))
    setConfirm(null)
    if (!saved) return
    detail.setData(saved)
    lists.reload()
    toast({ activate: 'Đã kích hoạt bảng giá — áp dụng từ hôm nay', default: `“${list.name}” là bảng giá mặc định`, archive: 'Đã ngừng dùng bảng giá' }[kind])
  }

  const create = async (body) => {
    const saved = await run(() => priceListsApi.create(body))
    if (!saved) return
    setCreateOpen(null)
    lists.reload()
    selectList(saved.id)
    toast(`Đã tạo bảng giá nháp “${saved.name}” (${saved.lineCount} dòng giá)`)
  }

  const count = (st) => all.filter((l) => l.status === st).length

  return (
    <div>
      <PageHeader
        title="Bảng giá"
        subtitle="Giá bán trên website — thịt cắt theo từng quy cách, hàng đóng sẵn / set theo sản phẩm. Sửa giá có hiệu lực ngay."
        breadcrumbs={[{ label: 'Sản phẩm', to: '/app/products' }, { label: 'Bảng giá' }]}
        actions={
          <Button icon={Plus} disabled={!canPrice} title={lockTitle} onClick={() => setCreateOpen({})}>
            Tạo bảng giá
          </Button>
        }
      />

      {!canPrice && (
        <Alert tone="warning" title="Chế độ chỉ xem" className="mb-6">
          Vai trò hiện tại không có quyền <span className="font-medium">Sửa giá bán</span>. Các ô giá và thao tác bị khóa.
        </Alert>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard label="Bảng giá đang áp dụng" value={count('active')} icon={Tags} tone="fresh" />
        <StatCard label="Bảng giá nháp" value={count('draft')} icon={Tags} />
        <StatCard label="Ngừng dùng" value={count('archived')} icon={Archive} />
        <StatCard label="Kênh bán" value="Website" icon={Percent} hint="Áp dụng duy nhất cho website" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3 items-start">
        <Card padded={false}>
          {lists.error ? (
            <EmptyState icon={Tags} title="Không tải được bảng giá" description={lists.error.message} action={<Button size="sm" variant="secondary" onClick={lists.reload}>Thử lại</Button>} />
          ) : visibleLists.length === 0 ? (
            <EmptyState icon={Tags} title={lists.loading ? 'Đang tải…' : 'Không có bảng giá'} description={lists.loading ? undefined : 'Không có bảng giá phù hợp bộ lọc.'} />
          ) : (
            <ul className="divide-y divide-line">
              {visibleLists.map((l) => (
                <li key={l.id}>
                  <button
                    type="button"
                    onClick={() => selectList(l.id)}
                    className={clsx(
                      'w-full text-left px-4 py-3 transition',
                      l.id === selectedId ? 'bg-primary-soft/50 border-l-2 border-primary' : 'hover:bg-surface-muted border-l-2 border-transparent',
                      l.status === 'archived' && 'opacity-60',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-ink">{l.name}</p>
                      <StatusBadge map={PRICE_LIST_STATUS} value={l.status} />
                    </div>
                    <p className="text-xs text-ink-muted mt-1">{channelLabel(l.channel)}</p>
                    <div className="flex items-center gap-2 mt-1.5 text-xs text-ink-subtle">
                      <span className="num">
                        {l.productCount} SP · {l.lineCount} giá
                      </span>
                      ·<span>Từ {date(l.effectiveFrom)}</span>
                      {l.isDefault && <Badge dot={false}>Mặc định</Badge>}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card padded={false} className="lg:col-span-2">
          {!selectedId ? (
            <EmptyState icon={Tags} title="Chọn một bảng giá" description="Chọn bảng giá bên trái để xem và chỉnh giá." />
          ) : detail.error ? (
            <EmptyState icon={Tags} title="Không tải được bảng giá" description={detail.error.message} action={<Button size="sm" variant="secondary" onClick={detail.reload}>Thử lại</Button>} />
          ) : !list ? (
            <EmptyState icon={Tags} title="Đang tải…" />
          ) : (
            <>
              <div className="p-5 border-b border-line">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-semibold">{list.name}</h2>
                      <StatusBadge map={PRICE_LIST_STATUS} value={list.status} />
                      {list.isDefault && <Badge tone="primary" icon={Star}>Mặc định</Badge>}
                    </div>
                    <p className="text-xs text-ink-muted mt-1">
                      <span className="num">{list.code}</span> · {channelLabel(list.channel)} · hiệu lực từ {date(list.effectiveFrom)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {list.status === 'draft' && (
                      <Button size="sm" variant="fresh" icon={Play} disabled={!canPrice || busy} title={lockTitle} onClick={() => setConfirm('activate')}>
                        Kích hoạt
                      </Button>
                    )}
                    {list.status === 'active' && !list.isDefault && (
                      <Button size="sm" variant="secondary" icon={Star} disabled={!canPrice || busy} title={lockTitle} onClick={() => action('default')}>
                        Đặt mặc định
                      </Button>
                    )}
                    {list.status !== 'archived' && (
                      <Button size="sm" variant="secondary" icon={Percent} disabled={!editable} title={lockTitle} onClick={() => setBulkOpen(true)}>
                        Điều chỉnh theo %
                      </Button>
                    )}
                    <Button size="sm" variant="secondary" icon={Copy} disabled={!canPrice} title={lockTitle} onClick={() => setCreateOpen({ source: list })}>
                      Sao chép
                    </Button>
                    {list.status !== 'archived' && !list.isDefault && (
                      <Button size="sm" variant="ghost" icon={Archive} disabled={!canPrice || busy} title={lockTitle} onClick={() => setConfirm('archive')}>
                        Ngừng dùng
                      </Button>
                    )}
                  </div>
                </div>
              </div>
              <FilterBar
                search={search}
                onSearch={setSearch}
                placeholder="Tìm sản phẩm trong bảng giá…"
                className="!border-b"
                actions={
                  !editable && (
                    <span className="text-xs text-ink-subtle inline-flex items-center gap-1">
                      <Lock className="size-3" /> {list.status === 'archived' ? 'Bảng đã ngừng dùng' : 'Chỉ xem'}
                    </span>
                  )
                }
              />
              <Table
                dense
                rows={rows}
                rowClassName={(r) => r.productStatus === 'paused' && 'opacity-60'}
                columns={[
                  {
                    key: 'p',
                    header: 'Sản phẩm',
                    render: (r) => (
                      <Link to={`/app/products/${r.productId}`} className="flex items-center gap-2.5 min-w-48 hover:text-primary">
                        <ProductThumb product={{ image: productEmoji(r.sku, r.type) }} size="sm" />
                        <div className="min-w-0">
                          <p className="font-medium truncate">
                            {r.name}
                            {r.type === 'cut' && (
                              <Badge dot={false} className="ml-1.5 align-middle">
                                giá / 100 g
                              </Badge>
                            )}
                          </p>
                          <p className="num text-[11px] text-ink-subtle">
                            {r.sku} · {r.type === 'cut' ? 'giá từng quy cách tự tính từ giá / 100 g' : unitLabel(r.unit).replace('/', '1 ')}
                          </p>
                          {/* Giá quy cách tự tính theo giá đang nhập, làm tròn đến đồng. */}
                          {r.type === 'cut' && r.options?.length > 0 && (
                            <p className="num text-[11px] text-ink-muted">
                              {r.options.map((o) => `${o.label} ${number(optionPrice(priceValue(r, draft[r.id] ?? r.price) || 0, o.grams))}`).join(' · ')}
                            </p>
                          )}
                        </div>
                      </Link>
                    ),
                  },
                  { key: 'base', header: 'Giá niêm yết', align: 'right', render: (r) => <Money value={r.basePrice} muted /> },
                  {
                    key: 'price',
                    header: 'Giá bảng',
                    align: 'right',
                    render: (r) =>
                      editable ? (
                        <div className="w-32 ml-auto">
                          <Input
                            size="sm"
                            type={r.type === 'cut' ? 'text' : 'number'}
                            inputMode={r.type === 'cut' ? 'numeric' : undefined}
                            min={r.type === 'cut' ? undefined : 500}
                            step={r.type === 'cut' ? undefined : 500}
                            value={draft[r.id] ?? r.price}
                            onChange={(e) => setDraft((d) => ({ ...d, [r.id]: e.target.value }))}
                            className={clsx('num text-right', draft[r.id] != null && priceValue(r, draft[r.id]) !== r.price && 'border-warning bg-warning-soft')}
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
                      const d = diffPct(r.basePrice, priceValue(r, draft[r.id] ?? r.price) || 0)
                      return <span className={clsx('num text-xs', Math.abs(d) < 0.05 ? 'text-ink-subtle' : d > 0 ? 'text-ink' : 'text-info')}>{pct(d)}</span>
                    },
                  },
                  {
                    key: 'margin',
                    header: 'Biên LN',
                    align: 'right',
                    render: (r) => {
                      const v = priceValue(r, draft[r.id] ?? r.price)
                      const m = v && r.cost != null ? ((v - (r.type === 'cut' ? r.cost / 10 : r.cost)) / v) * 100 : null
                      return (
                        <Can perm="cost.view" mode="mask">
                          {m == null ? (
                            <span className="text-xs text-ink-subtle">—</span>
                          ) : (
                            <span className={clsx('num text-xs font-medium', m < 20 ? 'text-danger' : m < 25 ? 'text-warning' : 'text-fresh')}>{number(m, 1)}%</span>
                          )}
                        </Can>
                      )
                    },
                  },
                ]}
                empty={<EmptyState title="Không có sản phẩm" description={search ? 'Không có sản phẩm khớp từ khóa.' : 'Bảng giá chưa có sản phẩm.'} />}
              />
              {editable && (changed.length > 0 || invalid) && (
                <div className="flex flex-wrap items-center gap-3 p-4 border-t border-line bg-warning-soft/50 rounded-b-lg">
                  <p className="text-sm mr-auto">
                    <span className="font-semibold num">{changed.length}</span> giá đã thay đổi · áp dụng ngay khi lưu
                    {invalid && <span className="block text-xs text-danger">Ô giá trống hoặc không hợp lệ sẽ bị bỏ qua. Giá thịt cắt phải là số nguyên dương.</span>}
                  </p>
                  <Button size="sm" variant="ghost" onClick={() => setDraft({})}>
                    Bỏ thay đổi
                  </Button>
                  <Button size="sm" icon={Save} disabled={!changed.length || busy} onClick={() => setReasonOpen(true)}>
                    Lưu giá
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>
      </div>

      <ReasonModal
        open={reasonOpen}
        onClose={() => setReasonOpen(false)}
        onConfirm={commit}
        title="Xác nhận thay đổi giá"
        description={list ? `${changed.length} giá trong “${list.name}” sẽ áp dụng ngay. Lý do chỉ để tham khảo — hệ thống chưa lưu lịch sử đổi giá.` : ''}
        reasons={PRICE_REASONS}
        confirmLabel="Lưu giá"
      />
      {bulkOpen && list && (
        <BulkAdjustModal
          list={list}
          onClose={() => setBulkOpen(false)}
          onApply={(percent, rounding) => {
            const next = {}
            list.items.forEach((i) => {
              next[i.id] = adjustedPrice(i, percent, rounding)
            })
            setDraft(next)
            setBulkOpen(false)
            toast(`Đã tính giá mới ${pct(percent)} — kiểm tra rồi bấm Lưu giá`)
          }}
        />
      )}
      {createOpen && <CreateListModal lists={all} source={createOpen.source} busy={busy} onClose={() => setCreateOpen(null)} onCreate={create} />}
      <ConfirmDialog
        open={confirm === 'activate'}
        onClose={() => setConfirm(null)}
        title="Kích hoạt bảng giá?"
        description={list ? `“${list.name}” sẽ áp dụng ngay từ hôm nay cho kênh ${channelLabel(list.channel)}.` : ''}
        confirmLabel="Kích hoạt"
        onConfirm={() => action('activate')}
      />
      <ConfirmDialog
        open={confirm === 'archive'}
        onClose={() => setConfirm(null)}
        danger
        title="Ngừng dùng bảng giá?"
        description={list ? `“${list.name}” sẽ không còn áp cho đơn mới. Các dòng giá vẫn được giữ để xem lại.` : ''}
        confirmLabel="Ngừng dùng"
        onConfirm={() => action('archive')}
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
            { value: 'k', label: 'Làm tròn hàng đóng sẵn / combo đến 1.000 ₫' },
            { value: 'none', label: 'Làm tròn đến đồng' },
          ]}
        />
        {list.items.some((i) => i.type === 'cut') && (
          <p className="text-xs text-ink-muted">Giá / 100 g của thịt cắt luôn được làm tròn đến đồng.</p>
        )}
        <div className="rounded-lg border border-line divide-y divide-line">
          {sample.map((i) => {

            return (
              <div key={i.id} className="flex justify-between px-3 py-2 text-sm">
                <span>{lineName(i)}</span>
                <span>
                  <Money value={i.price} muted /> → <Money value={adjustedPrice(i, Number(percent) || 0, rounding)} strong />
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

function CreateListModal({ lists, source, busy, onClose, onCreate }) {
  const [f, setF] = useState(() => ({
    name: source ? `${source.name} (bản sao)` : '',
    channel: 'web',
    effectiveFrom: today(),
    source: source ? String(source.id) : '',
    adjust: 0,
    rounding: true,
  }))
  const [touched, setTouched] = useState(false)
  const s = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const dup = lists.find((l) => l.status === 'active' && l.channel === 'web')
  return (
    <Modal
      open
      size="lg"
      onClose={onClose}
      title={source ? 'Sao chép bảng giá' : 'Tạo bảng giá'}
      subtitle="Bảng giá mới được tạo ở trạng thái Nháp; kích hoạt khi đã kiểm tra."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button
            disabled={busy}
            onClick={() => {
              setTouched(true)
              if (!f.name.trim()) return
              onCreate({
                name: f.name.trim(),
                channel: f.channel,
                effectiveFrom: f.effectiveFrom,
                sourceId: f.source ? Number(f.source) : null,
                adjustPct: Number(f.adjust) || 0,
                rounding: f.rounding,
              })
            }}
          >
            {busy ? 'Đang tạo…' : 'Tạo bảng giá'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Tên bảng giá" required className="sm:col-span-2" error={touched && !f.name.trim() ? 'Nhập tên bảng giá' : undefined}>
          <Input autoFocus value={f.name} maxLength={100} onChange={s('name')} placeholder="VD: Giá Tết 2027" />
        </Field>
        <Field label="Kênh bán">
          <Input value="Website" disabled />
        </Field>
        <Field label="Hiệu lực từ" hint="Ghi nhận ngày dự kiến; kích hoạt thì áp dụng ngay">
          <Input type="date" value={f.effectiveFrom} onChange={s('effectiveFrom')} />
        </Field>
        <Field label="Sao chép giá từ">
          <Select
            value={f.source}
            onChange={s('source')}
            options={[{ value: '', label: 'Giá niêm yết hiện tại (mọi sản phẩm đang bán)' }, ...lists.map((l) => ({ value: String(l.id), label: l.name }))]}
          />
        </Field>
        <Field label="Điều chỉnh so với nguồn">
          <Input type="number" value={f.adjust} onChange={s('adjust')} suffix="%" className="num" />
        </Field>
        <Field label="Làm tròn" className="sm:col-span-2">
          <Select
            value={f.rounding ? 'k' : 'none'}
            onChange={(e) => setF((x) => ({ ...x, rounding: e.target.value === 'k' }))}
            options={[
              { value: 'k', label: 'Làm tròn hàng đóng sẵn / combo đến 1.000 ₫' },
              { value: 'none', label: 'Làm tròn đến đồng' },
            ]}
          />
        </Field>
      </div>
      {dup && (
        <Alert tone="info" className="mt-4">
          Kênh này đang áp dụng <span className="font-medium">{dup.name}</span>. Khi kích hoạt bảng mới, hệ thống sẽ tự ngừng bảng đang áp dụng của cùng kênh.
        </Alert>
      )}
    </Modal>
  )
}
