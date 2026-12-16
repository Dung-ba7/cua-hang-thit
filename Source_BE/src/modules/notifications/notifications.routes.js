import { Router } from 'express'
import { requireAuth } from '../../middlewares/auth.js'
import { validate } from '../../middlewares/validate.js'
import { notificationParamSchema } from './notifications.schema.js'
import * as service from './notifications.service.js'

export const notificationsRouter = Router()
notificationsRouter.use(requireAuth)
notificationsRouter.get('/', async (req, res) => res.json(await service.listNotifications(req.user.id)))
notificationsRouter.patch('/read-all', async (req, res) => res.json(await service.markAllRead(req.user.id)))
notificationsRouter.patch('/:id/read', validate({ params: notificationParamSchema }), async (req, res) => res.json(await service.markRead(req.user.id, req.valid.params.id)))
