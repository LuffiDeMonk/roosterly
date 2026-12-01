import { formatTimeRange12Hr, getUserDisplayName } from '@/lib/roster-utils';
import type {
  Assignment,
  ShiftType,
  SwapReasonCategory,
  SwapRequest,
  SwapTradePreference,
} from '@/types';

export const SWAP_REASON_CATEGORIES: SwapReasonCategory[] = [
  'Family',
  'Appointment',
  'Study',
  'Personal',
];

export const SWAP_TRADE_PREFERENCE_LABELS: Record<SwapTradePreference, string> = {
  any: 'Any shift or coverage',
  morning_preferred: 'Morning shift preferred',
  relief_only: 'Cover only (relief only)',
};

export interface SwapStatusMeta {
  label: string;
  step: 1 | 2 | 3;
  variant: 'default' | 'secondary' | 'destructive' | 'outline';
  className?: string;
}

export function getSwapStatusMeta(status: string): SwapStatusMeta {
  switch (status) {
    case 'OPEN':
      return {
        label: 'Pending',
        step: 1,
        variant: 'secondary',
        className: 'bg-info-bg text-info border border-info/25',
      };
    case 'ACCEPTED':
    case 'PENDING_APPROVAL':
      return {
        label: 'In review',
        step: 2,
        variant: 'secondary',
        className: 'bg-warning-bg text-warning border border-warning/25',
      };
    case 'APPROVED':
      return {
        label: 'Approved',
        step: 3,
        variant: 'default',
        className: 'bg-success-bg text-success border border-success/25',
      };
    case 'REJECTED':
      return {
        label: 'Rejected',
        step: 3,
        variant: 'destructive',
      };
    case 'DECLINED':
      return {
        label: 'Declined',
        step: 1,
        variant: 'destructive',
      };
    case 'WITHDRAWN':
    case 'CANCELLED':
      return {
        label: 'Withdrawn',
        step: 1,
        variant: 'secondary',
      };
    case 'EXPIRED':
      return {
        label: 'Expired',
        step: 1,
        variant: 'outline',
      };
    default:
      return {
        label: status || 'Pending',
        step: 1,
        variant: 'outline',
      };
  }
}

export function extractAssignmentId(ref?: string | Partial<Assignment> | null): string | undefined {
  if (!ref) return undefined;
  return typeof ref === 'string' ? ref : ref._id;
}

export function extractAssignmentObject(
  ref?: string | Partial<Assignment> | null
): Partial<Assignment> | null {
  if (!ref || typeof ref !== 'object') return null;
  return ref;
}

export function getShiftSummary(assignment?: Partial<Assignment> | null): {
  dateLabel: string;
  shift: ShiftType | null;
  timeRange12Hr: string;
} | null {
  if (!assignment?.date) return null;
  const datePart = String(assignment.date).split('T')[0];
  const dateLabel = new Date(`${datePart}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const shift =
    assignment.shiftTypeId && typeof assignment.shiftTypeId === 'object'
      ? (assignment.shiftTypeId as ShiftType)
      : null;
  const timeRange12Hr = shift ? formatTimeRange12Hr(shift.startTime, shift.endTime) : '';
  return { dateLabel, shift, timeRange12Hr };
}

export function getSwapParticipants(swap: SwapRequest) {
  const reqUser = typeof swap.requesterId === 'object' ? swap.requesterId : null;
  const reqId = reqUser?._id ?? (typeof swap.requesterId === 'string' ? swap.requesterId : undefined);
  const rawTarget = swap.targetUserId ?? swap.targetEmployeeId;
  const targetUser = typeof rawTarget === 'object' ? rawTarget : null;
  const targetId = targetUser?._id ?? (typeof rawTarget === 'string' ? rawTarget : undefined);

  return {
    reqUser,
    reqId: reqId ? String(reqId) : undefined,
    reqName: getUserDisplayName(reqUser, 'Ward Nurse'),
    targetUser,
    targetId: targetId ? String(targetId) : undefined,
    targetName: targetUser ? getUserDisplayName(targetUser, 'Colleague') : 'Colleague',
  };
}

/**
 * Resolves displayed shift assignments with post-approval flip:
 * before approval, shows each person's original shift; once APPROVED,
 * flips the primary/counterpart shifts to reflect the newly assigned schedule.
 */
export function getSwapDisplaySides(swap: SwapRequest) {
  const { reqName, targetName, targetId } = getSwapParticipants(swap);
  const offeredShift = extractAssignmentObject(swap.requesterAssignmentId);
  const counterShift = extractAssignmentObject(swap.targetAssignmentId);
  const isApproved = swap.status === 'APPROVED';

  return {
    isApprovedFlipped: isApproved,
    requesterLabel: reqName,
    requesterShift: isApproved ? counterShift : offeredShift,
    requesterEmptyText: isApproved ? 'Released (Covered)' : 'Assigned Shift',
    counterpartLabel: targetId ? targetName : swap.type === 'BROADCAST' ? 'Open to Team' : 'Colleague',
    counterpartShift: isApproved ? offeredShift : counterShift,
    counterpartEmptyText: isApproved
      ? 'Shift Taken'
      : targetId
        ? 'Cover only (no shift returned)'
        : 'Awaiting teammate claim',
  };
}

/**
 * Returns OPEN direct offers targeting `userId` and OPEN broadcast notices from other teammates,
 * sorted newest-first.
 */
export function filterSwapOffersAndNotices(swaps: SwapRequest[], userId?: string): SwapRequest[] {
  const uid = userId ? String(userId) : undefined;
  return swaps
    .filter((s) => {
      if (s.status !== 'OPEN') return false;
      const { reqId, targetId } = getSwapParticipants(s);
      if (s.type === 'DIRECT') {
        return Boolean(uid && targetId === uid && reqId !== uid);
      }
      return Boolean(!uid || reqId !== uid);
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Returns supervisor approval queue swaps (`PENDING_APPROVAL`/`ACCEPTED` first, then `APPROVED`/`REJECTED`).
 */
export function filterApprovalQueueSwaps(swaps: SwapRequest[]): SwapRequest[] {
  return swaps
    .filter(
      (s) =>
        s.status === 'PENDING_APPROVAL' ||
        s.status === 'ACCEPTED' ||
        s.status === 'APPROVED' ||
        s.status === 'REJECTED'
    )
    .sort((a, b) => {
      const aPending = a.status === 'PENDING_APPROVAL' || a.status === 'ACCEPTED' ? 0 : 1;
      const bPending = b.status === 'PENDING_APPROVAL' || b.status === 'ACCEPTED' ? 0 : 1;
      if (aPending !== bPending) return aPending - bPending;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
}
