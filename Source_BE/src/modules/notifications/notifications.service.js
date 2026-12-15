import { knex } from '../../db/knex.js'

const map = (n) => ({ id: n.NotificationId, category: n.Category, title: n.Title, body: n.Body, link: n.LinkUrl, read: Boolean(n.IsRead), createdAt: n.CreatedAt })
export async function listNotifications(recipientId) {
  const rows = await knex('Notifications').where({ RecipientId: recipientId }).orderBy('CreatedAt', 'desc').limit(100)
  const unreadCount = await knex('Notifications').where({ RecipientId: recipientId, IsRead: false }).count({ count: '*' }).first()
  return { items: rows.map(map), unreadCount: Number(unreadCount?.count || 0) }
}
export async function markRead(recipientId, id) {
  await knex('Notifications').where({ RecipientId: recipientId, NotificationId: id }).update({ IsRead: true })
  return listNotifications(recipientId)
}
export async function markAllRead(recipientId) {
  await knex('Notifications').where({ RecipientId: recipientId, IsRead: false }).update({ IsRead: true })
  return listNotifications(recipientId)
}
