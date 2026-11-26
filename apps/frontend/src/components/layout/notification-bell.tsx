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
      navigate({ to: '/swaps' });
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
        return <Calendar className="h-4 w-4 text-sky-500 shrink-0" />;
      case 'SWAP_REQUESTED':
      case 'SWAP_ACCEPTED':
      case 'SWAP_APPROVED':
      case 'SWAP_REJECTED':
        return <Repeat className="h-4 w-4 text-purple-500 shrink-0" />;
      case 'LEAVE_REQUESTED':
      case 'LEAVE_APPROVED':
      case 'LEAVE_REJECTED':
      case 'LEAVE_DECISION':
        return <CalendarDays className="h-4 w-4 text-amber-500 shrink-0" />;
      case 'INVITATION':
        return <Users className="h-4 w-4 text-blue-500 shrink-0" />;
      case 'UPCOMING_SHIFT':
        return <Clock className="h-4 w-4 text-emerald-500 shrink-0" />;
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
            <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow-xs animate-in zoom-in-75">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
        className="w-80 sm:w-96 p-0 shadow-xl border border-border/70 rounded-2xl bg-card"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-3.5 border-b border-border/50">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-semibold text-foreground">Notifications</h4>
            {unreadCount > 0 && (
              <Badge variant="secondary" className="text-[10px] h-4.5 px-1.5 font-bold">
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
              className="h-6 px-2 text-[11px] gap-1 text-muted-foreground hover:text-foreground"
            >
              <CheckCheck className="h-3 w-3" />
              Mark all read
            </Button>
          )}
        </div>

        {/* Notification List */}
        <div className="max-h-80 overflow-y-auto divide-y divide-border/30">
          {isLoading ? (
            <div className="py-8 text-center text-xs text-muted-foreground">
              Loading notifications...
            </div>
          ) : notifications.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <Bell className="h-8 w-8 text-muted-foreground/30 mx-auto mb-1" />
              <p className="text-xs font-medium text-foreground">No notifications</p>
              <p className="text-[11px] text-muted-foreground">
                You're all caught up with shifts and requests.
              </p>
            </div>
          ) : (
            notifications.map((item) => (
              <button
                key={item._id}
                onClick={() => handleNotificationClick(item)}
                className={cn(
                  'w-full text-left p-3 flex items-start gap-3 transition-colors hover:bg-muted/40 cursor-pointer',
                  !item.isRead && 'bg-primary/5 dark:bg-primary/10'
                )}
              >
                <div className="mt-0.5 p-1.5 rounded-lg bg-background border border-border/50 shadow-2xs shrink-0">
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
                    <span className="text-[10px] text-muted-foreground shrink-0 font-normal">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground line-clamp-2 mt-0.5">
                    {item.message}
                  </p>
                </div>
                {!item.isRead && (
                  <button
                    type="button"
                    title="Mark as read"
                    onClick={(e) => handleMarkAsReadOnly(e, item._id)}
                    className="p-1 rounded-full text-primary hover:bg-primary/10 transition-colors shrink-0 mt-0.5"
                  >
                    <span className="block h-2 w-2 rounded-full bg-primary" />
                  </button>
                )}
              </button>
            ))
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
