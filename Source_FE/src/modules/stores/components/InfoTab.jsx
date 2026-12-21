import { Save } from 'lucide-react'
import { Button, Card, CardHeader, Field, Input } from '@/components/ui'

// Tab "Thông tin": thông tin cơ bản (tên, địa chỉ, điện thoại, giờ mở cửa) + tài khoản ngân hàng.
// Lưu qua PUT /store-settings với nhóm trường INFO_FIELDS.
export default function InfoTab({ draft, set, canEdit, saving, onSave }) {
  const text = (k) => (e) => set(k, e.target.value)
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Thông tin cửa hàng" subtitle="Hiển thị trên hóa đơn và trang đặt hàng" />
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Tên cửa hàng" required><Input value={draft.name} disabled={!canEdit} onChange={text('name')} /></Field>
          <Field label="Mã cửa hàng" hint="Dùng làm tiền tố mã đơn, mã hóa đơn — không đổi được"><Input value={draft.code} disabled className="num" /></Field>
          <Field label="Địa chỉ" required className="sm:col-span-2"><Input value={draft.address} disabled={!canEdit} onChange={text('address')} /></Field>
          <Field label="Điện thoại"><Input value={draft.phone} disabled={!canEdit} onChange={text('phone')} className="num" /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Giờ mở cửa"><Input type="time" value={draft.openTime} disabled={!canEdit} onChange={text('openTime')} className="num" /></Field>
            <Field label="Giờ đóng cửa"><Input type="time" value={draft.closeTime} disabled={!canEdit} onChange={text('closeTime')} className="num" /></Field>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Tài khoản ngân hàng" subtitle="Thông tin chuyển khoản in trên hóa đơn" />
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Ngân hàng"><Input value={draft.bankName} disabled={!canEdit} onChange={text('bankName')} placeholder="VD: Vietcombank" /></Field>
          <Field label="Số tài khoản"><Input value={draft.bankAccount} disabled={!canEdit} onChange={text('bankAccount')} className="num" /></Field>
          <Field label="Chủ tài khoản" className="sm:col-span-2"><Input value={draft.bankHolder} disabled={!canEdit} onChange={text('bankHolder')} placeholder="Tên chủ tài khoản in hoa" /></Field>
        </div>
      </Card>

      <div className="flex justify-end">
        <Button icon={Save} loading={saving} disabled={!canEdit} onClick={onSave}>Lưu thông tin</Button>
      </div>
    </div>
  )
}
