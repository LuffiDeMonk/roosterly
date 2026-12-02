import React from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  Button,
  Badge,
} from '@/components/shared';
import {
  Bell,
  CheckCheck,
  Calendar,
  Repeat,
  CalendarDays,
  Info,
  Clock,
  Users,
} from 'lucide-react';
import {
  useNotificationsQuery,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
} from '@/hooks/queries/use-notifications';
import { useAuth } from '@/context/auth-context';
import type { AppNotification } from '@/types';
import { cn } from '@/lib/utils';

export const NotificationBell: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = React.useState(false);

  const { data, isLoading } = useNotificationsQuery(isAuthenticated);
  const markReadMutation = useMarkNotificationReadMutation();
  const markAllReadMutation = useMarkAllNotificationsReadMutation();

  if (!isAuthenticated) return null;

  const notifications = data?.notifications || [];
  const unreadCount = data?.unreadCount || 0;

  const handleNotificationClick = (notification: AppNotification) => {
    setOpen(false);

    if (!notification.isRead) {
      markReadMutation.mutate(notification._id);
    }

    // Contextual navigation
    if (
      notification.type.startsWith('ROSTER_') ||
      notification.type === 'ASSIGNMENT_CREATED' ||
      notification.type === 'UPCOMING_SHIFT'
    ) {
      navigate({ to: '/roster' });
    } else if (notification.type.startsWith('SWAP_')) {
      const swapId =
        typeof notification.data?.swapId === 'string'
          ? notification.data.swapId
          : undefined;
      navigate({ to: '/swaps', search: swapId ? { swapId } : {} });
    } else if (notification.type.startsWith('LEAVE_')) {
      navigate({ to: '/leaves' });
    } else if (notification.type === 'INVITATION') {
      navigate({ to: '/team' });
    }
  };

  const handleMarkAsReadOnly = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    markReadMutation.mutate(id);
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'ROSTER_PUBLISHED':
      case 'ROSTER_UPDATED':
      case 'ASSIGNMENT_CREATED':
        return <Calendar className="h-4 w-4 text-info shrink-0" />;
      case 'SWAP_REQUESTED':
      case 'SWAP_ACCEPTED':
      case 'SWAP_APPROVED':
      case 'SWAP_REJECTED':
        return <Repeat className="h-4 w-4 text-paid shrink-0" />;
      case 'LEAVE_REQUESTED':
      case 'LEAVE_APPROVED':
      case 'LEAVE_REJECTED':
      case 'LEAVE_DECISION':
        return <CalendarDays className="h-4 w-4 text-warning shrink-0" />;
      case 'INVITATION':
        return <Users className="h-4 w-4 text-ink-2 shrink-0" />;
      case 'UPCOMING_SHIFT':
        return <Clock className="h-4 w-4 text-success shrink-0" />;
      default:
        return <Info className="h-4 w-4 text-muted-foreground shrink-0" />;
    }
  };

  const formatRelativeTime = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="relative h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground"
          aria-label="View notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-signal px-1 text-xs font-semibold text-signal-ink fig">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-[calc(100vw-1rem)] max-w-80 sm:w-96 sm:max-w-96 p-0 shadow-[var(--shadow-popover)] border-0 rounded-[var(--radius-card)] bg-popover"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-border bg-brand-surface/70">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-foreground">Notifications</h4>
            {unreadCount > 0 && (
              <Badge variant="accent" className="text-xs h-5 px-1.5 font-semibold fig">
                {unreadCount} new
              </Badge>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              className="h-7 px-2 text-xs gap-1 text-muted-foreground hover:text-foreground"
            >
              <CheckCheck className="h-3 w-3" />
              Mark all read
            </Button>
          )}
        </div>

        {/* Notification List */}
        <div className="max-h-80 overflow-y-auto divide-y divide-border">
          {isLoading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Loading notifications…
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <Bell className="h-8 w-8 text-muted-foreground/40 mx-auto mb-1" />
              <p className="text-xs font-medium text-foreground">No notifications</p>
              <p className="text-xs text-muted-foreground">
                You’re all caught up with shifts and requests.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item._id}
                className={cn(
                  'w-full flex items-start gap-3 p-3 transition-colors hover:bg-brand-surface/60',
                  !item.isRead && 'bg-brand-surface/75 border-l-2 border-l-signal'
                )}
              >
                <button
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className="flex-1 min-w-0 text-left flex items-start gap-3 cursor-pointer"
                >
                  <div className="mt-0.5 p-1.5 rounded-[var(--radius-input)] bg-card border border-border shrink-0">
                    {getNotificationIcon(item.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={cn(
                          'text-xs truncate font-medium text-foreground',
                          !item.isRead && 'font-semibold'
                        )}
                      >
                        {item.title}
                      </p>
                      <span className="text-xs text-muted-foreground shrink-0 font-normal fig">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">
                      {item.message}
                    </p>
                  </div>
                </button>
                {!item.isRead && (
                  <button
                    type="button"
                    title="Mark as read"
                    aria-label="Mark notification as read"
                    onClick={(e) => handleMarkAsReadOnly(e, item._id)}
                    className="p-1 rounded-full text-signal hover:bg-signal-soft transition-colors shrink-0 mt-0.5 cursor-pointer"
                  >
                    <span className="block h-2 w-2 rounded-full bg-signal" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
