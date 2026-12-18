import jwt from 'jsonwebtoken'
import { config } from '../../config.js'
import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'

import { sendSecurityAlertEmail } from '../../utils/emailCodes.js'

const purpose = 'customer-login'
const emailChangePurpose = 'customer-email-change'
const customerColumns = ['CustomerId', 'FullName', 'Email', 'Phone', 'CustomerGroup']
const phoneConflict = () => new HttpError(409, 'Số điện thoại đã được sử dụng. Vui lòng liên hệ cửa hàng để được hỗ trợ.')
const emailConflict = () => new HttpError(409, 'Gmail này đã được sử dụng bởi tài khoản khác.')
const addressNotFound = () => new HttpError(404, 'Không tìm thấy địa chỉ')
const ACTIVE_ORDER_STATUSES = ['pay_pending', 'new', 'preparing', 'ready', 'delivering']

const verifiedCustomers = (db) => db('Customers').whereNotNull('EmailVerifiedAt')
const customerAddresses = (db, customerId) => db('CustomerAddresses').where({ CustomerId: customerId })

async function loadCustomer(db, id, lock = false) {
  const query = verifiedCustomers(db).where({ CustomerId: id })
  if (lock) query.forUpdate()
  const customer = await query.first(...customerColumns)
  if (!customer) throw new HttpError(401, 'Vui lòng đăng nhập bằng email đã xác minh')
  return customer
}

async function customerDto(db, customer) {
  const addresses = await db('CustomerAddresses as a')
    .join('DeliveryZones as z', 'z.ZoneId', 'a.ZoneId')
    .where('a.CustomerId', customer.CustomerId)
    .orderBy('a.IsDefault', 'desc')
    .orderBy('a.AddressId')
    .select('a.AddressId', 'a.Label', 'a.Receiver', 'a.Phone', 'a.Street', 'a.ZoneId', 'z.ZoneCode', 'z.ZoneName', 'z.Fee as ZoneFee', 'a.DistanceKm', 'a.IsDefault')

  return {
    id: customer.CustomerId,
    name: customer.FullName,
    email: customer.Email,
    phone: customer.Phone,
    group: customer.CustomerGroup,
    addresses: addresses.map((a) => ({
      id: a.AddressId,
      label: a.Label,
      receiver: a.Receiver,
      phone: a.Phone,
      street: a.Street,
      zoneId: a.ZoneId,
      zoneCode: a.ZoneCode,
      zoneName: a.ZoneName,
      zoneFee: Number(a.ZoneFee),
      distanceKm: a.DistanceKm == null ? null : Number(a.DistanceKm),
      isDefault: Boolean(a.IsDefault),
    })),
  }
}

export function createCustomerEmailAuth({ issueEmailCode, consumeEmailCode }) {
  async function requestOtp({ email }, ip) {
    await issueEmailCode({ purpose, email, ip })
    return { message: 'Mã xác minh đã được gửi đến email của bạn.' }
  }

  function verifyOtp({ email, code, name, phone }) {
    return consumeEmailCode({ purpose, email, code }, async (trx) => {
      let customer = await verifiedCustomers(trx).where({ Email: email }).first(...customerColumns)
      if (!customer) {
        if (!name || !phone) return { requiresProfile: true }

        // A phone supplied at signup is not proof of ownership, even on an unregistered row.
        if (await trx('Customers').where({ Phone: phone }).first('CustomerId')) throw phoneConflict()

        try {
          const [created] = await trx('Customers')
            .insert({ FullName: name, Email: email, Phone: phone, EmailVerifiedAt: trx.fn.now(), IsRegistered: true })
            .returning(customerColumns, { includeTriggerModifications: true })
          customer = created
        } catch (err) {
          const number = err?.number ?? err?.originalError?.info?.number ?? err?.precedingErrors?.[0]?.number
          // The unique constraints also protect against another transaction winning the insert.
          if (number === 2601 || number === 2627) {
            if (err.message.includes('UQ_Customers_Phone')) throw phoneConflict()
            throw new HttpError(409, 'Thông tin đăng ký đã được sử dụng. Vui lòng thử đăng nhập lại hoặc liên hệ cửa hàng để được hỗ trợ.')
          }
          throw err
        }
      }

      const profile = await customerDto(trx, customer)
      const token = jwt.sign({ type: 'customer', sub: profile.id }, config.jwt.secret, { expiresIn: config.jwt.expiresIn })
      return { token, customer: profile }
    })
  }

  return { requestOtp, verifyOtp }
}

const DEMO_CUSTOMER = {
  name: 'Nguyễn Hoàng Minh',
  phone: '0912345678',
  email: 'minh.demo@gmail.com',
}

