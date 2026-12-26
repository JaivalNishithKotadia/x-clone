import { Router } from 'express';
import {
  getNotifications,
  markAllRead,
} from '../controllers/notificationController';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/', requireAuth, getNotifications);
router.put('/read-all', requireAuth, markAllRead);

export default router;