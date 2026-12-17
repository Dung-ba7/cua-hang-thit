import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import clsx from 'clsx'
import { calendarDaysLeft } from '@freshmeat/clearance'
import {
  BadgePercent, Ban, Boxes, CalendarClock, Check, ClipboardCheck, Eye, Layers, PackagePlus, PackageX,
  Plus, Soup, Trash2, TrendingDown, X,
} from 'lucide-react'
import {
  Alert, Badge, Button, Card, ConfirmDialog, EmptyState, Field, FilterBar, Input, Modal, Money,
  PageHeader, Pagination, ProductThumb, Select, StatCard, StatusBadge, StorageTag, Table, Tabs, Textarea, unitLabel, useToast,
} from '@/components/ui'
import { addDays } from '@/lib/clock'
import { date, dateTime, number } from '@/lib/format'
import { useSession } from '@/lib/session'
import { dealOptionPrice, dealPrice } from '@/mocks/data'
import { inventoryApi, storageTypesApi } from '../api'
import { LOW_STOCK, MOVE_TYPES, STOCK_LEVEL, UNIT_NAMES } from '../mocks'

const TAB_IDS = ['stock', 'expiry', 'combo', 'requests', 'history']
const PAGE_SIZE = 10

const REQUEST_TYPES = {
  in: { label: 'Nhập kho', tone: 'info' },
  adjust: { label: 'Điều chỉnh', tone: 'warning' },
  expire: { label: 'Xuất hủy', tone: 'danger' },
}

const REQUEST_STATUS = {
  pending: { label: 'Chờ duyệt', tone: 'warning' },
  approved: { label: 'Đã duyệt', tone: 'fresh' },
  rejected: { label: 'Từ chối', tone: 'danger' },
  cancelled: { label: 'Đã hủy', tone: 'neutral' },
}

const BATCH_STATUS = {
  regular: { label: 'Giá thường', tone: 'fresh' },
  deal: { label: 'Giá tốt', tone: 'warning' },
  expired: { label: 'Hết hạn', tone: 'danger' },
}

const realTodayIso = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

const day = (iso) => (iso ? date(`${iso}T12:00:00`) : '—')

const formatStock = (product, qty) => {
  if (!product) return String(qty ?? 0)
  if (product.type === 'cut') return `${number(Math.round((qty / 1000) * 100) / 100)} kg`
  return `${number(qty)} ${UNIT_NAMES[product.unit] ?? product.unit}`
}

const stockLevel = (product, qty) => {
  if (qty <= 0) return 'out'
  if (product.type === 'combo') return qty < 5 ? 'low' : 'ok'
  const threshold = product.unit === 'kg' ? LOW_STOCK.kg : LOW_STOCK.count
  return qty < threshold ? 'low' : 'ok'
}

const levelTone = (level) => clsx(level === 'out' && 'text-danger', level === 'low' && 'text-warning')

const expiryText = (left) => {
  if (left < 0) return `quá hạn ${Math.abs(left)} ngày`
  if (left === 0) return 'hết hạn hôm nay'
  return `còn ${left} ngày`
}


const needsAttention = (b) => b.state !== 'regular' || b.discountDisabled

const toStored = (product, value) => {
  if (value === '' || value == null) return NaN
  const n = Number(value)
  return product?.unit === 'kg' ? Math.round(n * 1000) : Number.isInteger(n) ? n : NaN
}

function ProductCell({ product, sub }) {
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      <ProductThumb product={product} size="sm" />
      <div className="min-w-0">
        <p className="font-medium text-ink truncate">{product?.name}</p>
        <p className="text-xs text-ink-subtle num">{sub ?? product?.sku}</p>
      </div>
    </div>
  )
}

function ExpiryCell({ expiry, left }) {
  if (!expiry) return <span className="text-ink-subtle">—</span>
  const d = left ?? calendarDaysLeft(expiry, realTodayIso())
  return (
    <div className="whitespace-nowrap">
      <p className="num">{day(expiry)}</p>
      <p className={clsx('text-xs', d <= 0 ? 'text-danger font-medium' : d <= 1 ? 'text-warning font-medium' : 'text-ink-subtle')}>{expiryText(d)}</p>
    </div>
  )
}

function BatchStatusBadge({ batch }) {
  if (batch.state === 'expired') return <StatusBadge map={BATCH_STATUS} value="expired" />
  if (batch.state === 'deal') return <Badge tone="warning">Giá tốt −{batch.dealPct}%</Badge>
  if (batch.discountDisabled) return <Badge tone="neutral">Giá thường (đã tắt giảm)</Badge>
  return <StatusBadge map={BATCH_STATUS} value={batch.state} />
}

function BatchActions({ batch, isOwner, isStaff, pendingExpireBatchIds, onAction, onToggleDiscount }) {
  const isDealOrPaused = batch.state === 'deal' || batch.discountDisabled
  const hasPendingExpire = pendingExpireBatchIds?.has(batch.id)
  return (
    <div className="flex justify-end gap-1.5">
      {isOwner && isDealOrPaused && batch.state !== 'expired' && (
        <Button
          size="xs"
          variant="ghost"
          icon={batch.discountDisabled ? BadgePercent : Ban}
          onClick={() => onToggleDiscount(batch)}
        >
          {batch.discountDisabled ? 'Bật giảm giá' : 'Tắt giảm giá'}
        </Button>
      )}
      {isStaff && batch.state === 'expired' && (
        <Button
          size="xs"
          variant={hasPendingExpire ? 'ghost' : 'danger'}
          icon={Trash2}
          disabled={hasPendingExpire}
          onClick={() => onAction({ type: 'discard', batchId: batch.id })}
        >
          {hasPendingExpire ? 'Chờ duyệt hủy' : 'Đề xuất hủy'}
        </Button>
      )}
    </div>
  )
}

