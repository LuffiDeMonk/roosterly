import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api/axios';
import type { AppNotification } from '@/types';
import { toast } from '@/components/shared';

export interface NotificationsResponse {
  success: boolean;
  notifications: AppNotification[];
  unreadCount: number;
}

export function useNotificationsQuery(enabled = true) {
  return useQuery<NotificationsResponse>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const res = await api.get('/api/notifications?limit=25');
      return res.data;
    },
    enabled,
    refetchInterval: 30000, // Poll every 30s
  });
}

export function useUnreadNotificationsCountQuery(enabled = true) {
  return useQuery<{ success: boolean; unreadCount: number }>({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      const res = await api.get('/api/notifications/unread-count');
      return res.data;
    },
    enabled,
    refetchInterval: 20000,
  });
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.patch(`/api/notifications/${id}/read`);
      return res.data;
    },
    onMutate: async (id: string) => {
      // 1. Cancel in-flight refetches
      await queryClient.cancelQueries({ queryKey: ['notifications'] });

      // 2. Snapshot current state for rollback
      const previousNotifications = queryClient.getQueryData<NotificationsResponse>(['notifications']);
      const previousUnreadCount = queryClient.getQueryData<{ success: boolean; unreadCount: number }>([
        'notifications',
        'unread-count',
      ]);

      // 3. Optimistically update ['notifications'] cache
      queryClient.setQueryData<NotificationsResponse>(['notifications'], (old) => {
        if (!old) return old;
        const target = old.notifications.find((n) => n._id === id);
        const wasUnread = target && !target.isRead;
        return {
          ...old,
          unreadCount: wasUnread ? Math.max(0, old.unreadCount - 1) : old.unreadCount,
          notifications: old.notifications.map((n) =>
            n._id === id ? { ...n, isRead: true } : n
          ),
        };
      });

      // Optimistically update ['notifications', 'unread-count'] cache
      queryClient.setQueryData<{ success: boolean; unreadCount: number }>(
        ['notifications', 'unread-count'],
        (old) => {
          if (!old) return old;
          return {
            ...old,
            unreadCount: Math.max(0, old.unreadCount - 1),
          };
        }
      );

      // 4. Return context for rollback
      return { previousNotifications, previousUnreadCount };
    },
    onError: (err: any, _id, context) => {
      // 5. Rollback on error
      if (context?.previousNotifications) {
        queryClient.setQueryData(['notifications'], context.previousNotifications);
      }
      if (context?.previousUnreadCount) {
        queryClient.setQueryData(['notifications', 'unread-count'], context.previousUnreadCount);
      }
      toast.error(err.response?.data?.error || 'Failed to mark notification as read');
    },
    onSettled: () => {
      // 6. Always refetch in onSettled to synchronize with server
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await api.post('/api/notifications/read-all');
      return res.data;
    },
    onMutate: async () => {
      // 1. Cancel in-flight queries
      await queryClient.cancelQueries({ queryKey: ['notifications'] });

      // 2. Snapshot current state for rollback
      const previousNotifications = queryClient.getQueryData<NotificationsResponse>(['notifications']);
      const previousUnreadCount = queryClient.getQueryData<{ success: boolean; unreadCount: number }>([
        'notifications',
        'unread-count',
      ]);

      // 3. Optimistically update ['notifications']
      queryClient.setQueryData<NotificationsResponse>(['notifications'], (old) => {
        if (!old) return old;
        return {
          ...old,
          unreadCount: 0,
          notifications: old.notifications.map((n) => ({ ...n, isRead: true })),
        };
      });

      // Optimistically update ['notifications', 'unread-count']
      queryClient.setQueryData<{ success: boolean; unreadCount: number }>(
        ['notifications', 'unread-count'],
        (old) => {
          if (!old) return old;
          return {
            ...old,
            unreadCount: 0,
          };
        }
      );

      return { previousNotifications, previousUnreadCount };
    },
    onSuccess: (data) => {
      if (data?.success) {
        toast.success('All notifications marked as read');
      }
    },
    onError: (err: any, _variables, context) => {
      // Rollback on error
      if (context?.previousNotifications) {
        queryClient.setQueryData(['notifications'], context.previousNotifications);
      }
      if (context?.previousUnreadCount) {
        queryClient.setQueryData(['notifications', 'unread-count'], context.previousUnreadCount);
      }
      toast.error(err.response?.data?.error || 'Failed to mark notifications as read');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useDeleteNotificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const res = await api.delete(`/api/notifications/${id}`);
      return res.data;
    },
    onMutate: async (id: string) => {
      await queryClient.cancelQueries({ queryKey: ['notifications'] });

      const previousNotifications = queryClient.getQueryData<NotificationsResponse>(['notifications']);
      const previousUnreadCount = queryClient.getQueryData<{ success: boolean; unreadCount: number }>([
        'notifications',
        'unread-count',
      ]);

      queryClient.setQueryData<NotificationsResponse>(['notifications'], (old) => {
        if (!old) return old;
        const target = old.notifications.find((n) => n._id === id);
        const wasUnread = target && !target.isRead;
        return {
          ...old,
          unreadCount: wasUnread ? Math.max(0, old.unreadCount - 1) : old.unreadCount,
          notifications: old.notifications.filter((n) => n._id !== id),
        };
      });

      queryClient.setQueryData<{ success: boolean; unreadCount: number }>(
        ['notifications', 'unread-count'],
        (old) => {
          if (!old) return old;
          const wasUnread = previousNotifications?.notifications.find((n) => n._id === id && !n.isRead);
          return {
            ...old,
            unreadCount: wasUnread ? Math.max(0, old.unreadCount - 1) : old.unreadCount,
          };
        }
      );

      return { previousNotifications, previousUnreadCount };
    },
    onError: (err: any, _id, context) => {
      if (context?.previousNotifications) {
        queryClient.setQueryData(['notifications'], context.previousNotifications);
      }
      if (context?.previousUnreadCount) {
        queryClient.setQueryData(['notifications', 'unread-count'], context.previousUnreadCount);
      }
      toast.error(err.response?.data?.error || 'Failed to delete notification');
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}
