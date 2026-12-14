import { useState } from 'react'
import { Ban, Info, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, EmptyState, IconButton, PageHeader, StorageTag, Table, useToast } from '@/components/ui'
import { number } from '@/lib/format'
import { saveStorageLook } from '@/lib/look'
import { useSession } from '@/lib/session'
import { useLoad } from '@/lib/useLoad'
import { storageTypesApi } from '../api'
import StorageTypeModal from '../components/StorageTypeModal'

/** "còn ≤1 ngày −25% · còn 0 ngày −40%" hoặc "Không giảm" */
const tierSummary = (tiers) =>
  tiers?.length
    ? [...tiers]
        .sort((a, b) => b.days - a.days)
        .map((t) => `còn ${t.days > 0 ? '≤' : ''}${t.days} ngày −${t.pct}%`)
        .join(' · ')
    : 'Không giảm'

const SAVED_TOAST = 'Đã lưu — tình trạng giá tốt ở Tồn kho đã cập nhật'

export default function StorageTypes() {
  const toast = useToast()
  const { can } = useSession()
  const canEdit = can('catalog.config')
  const { data, error, loading, reload } = useLoad(() => storageTypesApi.list(), [])
  const types = data ?? []
  const [modal, setModal] = useState(null) // { type: object | null }
  const [toDelete, setToDelete] = useState(null)

  const fail = (e) => toast(e.message, 'danger')

  const onSave = async (type) => {
    const body = { name: type.name, temp: type.temp, shelfLifeDays: type.shelfLifeDays, guide: type.guide, tiers: type.tiers, active: type.active }
    try {
      const saved = modal.type ? await storageTypesApi.update(modal.type.id, body) : await storageTypesApi.create(body)
      saveStorageLook(saved.code, { icon: type.icon, tone: type.tone })
      setModal(null)
      toast(SAVED_TOAST)
      reload()
    } catch (e) {
      fail(e)
    }
  }
  const toggleActive = async (t) => {
    try {
      await storageTypesApi.update(t.id, { active: !t.active })
      toast(
        t.active
          ? `Đã ngừng dùng “${t.name}” — không chọn được cho sản phẩm mới, sản phẩm đang dùng giữ nguyên`
          : `Đã dùng lại “${t.name}”`,
      )
      reload()
    } catch (e) {
      fail(e)
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Kiểu bảo quản',
      render: (t) => (
        <div className="space-y-1 max-w-xs">
          <StorageTag type={t} />
          {t.guide && <p className="text-xs text-ink-subtle line-clamp-2">{t.guide}</p>}
        </div>
      ),
    },
    { key: 'temp', header: 'Nhiệt độ', render: (t) => <span className="num whitespace-nowrap">{t.temp || '—'}</span> },
    { key: 'shelf', header: 'Hạn sử dụng gợi ý', align: 'right', render: (t) => <span className="num whitespace-nowrap">{number(t.shelfLifeDays)} ngày</span> },
    {
      key: 'tiers',
      header: 'Quy tắc giá tốt',
      render: (t) =>
        t.tiers?.length ? <span className="text-warning font-medium whitespace-nowrap">{tierSummary(t.tiers)}</span> : <span className="text-ink-subtle">Không giảm</span>,
    },
    {
      key: 'products',
      header: 'Sản phẩm đang dùng',
      align: 'right',
      render: (t) => (
        <span className="num cursor-default" title={t.products.length ? t.products.join(', ') : 'Chưa có sản phẩm nào'}>
          {t.productCount}
        </span>
      ),
    },
    {
      key: 'active',
      header: 'Trạng thái',
      render: (t) => (t.active ? <Badge tone="fresh">Đang dùng</Badge> : <Badge>Ngừng dùng</Badge>),
    },
    ...(canEdit
      ? [
          {
            key: 'actions',
            header: '',
            align: 'right',
            render: (t) => {
              const used = t.productCount
              return (
                <div className="flex justify-end gap-0.5">
                  <IconButton size="sm" icon={Pencil} label="Sửa" onClick={() => setModal({ type: t })} />
                  <IconButton size="sm" icon={t.active ? Ban : RotateCcw} label={t.active ? 'Ngừng dùng' : 'Dùng lại'} onClick={() => toggleActive(t)} />
                  <IconButton
                    size="sm"
                    icon={Trash2}
                    label={used ? `Đang có ${used} sản phẩm dùng — chỉ ngừng dùng được` : 'Xóa'}
                    disabled={used > 0}
                    className="hover:text-danger disabled:cursor-not-allowed disabled:hover:text-ink-muted disabled:hover:bg-transparent"
                    onClick={() => setToDelete(t)}
                  />
                </div>
              )
            },
          },
        ]
      : []),
  ]

  return (
    <div>
      <PageHeader
        title="Kiểu bảo quản"
        subtitle="Nhiệt độ, hạn sử dụng gợi ý, hướng dẫn bảo quản và quy tắc giá tốt cận hạn cho từng kiểu."
        breadcrumbs={[{ label: 'Cấu hình' }, { label: 'Kiểu bảo quản' }]}
        actions={
          canEdit && (
            <Button icon={Plus} onClick={() => setModal({ type: null })}>
              Thêm kiểu bảo quản
            </Button>
          )
        }
      />
      {!canEdit && (
        <Alert tone="info" className="mb-6">
          Chế độ chỉ xem — chỉ Quản trị hệ thống được sửa.
        </Alert>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px] items-start">
        <Card padded={false}>
          {error ? (
            <EmptyState title="Không tải được kiểu bảo quản" description={error.message} action={<Button size="sm" variant="secondary" onClick={reload}>Thử lại</Button>} />
          ) : (
            <Table
              columns={columns}
              rows={types}
              rowClassName={(t) => (t.active ? undefined : 'opacity-60')}
              empty={<EmptyState title={loading ? 'Đang tải…' : 'Chưa có kiểu bảo quản'} />}
            />
          )}
        </Card>

        <Card>
          <CardHeader title={<span className="inline-flex items-center gap-2"><Info className="size-4 text-ink-muted" />Cách hoạt động</span>} />
          <ul className="space-y-2 text-xs text-ink-muted list-disc pl-4">
            <li>Hạn sử dụng gợi ý được điền sẵn khi nhập hàng — nhân viên vẫn sửa được cho từng lần nhập.</li>
            <li>Quy tắc giá tốt áp cho mọi sản phẩm thuộc kiểu này, trừ sản phẩm đã đặt quy tắc riêng (trong màn hình sửa sản phẩm).</li>
            <li>Mỗi lần nhập áp mức có số ngày nhỏ nhất mà nó thỏa (VD còn 0 ngày thì áp mức “còn 0 ngày” thay vì “còn ≤1 ngày”).</li>
            <li>Nhân viên kho có thể tắt giảm giá cho từng lần nhập (VD hàng còn đẹp) — lần nhập đó bán giá thường.</li>
            <li>Hàng đã hết hạn luôn ngừng bán, chỉ được hủy — không áp giảm giá.</li>
            <li>Set lẩu / combo không dùng hàng giá tốt, chỉ lấy hàng giá thường.</li>
            <li>Thay đổi áp dụng ngay: tình trạng giá tốt ở trang Tồn kho được tính lại theo quy tắc mới.</li>
            <li>Kiểu đang có sản phẩm dùng chỉ ngừng dùng được (không chọn cho sản phẩm mới), không xóa được.</li>
            <li>Biểu tượng và màu nhãn hiện chỉ lưu trên trình duyệt này — hệ thống chưa lưu.</li>
          </ul>
        </Card>
      </div>

      {modal && <StorageTypeModal key={modal.type?.id ?? 'new'} type={modal.type} types={types} onClose={() => setModal(null)} onSave={onSave} />}
      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        danger
        title="Xóa kiểu bảo quản?"
        description={toDelete ? `Kiểu bảo quản “${toDelete.name}” sẽ bị xóa. Thao tác này không thể hoàn tác.` : ''}
        confirmLabel="Xóa"
        onConfirm={async () => {
          try {
            await storageTypesApi.remove(toDelete.id)
            toast(`Đã xóa kiểu bảo quản “${toDelete.name}”`)
            reload()
          } catch (e) {
            fail(e)
          }
          setToDelete(null)
        }}
      />
    </div>
  )
}
