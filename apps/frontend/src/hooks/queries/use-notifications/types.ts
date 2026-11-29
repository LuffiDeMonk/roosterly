import type { AppNotification } from '@/types';

export interface NotificationsResponse {
  success: boolean;
  notifications: AppNotification[];
  unreadCount: number;
}

export interface UnreadCountResponse {
  success: boolean;
  unreadCount: number;
}

export interface NotificationMutationContext {
  previousNotifications?: NotificationsResponse;
  previousUnreadCount?: UnreadCountResponse;
}

export interface NotificationMutationResponse {
  success: boolean;
  message?: string;
}