export default function Inventory() {
  const toast = useToast()
  const { can, user } = useSession()
  const isOwner = can('stock.adjust')
  const isStaff = user?.role === 'staff'

  const [params, setParams] = useSearchParams()
  const tab = TAB_IDS.includes(params.get('tab')) ? params.get('tab') : 'stock'
  const setTab = (id) => setParams(id === 'stock' ? {} : { tab: id }, { replace: true })

  const [loading, setLoading] = useState(true)
  const [summaryItems, setSummaryItems] = useState([])
  const [batches, setBatches] = useState([])
  const [movements, setMovements] = useState([])
  const [requests, setRequests] = useState([])
  const [pendingCount, setPendingCount] = useState(0)
  const [storageTypes, setStorageTypes] = useState([])

  const [search, setSearch] = useState('')
  const [cat, setCat] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [reqFilter, setReqFilter] = useState('all')
  const [reqTypeFilter, setReqTypeFilter] = useState('all')
  const [reqSearch, setReqSearch] = useState('')
  const [reqPreset, setReqPreset] = useState('all')
  const [reqFrom, setReqFrom] = useState('')
  const [reqTo, setReqTo] = useState('')
  const [reqView, setReqView] = useState('receipts') // 'receipts' | 'items'
  const [expandedReqs, setExpandedReqs] = useState(() => new Set())
  const [expiryFilter, setExpiryFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [modal, setModal] = useState(null) // { type: 'add' | 'batches', productId }
  const [action, setAction] = useState(null) // { type: 'adjust' | 'discard' | 'discardAll' | 'approveReq' | 'rejectReq' | 'cancelReq', ... }
  const [rejectReason, setRejectReason] = useState('')
  const [busy, setBusy] = useState(false)

  const loadAll = useCallback(async () => {
    try {
      const [sumRes, batchRes, moveRes, reqRes, stRes] = await Promise.all([
        inventoryApi.summary(),
        inventoryApi.batches(),
        inventoryApi.movements({ limit: 100 }),
        inventoryApi.requests({ from: reqFrom || undefined, to: reqTo || undefined }),
        storageTypesApi.list(),
      ])
      setSummaryItems(sumRes.items ?? [])
      setBatches(batchRes.items ?? [])
      setMovements(moveRes.items ?? [])
      setRequests(reqRes.items ?? [])
      setPendingCount(reqRes.pendingCount ?? 0)
      setStorageTypes(stRes ?? [])
    } catch (err) {
      toast(err.message || 'Không tải được dữ liệu tồn kho', 'error')
    } finally {
      setLoading(false)
    }
  }, [toast, reqFrom, reqTo])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const productMap = useMemo(() => new Map(summaryItems.map((p) => [p.productId, p])), [summaryItems])
  const stocked = useMemo(() => summaryItems.filter((p) => p.type !== 'combo'), [summaryItems])
  const combos = useMemo(() => summaryItems.filter((p) => p.type === 'combo'), [summaryItems])

  const stockCategories = useMemo(() => {
    const map = new Map()
    for (const p of stocked) {
      if (!map.has(p.categoryId)) map.set(p.categoryId, { id: String(p.categoryId), name: p.categoryName })
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  }, [stocked])

  const dealsByProduct = useMemo(() => {
    const map = new Map()
    for (const b of batches) {
      if (b.state !== 'deal') continue
      if (!map.has(b.productId)) map.set(b.productId, new Map())
      const pctMap = map.get(b.productId)
      pctMap.set(b.dealPct, (pctMap.get(b.dealPct) ?? 0) + b.remainingQty)
    }
    return map
  }, [batches])

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    return stocked
      .filter((p) => !cat || String(p.categoryId) === cat)
      .filter((p) => !s || `${p.name} ${p.sku}`.toLowerCase().includes(s))
      .map((p) => {
        const pctMap = dealsByProduct.get(p.productId)
        const deals = pctMap ? [...pctMap.entries()].map(([pct, qty]) => ({ pct, qty })).sort((a, b) => b.pct - a.pct) : []
        return { ...p, deals, level: stockLevel(p, p.sellableQty) }
      })
      .filter((p) => !statusFilter || p.level === statusFilter)
  }, [stocked, dealsByProduct, search, cat, statusFilter])

  const attention = useMemo(() => batches.filter(needsAttention), [batches])
  const expiredBatches = useMemo(() => attention.filter((b) => b.state === 'expired'), [attention])
  const pendingExpireBatchIds = useMemo(() => {
    const ids = new Set()
    for (const r of requests) {
      if (r.status === 'pending' && r.type === 'expire') {
        for (const it of r.items ?? []) {
          if (it.batchId) ids.add(it.batchId)
        }
      }
    }
    return ids
  }, [requests])
  const discardableExpiredBatches = useMemo(
    () => expiredBatches.filter((b) => !pendingExpireBatchIds.has(b.id)),
    [expiredBatches, pendingExpireBatchIds],
  )
  const filteredAttention = useMemo(() => {
    if (expiryFilter === 'expired') return attention.filter((b) => b.state === 'expired')
    if (expiryFilter === 'deal') return attention.filter((b) => b.state === 'deal')
    if (expiryFilter === 'disabled') return attention.filter((b) => b.state !== 'expired' && b.discountDisabled)
    return attention
  }, [attention, expiryFilter])

  const kpi = useMemo(() => {
    const levels = stocked.map((p) => stockLevel(p, p.sellableQty))
    return {
      total: stocked.length,
      low: levels.filter((l) => l === 'low').length,
      out: levels.filter((l) => l === 'out').length,
      deal: batches.filter((b) => b.state === 'deal').length,
      expired: expiredBatches.length,
    }
  }, [stocked, batches, expiredBatches])

  const comboRows = useMemo(
    () => combos.map((p) => ({ ...p, level: stockLevel(p, p.sellableQty) })),
    [combos],
  )

  const filteredRequests = useMemo(() => {
    const s = reqSearch.trim().toLowerCase()
    return requests.filter((r) => {
      if (reqFilter !== 'all' && r.status !== reqFilter) return false
      if (reqTypeFilter !== 'all' && r.type !== reqTypeFilter) return false
      if (s) {
        const hay = [
          r.code,
          r.supplierName,
          r.note,
          r.requestedByName,
          ...(r.items ?? []).flatMap((it) => [it.productName, it.sku, it.batchCode]),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(s)) return false
      }
      return true
    })
  }, [requests, reqFilter, reqTypeFilter, reqSearch])

  const flatRequestItems = useMemo(() => {
    const s = reqSearch.trim().toLowerCase()
    const list = []
    for (const r of filteredRequests) {
      for (const it of r.items ?? []) {
        if (s) {
          const matchReq = [r.code, r.supplierName, r.note, r.requestedByName].filter(Boolean).join(' ').toLowerCase().includes(s)
          const matchItem = [it.productName, it.sku, it.batchCode].filter(Boolean).join(' ').toLowerCase().includes(s)
          if (!matchReq && !matchItem) continue
        }
        list.push({
          rowKey: `${r.id}-${it.id}`,
          req: r,
          ...it,
          requestCode: r.code,
          requestType: r.type,
          requestStatus: r.status,
          requestedAt: r.requestedAt,
          reviewedAt: r.reviewedAt,
          supplierName: r.supplierName,
          requestedByName: r.requestedByName,
        })
      }
    }
    return list
  }, [filteredRequests, reqSearch])

  const flatTotals = useMemo(() => {
    let grams = 0
    let units = 0
    for (const it of flatRequestItems) {
      if (it.productType === 'cut') grams += it.qty ?? 0
      else units += it.qty ?? 0
    }
    return { grams, units }
  }, [flatRequestItems])

  const applyDatePreset = (preset) => {
    setReqPreset(preset)
    const today = realTodayIso()
    if (preset === 'all') {
      setReqFrom('')
      setReqTo('')
    } else if (preset === 'today') {
      setReqFrom(today)
      setReqTo(today)
    } else if (preset === '7d') {
      setReqFrom(addDays(today, -6))
      setReqTo(today)
    } else if (preset === '30d') {
      setReqFrom(addDays(today, -29))
      setReqTo(today)
    }
  }

  const toggleExpandReq = (id) => {
    setExpandedReqs((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const clearReqFilters = () => {
    setReqSearch('')
    setReqFilter('all')
    setReqTypeFilter('all')
    applyDatePreset('all')
  }

  useEffect(() => {
    setPage(1)
  }, [tab, search, cat, statusFilter, expiryFilter, reqFilter, reqTypeFilter, reqSearch, reqFrom, reqTo, reqView])

  const paginate = (list) => {
    const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE))
    const currentPage = Math.min(page, totalPages)
    return {
      rows: list.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE),
      page: currentPage,
      total: totalPages,
      count: list.length,
    }
  }

  const pagedStock = paginate(rows)
  const pagedExpiry = paginate(filteredAttention)
  const pagedCombo = paginate(comboRows)
  const pagedRequests = paginate(filteredRequests)
  const pagedFlatItems = paginate(flatRequestItems)
  const pagedHistory = paginate(movements)

  const clearFilters = () => {
    setSearch('')
    setCat('')
    setStatusFilter('')
  }

  const runAction = async (fn, successMsg) => {
    setBusy(true)
    try {
      await fn()
      if (successMsg) toast(successMsg)
      await loadAll()
      setAction(null)
      setModal(null)
      setRejectReason('')
    } catch (err) {
      toast(err.message || 'Thao tác thất bại', 'error')
    } finally {
      setBusy(false)
    }
  }

  const onToggleDiscount = (b) => {
    const off = !b.discountDisabled
    runAction(
      () => inventoryApi.toggleDiscount(b.id, off),
      off ? `Đã tắt giảm giá lần nhập ${b.code} — bán giá thường` : `Đã bật lại giảm giá cho lần nhập ${b.code}`,
    )
  }

  const onSubmitAdd = (payload) => {
    runAction(
      async () => {
        const req = await inventoryApi.createRequest(payload)
        toast(`Đã gửi phiếu ${req.code} (${req.itemCount} mặt hàng) chờ Chủ tiệm duyệt`)
        setTab('requests')
      },
      null,
    )
  }

  const onDiscard = (batch) => {
    runAction(
      async () => {
        const req = await inventoryApi.createBatchActionRequest({
          type: 'expire',
          items: [{ batchId: batch.id }],
        })
        toast(`Đã gửi phiếu xuất hủy ${req.code} (${batch.code}) chờ Chủ tiệm duyệt`)
        setTab('requests')
      },
      null,
    )
  }

  const onDiscardAll = () => {
    runAction(
      async () => {
        const req = await inventoryApi.createBatchActionRequest({
          type: 'expire',
          items: discardableExpiredBatches.map((b) => ({ batchId: b.id })),
        })
        toast(`Đã gửi phiếu xuất hủy ${req.code} (${discardableExpiredBatches.length} lần nhập) chờ Chủ tiệm duyệt`)
        setTab('requests')
      },
      null,
    )
  }

  const batchActionProps = { isOwner, isStaff, pendingExpireBatchIds, onAction: setAction, onToggleDiscount }

  const stockColumns = [
    { key: 'product', header: 'Sản phẩm', render: (p) => <ProductCell product={p} /> },
    {
      key: 'storage',
      header: 'Bảo quản / ĐV',
      render: (p) => (
        <div className="space-y-1">
          <StorageTag storage={p.storageCode} type={storageTypes.find((t) => t.code === p.storageCode)} />
          <p className="text-xs text-ink-subtle whitespace-nowrap">{p.type === 'cut' ? 'Thịt cắt · kg' : `Sơ chế sẵn · ${UNIT_NAMES[p.unit] ?? p.unit}`}</p>
        </div>
      ),
    },
    {
      key: 'regular',
      header: 'Giá thường',
      align: 'right',
      render: (p) => <span className={clsx('num font-semibold whitespace-nowrap', levelTone(p.level))}>{formatStock(p, p.sellableQty)}</span>,
    },
    {
      key: 'deal',
      header: 'Giá tốt',
      align: 'right',
      render: (p) =>
        p.dealQty > 0 ? (
          <div className="flex flex-col items-end gap-1">
            <span className="num font-medium whitespace-nowrap">{formatStock(p, p.dealQty)}</span>
            <span className="flex gap-1">
              {p.deals.map((d) => (
                <Badge key={d.pct} tone="warning" dot={false}>
                  −{d.pct}%
                </Badge>
              ))}
            </span>
          </div>
        ) : (
          <span className="text-ink-subtle">—</span>
        ),
    },
    {
      key: 'expired',
      header: 'Hết hạn',
      align: 'right',
      render: (p) =>
        p.expiredQty > 0 ? <span className="num font-medium text-danger whitespace-nowrap">{formatStock(p, p.expiredQty)}</span> : <span className="text-ink-subtle">—</span>,
    },
    { key: 'nearest', header: 'Hạn gần nhất', render: (p) => <ExpiryCell expiry={p.nearestExpiry} /> },
    { key: 'level', header: 'Tình trạng', render: (p) => <StatusBadge map={STOCK_LEVEL} value={p.level} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (p) => (
        <div className="flex justify-end gap-1.5">
          <Button size="xs" variant="ghost" icon={Layers} onClick={() => setModal({ type: 'batches', productId: p.productId })}>
            Lần nhập
          </Button>
        </div>
      ),
    },
  ]

  const expiryColumns = [
    { key: 'product', header: 'Sản phẩm', render: (b) => <ProductCell product={productMap.get(b.productId)} sub={b.sku} /> },
    { key: 'code', header: 'Mã lần nhập', render: (b) => <span className="num text-xs whitespace-nowrap">{b.code}</span> },
    { key: 'expiry', header: 'HSD', render: (b) => <ExpiryCell expiry={b.expiryDate} left={b.daysLeft} /> },
    {
      key: 'qty',
      header: 'Còn lại',
      align: 'right',
      render: (b) => {
        const p = productMap.get(b.productId)
        return <span className={clsx('num font-semibold whitespace-nowrap', b.state === 'expired' && 'text-danger')}>{formatStock(p, b.remainingQty)}</span>
      },
    },
    { key: 'status', header: 'Tình trạng', render: (b) => <BatchStatusBadge batch={b} /> },
    {
      key: 'price',
      header: 'Giá sau giảm',
      align: 'right',
      render: (b) => {
        const p = productMap.get(b.productId)
        if (!p) return '—'
        if (b.state === 'expired') return <span className="text-xs text-danger whitespace-nowrap">Không bán</span>
        if (b.state !== 'deal') return <span className="text-xs text-ink-subtle whitespace-nowrap">Bán giá thường</span>
        const cut = p.type === 'cut'
        const priceUnit = cut ? '/100 g' : unitLabel(p.unit)
        const discounted = cut ? dealOptionPrice(p.basePrice, 100, b.dealPct) : dealPrice(p.basePrice, b.dealPct)
        return (
          <div className="whitespace-nowrap">
            <p>
              <Money value={discounted} strong />
              <span className="text-xs text-ink-subtle">{priceUnit}</span>
            </p>
            <p className="text-xs text-ink-subtle line-through num">
              <Money value={p.basePrice} />
              {priceUnit}
            </p>
          </div>
        )
      },
    },
    { key: 'actions', header: '', align: 'right', render: (b) => <BatchActions batch={b} {...batchActionProps} /> },
  ]

  const comboColumns = [
    { key: 'product', header: 'Set / combo', render: (p) => <ProductCell product={p} /> },
    {
      key: 'components',
      header: 'Thành phần (cần / tồn giá thường)',
      render: (p) => (
        <ul className="space-y-0.5 text-xs">
          {p.components.map((c) => {
            const cp = productMap.get(c.productId)
            const need = c.grams ?? c.qty ?? 1
            const have = cp?.sellableQty ?? 0
            const sets = Math.floor(have / need)
            return (
              <li key={c.productId} className={clsx('whitespace-nowrap', sets === p.sellableQty && 'font-medium', sets <= 0 && 'text-danger')}>
                {c.productName}: <span className="num">{formatStock(cp, need)}</span>
                <span className="text-ink-subtle"> / tồn </span>
                <span className="num">{formatStock(cp, have)}</span>
                <span className="text-ink-subtle num"> → {number(sets)} set</span>
              </li>
            )
          })}
        </ul>
      ),
    },
    {
      key: 'available',
      header: 'Còn bán được',
      align: 'right',
      render: (p) => <span className={clsx('num font-semibold whitespace-nowrap', levelTone(p.level))}>{number(p.sellableQty)} set</span>,
    },
    { key: 'level', header: 'Tình trạng', render: (p) => <StatusBadge map={STOCK_LEVEL} value={p.level} /> },
  ]

  const requestColumns = [
    {
      key: 'code',
      header: 'Mã phiếu & Thời gian',
      render: (r) => (
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="num font-medium text-ink whitespace-nowrap">{r.code}</span>
            <StatusBadge map={REQUEST_TYPES} value={r.type} />
          </div>
          <p className="num text-xs text-ink-subtle whitespace-nowrap">Gửi: {dateTime(r.requestedAt)}</p>
          {r.reviewedAt && <p className="num text-xs text-ink-subtle whitespace-nowrap">Duyệt: {dateTime(r.reviewedAt)}</p>}
        </div>
      ),
    },
    {
      key: 'items',
      header: 'Chi tiết sản phẩm & HSD',
      render: (r) => {
        const items = r.items ?? []
        const expanded = expandedReqs.has(r.id)
        const visible = expanded ? items : items.slice(0, 3)
        return (
          <div className="space-y-1 text-xs max-w-md">
            <p className="font-medium text-ink">
              {r.itemCount} {r.type === 'in' ? 'mặt hàng' : 'lần nhập'}
            </p>
            {visible.map((it) => {
              const pObj = { type: it.productType, unit: it.unit }
              return (
                <p key={it.id} className="text-ink-muted">
                  <span className="font-medium text-ink">{it.productName}</span>
                  {r.type === 'in' ? (
                    <>
                      : <span className="num font-semibold text-ink">{formatStock(pObj, it.qty)}</span>
                      <span className="text-ink-subtle num"> · HSD {day(it.expiryDate)}</span>
                      {it.batchCode && <span className="text-fresh num"> · {it.batchCode}</span>}
                    </>
                  ) : r.type === 'adjust' ? (
                    <>
                      {' '}
                      (<span className="num">{it.batchCode}</span>):{' '}
                      <span className="num">{formatStock(pObj, it.currentQtySnapshot ?? 0)}</span> →{' '}
                      <span className="num font-semibold text-ink">{formatStock(pObj, it.qty)}</span>
                    </>
                  ) : (
                    <>
                      {' '}
                      (<span className="num">{it.batchCode}</span>): hủy{' '}
                      <span className="num text-danger font-semibold">{formatStock(pObj, it.currentQtySnapshot ?? 0)}</span>
                    </>
                  )}
                </p>
              )
            })}
            {items.length > 3 && (
              <button
                type="button"
                className="text-primary font-medium hover:underline"
                onClick={() => toggleExpandReq(r.id)}
              >
                {expanded ? 'Thu gọn' : `+ Xem tất cả ${items.length} món`}
              </button>
            )}
          </div>
        )
      },
    },
    {
      key: 'note',
      header: 'Nguồn / Ghi chú',
      render: (r) => (
        <div className="max-w-xs text-xs space-y-0.5">
          {r.supplierName && <p className="font-medium text-ink">NCC: {r.supplierName}</p>}
          <p className="text-ink-muted">{r.note || (r.supplierName ? '' : '—')}</p>
          {r.rejectReason && <p className="text-danger font-medium">Từ chối: {r.rejectReason}</p>}
        </div>
      ),
    },
    {
      key: 'people',
      header: 'Người gửi / Duyệt',
      render: (r) => (
        <div className="text-xs whitespace-nowrap">
          <p className="text-ink">{r.requestedByName}</p>
          {r.reviewedByName && <p className="text-ink-subtle">Duyệt: {r.reviewedByName}</p>}
        </div>
      ),
    },
    { key: 'status', header: 'Trạng thái', render: (r) => <StatusBadge map={REQUEST_STATUS} value={r.status} /> },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (r) => (
        <div className="flex justify-end gap-1.5">
          <Button size="xs" variant="ghost" icon={Eye} onClick={() => setModal({ type: 'reqDetail', req: r })}>
            Chi tiết
          </Button>
          {r.status === 'pending' && isOwner && (
            <>
              <Button size="xs" variant="fresh" icon={Check} onClick={() => setAction({ type: 'approveReq', req: r })}>
                Duyệt
              </Button>
              <Button
                size="xs"
                variant="danger"
                icon={X}
                onClick={() => {
                  setRejectReason('')
                  setAction({ type: 'rejectReq', req: r })
                }}
              >
                Từ chối
              </Button>
            </>
          )}
          {r.status === 'pending' && isStaff && r.requestedBy === user?.id && (
            <Button size="xs" variant="ghost" onClick={() => setAction({ type: 'cancelReq', req: r })}>
              Hủy
            </Button>
          )}
        </div>
      ),
    },
  ]

  const requestItemColumns = [
    {
      key: 'at',
      header: 'Thời gian',
      render: (it) => (
        <div className="text-xs whitespace-nowrap">
          <p className="num text-ink">{dateTime(it.requestedAt)}</p>
          {it.reviewedAt && <p className="num text-ink-subtle">Duyệt: {dateTime(it.reviewedAt)}</p>}
        </div>
      ),
    },
    {
      key: 'code',
      header: 'Phiếu',
      render: (it) => (
        <button
          type="button"
          className="text-left group"
          onClick={() => setModal({ type: 'reqDetail', req: it.req })}
        >
          <p className="num font-medium text-primary group-hover:underline whitespace-nowrap">{it.requestCode}</p>
          <StatusBadge map={REQUEST_TYPES} value={it.requestType} />
        </button>
      ),
    },
    {
      key: 'product',
      header: 'Sản phẩm',
      render: (it) => <ProductCell product={productMap.get(it.productId) ?? { name: it.productName, sku: it.sku }} sub={it.sku} />,
    },
    {
      key: 'qty',
      header: 'Số lượng',
      align: 'right',
      render: (it) => {
        const pObj = { type: it.productType, unit: it.unit }
        if (it.requestType === 'expire') {
          return <span className="num font-semibold text-danger whitespace-nowrap">−{formatStock(pObj, it.currentQtySnapshot ?? 0)}</span>
        }
        return <span className="num font-semibold whitespace-nowrap">{formatStock(pObj, it.qty)}</span>
      },
    },
    { key: 'expiry', header: 'HSD', render: (it) => <ExpiryCell expiry={it.expiryDate} /> },
    {
      key: 'batch',
      header: 'Lô kho',
      render: (it) => (it.batchCode ? <span className="num text-xs font-medium text-fresh">{it.batchCode}</span> : <span className="text-ink-subtle text-xs">—</span>),
    },
    {
      key: 'supplier',
      header: 'Bên cung cấp',
      render: (it) => <span className="text-xs text-ink-muted">{it.supplierName || '—'}</span>,
    },
    { key: 'status', header: 'Trạng thái', render: (it) => <StatusBadge map={REQUEST_STATUS} value={it.requestStatus} /> },
  ]

  const historyColumns = [
    { key: 'at', header: 'Thời gian', render: (m) => <span className="num text-xs whitespace-nowrap">{dateTime(m.at)}</span> },
    { key: 'product', header: 'Sản phẩm', render: (m) => <span className="font-medium">{m.productName}</span> },
    { key: 'type', header: 'Loại', render: (m) => <StatusBadge map={MOVE_TYPES} value={m.type} /> },
    {
      key: 'qty',
      header: 'Thay đổi',
      align: 'right',
      render: (m) => (
        <span className={clsx('num font-semibold whitespace-nowrap', m.qty > 0 ? 'text-fresh' : 'text-danger')}>
          {m.qty > 0 ? '+' : '−'}
          {formatStock({ type: m.productType, unit: m.unit }, Math.abs(m.qty))}
        </span>
      ),
    },
    {
      key: 'ref',
      header: 'Lần nhập / Đơn / Lý do',
      render: (m) => (
        <div className="text-xs text-ink-muted">
          {(m.batchCode || m.orderCode) && (
            <p className="num text-ink">
              {m.batchCode}
              {m.orderCode ? ` · ${m.orderCode}` : ''}
            </p>
          )}
          {m.reason && <p>{m.reason}</p>}
        </div>
      ),
    },
    { key: 'by', header: 'Người thực hiện', render: (m) => <span className="whitespace-nowrap">{m.createdByName || 'Hệ thống'}</span> },
  ]

  const actionBatch = action?.batchId ? batches.find((b) => b.id === action.batchId) : null

  return (
    <div>
      <PageHeader
        title="Tồn kho"
        subtitle="Tồn theo từng lần nhập kèm hạn sử dụng; hàng cận hạn tự chuyển sang giá tốt, hàng hết hạn chỉ được hủy."
        breadcrumbs={[{ label: 'Bán hàng' }, { label: 'Tồn kho' }]}
        actions={
          isStaff ? (
            <Button icon={PackagePlus} onClick={() => setModal({ type: 'add', productId: '' })}>
              Tạo phiếu nhập kho
            </Button>
          ) : null
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard label="Số mặt hàng" icon={Boxes} tone="primary" value={number(kpi.total)} hint={`${stockCategories.length} danh mục · ${combos.length} set combo tính riêng`} />
        <StatCard label="Sắp hết" icon={TrendingDown} tone="warning" value={number(kpi.low)} hint={`giá thường dưới ${number(LOW_STOCK.kg / 1000)} kg / ${LOW_STOCK.count} đơn vị`} />
        <StatCard label="Hết hàng" icon={PackageX} tone="danger" value={number(kpi.out)} hint="hết hàng giá thường — cần nhập thêm" />
        <StatCard
          label="Cận hạn / hết hạn"
          icon={CalendarClock}
          tone={kpi.expired ? 'danger' : 'warning'}
          value={number(kpi.deal + kpi.expired)}
          hint={`${number(kpi.deal)} giá tốt · ${number(kpi.expired)} hết hạn`}
        />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-3">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'stock', label: 'Tồn theo sản phẩm', count: rows.length },
              { id: 'expiry', label: 'Cận hạn & hết hạn', count: attention.length },
              { id: 'combo', label: 'Set & combo', count: comboRows.length },
              { id: 'requests', label: 'Yêu cầu kho', count: pendingCount },
              { id: 'history', label: 'Lịch sử biến động', count: movements.length },
            ]}
          />
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-ink-muted">Đang tải dữ liệu tồn kho…</div>
        ) : tab === 'stock' ? (
          <>
            <FilterBar search={search} onSearch={setSearch} placeholder="Tìm tên sản phẩm, mã SKU…">
              <Select
                size="sm"
                className="w-44"
                value={cat}
                onChange={(e) => setCat(e.target.value)}
                placeholder="Tất cả danh mục"
                options={stockCategories.map((c) => ({ value: c.id, label: c.name }))}
              />
              <Select
                size="sm"
                className="w-44"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                placeholder="Tất cả tình trạng"
                options={Object.entries(STOCK_LEVEL).map(([value, meta]) => ({ value, label: meta.label }))}
              />
              {(search || cat || statusFilter) && (
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Xóa lọc
                </Button>
              )}
            </FilterBar>
            <Table
              columns={stockColumns}
              rows={pagedStock.rows}
              rowKey="productId"
              rowClassName={(p) => clsx(p.level === 'out' && 'bg-danger-soft/30', p.level === 'low' && 'bg-warning-soft/40')}
              empty={
                <EmptyState
                  icon={Boxes}
                  title="Không có sản phẩm phù hợp"
                  description="Thử đổi danh mục, tình trạng hoặc từ khóa tìm kiếm."
                  action={<Button variant="secondary" size="sm" onClick={clearFilters}>Xóa bộ lọc</Button>}
                />
              }
            />
            <Pagination page={pagedStock.page} total={pagedStock.total} onChange={setPage} />
          </>
        ) : tab === 'expiry' ? (
          <>
            <div className="px-4 py-3 border-b border-line flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
              <p className="text-xs text-ink-muted max-w-3xl">
                Hàng giá tốt chỉ bán như mục riêng “Giá tốt” cho khách tự chọn; đơn giá thường và set / combo không lấy phần này. Chủ tiệm có thể tắt giảm giá cho
                từng lần nhập để bán giá thường. Hàng hết hạn không bán được, chỉ được hủy.
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <Select
                  size="sm"
                  className="w-44"
                  value={expiryFilter}
                  onChange={(e) => setExpiryFilter(e.target.value)}
                  options={[
                    { value: 'all', label: 'Tất cả tình trạng' },
                    { value: 'expired', label: 'Hết hạn' },
                    { value: 'deal', label: 'Giá tốt' },
                    { value: 'disabled', label: 'Đã tắt giảm giá' },
                  ]}
                />
                {discardableExpiredBatches.length > 0 && isStaff && (
                  <Button size="sm" variant="danger" icon={Trash2} className="shrink-0" onClick={() => setAction({ type: 'discardAll' })}>
                    Đề xuất hủy tất cả hết hạn ({discardableExpiredBatches.length})
                  </Button>
                )}
              </div>
            </div>
            <Table
              columns={expiryColumns}
              rows={pagedExpiry.rows}
              rowClassName={(b) => clsx(b.state === 'expired' && 'bg-danger-soft/30')}
              empty={<EmptyState icon={CalendarClock} title="Không có hàng cận hạn hay hết hạn" description="Mọi lần nhập còn hàng đều đang bán giá thường." />}
            />
            <Pagination page={pagedExpiry.page} total={pagedExpiry.total} onChange={setPage} />
          </>
        ) : tab === 'combo' ? (
          <>
            <p className="px-4 py-3 border-b border-line text-xs text-ink-muted">
              Set không có tồn riêng — tồn theo thành phần và chỉ tính phần giá thường (không lấy hàng giá tốt cận hạn hay hàng hết hạn). Số set còn bán được = số set
              nhỏ nhất mà từng thành phần đủ đáp ứng; nhập thêm thành phần ở tab “Tồn theo sản phẩm”.
            </p>
            <Table
              columns={comboColumns}
              rows={pagedCombo.rows}
              rowKey="productId"
              rowClassName={(p) => clsx(p.level === 'out' && 'bg-danger-soft/30', p.level === 'low' && 'bg-warning-soft/40')}
              empty={<EmptyState icon={Soup} title="Chưa có set / combo" />}
            />
            <Pagination page={pagedCombo.page} total={pagedCombo.total} onChange={setPage} />
          </>
        ) : tab === 'requests' ? (
          <>
            <div className="px-4 py-3 border-b border-line flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: 'all', label: 'Tất cả thời gian' },
                  { id: 'today', label: 'Hôm nay' },
                  { id: '7d', label: '7 ngày' },
                  { id: '30d', label: '30 ngày' },
                ].map((p) => (
                  <Button
                    key={p.id}
                    size="xs"
                    variant={reqPreset === p.id ? 'primary' : 'secondary'}
                    onClick={() => applyDatePreset(p.id)}
                  >
                    {p.label}
                  </Button>
                ))}
                <div className="flex items-center gap-1.5 ml-1">
                  <Input
                    type="date"
                    size="sm"
                    className="num w-36"
                    value={reqFrom}
                    onChange={(e) => {
                      setReqPreset('custom')
                      setReqFrom(e.target.value)
                    }}
                  />
                  <span className="text-ink-subtle text-xs">→</span>
                  <Input
                    type="date"
                    size="sm"
                    className="num w-36"
                    value={reqTo}
                    onChange={(e) => {
                      setReqPreset('custom')
                      setReqTo(e.target.value)
                    }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <Button size="xs" variant={reqView === 'receipts' ? 'dark' : 'secondary'} onClick={() => setReqView('receipts')}>
                  Theo phiếu ({filteredRequests.length})
                </Button>
                <Button size="xs" variant={reqView === 'items' ? 'dark' : 'secondary'} onClick={() => setReqView('items')}>
                  Theo mặt hàng ({flatRequestItems.length})
                </Button>
              </div>
            </div>
            <FilterBar search={reqSearch} onSearch={setReqSearch} placeholder="Tìm mã phiếu, tên sản phẩm, SKU, NCC…">
              <Select
                size="sm"
                className="w-40"
                value={reqTypeFilter}
                onChange={(e) => setReqTypeFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'Tất cả loại' },
                  { value: 'in', label: 'Chỉ Phiếu nhập kho' },
                  { value: 'adjust', label: 'Điều chỉnh' },
                  { value: 'expire', label: 'Xuất hủy' },
                ]}
              />
              <Select
                size="sm"
                className="w-40"
                value={reqFilter}
                onChange={(e) => setReqFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'Tất cả trạng thái' },
                  { value: 'pending', label: 'Chờ duyệt' },
                  { value: 'approved', label: 'Đã duyệt' },
                  { value: 'rejected', label: 'Từ chối' },
                  { value: 'cancelled', label: 'Đã hủy' },
                ]}
              />
              {(reqSearch || reqFilter !== 'all' || reqTypeFilter !== 'all' || reqFrom || reqTo) && (
                <Button variant="ghost" size="sm" onClick={clearReqFilters}>
                  Xóa lọc
                </Button>
              )}
            </FilterBar>
            {reqView === 'items' && flatRequestItems.length > 0 && (
              <div className="px-4 py-2 bg-surface-muted/70 border-b border-line text-xs text-ink-muted flex flex-wrap gap-4">
                <span>
                  Tổng cộng trong bộ lọc: <strong className="num text-ink">{number(flatRequestItems.length)}</strong> dòng
                </span>
                {flatTotals.grams > 0 && (
                  <span>
                    Thịt cắt: <strong className="num text-ink">{number(Math.round((flatTotals.grams / 1000) * 100) / 100)} kg</strong>
                  </span>
                )}
                {flatTotals.units > 0 && (
                  <span>
                    Đóng sẵn: <strong className="num text-ink">{number(flatTotals.units)} đơn vị</strong>
                  </span>
                )}
              </div>
            )}
            {reqView === 'receipts' ? (
              <>
                <Table
                  columns={requestColumns}
                  rows={pagedRequests.rows}
                  rowClassName={(r) => clsx(r.status === 'pending' && 'bg-warning-soft/30')}
                  empty={
                    <EmptyState
                      icon={ClipboardCheck}
                      title="Không có phiếu phù hợp"
                      description="Thử đổi khoảng thời gian, loại phiếu hoặc từ khóa tìm kiếm."
                      action={<Button variant="secondary" size="sm" onClick={clearReqFilters}>Xóa bộ lọc</Button>}
                    />
                  }
                />
                <Pagination page={pagedRequests.page} total={pagedRequests.total} onChange={setPage} />
              </>
            ) : (
              <>
                <Table
                  columns={requestItemColumns}
                  rows={pagedFlatItems.rows}
                  rowKey="rowKey"
                  rowClassName={(it) => clsx(it.requestStatus === 'pending' && 'bg-warning-soft/30')}
                  empty={
                    <EmptyState
                      icon={ClipboardCheck}
                      title="Không có mặt hàng phù hợp"
                      description="Thử đổi khoảng thời gian hoặc từ khóa tìm kiếm."
                      action={<Button variant="secondary" size="sm" onClick={clearReqFilters}>Xóa bộ lọc</Button>}
                    />
                  }
                />
                <Pagination page={pagedFlatItems.page} total={pagedFlatItems.total} onChange={setPage} />
              </>
            )}
          </>
        ) : (
          <>
            <Table columns={historyColumns} rows={pagedHistory.rows} empty={<EmptyState icon={Boxes} title="Chưa có biến động tồn kho" />} />
            <Pagination page={pagedHistory.page} total={pagedHistory.total} onChange={setPage} />
          </>
        )}
      </Card>

      {modal?.type === 'add' && isStaff && (
        <MultiRequestModal
          today={realTodayIso()}
          initialProductId={modal.productId ? String(modal.productId) : ''}
          stocked={stocked}
          storageTypes={storageTypes}
          busy={busy}
          onClose={() => setModal(null)}
          onSave={onSubmitAdd}
        />
      )}

      {modal?.type === 'batches' && (
        <BatchesModal
          product={productMap.get(modal.productId)}
          batches={batches.filter((b) => b.productId === modal.productId)}
          actionProps={batchActionProps}
          onClose={() => setModal(null)}
        />
      )}

      {modal?.type === 'reqDetail' && modal.req && (
        <RequestDetailModal
          req={modal.req}
          productMap={productMap}
          isOwner={isOwner}
          currentUserId={user?.id}
          onClose={() => setModal(null)}
          onApprove={() => {
            setModal(null)
            setAction({ type: 'approveReq', req: modal.req })
          }}
          onReject={() => {
            setModal(null)
            setRejectReason('')
            setAction({ type: 'rejectReq', req: modal.req })
          }}
          onCancel={() => {
            setModal(null)
            setAction({ type: 'cancelReq', req: modal.req })
          }}
        />
      )}

      {action?.type === 'discard' && actionBatch && isStaff && (
        <ConfirmDialog
          open
          danger
          loading={busy}
          title="Đề xuất hủy hàng hết hạn"
          description={`Gửi yêu cầu hủy toàn bộ ${formatStock(productMap.get(actionBatch.productId), actionBatch.remainingQty)} ${productMap.get(actionBatch.productId)?.name} của lần nhập ${actionBatch.code} lên Chủ tiệm duyệt?`}
          confirmLabel="Gửi duyệt"
          onClose={() => setAction(null)}
          onConfirm={() => onDiscard(actionBatch)}
        />
      )}

      {action?.type === 'discardAll' && isStaff && (
        <ConfirmDialog
          open
          danger
          loading={busy}
          title="Đề xuất hủy tất cả hàng hết hạn"
          description={`Gửi yêu cầu duyệt hủy toàn bộ phần còn lại của ${number(discardableExpiredBatches.length)} lần nhập đã hết hạn (${discardableExpiredBatches
            .map((b) => `${b.productName} ${formatStock(productMap.get(b.productId), b.remainingQty)}`)
            .join(', ')}).`}
          confirmLabel="Gửi duyệt"
          onClose={() => setAction(null)}
          onConfirm={onDiscardAll}
        />
      )}

      {action?.type === 'approveReq' && action.req && (
        <ConfirmDialog
          open
          loading={busy}
          title={`Duyệt phiếu ${action.req.code}`}
          description={
            action.req.type === 'expire'
              ? `Xác nhận duyệt xuất hủy ${action.req.itemCount} lần nhập trong phiếu ${action.req.code}?`
              : action.req.type === 'adjust'
                ? `Xác nhận duyệt điều chỉnh ${action.req.itemCount} lần nhập trong phiếu ${action.req.code}?`
                : `Xác nhận duyệt ${action.req.itemCount} mặt hàng trong phiếu ${action.req.code} và tạo lô nhập kho?`
          }
          confirmLabel={action.req.type === 'expire' ? 'Duyệt xuất hủy' : action.req.type === 'adjust' ? 'Duyệt điều chỉnh' : 'Duyệt & nhập kho'}
          onClose={() => setAction(null)}
          onConfirm={() =>
            runAction(
              () => inventoryApi.approveRequest(action.req.id),
              action.req.type === 'expire'
                ? `Đã duyệt phiếu ${action.req.code} và xuất hủy hàng hết hạn`
                : action.req.type === 'adjust'
                  ? `Đã duyệt phiếu ${action.req.code} và cập nhật tồn kho`
                  : `Đã duyệt phiếu ${action.req.code} và cộng tồn kho`,
            )
          }
        />
      )}

      {action?.type === 'rejectReq' && action.req && (
        <Modal
          open
          onClose={() => setAction(null)}
          title={`Từ chối phiếu ${action.req.code}`}
          subtitle={`${action.req.itemCount} mặt hàng · Người gửi: ${action.req.requestedByName}`}
          footer={
            <>
              <Button variant="secondary" onClick={() => setAction(null)}>
                Hủy
              </Button>
              <Button
                variant="danger"
                loading={busy}
                disabled={!rejectReason.trim()}
                onClick={() =>
                  runAction(
                    () => inventoryApi.rejectRequest(action.req.id, rejectReason.trim()),
                    `Đã từ chối phiếu ${action.req.code}`,
                  )
                }
              >
                Xác nhận từ chối
              </Button>
            </>
          }
        >
          <Field label="Lý do từ chối" required hint="Staff sẽ nhìn thấy lý do này để kiểm tra và lập lại phiếu nếu cần.">
            <Textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="VD: Hóa đơn giao 12kg, vui lòng cân lại…"
              autoFocus
            />
          </Field>
        </Modal>
      )}

      {action?.type === 'cancelReq' && action.req && (
        <ConfirmDialog
          open
          danger
          loading={busy}
          title={`Hủy phiếu ${action.req.code}`}
          description={`Bạn chắc chắn muốn hủy phiếu nhập ${action.req.code} (${action.req.itemCount} mặt hàng)?`}
          confirmLabel="Hủy phiếu"
          onClose={() => setAction(null)}
          onConfirm={() =>
            runAction(
              () => inventoryApi.cancelRequest(action.req.id),
              `Đã hủy phiếu ${action.req.code}`,
            )
          }
        />
      )}
    </div>
  )
}