/** Đăng nhập nhanh bằng tài khoản khách mẫu (chỉ bật ở môi trường dev/demo). */
export async function demoLogin() {
  if (!config.demoCustomer.enabled) {
    throw new HttpError(404, 'Tính năng đăng nhập tài khoản mẫu đang tắt.')
  }
  return knex.transaction(async (trx) => {
    let customer = await trx('Customers')
      .where({ Email: DEMO_CUSTOMER.email })
      .orWhere({ Phone: DEMO_CUSTOMER.phone })
      .first(...customerColumns, 'EmailVerifiedAt')

    if (customer) {
      const updates = {}
      if (!customer.Email) updates.Email = DEMO_CUSTOMER.email
      if (!customer.EmailVerifiedAt) updates.EmailVerifiedAt = trx.fn.now()
      if (Object.keys(updates).length > 0) {
        await trx('Customers').where({ CustomerId: customer.CustomerId }).update({ ...updates, IsRegistered: true })
        customer = await trx('Customers').where({ CustomerId: customer.CustomerId }).first(...customerColumns)
      }
    } else {
      const [created] = await trx('Customers')
        .insert({
          FullName: DEMO_CUSTOMER.name,
          Email: DEMO_CUSTOMER.email,
          Phone: DEMO_CUSTOMER.phone,
          EmailVerifiedAt: trx.fn.now(),
          IsRegistered: true,
        })
        .returning(customerColumns, { includeTriggerModifications: true })
      customer = created
    }

    const profile = await customerDto(trx, customer)
    const token = jwt.sign({ type: 'customer', sub: profile.id }, config.jwt.secret, { expiresIn: config.jwt.expiresIn })
    return { token, customer: profile }
  })
}

export async function getProfile(customerId) {
  return customerDto(knex, await loadCustomer(knex, customerId))
}

export function updateProfile(customerId, { name, phone }) {
  return knex.transaction(async (trx) => {
    const customer = await loadCustomer(trx, customerId, true)
    const phoneChanged = Boolean(phone && phone !== customer.Phone)
    const nextPhone = phoneChanged ? phone : customer.Phone
    if (phoneChanged) {
      if (await trx('Customers').where({ Phone: nextPhone }).whereNot({ CustomerId: customerId }).first('CustomerId')) {
        throw phoneConflict()
      }
    }
    try {
      await verifiedCustomers(trx)
        .where({ CustomerId: customerId })
        .update({ FullName: name, Phone: nextPhone, ...(phoneChanged && { PhoneUpdatedAt: trx.fn.now() }) })
    } catch (err) {
      const number = err?.number ?? err?.originalError?.info?.number ?? err?.precedingErrors?.[0]?.number
      if ((number === 2601 || number === 2627) && err.message.includes('UQ_Customers_Phone')) throw phoneConflict()
      throw err
    }
    return customerDto(trx, { ...customer, FullName: name, Phone: nextPhone })
  })
}

async function assertCanChangeEmail(trx, customer, newEmail) {
  if (customer.Email?.toLowerCase() === newEmail) {
    throw new HttpError(400, 'Gmail mới trùng với Gmail hiện tại.')
  }

  // Guardrail 1: Chặn tự đổi khi đang có đơn hàng xử lý/giao hoặc yêu cầu hoàn tiền đang chờ.
  const activeOrder = await trx('Orders')
    .where((q) => q.where({ CustomerId: customer.CustomerId }).orWhere({ CustomerPhone: customer.Phone }))
    .whereIn('Status', ACTIVE_ORDER_STATUSES)
    .first('OrderId')
  if (activeOrder) {
    throw new HttpError(409, 'Bạn đang có đơn hàng đang xử lý hoặc đang giao. Vui lòng liên hệ CSKH để được hỗ trợ đổi Gmail.')
  }

  const pendingRefund = await trx('Refunds as r')
    .join('Orders as o', 'o.OrderId', 'r.OrderId')
    .where((q) => q.where('o.CustomerId', customer.CustomerId).orWhere('o.CustomerPhone', customer.Phone))
    .where('r.Status', 'pending')
    .first('r.RefundId')
  if (pendingRefund) {
    throw new HttpError(409, 'Bạn đang có yêu cầu hoàn tiền chưa hoàn tất. Vui lòng liên hệ CSKH để được hỗ trợ đổi Gmail.')
  }

  // Guardrail 2: Chặn đổi liên tiếp trong vòng 24 giờ sau khi đổi email hoặc số điện thoại.
  const recentSecurityChange = await trx('Customers')
    .where({ CustomerId: customer.CustomerId })
    .where((q) =>
      q.where('EmailUpdatedAt', '>', trx.raw('DATEADD(HOUR, -24, SYSUTCDATETIME())'))
        .orWhere('PhoneUpdatedAt', '>', trx.raw('DATEADD(HOUR, -24, SYSUTCDATETIME())')),
    )
    .first('CustomerId')
  if (recentSecurityChange) {
    throw new HttpError(409, 'Bạn vừa cập nhật thông tin tài khoản trong 24 giờ gần đây. Vui lòng thử lại sau.')
  }

  const usedByOther = await verifiedCustomers(trx)
    .where({ Email: newEmail })
    .whereNot({ CustomerId: customer.CustomerId })
    .first('CustomerId')
  if (usedByOther) throw emailConflict()
}

