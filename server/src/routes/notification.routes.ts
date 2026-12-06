import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { idParamSchema } from '../schemas/common.schema';
import {
  getNotifications,
  getUnreadCount,
  patchAllNotificationsRead,
  patchNotificationRead,
} from '../controllers/notification.controller';

const router = Router();

router.use(authMiddleware);

router.get('/', getNotifications);
router.get('/unread-count', getUnreadCount);
router.patch('/read-all', patchAllNotificationsRead);
router.patch('/:id/read', validate(idParamSchema), patchNotificationRead);

export default router;