function QtyInput({ product, ...props }) {
  const weighed = product?.unit === 'kg'
  return <Input type="number" min="0" step={weighed ? '0.1' : '1'} suffix={weighed ? 'kg' : UNIT_NAMES[product?.unit]} className="num" {...props} />
}

function BatchesModal({ product, batches, actionProps, onClose }) {
  const columns = [
    { key: 'code', header: 'Mã', render: (b) => <span className="num text-xs whitespace-nowrap">{b.code}</span> },
    { key: 'received', header: 'Ngày nhập', render: (b) => <span className="num text-xs whitespace-nowrap">{dateTime(b.receivedAt)}</span> },
    { key: 'expiry', header: 'HSD', render: (b) => <ExpiryCell expiry={b.expiryDate} left={b.daysLeft} /> },
    {
      key: 'qty',
      header: 'Còn lại / Nhập ban đầu',
      align: 'right',
      render: (b) => (
        <span className="num whitespace-nowrap">
          <span className={clsx('font-semibold', b.state === 'expired' && 'text-danger')}>{formatStock(product, b.remainingQty)}</span>
          <span className="text-ink-subtle"> / {formatStock(product, b.initialQty)}</span>
        </span>
      ),
    },
    { key: 'status', header: 'Tình trạng', render: (b) => <BatchStatusBadge batch={b} /> },
    { key: 'actions', header: '', align: 'right', render: (b) => <BatchActions batch={b} {...actionProps} /> },
  ]
  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={`Lần nhập — ${product?.name}`}
      subtitle="Lần nhập còn hàng, hạn gần nhất trước. Đơn bán trừ lần nhập có hạn gần nhất trước."
      footer={
        <Button variant="secondary" onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <div className="border border-line rounded-lg overflow-hidden">
        <Table
          dense
          columns={columns}
          rows={batches}
          rowClassName={(b) => clsx(b.state === 'expired' && 'bg-danger-soft/30')}
          empty={<EmptyState icon={Layers} title="Chưa có lần nhập còn hàng" description="Nhập thêm để tạo lần nhập mới kèm hạn sử dụng." />}
        />
      </div>
    </Modal>
  )
}

