import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';
import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../services/notification.service';

export const getNotifications = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const items = await listNotifications(req.user.id);
    sendSuccess(res, items, 'Notifications fetched successfully');
  }
);

export const patchNotificationRead = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const updated = await markNotificationRead(req.user.id, req.params.id);
    sendSuccess(res, updated, 'Notification marked as read');
  }
);

export const patchAllNotificationsRead = asyncHandler(
  async (req: Request, res: Response): Promise<void> => {
    if (!req.user) throw new AppError('Unauthorized', 401);
    const result = await markAllNotificationsRead(req.user.id);
    sendSuccess(res, result, 'All notifications marked as read');
  }
);

export const getUnreadCount = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) throw new AppError('Unauthorized', 401);
  const count = await getUnreadNotificationCount(req.user.id);
  sendSuccess(res, { count }, 'Unread notification count fetched successfully');
});
