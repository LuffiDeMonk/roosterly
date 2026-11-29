import { queryOptions, mutationOptions } from '@tanstack/react-query';
import api from '@/api/axios';
import { notificationKeys } from './query-factory';
import type {
  NotificationMutationResponse,
  NotificationsResponse,
  UnreadCountResponse,
} from './types';

export const notificationQueries = {
  fetchNotificationsListQueryOptions: (enabled = true, limit = 25) => {
    return queryOptions({
      queryKey: notificationKeys.list(limit),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<NotificationsResponse> => {
        const response = await api.get<NotificationsResponse>(
          `/api/notifications?limit=${limit}`,
          { signal }
        );
        return response.data;
      },
      enabled,
      refetchInterval: 30000, // Poll every 30s
    });
  },

  fetchUnreadCountQueryOptions: (enabled = true) => {
    return queryOptions({
      queryKey: notificationKeys.unreadCount(),
      queryFn: async ({ signal }: { signal?: AbortSignal }): Promise<UnreadCountResponse> => {
        const response = await api.get<UnreadCountResponse>('/api/notifications/unread-count', {
          signal,
        });
        return response.data;
      },
      enabled,
      refetchInterval: 20000,
    });
  },

  markNotificationReadMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (id: string) => {
        const response = await api.patch<NotificationMutationResponse>(
          `/api/notifications/${id}/read`
        );
        return response.data;
      },
    });
  },

  markAllNotificationsReadMutationOptions: () => {
    return mutationOptions({
      mutationFn: async () => {
        const response = await api.post<NotificationMutationResponse>(
          '/api/notifications/read-all'
        );
        return response.data;
      },
    });
  },

  deleteNotificationMutationOptions: () => {
    return mutationOptions({
      mutationFn: async (id: string) => {
        const response = await api.delete<NotificationMutationResponse>(
          `/api/notifications/${id}`
        );
        return response.data;
      },
    });
  },
};