function RequestDetailModal({ req, productMap, isOwner, currentUserId, onClose, onApprove, onReject, onCancel }) {
  const columns =
    req.type === 'in'
      ? [
          { key: 'line', header: '#', render: (it) => <span className="num text-xs text-ink-subtle">{it.lineNum}</span> },
          { key: 'product', header: 'Sản phẩm', render: (it) => <ProductCell product={productMap.get(it.productId) ?? { name: it.productName, sku: it.sku }} sub={it.sku} /> },
          {
            key: 'qty',
            header: 'SL đề xuất',
            align: 'right',
            render: (it) => <span className="num font-semibold whitespace-nowrap">{formatStock({ type: it.productType, unit: it.unit }, it.qty)}</span>,
          },
          { key: 'expiry', header: 'HSD', render: (it) => <ExpiryCell expiry={it.expiryDate} /> },
          {
            key: 'batch',
            header: 'Lô kho tạo',
            render: (it) => (it.batchCode ? <Badge tone="fresh" dot={false}><span className="num">{it.batchCode}</span></Badge> : <span className="text-ink-subtle text-xs">—</span>),
          },
        ]
      : [
          { key: 'line', header: '#', render: (it) => <span className="num text-xs text-ink-subtle">{it.lineNum}</span> },
          { key: 'product', header: 'Sản phẩm', render: (it) => <ProductCell product={productMap.get(it.productId) ?? { name: it.productName, sku: it.sku }} sub={it.batchCode} /> },
          {
            key: 'cur',
            header: 'Tồn lúc gửi',
            align: 'right',
            render: (it) => <span className="num whitespace-nowrap">{formatStock({ type: it.productType, unit: it.unit }, it.currentQtySnapshot ?? 0)}</span>,
          },
          {
            key: 'qty',
            header: req.type === 'adjust' ? 'SL mới đề xuất' : 'SL hủy',
            align: 'right',
            render: (it) => (
              <span className={clsx('num font-semibold whitespace-nowrap', req.type === 'expire' && 'text-danger')}>
                {req.type === 'expire'
                  ? `−${formatStock({ type: it.productType, unit: it.unit }, it.currentQtySnapshot ?? 0)}`
                  : formatStock({ type: it.productType, unit: it.unit }, it.qty)}
              </span>
            ),
          },
          { key: 'reason', header: 'Lý do', render: (it) => <span className="text-xs text-ink-muted">{it.reason || '—'}</span> },
        ]

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title={`Chi tiết phiếu ${req.code}`}
      subtitle={`Người gửi: ${req.requestedByName} · ${dateTime(req.requestedAt)}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Đóng
          </Button>
          {req.status === 'pending' && !isOwner && req.requestedBy === currentUserId && (
            <Button variant="ghost" onClick={onCancel}>
              Hủy phiếu
            </Button>
          )}
          {req.status === 'pending' && isOwner && (
            <>
              <Button variant="danger" icon={X} onClick={onReject}>
                Từ chối
              </Button>
              <Button variant="fresh" icon={Check} onClick={onApprove}>
                Duyệt & áp dụng
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <StatusBadge map={REQUEST_TYPES} value={req.type} />
          <StatusBadge map={REQUEST_STATUS} value={req.status} />
          {req.supplierName && <span className="text-ink-muted">Bên cung cấp: <span className="font-medium text-ink">{req.supplierName}</span></span>}
          {req.note && <span className="text-ink-muted">Ghi chú: <span className="text-ink">{req.note}</span></span>}
          {req.reviewedByName && (
            <span className="text-ink-muted">
              Người xử lý: <span className="text-ink">{req.reviewedByName}</span> ({dateTime(req.reviewedAt)})
            </span>
          )}
        </div>
        {req.rejectReason && (
          <Alert tone="danger" title="Lý do từ chối">
            {req.rejectReason}
          </Alert>
        )}
        <div className="border border-line rounded-lg overflow-hidden">
          <Table dense columns={columns} rows={req.items ?? []} />
        </div>
      </div>
    </Modal>
  )
}

function MultiRequestModal({ today, initialProductId, stocked, storageTypes, busy, onClose, onSave }) {
  const getProduct = (id) => stocked.find((p) => String(p.productId) === String(id))
  const defaultExp = (p) => {
    if (!p) return ''
    const st = storageTypes.find((t) => t.code === p.storageCode)
    return addDays(today, st?.shelfLifeDays ?? 3)
  }

  const makeLine = (pid = '') => ({
    key: Math.random().toString(36).slice(2, 9),
    productId: pid,
    value: '',
    expiry: pid ? defaultExp(getProduct(pid)) : '',
  })

  const [lines, setLines] = useState(() => [makeLine(initialProductId)])
  const [supplierName, setSupplierName] = useState('')
  const [note, setNote] = useState('')

  const updateLine = (key, patch) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  const parsedLines = lines.map((l) => {
    const product = getProduct(l.productId)
    const qty = toStored(product, l.value)
    const expiryError = l.expiry && l.expiry < today ? 'Hạn phải từ hôm nay' : undefined
    const st = storageTypes.find((t) => t.code === product?.storageCode)
    const left = l.expiry && !expiryError ? calendarDaysLeft(l.expiry, today) : null
    const tier = st?.tiers?.slice().sort((a, b) => a.days - b.days).find((t) => left != null && left <= t.days)
    const ok = !!(product && qty > 0 && l.expiry && !expiryError)
    return { ...l, product, qty, expiryError, tier, ok }
  })

  const valid = parsedLines.length > 0 && parsedLines.every((l) => l.ok)

  const handleSave = () => {
    onSave({
      supplierName: supplierName.trim() || null,
      note: note.trim() || null,
      items: parsedLines.map((l) => ({
        productId: Number(l.productId),
        qty: l.qty,
        expiryDate: l.expiry,
      })),
    })
  }

  return (
    <Modal
      open
      size="xl"
      onClose={onClose}
      title="Tạo phiếu nhập kho"
      subtitle="Thêm một hoặc nhiều sản phẩm trong cùng chuyến nhập hàng để gửi lên Chủ tiệm duyệt."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button icon={PackagePlus} loading={busy} disabled={!valid} onClick={handleSave}>
            Gửi duyệt ({parsedLines.length} mặt hàng)
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1 scrollbar-thin">
          {parsedLines.map((l, idx) => (
            <div key={l.key} className="p-3 rounded-lg border border-line bg-surface-muted/60 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-start">
                <div className="sm:col-span-5">
                  <Field label={idx === 0 ? 'Sản phẩm' : undefined} required={idx === 0}>
                    <Select
                      value={l.productId}
                      onChange={(e) => {
                        const nextId = e.target.value
                        updateLine(l.key, {
                          productId: nextId,
                          value: '',
                          expiry: defaultExp(getProduct(nextId)),
                        })
                      }}
                      placeholder="Chọn sản phẩm"
                      options={stocked.map((p) => ({ value: String(p.productId), label: `${p.name} (${p.sku})` }))}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-3">
                  <Field label={idx === 0 ? 'Số lượng' : undefined} required={idx === 0}>
                    <QtyInput
                      product={l.product}
                      value={l.value}
                      onChange={(e) => updateLine(l.key, { value: e.target.value })}
                      disabled={!l.product}
                    />
                  </Field>
                </div>
                <div className="sm:col-span-3">
                  <Field label={idx === 0 ? 'Hạn sử dụng' : undefined} required={idx === 0} error={l.expiryError}>
                    <Input
                      type="date"
                      className="num"
                      min={today}
                      value={l.expiry}
                      onChange={(e) => updateLine(l.key, { expiry: e.target.value })}
                      disabled={!l.product}
                    />
                  </Field>
                </div>
                <div className={clsx('sm:col-span-1 flex justify-end', idx === 0 && 'sm:pt-6')}>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={Trash2}
                    disabled={lines.length <= 1}
                    title="Xóa dòng"
                    onClick={() => setLines((prev) => prev.filter((x) => x.key !== l.key))}
                  />
                </div>
              </div>
              {l.tier && (
                <p className="text-xs text-warning">
                  Lưu ý: HSD này đã tới mức giảm giá cận hạn −{l.tier.pct}%.
                </p>
              )}
            </div>
          ))}
        </div>

        <Button size="sm" variant="secondary" icon={Plus} onClick={() => setLines((prev) => [...prev, makeLine()])}>
          Thêm sản phẩm
        </Button>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Bên cung cấp / Nguồn hàng" hint="Ghi tên trang trại, lò mổ hoặc nhà cung cấp để đối soát.">
            <Input
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
              placeholder="VD: Trang trại CP Đồng Nai, Lò mổ Hòa Lạc…"
            />
          </Field>
          <Field label="Ghi chú chung">
            <Input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Giao chuyến sáng 6h…"
            />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
