# Mẫu code — FreshMeat web

Ví dụ dùng một module giả định `warehouse` (id) với màn hình danh sách và chi tiết. Đổi tên theo module thật.

## 1. `src/modules/<id>/routes.jsx`

```jsx
import WarehouseList from './pages/WarehouseList'
import WarehouseDetail from './pages/WarehouseDetail'

// Routes của module "warehouse". Path tương đối theo bề mặt (app=/app, pos=/pos, shipper=/shipper, public=/, auth=/).
// path '' = trang index của bề mặt.
export default {
  app: [
    { path: 'warehouses', element: <WarehouseList /> },
    { path: 'warehouses/:id', element: <WarehouseDetail /> },
  ],
}
```

## 2. Đăng ký module — `src/app/modules.js`

```js
import warehouse from '@/modules/warehouse/routes'
// ...
export const MODULES = { /* ...các module cũ, */ warehouse }
```

## 3. Menu — `src/app/navigation.js`

```js
import { /* ..., */ Warehouse } from 'lucide-react'

const I = {
  // ...
  warehouses: { to: '/app/warehouses', label: 'Kho hàng', icon: Warehouse },
  // trang chi tiết nằm dưới '/app/warehouses' nên không cần `also`
}

export const NAV_BY_ROLE = {
  owner: [
    // ...
    { group: 'Kho & lô', items: [I.inventory, /* ... */ I.warehouses] },
  ],
  // staff: thêm I.warehouses nếu staff được vào; không thêm = staff bị chặn ("Không có quyền truy cập")
}
```

## 4. `src/modules/<id>/mocks.js`

```js
// Mock riêng của module kho hàng — dẫn xuất từ @/mocks/data.
import { lots, productOf } from '@/mocks/data'

export const WAREHOUSE_STATUS = {
  active: { label: 'Đang dùng', tone: 'fresh' },
  paused: { label: 'Tạm ngưng', tone: 'neutral' },
}

export const warehouses = [
  { id: 'K-01', name: 'Kho mát A', status: 'active', temp: 2 },
  { id: 'K-02', name: 'Kho đông C', status: 'active', temp: -18 },
]

export const findWarehouse = (id) => warehouses.find((w) => w.id === id)
export const lotsIn = (name) => lots.filter((l) => l.location.startsWith(name)).map((l) => ({ ...l, product: productOf(l.productId) }))
```

## 5. Trang danh sách — `pages/WarehouseList.jsx`

```jsx
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Warehouse } from 'lucide-react'
import { Button, Card, EmptyState, FilterBar, PageHeader, StatusBadge, Table } from '@/components/ui'
import { number } from '@/lib/format'
import { WAREHOUSE_STATUS } from '../mocks'
import { useWarehouses } from '../store'

export default function WarehouseList() {
  const navigate = useNavigate()
  const [list] = useWarehouses()
  const [search, setSearch] = useState('')

  const rows = useMemo(() => {
    const s = search.trim().toLowerCase()
    return list.filter((w) => !s || `${w.id} ${w.name}`.toLowerCase().includes(s))
  }, [list, search])

  const columns = [
    { key: 'name', header: 'Kho', render: (w) => <span className="font-medium">{w.name}</span> },
    { key: 'temp', header: 'Nhiệt độ', align: 'right', render: (w) => <span className="num">{number(w.temp)}°C</span> },
    { key: 'status', header: 'Trạng thái', render: (w) => <StatusBadge map={WAREHOUSE_STATUS} value={w.status} /> },
  ]

  return (
    <div>
      <PageHeader
        title="Kho hàng"
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Kho hàng' }]}
        actions={<Button icon={Plus}>Thêm kho</Button>}
      />
      <Card padded={false}>
        <FilterBar search={search} onSearch={setSearch} placeholder="Tìm mã, tên kho…" />
        <Table
          columns={columns}
          rows={rows}
          onRowClick={(w) => navigate(`/app/warehouses/${w.id}`)}
          empty={<EmptyState icon={Warehouse} title="Chưa có kho phù hợp" />}
        />
      </Card>
    </div>
  )
}
```

## 6. Trang chi tiết — `pages/WarehouseDetail.jsx`

