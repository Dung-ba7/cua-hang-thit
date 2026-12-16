import test from 'node:test'
import assert from 'node:assert/strict'
import { mapInvoice } from '../src/modules/orders/orders.service.js'

test('hóa đơn của đơn chưa xuất ánh xạ về null', () => {
  assert.equal(mapInvoice(undefined), null)
  assert.equal(mapInvoice(null), null)
})

test('mapper hóa đơn đổi khóa và giờ sang dạng frontend dùng', () => {
  assert.deepEqual(
    mapInvoice({
      InvoiceId: 3,
      InvoiceCode: 'HD2612160003',
      Status: 'issued',
      PrintCount: 2,
      LastPrintedAt: '2026-12-16 10:31:00',
      IssuedAt: '2026-12-16 10:30:00',
      IssuedByName: 'Lê Thị Hòa',
      VoidedAt: null,
    }),
    {
      id: 3,
      code: 'HD2612160003',
      status: 'issued',
      printCount: 2,
      lastPrintedAt: '2026-12-16T10:31:00',
      issuedAt: '2026-12-16T10:30:00',
      issuedBy: 'Lê Thị Hòa',
      voidedAt: null,
    },
  )
})

test('hóa đơn bị vô hiệu theo đơn hủy giữ trạng thái voided', () => {
  const invoice = mapInvoice({
    InvoiceId: 4,
    InvoiceCode: 'HD2612160004',
    Status: 'voided',
    PrintCount: 0,
    LastPrintedAt: null,
    IssuedAt: '2026-12-16 11:00:00',
    IssuedByName: 'Lê Thị Hòa',
    VoidedAt: '2026-12-16 11:05:00',
  })
  assert.equal(invoice.status, 'voided')
  assert.equal(invoice.voidedAt, '2026-12-16T11:05:00')
  assert.equal(invoice.lastPrintedAt, null)
})
