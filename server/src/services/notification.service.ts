import { Notification, NotificationType } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';

const DEDUP_WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Creates an in-app notification unless an identical (userId, type, title)
 * notification was already created in the last 24 hours.
 *
 * TODO: Add Firebase Cloud Messaging (FCM) push and Email (Resend/Nodemailer) delivery here.
 */
export async function createNotificationIfNotDuplicate(params: {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
}): Promise<Notification | null> {
  const since = new Date(Date.now() - DEDUP_WINDOW_MS);

  const existing = await prisma.notification.findFirst({
    where: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      createdAt: { gte: since },
    },
    select: { id: true },
  });

  if (existing) {
    return null;
  }

  return prisma.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      message: params.message,
    },
  });
}

export async function listNotifications(userId: string): Promise<Notification[]> {
  return prisma.notification.findMany({
    where: { userId },
    orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
    take: 20,
  });
}

export async function markNotificationRead(
  userId: string,
  notificationId: string
): Promise<Notification> {
  const existing = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!existing) {
    throw new AppError('Notification not found', 404);
  }
  if (existing.userId !== userId) {
    throw new AppError('Forbidden: Notification does not belong to user', 403);
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
}

export async function markAllNotificationsRead(userId: string): Promise<{ updatedCount: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });

  return { updatedCount: result.count };
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: { userId, isRead: false },
  });
}