```jsx
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Card, CardHeader, EmptyState, KeyValue, PageHeader, StatusBadge, Tabs } from '@/components/ui'
import { WAREHOUSE_STATUS, lotsIn } from '../mocks'
import { useWarehouses } from '../store'

export default function WarehouseDetail() {
  const { id } = useParams()
  const [list] = useWarehouses()
  const [tab, setTab] = useState('info')
  const w = list.find((x) => x.id === id)

  if (!w) {
    return (
      <Card>
        <EmptyState title={`Không tìm thấy kho ${id}`} action={<Link to="/app/warehouses" className="text-sm text-info">← Về danh sách</Link>} />
      </Card>
    )
  }

  return (
    <>
      <PageHeader
        title={w.name}
        badge={<StatusBadge map={WAREHOUSE_STATUS} value={w.status} />}
        breadcrumbs={[{ label: 'Kho & lô' }, { label: 'Kho hàng', to: '/app/warehouses' }, { label: w.name }]}
      />
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Tabs
            value={tab}
            onChange={setTab}
            tabs={[
              { id: 'info', label: 'Thông tin', content: <InfoTab w={w} /> },
              { id: 'lots', label: 'Lô đang chứa', content: <LotsTab w={w} /> },
            ]}
          />
        </div>
        <Card>
          <CardHeader title="Tóm tắt" />
          <KeyValue items={[['Mã kho', w.id], ['Nhiệt độ', `${w.temp}°C`]]} />
        </Card>
      </div>
    </>
  )
}

// Component con chỉ trang này dùng: viết cùng file, dưới default export.
function InfoTab({ w }) {
  return <Card><KeyValue items={[['Tên', w.name]]} /></Card>
}

function LotsTab({ w }) {
  const list = lotsIn(w.name)
  return <Card>{list.length ? <ul>{list.map((l) => <li key={l.id}>{l.id} · {l.product?.name}</li>)}</ul> : <EmptyState title="Kho trống" />}</Card>
}
```

## 7. Store dùng chung giữa các trang — `src/modules/<id>/store.js`

```js
// Kho trạng thái cục bộ của module kho hàng — giữ thay đổi khi chuyển trang (không cần Provider).
import { useSyncExternalStore } from 'react'
import { warehouses } from './mocks'

function createStore(initial) {
  let state = initial
  const subs = new Set()
  return {
    get: () => state,
    set: (fn) => {
      state = typeof fn === 'function' ? fn(state) : fn
      subs.forEach((s) => s())
    },
    subscribe: (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
  }
}

export const warehouseStore = createStore(warehouses)

/** [list, setList] — setList nhận giá trị mới hoặc hàm (prev) => next */
export function useWarehouses() {
  const list = useSyncExternalStore(warehouseStore.subscribe, warehouseStore.get, warehouseStore.get)
  return [list, warehouseStore.set]
}
```

Không cần store? Dùng `useState(warehouses)` ngay trong trang và bỏ file này.

## 8. Component riêng của module

Một component một file (`components/WarehouseModal.jsx`):

```jsx
import { useState } from 'react'
import { Button, Field, Input, Modal } from '@/components/ui'

export default function WarehouseModal({ open, onClose, onSave }) {
  const [name, setName] = useState('')
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Thêm kho"
      footer={<><Button variant="secondary" onClick={onClose}>Hủy</Button><Button disabled={!name.trim()} onClick={() => onSave({ name: name.trim() })}>Lưu</Button></>}
    >
      <Field label="Tên kho" required><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
    </Modal>
  )
}
```

Nhiều mảnh nhỏ gom một file (`components/shared.jsx`, named export):

```jsx
import { Badge } from '@/components/ui'

export function TempBadge({ temp }) {
  return <Badge tone={temp < 0 ? 'info' : 'fresh'}>{temp}°C</Badge>
}
```

## 9. Quyền thao tác trong trang

```jsx
import { Can } from '@/components/ui'
import { useSession } from '@/lib/session'

const { can } = useSession()
<Button disabled={!can('stock.adjust')} title={can('stock.adjust') ? undefined : 'Chỉ Chủ tiệm được thao tác'}>Điều chỉnh</Button>
<Can perm="cost.view" mode="mask"><Money value={cost} /></Can>
```

Khóa quyền mới: thêm vào `PERMISSIONS` và `ROLE_PERMS` trong `src/lib/permissions.js`.
