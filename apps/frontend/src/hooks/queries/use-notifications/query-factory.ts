export const notificationKeys = {
  all: ['notifications'] as const,
  lists: () => [...notificationKeys.all, 'list'] as const,
  list: (limit = 25) => [...notificationKeys.lists(), { limit }] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
};
