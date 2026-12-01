import React from 'react';
import { Modal, Button, Badge } from '@/components/shared';
import {
  getShiftSummary,
  getSwapDisplaySides,
  getSwapParticipants,
  getSwapStatusMeta,
  SWAP_TRADE_PREFERENCE_LABELS,
} from '@/lib/swap-utils';
import { getUserDisplayName } from '@/lib/roster-utils';
import {
  ArrowRightLeft,
  CheckCircle2,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { SwapRequest } from '@/types';
import { cn } from '@/lib/utils';

interface SwapDetailDialogProps {
  swap: SwapRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentUserId?: string;
  isSupervisor: boolean;
  isBusy?: boolean;
  onAcceptDirect: (swapId: string) => void;
  onDeclineDirect: (swapId: string) => void;
  onOpenClaimBroadcast: (swap: SwapRequest) => void;
  onWithdraw: (swapId: string) => void;
  onApprove: (swapId: string) => void;
  onOpenReject: (swap: SwapRequest) => void;
}

export const SwapDetailDialog: React.FC<SwapDetailDialogProps> = ({
  swap,
  open,
  onOpenChange,
  currentUserId,
  isSupervisor,
  isBusy = false,
  onAcceptDirect,
  onDeclineDirect,
  onOpenClaimBroadcast,
  onWithdraw,
  onApprove,
  onOpenReject,
}) => {
  if (!swap) return null;

  const { reqId, targetId } = getSwapParticipants(swap);
  const isRequester = Boolean(reqId && currentUserId && String(reqId) === String(currentUserId));
  const isTarget = Boolean(targetId && currentUserId && String(targetId) === String(currentUserId));

  const statusMeta = getSwapStatusMeta(swap.status);
  const sides = getSwapDisplaySides(swap);
  const reqSummary = getShiftSummary(sides.requesterShift);
  const targetSummary = getShiftSummary(sides.counterpartShift);

  const canWithdraw =
    isRequester &&
    (swap.status === 'OPEN' || swap.status === 'PENDING_APPROVAL' || swap.status === 'ACCEPTED');
  const canRespondDirect = !isRequester && isTarget && swap.type === 'DIRECT' && swap.status === 'OPEN';
  const canClaimBroadcast = !isRequester && swap.type === 'BROADCAST' && swap.status === 'OPEN';
  const canDecide =
    isSupervisor && (swap.status === 'PENDING_APPROVAL' || swap.status === 'ACCEPTED');

  const reviewerUser = typeof swap.reviewedBy === 'object' ? swap.reviewedBy : null;
  const steps = ['Request Created', 'Colleague Response', 'In-Charge Decision'];

  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title={
        <div className="flex items-center gap-2 text-base font-semibold">
          <ArrowRightLeft className="h-4 w-4 text-primary" />
          <span>Shift Swap Details</span>
          <Badge variant={statusMeta.variant} className={cn('text-xs', statusMeta.className)}>
            {statusMeta.label}
          </Badge>
        </div>
      }
      description={
        swap.type === 'DIRECT' ? 'Direct Teammate Swap' : 'Team Broadcast Notice'
      }
      width={540}
      footer={
        <div className="flex w-full items-center justify-between gap-2 flex-wrap">
          <Button type="button" variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <div className="flex items-center gap-2 flex-wrap">
            {canWithdraw && (
              <Button
                size="sm"
                variant="outline"
                disabled={isBusy}
                onClick={() => onWithdraw(swap._id)}
                className="text-xs text-destructive hover:bg-destructive/10 gap-1"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Withdraw Request
              </Button>
            )}
            {canRespondDirect && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => onDeclineDirect(swap._id)}
                  className="text-xs text-destructive hover:bg-destructive/10 gap-1"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Pass
                </Button>
                <Button
                  size="sm"
                  disabled={isBusy}
                  onClick={() => onAcceptDirect(swap._id)}
                  className="text-xs gap-1"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Take it
                </Button>
              </>
            )}
            {canClaimBroadcast && (
              <Button
                size="sm"
                disabled={isBusy}
                onClick={() => {
                  onOpenChange(false);
                  onOpenClaimBroadcast(swap);
                }}
                className="text-xs gap-1"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                Claim Duty
              </Button>
            )}
            {canDecide && (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={isBusy}
                  onClick={() => onOpenReject(swap)}
                  className="text-xs text-destructive hover:bg-destructive/10 gap-1"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  disabled={isBusy}
                  onClick={() => onApprove(swap._id)}
                  className="text-xs gap-1"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve Swap
                </Button>
              </>
            )}
          </div>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        {/* 3-Step Lifecycle Indicator */}
        <div className="grid grid-cols-3 gap-2">
          {steps.map((label, idx) => {
            const stepNum = idx + 1;
            const reached = statusMeta.step >= stepNum;
            return (
              <div
                key={label}
                className={cn(
                  'p-2 rounded-[var(--radius-input)] border text-center transition-colors',
                  reached
                    ? 'border-brand/30 bg-brand-soft text-brand'
                    : 'border-border bg-card text-muted-foreground'
                )}
              >
                <div className="text-xs font-semibold fig">
                  Step {stepNum}
                </div>
                <div className="text-xs font-medium mt-0.5">{label}</div>
              </div>
            );
          })}
        </div>

        {/* Shift Cards (Post-approval display flip handled by getSwapDisplaySides) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-[var(--radius-input)] border border-border bg-card space-y-1.5">
            <div className="text-xs font-semibold text-muted-foreground">
              {sides.isApprovedFlipped ? 'Requester new shift' : 'Requester'}
            </div>
            <div className="text-xs font-semibold text-foreground">{sides.requesterLabel}</div>
            {reqSummary ? (
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground">{reqSummary.dateLabel}</div>
                {reqSummary.shift && (
                  <Badge
                    variant="secondary"
                    className="text-xs"
                    style={{
                      backgroundColor: reqSummary.shift.colorBg || 'var(--shift-default-bg)',
                      color: reqSummary.shift.colorText || 'var(--shift-default-fg)',
                    }}
                  >
                    {reqSummary.shift.shortCode} ({reqSummary.timeRange12Hr})
                  </Badge>
                )}
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                {sides.requesterEmptyText}
              </div>
            )}
          </div>

          <div className="p-3 rounded-[var(--radius-input)] border border-border bg-card space-y-1.5">
            <div className="text-xs font-semibold text-muted-foreground">
              {sides.isApprovedFlipped ? 'Colleague new shift' : 'Counterpart'}
            </div>
            <div className="text-xs font-semibold text-foreground">{sides.counterpartLabel}</div>
            {targetSummary ? (
              <div className="space-y-1">
                <div className="text-xs font-medium text-foreground">{targetSummary.dateLabel}</div>
                {targetSummary.shift && (
                  <Badge
                    variant="secondary"
                    className="text-xs"
                    style={{
                      backgroundColor: targetSummary.shift.colorBg || 'var(--shift-alt-bg)',
                      color: targetSummary.shift.colorText || 'var(--shift-alt-fg)',
                    }}
                  >
                    {targetSummary.shift.shortCode} ({targetSummary.timeRange12Hr})
                  </Badge>
                )}
              </div>
            ) : (
              <div className="text-xs text-muted-foreground">
                {sides.counterpartEmptyText}
              </div>
            )}
          </div>
        </div>

        {/* Metadata */}
        <div className="p-3 rounded-[var(--radius-input)] border border-border bg-paper-2 space-y-1.5 text-xs">
          {swap.tradePreference && swap.type === 'BROADCAST' && (
            <div>
              <span className="text-muted-foreground">Trade Preference: </span>
              <span className="font-medium text-foreground">
                {SWAP_TRADE_PREFERENCE_LABELS[swap.tradePreference] || swap.tradePreference}
              </span>
            </div>
          )}
          {swap.reasonCategory && (
            <div>
              <span className="text-muted-foreground">Category: </span>
              <Badge variant="outline" className="text-xs">
                {swap.reasonCategory}
              </Badge>
            </div>
          )}
          <div>
            <span className="text-muted-foreground">Note: </span>
            <span className="text-foreground">{swap.reason || 'No reason provided'}</span>
          </div>
          {(swap.supervisorNote || swap.reviewerNotes) && (
            <div className="pt-1 border-t border-border">
              <span className="text-muted-foreground">Supervisor Remarks: </span>
              <span className="font-medium text-foreground">
                {swap.supervisorNote || swap.reviewerNotes}
              </span>
              {reviewerUser && (
                <span className="text-muted-foreground">
                  {' '}
                  ({getUserDisplayName(reviewerUser, 'Supervisor')})
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
