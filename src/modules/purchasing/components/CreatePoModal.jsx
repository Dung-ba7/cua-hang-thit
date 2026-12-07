import { useEffect, useState } from 'react'
import { Plus, Send, Trash2 } from 'lucide-react'
import { Alert, Button, Can, EmptyState, Field, IconButton, Input, Modal, Money, Select, Textarea } from '@/components/ui'
import { products, suppliers } from '@/mocks/data'
import { lineValue, pricesOf, priceOf } from '../mocks'
import { parseQty, unitName } from './shared'

const newLine = (productId = '') => ({ key: Math.random(), productId, qty: '', unitCost: '' })

/** Modal tạo đơn đặt hàng NCC. onCreate(po, send:boolean) */
export default function CreatePoModal({ open, onClose, onCreate, defaultSupplier = '', nextId }) {
  const [supplierId, setSupplierId] = useState(defaultSupplier)
  const [expectedAt, setExpectedAt] = useState('2026-12-04')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState([newLine()])

  useEffect(() => {
    if (open) {
      setSupplierId(defaultSupplier)
      const preset = pricesOf(defaultSupplier)
      setLines(preset.length ? preset.slice(0, 2).map((p) => ({ ...newLine(p.productId), unitCost: String(p.price) })) : [newLine()])
      setNote('')
    }
  }, [open, defaultSupplier])

  const supplierProducts = pricesOf(supplierId).map((p) => p.productId)
  const productOptions = products
    .filter((p) => p.category !== 'soche')
    .map((p) => ({ value: p.id, label: `${p.name}${supplierProducts.includes(p.id) ? ' ★' : ''}` }))
    .sort((a, b) => Number(b.label.endsWith('★')) - Number(a.label.endsWith('★')))

  const changeSupplier = (sid) => {
    setSupplierId(sid)
    setLines((ls) => ls.map((l) => (l.productId ? { ...l, unitCost: String(priceOf(sid, l.productId)) } : l)))
  }
  const update = (key, patch) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const parsed = lines.map((l) => ({ ...l, q: l.productId ? parseQty(l.productId, l.qty) : null, c: Number(l.unitCost) || 0 }))
  const validLines = parsed.filter((l) => l.productId && l.q > 0 && l.c > 0)
  const total = validLines.reduce((s, l) => s + lineValue(l.productId, l.q, l.c), 0)
  const dupe = new Set(parsed.filter((l) => l.productId).map((l) => l.productId)).size !== parsed.filter((l) => l.productId).length
  const valid = supplierId && validLines.length > 0 && validLines.length === parsed.filter((l) => l.productId || l.qty).length && !dupe

  const submit = (send) => {
    onCreate(
      {
        id: nextId,
        supplierId,
        createdAt: '2026-12-03T09:00:00',
        expectedAt: `${expectedAt}T07:00:00`,
        status: send ? 'sent' : 'draft',
        createdBy: '',
        note,
        lines: validLines.map((l) => ({ productId: l.productId, ordered: l.q, received: null, unitCost: l.c })),
      },
      send,
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="xl"
      title="Tạo đơn đặt hàng"
      subtitle={<span className="num">{nextId}</span>}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Hủy
          </Button>
          <Button variant="secondary" disabled={!valid} onClick={() => submit(false)}>
            Lưu nháp
          </Button>
          <Button icon={Send} disabled={!valid} onClick={() => submit(true)}>
            Gửi nhà cung cấp
          </Button>
        </>
      }
    >
      <div className="grid sm:grid-cols-3 gap-3 mb-5">
        <Field label="Nhà cung cấp" required className="sm:col-span-2">
          <Select value={supplierId} onChange={(e) => changeSupplier(e.target.value)} placeholder="Chọn nhà cung cấp" options={suppliers.map((s) => ({ value: s.id, label: `${s.name} (${s.code})` }))} />
        </Field>
        <Field label="Ngày giao dự kiến" required>
          <Input type="date" value={expectedAt} min="2026-12-03" onChange={(e) => setExpectedAt(e.target.value)} />
        </Field>
      </div>

      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-semibold">Dòng hàng</p>
        <p className="text-xs text-ink-muted">★ = có trong bảng giá nhập của NCC · hàng cân nhập theo kg</p>
      </div>
      <div className="border border-line rounded-lg overflow-hidden">
        <div className="grid grid-cols-[1fr_130px_150px_130px_40px] gap-2 bg-surface-muted px-3 py-2 text-xs font-medium text-ink-muted">
          <span>Sản phẩm</span>
          <span className="text-right">Số lượng</span>
          <span className="text-right">Đơn giá nhập</span>
          <span className="text-right">Thành tiền</span>
          <span />
        </div>
        {lines.length === 0 && <EmptyState title="Chưa có dòng hàng" className="py-6" />}
        {parsed.map((l) => (
          <div key={l.key} className="grid grid-cols-[1fr_130px_150px_130px_40px] gap-2 items-center px-3 py-2 border-t border-line">
            <Select size="sm" value={l.productId} placeholder="Chọn sản phẩm" options={productOptions} onChange={(e) => update(l.key, { productId: e.target.value, unitCost: e.target.value ? String(priceOf(supplierId, e.target.value)) : '' })} />
            <Input size="sm" type="number" min="0" step="0.1" className="text-right" value={l.qty} onChange={(e) => update(l.key, { qty: e.target.value })} suffix={l.productId ? unitName(l.productId) : ''} placeholder="0" />
            <Can perm="cost.view" mode="mask">
              <Input size="sm" type="number" min="0" value={l.unitCost} onChange={(e) => update(l.key, { unitCost: e.target.value })} suffix="₫" />
            </Can>
            <div className="text-right">
              <Can perm="cost.view" mode="mask">
                <Money value={l.productId && l.q ? lineValue(l.productId, l.q, l.c) : 0} />
              </Can>
            </div>
            <IconButton size="sm" icon={Trash2} label="Xóa dòng" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} />
          </div>
        ))}
        <div className="flex items-center justify-between px-3 py-2.5 border-t border-line bg-surface-muted">
          <Button size="sm" variant="ghost" icon={Plus} onClick={() => setLines((ls) => [...ls, newLine()])}>
            Thêm dòng
          </Button>
          <div className="text-sm">
            <span className="text-ink-muted mr-3">Tổng giá trị đặt ({validLines.length} dòng)</span>
            <Can perm="cost.view" mode="mask">
              <Money value={total} strong className="text-lg" />
            </Can>
          </div>
        </div>
      </div>
      {dupe && (
        <Alert tone="warning" className="mt-3">
          Có sản phẩm bị trùng dòng — gộp lại thành một dòng.
        </Alert>
      )}
      <Field label="Ghi chú cho NCC" className="mt-4">
        <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Giao trước 7h, xe lạnh, kèm giấy kiểm dịch" />
      </Field>
    </Modal>
  )
}
