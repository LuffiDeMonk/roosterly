import {
  useQuery,
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import { toast } from "@/components/shared";
import { getApiErrorMessage } from "@/lib/utils";
import { notificationKeys } from "./query-factory";
import { notificationQueries } from "./query-service";
import type {
  NotificationMutationContext,
  NotificationsResponse,
  UnreadCountResponse,
} from "./types";

export * from "./query-factory";
export * from "./query-service";
export type * from "./types";

async function snapshotNotificationsCache(
  queryClient: QueryClient,
): Promise<NotificationMutationContext> {
  await queryClient.cancelQueries({ queryKey: notificationKeys.all });
  return {
    previousNotifications: queryClient.getQueryData<NotificationsResponse>(
      notificationKeys.list(),
    ),
    previousUnreadCount: queryClient.getQueryData<UnreadCountResponse>(
      notificationKeys.unreadCount(),
    ),
  };
}

function rollbackNotificationsCache(
  queryClient: QueryClient,
  context: NotificationMutationContext | undefined,
  err: unknown,
  fallbackMessage: string,
) {
  if (context?.previousNotifications) {
    queryClient.setQueryData(
      notificationKeys.list(),
      context.previousNotifications,
    );
  }
  if (context?.previousUnreadCount) {
    queryClient.setQueryData(
      notificationKeys.unreadCount(),
      context.previousUnreadCount,
    );
  }
  toast.error(getApiErrorMessage(err, fallbackMessage));
}

export function useNotificationsQuery(enabled = true) {
  return useQuery(
    notificationQueries.fetchNotificationsListQueryOptions(enabled),
  );
}

export function useUnreadNotificationsCountQuery(enabled = true) {
  return useQuery(notificationQueries.fetchUnreadCountQueryOptions(enabled));
}

export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    ...notificationQueries.markNotificationReadMutationOptions(),
    onMutate: async (id: string): Promise<NotificationMutationContext> => {
      const context = await snapshotNotificationsCache(queryClient);

      queryClient.setQueryData<NotificationsResponse>(
        notificationKeys.list(),
        (old) => {
          if (!old) return old;
          const target = old.notifications.find((n) => n._id === id);
          const wasUnread = target && !target.isRead;
          return {
            ...old,
            unreadCount: wasUnread
              ? Math.max(0, old.unreadCount - 1)
              : old.unreadCount,
            notifications: old.notifications.map((n) =>
              n._id === id ? { ...n, isRead: true } : n,
            ),
          };
        },
      );

      queryClient.setQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount(),
        (old) => {
          if (!old) return old;
          return { ...old, unreadCount: Math.max(0, old.unreadCount - 1) };
        },
      );

      return context;
    },
    onError: (err, _id, context) => {
      rollbackNotificationsCache(
        queryClient,
        context,
        err,
        "Failed to mark notification as read",
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    ...notificationQueries.markAllNotificationsReadMutationOptions(),
    onMutate: async (): Promise<NotificationMutationContext> => {
      const context = await snapshotNotificationsCache(queryClient);

      queryClient.setQueryData<NotificationsResponse>(
        notificationKeys.list(),
        (old) => {
          if (!old) return old;
          return {
            ...old,
            unreadCount: 0,
            notifications: old.notifications.map((n) => ({
              ...n,
              isRead: true,
            })),
          };
        },
      );

      queryClient.setQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount(),
        (old) => {
          if (!old) return old;
          return { ...old, unreadCount: 0 };
        },
      );

      return context;
    },

    onError: (err, _variables, context) => {
      rollbackNotificationsCache(
        queryClient,
        context,
        err,
        "Failed to mark notifications as read",
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

export function useDeleteNotificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    ...notificationQueries.deleteNotificationMutationOptions(),
    onMutate: async (id: string): Promise<NotificationMutationContext> => {
      const context = await snapshotNotificationsCache(queryClient);

      queryClient.setQueryData<NotificationsResponse>(
        notificationKeys.list(),
        (old) => {
          if (!old) return old;
          const target = old.notifications.find((n) => n._id === id);
          const wasUnread = target && !target.isRead;
          return {
            ...old,
            unreadCount: wasUnread
              ? Math.max(0, old.unreadCount - 1)
              : old.unreadCount,
            notifications: old.notifications.filter((n) => n._id !== id),
          };
        },
      );

      queryClient.setQueryData<UnreadCountResponse>(
        notificationKeys.unreadCount(),
        (old) => {
          if (!old) return old;
          const wasUnread = context.previousNotifications?.notifications.find(
            (n) => n._id === id && !n.isRead,
          );
          return {
            ...old,
            unreadCount: wasUnread
              ? Math.max(0, old.unreadCount - 1)
              : old.unreadCount,
          };
        },
      );

      return context;
    },
    onError: (err, _id, context) => {
      rollbackNotificationsCache(
        queryClient,
        context,
        err,
        "Failed to delete notification",
      );
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}
