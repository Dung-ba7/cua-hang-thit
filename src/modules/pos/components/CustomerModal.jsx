import clsx from 'clsx'
import { useState } from 'react'
import { Phone, UserRound, UserX } from 'lucide-react'
import { Avatar, Badge, Button, EmptyState, Input, Modal } from '@/components/ui'
import { customers } from '@/mocks/data'

const GROUP = { regular: ['Thân thiết', 'fresh'], wholesale: ['Khách sỉ', 'info'], new: ['Khách mới', 'neutral'] }

export default function CustomerModal({ currentId, onClose, onPick }) {
  const [q, setQ] = useState('')
  const digits = q.replace(/\D/g, '')
  const list = customers.filter((c) => (!q ? true : digits.length >= 3 ? c.phone.replace(/\D/g, '').includes(digits) : c.name.toLowerCase().includes(q.toLowerCase())))
  return (
    <Modal
      open
      onClose={onClose}
      size="md"
      title="Gắn khách hàng"
      subtitle="Tìm theo số điện thoại (≥ 3 số) hoặc tên để lưu lịch sử mua"
      footer={
        <>
          {currentId && (
            <Button variant="danger" size="pos" icon={UserX} onClick={() => onPick(null)}>
              Bỏ gắn khách
            </Button>
          )}
          <Button variant="secondary" size="pos" onClick={onClose}>
            Đóng
          </Button>
        </>
      }
    >
      <Input icon={Phone} size="lg" autoFocus inputMode="tel" value={q} onChange={(e) => setQ(e.target.value)} placeholder="VD: 0912 345 678" />
      <div className="mt-3 space-y-1.5 max-h-[45vh] overflow-y-auto scrollbar-thin">
        {list.length === 0 && <EmptyState icon={UserRound} title="Không tìm thấy khách" description="Khách mới có thể đăng ký trên app hoặc tại back-office." />}
        {list.map((c) => (
          <button
            key={c.id}
            onClick={() => onPick(c.id)}
            className={clsx('w-full flex items-center gap-3 rounded-lg border px-3 min-h-16 text-left', c.id === currentId ? 'border-primary bg-primary-soft' : 'border-line hover:bg-surface-muted')}
          >
            <Avatar name={c.name} />
            <div className="flex-1 min-w-0">
              <p className="font-medium truncate">{c.name}</p>
              <p className="num text-xs text-ink-muted">{c.phone}</p>
            </div>
            <div className="text-right">
              <Badge tone={GROUP[c.group]?.[1]}>{GROUP[c.group]?.[0]}</Badge>
            </div>
          </button>
        ))}
      </div>
    </Modal>
  )
}
