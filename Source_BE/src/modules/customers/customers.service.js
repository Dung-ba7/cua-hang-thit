import { knex } from '../../db/knex.js'
import { HttpError } from '../../utils/httpError.js'
import { sendSecurityAlertEmail } from '../../utils/emailCodes.js'

const COLUMNS = [
  'CustomerId',
  'FullName',
  'Phone',
  'Email',
  'EmailVerifiedAt',
  'CustomerGroup',
  'IsRegistered',
  'JoinedAt',
  'EmailUpdatedAt',
  'PhoneUpdatedAt',
]

function toDto(row) {
  return {
    id: row.CustomerId,
    name: row.FullName,
    phone: row.Phone,
    email: row.Email,
    emailVerified: Boolean(row.EmailVerifiedAt),
    group: row.CustomerGroup,
    isRegistered: Boolean(row.IsRegistered),
    joinedAt: row.JoinedAt,
    emailUpdatedAt: row.EmailUpdatedAt,
    phoneUpdatedAt: row.PhoneUpdatedAt,
  }
}

export async function listCustomers({ q } = {}) {
  const query = knex('Customers').select(...COLUMNS).orderBy('CustomerId', 'desc').limit(200)
  if (q) {
    const like = `%${q}%`
    query.where((builder) => builder.where('FullName', 'like', like).orWhere('Phone', 'like', like).orWhere('Email', 'like', like))
  }
  const rows = await query
  return rows.map(toDto)
}

export async function updateCustomer(customerId, { name, phone, email }) {
  const nextEmail = email ? email.trim().toLowerCase() : null
  let oldEmail = null
  let emailChanged = false

  const updated = await knex.transaction(async (trx) => {
    const current = await trx('Customers').where({ CustomerId: customerId }).forUpdate().first(...COLUMNS)
    if (!current) throw new HttpError(404, 'Không tìm thấy khách hàng.')

    const phoneChanged = phone !== current.Phone
    emailChanged = nextEmail !== (current.Email?.toLowerCase() ?? null)
    oldEmail = current.Email

    if (phoneChanged) {
      const dupPhone = await trx('Customers').where({ Phone: phone }).whereNot({ CustomerId: customerId }).first('CustomerId')
      if (dupPhone) throw new HttpError(409, 'Số điện thoại đã được sử dụng bởi khách hàng khác.')
    }

    if (emailChanged && nextEmail) {
      const dupEmail = await trx('Customers')
        .where({ Email: nextEmail })
        .whereNotNull('EmailVerifiedAt')
        .whereNot({ CustomerId: customerId })
        .first('CustomerId')
      if (dupEmail) throw new HttpError(409, 'Gmail này đã được sử dụng bởi tài khoản khách hàng khác.')
    }

    const patch = {
      FullName: name,
      Phone: phone,
      Email: nextEmail,
      ...(phoneChanged && { PhoneUpdatedAt: trx.fn.now() }),
      ...(emailChanged && {
        EmailVerifiedAt: nextEmail ? trx.fn.now() : null,
        EmailUpdatedAt: trx.fn.now(),
        ...(nextEmail && { IsRegistered: true }),
      }),
    }

    try {
      await trx('Customers').where({ CustomerId: customerId }).update(patch)
    } catch (err) {
      const number = err?.number ?? err?.originalError?.info?.number ?? err?.precedingErrors?.[0]?.number
      if (number === 2601 || number === 2627) {
        if (err.message.includes('UQ_Customers_Phone')) {
          throw new HttpError(409, 'Số điện thoại đã được sử dụng bởi khách hàng khác.')
        }
        if (err.message.includes('UX_Customers_VerifiedEmail')) {
          throw new HttpError(409, 'Gmail này đã được sử dụng bởi tài khoản khách hàng khác.')
        }
      }
      throw err
    }

    const fresh = await trx('Customers').where({ CustomerId: customerId }).first(...COLUMNS)
    return toDto(fresh)
  })

  if (emailChanged && oldEmail && nextEmail) {
    await sendSecurityAlertEmail({ email: oldEmail, newEmail })
  }

  return updated
}
