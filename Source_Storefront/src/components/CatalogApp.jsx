import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { PackageSearch } from 'lucide-react'
import App from '@/App'
import { Button, EmptyState } from '@/components/ui'
import { catalogStore, refreshCatalog } from '@/lib/catalog'
import { useStore } from '@/lib/store'

export default function CatalogApp() {
  const { pathname } = useLocation()
  const state = useStore(catalogStore)
  useEffect(() => {
    const refresh = () => { refreshCatalog().catch(() => {}) }
    refresh()
    window.addEventListener('focus', refresh)
    const timer = window.setInterval(refresh, 60000)
    return () => { window.removeEventListener('focus', refresh); window.clearInterval(timer) }
  }, [pathname])

  // catalogStore của lib/catalog hiện tại dùng shape { loaded, error } (không còn asOf/status như bản cũ)
  if (!state.loaded && state.error) return <EmptyState icon={PackageSearch} title="Không tải được sản phẩm"
    description={String(state.error)} action={<Button onClick={() => refreshCatalog().catch(() => {})}>Thử lại</Button>} />
  if (!state.loaded) return <p role="status" className="p-12 text-center text-ink-muted">Đang tải sản phẩm và hàng giá tốt…</p>
  return <>
    {state.error && <div role="alert" className="flex flex-wrap items-center justify-center gap-3 bg-warning-soft p-3 text-sm text-ink">
      <span>Chưa cập nhật được giá và tồn mới. Vui lòng thử lại trước khi mua.</span>
      <Button size="sm" onClick={() => refreshCatalog().catch(() => {})}>Thử lại</Button>
    </div>}
    <App />
  </>
}
