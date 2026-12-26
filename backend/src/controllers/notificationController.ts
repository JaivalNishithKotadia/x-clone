import { NextFunction, Response } from 'express';
import {
  NotificationModel,
  toPublicNotification,
} from '../models/Notification';
import { AuthRequest } from '../middleware/auth';

// GET /api/notifications (Protected)
export async function getNotifications(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const docs = await NotificationModel.find({ recipientId: req.userId })
      .sort({ createdAt: -1 })
      .limit(50);

    const notifications = docs.map(toPublicNotification);
    const unreadCount = notifications.filter((n) => !n.read).length;

    res.status(200).json({
      ok: true,
      notifications,
      unreadCount,
    });
  } catch (err) {
    next(err);
  }
}

// PUT /api/notifications/read-all (Protected)
export async function markAllRead(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await NotificationModel.updateMany(
      { recipientId: req.userId, read: false },
      { $set: { read: true } }
    );

    res.status(200).json({
      ok: true,
      unreadCount: 0,
    });
  } catch (err) {
    next(err);
  }
}