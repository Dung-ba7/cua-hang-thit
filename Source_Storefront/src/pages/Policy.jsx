import { ShieldCheck } from 'lucide-react'
import { Card } from '@/components/ui'
import { POLICIES } from '@/mocks/shop'
import { store } from '@/mocks/catalog'

export default function Policy() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-2xl font-bold">Chính sách mua hàng</h1>
      <p className="mt-1 text-sm text-ink-muted">Áp dụng cho đơn đặt online tại {store.name}.</p>
      <div className="mt-6 space-y-4">
        {POLICIES.map((p) => (
          <Card key={p.id} id={p.id} className="scroll-mt-40 p-5">
            <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-fresh" /> {p.title}</h2>
            <ul className="mt-3 list-disc space-y-1.5 pl-6 text-sm text-ink-muted">
              {p.items.map((t) => <li key={t}>{t}</li>)}
            </ul>
          </Card>
        ))}
      </div>
    </div>
  )
}