export function createCustomerEmailChange({ issueEmailCode, consumeEmailCode }) {
  async function requestEmailChangeOtp(customerId, { email: newEmail }, ip) {
    await knex.transaction(async (trx) => {
      const customer = await loadCustomer(trx, customerId)
      await assertCanChangeEmail(trx, customer, newEmail)
    })
    await issueEmailCode({ purpose: emailChangePurpose, email: newEmail, ip })
    return { message: 'Mã xác thực đã được gửi tới Gmail mới của bạn.' }
  }

  async function verifyEmailChangeOtp(customerId, { email: newEmail, code }) {
    let oldEmail = null
    const profile = await consumeEmailCode({ purpose: emailChangePurpose, email: newEmail, code }, async (trx) => {
      const customer = await loadCustomer(trx, customerId, true)
      await assertCanChangeEmail(trx, customer, newEmail)
      oldEmail = customer.Email
      try {
        await verifiedCustomers(trx)
          .where({ CustomerId: customerId })
          .update({ Email: newEmail, EmailVerifiedAt: trx.fn.now(), EmailUpdatedAt: trx.fn.now() })
      } catch (err) {
        const number = err?.number ?? err?.originalError?.info?.number ?? err?.precedingErrors?.[0]?.number
        if ((number === 2601 || number === 2627) && err.message.includes('UX_Customers_VerifiedEmail')) throw emailConflict()
        throw err
      }
      return customerDto(trx, { ...customer, Email: newEmail })
    })
    await sendSecurityAlertEmail({ email: oldEmail, newEmail })
    return profile
  }

  return { requestEmailChangeOtp, verifyEmailChangeOtp }
}

async function resolveZoneId(db, input) {
  const store = db('Stores').where({ Status: 'active' }).orderBy('StoreId').select('StoreId').limit(1)
  const zones = db('DeliveryZones').where({ IsActive: 1 }).where('StoreId', store)
  let zone
  if (typeof input === 'string') zone = await zones.clone().where({ ZoneCode: input }).first('ZoneId')
  if (!zone && (typeof input === 'number' || /^\d+$/.test(input))) {
    const id = Number(input)
    if (id <= 2147483647) zone = await zones.where({ ZoneId: id }).first('ZoneId')
  }
  if (!zone) throw new HttpError(400, 'Khu vực này cửa hàng chưa giao tới.', 51211)
  return zone.ZoneId
}

export function saveAddress(customerId, addressId, input) {
  return knex.transaction(async (trx) => {
    // Serialize address-book changes made through this router for the same customer.
    const customer = await loadCustomer(trx, customerId, true)
    const addresses = await customerAddresses(trx, customerId).select('AddressId', 'IsDefault', 'ZoneId', 'Street')
    const current = addresses.find((a) => a.AddressId === addressId)
    if (addressId !== null && !current) throw addressNotFound()
    if (!current && addresses.length >= 5) {
      throw new HttpError(409, 'Sổ địa chỉ tối đa 5 địa chỉ — hãy xóa bớt trước khi thêm.', 51129)
    }

    const zoneId = await resolveZoneId(trx, input.zoneId)
    const makeDefault = input.isDefault || !addresses.some((a) => a.IsDefault)
    if (makeDefault) await customerAddresses(trx, customerId).where({ IsDefault: true }).update({ IsDefault: false })

    const fields = {
      Label: input.label,
      Receiver: input.receiver,
      Phone: input.phone,
      Street: input.street,
      ZoneId: zoneId,
      IsDefault: Boolean(makeDefault || current?.IsDefault),
    }
    if (current) {
      if (current.Street !== input.street || current.ZoneId !== zoneId) fields.DistanceKm = null
      await customerAddresses(trx, customerId).where({ AddressId: addressId }).update(fields)
    } else {
      await trx('CustomerAddresses').insert({ ...fields, CustomerId: customerId })
    }
    return customerDto(trx, customer)
  })
}

export function deleteAddress(customerId, addressId) {
  return knex.transaction(async (trx) => {
    const customer = await loadCustomer(trx, customerId, true)
    const address = customerAddresses(trx, customerId).where({ AddressId: addressId })
    const current = await address.clone().first('IsDefault')
    if (!current) throw addressNotFound()
    await address.del()

    if (current.IsDefault) {
      const next = await customerAddresses(trx, customerId).orderBy('AddressId').first('AddressId')
      if (next) await customerAddresses(trx, customerId).where({ AddressId: next.AddressId }).update({ IsDefault: true })
    }
    return customerDto(trx, customer)
  })
}
