import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Ban, Megaphone, PhoneCall, ShieldAlert, Undo2 } from 'lucide-react'
import { Badge, Button, Card, EmptyState, FilterBar, LotChip, PageHeader, Progress, StatCard, Table, Tabs, Money, useToast } from '@/components/ui'
import { productOf } from '@/mocks/data'
import { dateTime, number } from '@/lib/format'
import { useSession } from '@/lib/session'
import CreateRecallModal from '../components/CreateRecallModal'
import { STAFF_NAME, findLot, recallProgress, useOverrides, useRecalls } from '../mocks'

export default function Recalls() {
  const recalls = useRecalls()
  useOverrides()
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { can } = useSession()
  const [tab, setTab] = useState('all')
  const [search, setSearch] = useState('')
  const createOpen = params.get('new') === '1'

  const active = recalls.filter((r) => r.status === 'active')
  const agg = active.map(recallProgress).reduce((a, p) => ({ total: a.total + p.total, contacted: a.contacted + p.contacted, refund: a.refund + p.refund }), { total: 0, contacted: 0, refund: 0 })
  const rows = recalls
    .filter((r) => tab === 'all' || r.status === tab)
    .filter((r) => !search || `${r.id} ${r.lotId} ${productOf(findLot(r.lotId)?.productId)?.name} ${r.reason}`.toLowerCase().includes(search.toLowerCase()))

  const openCreate = () => setParams({ new: '1' })
  const closeCreate = () => setParams({})

  return (
    <>
      <PageHeader
        title="Thu hồi lô"
        subtitle="Khóa bán, cách ly tồn, liên hệ khách đã mua và theo dõi hoàn tiền / đổi trả."
        breadcrumbs={[{ label: 'Truy xuất' }, { label: 'Thu hồi lô' }]}
        actions={
          <Button variant="danger-solid" icon={Ban} disabled={!can('lot.lock')} title={!can('lot.lock') ? 'Cần quyền Khóa / thu hồi lô' : undefined} onClick={openCreate}>
            Tạo thu hồi
          </Button>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
        <StatCard label="Vụ đang mở" value={number(active.length)} icon={ShieldAlert} tone="danger" hint={`${recalls.length - active.length} vụ đã đóng`} />
        <StatCard label="Đơn bị ảnh hưởng" value={number(agg.total)} icon={Megaphone} tone="warning" hint="vụ đang mở" />
        <StatCard label="Đã liên hệ khách" value={`${agg.contacted}/${agg.total}`} icon={PhoneCall} tone="info" hint={agg.total ? `${Math.round((agg.contacted / agg.total) * 100)}%` : ''} />
        <StatCard label="Đã hoàn tiền" value={<Money value={agg.refund} />} icon={Undo2} tone="fresh" hint="vụ đang mở" />
      </div>

      <Card padded={false}>
        <div className="px-4 pt-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'all', label: 'Tất cả', count: recalls.length },
              { id: 'active', label: 'Đang xử lý', count: active.length },
              { id: 'closed', label: 'Đã đóng', count: recalls.length - active.length },
            ]}
          />
        </div>
        <FilterBar search={search} onSearch={setSearch} placeholder="Tìm mã vụ, mã lô, sản phẩm, lý do…" />
        <Table
          rows={rows}
          onRowClick={(r) => navigate(`/app/recalls/${r.id}`)}
          rowClassName={(r) => (r.status === 'active' ? 'bg-danger-soft/20' : undefined)}
          empty={
            <EmptyState
              icon={ShieldAlert}
              title={search ? 'Không có vụ thu hồi phù hợp' : 'Chưa có vụ thu hồi nào'}
              description="Khi phát hiện lô có vấn đề, tạo vụ thu hồi để khóa bán và liên hệ khách."
              action={can('lot.lock') && <Button variant="danger" icon={Ban} onClick={openCreate}>Tạo thu hồi</Button>}
            />
          }
          columns={[
            { key: 'id', header: 'Mã vụ', render: (r) => <span className="num font-semibold">{r.id}</span> },
            {
              key: 'lot',
              header: 'Lô / sản phẩm',
              render: (r) => {
                const l = findLot(r.lotId)
                return (
                  <div className="space-y-1">
                    <LotChip lot={l} />
                    <p className="text-xs text-ink-muted">{productOf(l?.productId)?.name}</p>
                  </div>
                )
              },
            },
            { key: 'reason', header: 'Lý do', className: 'max-w-xs', render: (r) => <p className="text-sm line-clamp-2">{r.reason}</p> },
            { key: 'at', header: 'Mở lúc', render: (r) => (<div><p className="num text-xs">{dateTime(r.createdAt)}</p><p className="text-xs text-ink-muted">{r.createdByName ?? STAFF_NAME(r.createdBy)}</p></div>) },
            { key: 'orders', header: 'Đơn', align: 'right', render: (r) => <span className="num">{r.orders.length}</span> },
            {
              key: 'progress',
              header: 'Tiến độ liên hệ',
              width: 180,
              render: (r) => {
                const p = recallProgress(r)
                return (
                  <div>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="num">{p.contacted}/{p.total} đã liên hệ</span>
                      <span className="num text-ink-muted">{p.total ? Math.round((p.contacted / p.total) * 100) : 100}%</span>
                    </div>
                    <Progress value={p.contacted} max={p.total || 1} tone={p.contacted === p.total ? 'fresh' : 'warning'} />
                  </div>
                )
              },
            },
            { key: 'refund', header: 'Hoàn tiền', align: 'right', render: (r) => <Money value={recallProgress(r).refund} /> },
            { key: 'public', header: 'Cảnh báo QR', render: (r) => (r.publicWarning ? <Badge tone="danger">Đang hiện</Badge> : <Badge>Tắt</Badge>) },
            { key: 'status', header: 'Trạng thái', render: (r) => (r.status === 'active' ? <Badge tone="danger">Đang xử lý</Badge> : <Badge tone="fresh">Đã đóng</Badge>) },
          ]}
        />
      </Card>

      {createOpen && (
        <CreateRecallModal
          open
          initialLot={params.get('lot') ?? ''}
          feedbackId={params.get('fb') ?? undefined}
          onClose={closeCreate}
          onCreated={(rec) => {
            toast(`Đã khóa lô ${rec.lotId} và mở vụ ${rec.id}`)
            navigate(`/app/recalls/${rec.id}`, { replace: true })
          }}
        />
      )}
    </>
  )
}
