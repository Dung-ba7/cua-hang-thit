import clsx from 'clsx'
import { useState } from 'react'
import { Keyboard, Lock, Scale, ScanLine } from 'lucide-react'
import { Alert, Badge, Button, ExpiryTag, Input, LotChip, Modal, Money, ProductThumb, Weight } from '@/components/ui'
import { number, weight } from '@/lib/format'
import { TARES } from '../mocks'
import { lotAvailable, lotBlockReason, lotsFEFO, round100 } from '../utils'

/**
 * Cân sản phẩm bán theo kg: đọc cân giả lập / nhập tay, trừ bì, chọn lô FEFO.
 * line: dòng đang sửa (nếu có). usage: lượng đã dùng theo lô trong bill (trừ dòng đang sửa).
 */
export default function WeighModal({ product, line, usage = {}, onClose, onConfirm }) {
  const lots = lotsFEFO(product.id)
  const sellable = lots.filter((l) => !lotBlockReason(l) && lotAvailable(l) - (usage[l.id] ?? 0) > 0)
  const suggested = sellable[0]?.id
  const [mode, setMode] = useState(line?.source === 'manual' ? 'manual' : 'scale')
  const [gross, setGross] = useState(line?.gross ?? null)
  const [reading, setReading] = useState(false)
  const [tare, setTare] = useState(line?.tare ?? 'none')
  const [manual, setManual] = useState(line?.source === 'manual' ? String(line.weight) : '')
  const [lotId, setLotId] = useState(line?.lotId ?? suggested)

  const tareG = TARES.find((t) => t.id === tare)?.grams ?? 0
  const rawGross = mode === 'scale' ? gross : Number(manual.replace(',', '.')) || null
  const net = rawGross != null ? Math.max(0, rawGross - tareG) : null
  const amount = net ? round100((net / 1000) * product.price) : 0
  const lot = lots.find((l) => l.id === lotId)
  const avail = lot ? lotAvailable(lot) - (usage[lot.id] ?? 0) : 0
  const overStock = net != null && lot && net > avail
  const belowMin = net != null && product.minWeight && net < product.minWeight
  const valid = net > 0 && lot && !lotBlockReason(lot) && !overStock

  const readScale = () => {
    setReading(true)
    setGross(null)
    setTimeout(() => {
      const ref = product.refWeight ?? 500
      const g = Math.round((ref * (0.8 + Math.random() * 0.5) + tareG) / 5) * 5
      setGross(g)
      setReading(false)
    }, 650)
  }

  const confirm = () =>
    onConfirm({
      ...(line ?? {}),
      productId: product.id,
      lotId,
      weight: net,
      gross: rawGross,
      tare,
      price: product.price,
      source: mode,
    })

  return (
    <Modal
      open
      onClose={onClose}
      size="xl"
      title={line?.key ? `Sửa dòng — ${product.name}` : `Cân ${product.name}`}
      subtitle={`Đơn giá ${number(product.price)} ₫/kg · Tối thiểu ${weight(product.minWeight)}`}
      footer={
        <>
          <Button variant="secondary" size="pos" onClick={onClose}>
            Hủy (Esc)
          </Button>
          <Button size="pos" disabled={!valid} onClick={confirm}>
            {line?.key ? 'Cập nhật dòng' : 'Thêm vào hóa đơn'} · <Money value={amount} />
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-5 gap-5">
        {/* Cân */}
        <div className="col-span-3 space-y-4">
          <div className="flex gap-2">
            {[
              ['scale', 'Đọc từ cân', Scale],
              ['manual', 'Nhập tay', Keyboard],
            ].map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setMode(id)}
                className={clsx('flex-1 h-14 rounded-lg border text-sm font-medium inline-flex items-center justify-center gap-2', mode === id ? 'border-primary bg-primary-soft text-primary' : 'border-line hover:bg-surface-muted')}
              >
                <Icon className="size-4" />
                {label}
              </button>
            ))}
          </div>

          {mode === 'scale' ? (
            <div className="rounded-xl bg-ink text-white p-5">
              <div className="flex items-center justify-between text-xs text-stone-400">
                <span className="inline-flex items-center gap-1.5">
                  <span className={clsx('size-2 rounded-full', reading ? 'bg-warning animate-pulse' : gross != null ? 'bg-emerald-400' : 'bg-stone-500')} />
                  Cân điện tử CAS-PR2 · COM3
                </span>
                <span>{reading ? 'Đang ổn định…' : gross != null ? 'Ổn định' : 'Chờ đặt hàng lên cân'}</span>
              </div>
              <div className="num text-6xl font-bold text-right mt-3 tracking-tight">{reading ? '–,–––' : gross != null ? number(gross / 1000, 3) : '0,000'}<span className="text-2xl text-stone-400 ml-2">kg</span></div>
              <div className="flex items-center justify-between mt-3 text-sm text-stone-300">
                <span>Bì: {tareG ? `−${tareG} g` : '0 g'}</span>
                <span>
                  Tịnh: <span className="num font-semibold text-white">{net != null ? weight(net) : '—'}</span>
                </span>
              </div>
              <Button size="pos" variant="secondary" block className="mt-4" icon={ScanLine} onClick={readScale} loading={reading}>
                {gross != null ? 'Đọc cân lại' : 'Đọc cân'}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              <Input size="lg" autoFocus inputMode="numeric" value={manual} onChange={(e) => setManual(e.target.value.replace(/[^\d]/g, ''))} placeholder="Trọng lượng cân thực tế" suffix="gram" className="num" />
              <div className="flex flex-wrap gap-2">
                {[200, 300, 500, 700, 1000, 1500].map((g) => (
                  <button key={g} onClick={() => setManual(String(g))} className="h-12 px-4 rounded-lg border border-line text-sm num hover:bg-surface-muted">
                    {weight(g)}
                  </button>
                ))}
              </div>
              <p className="text-xs text-ink-muted">Nhập tay được ghi nhận trên hóa đơn là “cân tay” để đối soát.</p>
            </div>
          )}

          <div>
            <p className="text-xs font-medium text-ink-muted mb-1.5">Trừ bì bao bì</p>
            <div className="grid grid-cols-4 gap-2">
              {TARES.map((t) => (
                <button key={t.id} onClick={() => setTare(t.id)} className={clsx('h-14 rounded-lg border text-sm leading-tight', tare === t.id ? 'border-primary bg-primary-soft text-primary font-medium' : 'border-line hover:bg-surface-muted')}>
                  {t.label}
                  {t.grams > 0 && <span className="block num text-xs opacity-75">−{t.grams} g</span>}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-lg bg-surface-muted border border-line p-4">
            <ProductThumb product={product} size="lg" />
            <div className="flex-1">
              <p className="text-xs text-ink-muted">Thành tiền</p>
              <p className="num text-3xl font-bold">
                <Money value={amount} />
              </p>
              <p className="text-xs text-ink-muted num">
                {net ? `${weight(net)} × ${number(product.price)} ₫/kg` : 'Chưa có trọng lượng'}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-ink-subtle">Quy tắc làm tròn: cân đọc theo bước 5 g · thành tiền dòng làm tròn đến 100 ₫ · trọng lượng tịnh = cân − bì.</p>
          {belowMin && <Alert tone="warning">Thấp hơn trọng lượng bán tối thiểu ({weight(product.minWeight)}). Vẫn có thể bán nếu khách đồng ý.</Alert>}
          {overStock && <Alert tone="danger" title="Vượt tồn của lô">Lô {lot.id} chỉ còn {weight(avail)} có thể bán. Chọn lô khác hoặc giảm trọng lượng.</Alert>}
        </div>

        {/* Lô */}
        <div className="col-span-2">
          <p className="text-xs font-medium text-ink-muted mb-1.5">Lô xuất (sắp theo FEFO — hết hạn trước xuất trước)</p>
          <div className="space-y-2">
            {lots.length === 0 && <p className="text-sm text-ink-muted">Sản phẩm chưa có lô trong kho.</p>}
            {lots.map((l) => {
              const reason = lotBlockReason(l)
              const left = lotAvailable(l) - (usage[l.id] ?? 0)
              const disabled = !!reason || left <= 0
              return (
                <button
                  key={l.id}
                  disabled={disabled}
                  onClick={() => setLotId(l.id)}
                  className={clsx(
                    'w-full text-left rounded-lg border p-3 min-h-14 transition-colors',
                    disabled ? 'border-line bg-canvas opacity-80 cursor-not-allowed' : lotId === l.id ? 'border-primary bg-primary-soft ring-2 ring-primary/15' : 'border-line hover:bg-surface-muted',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <LotChip lot={l} />
                    {l.id === suggested && <Badge tone="fresh">Gợi ý FEFO</Badge>}
                  </div>
                  <div className="flex items-center justify-between mt-2 text-xs text-ink-muted">
                    <span>{l.location}</span>
                    {reason ? (
                      <span className="inline-flex items-center gap-1 text-danger font-medium">
                        <Lock className="size-3" />
                        {reason}
                      </span>
                    ) : left <= 0 ? (
                      <span className="text-danger font-medium">Hết tồn</span>
                    ) : (
                      <span className="flex items-center gap-2">
                        <ExpiryTag expiry={l.expiry} />
                        <span>
                          Còn <Weight grams={left} className="font-medium text-ink" />
                        </span>
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </Modal>
  )
}
