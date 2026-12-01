import React, { useState } from 'react';
import { Modal, Button, Badge, Label } from '@/components/shared';
import { useTeam } from '@/context/team-context';
import {
  useClaimSwapMutation,
  useEligibleSwapShiftsQuery,
} from '@/hooks/queries/use-swaps';
import {
  formatTimeRange12Hr,
  isAssignmentSwappable,
  isSameAssignmentDay,
} from '@/lib/roster-utils';
import {
  extractAssignmentObject,
  getShiftSummary,
  getSwapParticipants,
  SWAP_TRADE_PREFERENCE_LABELS,
} from '@/lib/swap-utils';
import { CheckCircle2, Radio } from 'lucide-react';
import type { ShiftType, SwapRequest } from '@/types';
import { cn } from '@/lib/utils';

interface ClaimSwapDialogProps {
  swap: SwapRequest | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ClaimSwapDialog: React.FC<ClaimSwapDialogProps> = ({
  swap,
  open,
  onOpenChange,
}) => {
  const { currentTeam } = useTeam();
  const [selectedShiftId, setSelectedShiftId] = useState<string>('');
  const { data: eligibleData, isLoading: shiftsLoading } = useEligibleSwapShiftsQuery(
    open && swap ? currentTeam?._id : undefined
  );
  const claimMutation = useClaimSwapMutation(currentTeam?._id);

  if (!swap) return null;

  const requesterAssignment = extractAssignmentObject(swap.requesterAssignmentId);
  const { reqName } = getSwapParticipants(swap);
  const offeredSummary = getShiftSummary(requesterAssignment);
  const isReliefOnly = swap.tradePreference === 'relief_only';
  const myShifts = isReliefOnly
    ? []
    : (eligibleData?.myShifts || []).filter(
        (a) => isAssignmentSwappable(a) && isSameAssignmentDay(a, requesterAssignment)
      );

  const handleConfirm = async () => {
    await claimMutation.mutateAsync({
      swapId: swap._id,
      targetAssignmentId: !isReliefOnly && selectedShiftId ? selectedShiftId : null,
    });
    setSelectedShiftId('');
    onOpenChange(false);
  };

  return (
    <Modal
      open={open}
      onCancel={() => {
        setSelectedShiftId('');
        onOpenChange(false);
      }}
      title={
        <div className="flex items-center gap-2 text-base font-semibold">
          <Radio className="h-4 w-4 text-primary" />
          <span>Claim Open Team Shift</span>
        </div>
      }
      description={`Choose whether to cover ${reqName}'s shift or offer one of your own shifts in exchange.`}
      width={480}
      footer={
        <div className="flex w-full items-center justify-end gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            variant="accent"
            loading={claimMutation.isPending}
            onClick={handleConfirm}
            className="gap-1.5"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Confirm Claim</span>
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        {offeredSummary && (
          <div className="p-3 rounded-xl border border-border/70 bg-muted/25 space-y-1">
            <div className="text-[11px] text-muted-foreground font-medium">
              Shift Posted by {reqName}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-foreground">
                {offeredSummary.dateLabel}
              </span>
              {offeredSummary.shift && (
                <Badge
                  variant="secondary"
                  className="text-xs"
                  style={{
                    backgroundColor: offeredSummary.shift.colorBg || 'var(--shift-default-bg)',
                    color: offeredSummary.shift.colorText || 'var(--shift-default-fg)',
                  }}
                >
                  {offeredSummary.shift.shortCode} ({offeredSummary.shift.name},{' '}
                  {offeredSummary.timeRange12Hr})
                </Badge>
              )}
            </div>
            {swap.tradePreference && (
              <div className="text-[11px] text-muted-foreground">
                Preference: {SWAP_TRADE_PREFERENCE_LABELS[swap.tradePreference] || swap.tradePreference}
              </div>
            )}
          </div>
        )}

        <div className="space-y-2">
          <Label>How would you like to respond?</Label>

          <div
            role="radio"
            aria-checked={selectedShiftId === ''}
            tabIndex={0}
            onClick={() => setSelectedShiftId('')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSelectedShiftId('');
              }
            }}
            className={cn(
              'w-full p-3 rounded-[var(--radius-input)] border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2',
              selectedShiftId === ''
                ? 'border-brand bg-brand-soft/65 text-foreground ring-1 ring-brand/25'
                : 'border-border hover:bg-brand-surface text-muted-foreground'
            )}
          >
            <span className="block text-xs font-semibold text-foreground whitespace-nowrap">
              Cover only
            </span>
            <span className="block text-xs text-muted-foreground mt-0.5">
              Pick up this shift without trading one of your own shifts.
            </span>
          </div>

          {!isReliefOnly && (
            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-medium text-muted-foreground">
                Or trade one of your shifts on{' '}
                {offeredSummary?.dateLabel || 'the same day'}:
              </div>
              {shiftsLoading ? (
                <div className="p-3 rounded-[var(--radius-input)] border border-dashed text-center text-xs text-muted-foreground">
                  Loading your eligible shifts…
                </div>
              ) : myShifts.length === 0 ? (
                <div className="p-3 rounded-[var(--radius-input)] border border-dashed text-center text-xs text-muted-foreground">
                  No eligible shifts on{' '}
                  {offeredSummary?.dateLabel || 'this day'} to trade. Cover only is available above.
                </div>
              ) : (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {myShifts.map((a) => {
                    const shift =
                      typeof a.shiftTypeId === 'object' ? (a.shiftTypeId as ShiftType) : null;
                    const datePart = String(a.date).split('T')[0];
                    const dateLabel = new Date(`${datePart}T00:00:00`).toLocaleDateString('en-US', {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                    });
                    const isSelected = selectedShiftId === a._id;

                    return (
                      <button
                        type="button"
                        key={a._id}
                        onClick={() => setSelectedShiftId(a._id)}
                        className={cn(
                          'w-full flex items-center justify-between p-2.5 rounded-[var(--radius-input)] border text-xs text-left transition-colors cursor-pointer',
                          isSelected
                            ? 'border-brand bg-brand-soft/65 text-foreground font-medium ring-1 ring-brand/25'
                            : 'border-border hover:bg-brand-surface text-muted-foreground'
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{dateLabel}</span>
                          {shift && (
                            <Badge
                              variant="secondary"
                              className="text-xs"
                              style={{
                                backgroundColor: shift.colorBg || 'var(--shift-alt-bg)',
                                color: shift.colorText || 'var(--shift-alt-fg)',
                              }}
                            >
                              {shift.shortCode} ({shift.name})
                            </Badge>
                          )}
                        </div>
                        {shift && (
                          <span className="text-xs font-mono text-muted-foreground fig">
                            {formatTimeRange12Hr(shift.startTime, shift.endTime)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};
