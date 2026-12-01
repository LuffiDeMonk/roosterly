import React, { useMemo, useState } from 'react';
import {
  Avatar,
  Button,
  Input,
  Label,
  Badge,
  Select,
  type SelectOption,
} from '@/components/shared';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import {
  useCreateSwapMutation,
  useEligibleSwapShiftsQuery,
} from '@/hooks/queries/use-swaps';
import { useTeamMembersQuery } from '@/hooks/queries/use-team-members';
import {
  formatTimeRange12Hr,
  getAssignmentDateYMD,
  getUserDisplayName,
  isAssignmentSwappable,
  isSameAssignmentDay,
  type NameableUser,
} from '@/lib/roster-utils';
import {
  SWAP_REASON_CATEGORIES,
  SWAP_TRADE_PREFERENCE_LABELS,
} from '@/lib/swap-utils';
import { Radio, UserCheck, Calendar, ArrowRightLeft } from 'lucide-react';
import type {
  Assignment,
  Membership,
  ShiftType,
  SwapTradePreference,
  User,
} from '@/types';
import { cn } from '@/lib/utils';

export interface SwapProposeFormProps {
  initialAssignmentId?: string;
  enabled?: boolean;
  formId?: string;
  showFooterActions?: boolean;
  onCancel?: () => void;
  onSuccess?: () => void;
}

type EmployeeWithAvatar = NameableUser & { avatar?: string; avatarUrl?: string };

interface ColleagueOption {
  id: string;
  name: string;
  email?: string;
  avatar?: string;
  roleLabel?: string;
  shifts: Assignment[];
}

const resolveMemberUser = (member: Membership): EmployeeWithAvatar | null => {
  if (member.user && typeof member.user === 'object') {
    return member.user;
  }
  const maybePopulated = member.userId as unknown;
  if (maybePopulated && typeof maybePopulated === 'object') {
    return maybePopulated as Partial<User>;
  }
  return null;
};

const formatShiftCardMeta = (assignment: Assignment) => {
  const shift =
    typeof assignment.shiftTypeId === 'object'
      ? (assignment.shiftTypeId as ShiftType)
      : null;

  const datePart = getAssignmentDateYMD(assignment);

  const dateLabel = new Date(`${datePart}T00:00:00`).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const owner =
    typeof assignment.employeeId === 'object'
      ? (assignment.employeeId as EmployeeWithAvatar)
      : null;

  return {
    shift,
    dateLabel,
    timeLabel: shift ? formatTimeRange12Hr(shift.startTime, shift.endTime) : '',
    owner,
    ownerName: getUserDisplayName(owner, 'Colleague'),
    ownerId: owner?._id || (typeof assignment.employeeId === 'string' ? assignment.employeeId : ''),
  };
};

interface SelectableShiftCardProps {
  assignment: Assignment;
  selected: boolean;
  onSelect: () => void;
}

const SelectableShiftCard: React.FC<SelectableShiftCardProps> = ({
  assignment,
  selected,
  onSelect,
}) => {
  const { shift, dateLabel, timeLabel } = formatShiftCardMeta(assignment);

  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn(
        'w-full flex items-center justify-between p-3 rounded-[var(--radius-input)] border text-xs text-left transition-colors cursor-pointer',
        selected
          ? 'border-brand bg-brand-soft/65 text-foreground font-medium ring-1 ring-brand/25'
          : 'border-border hover:bg-brand-surface text-muted-foreground'
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-foreground shrink-0">{dateLabel}</span>
        {shift && (
          <Badge
            variant="secondary"
            className="text-xs truncate"
            style={{
              backgroundColor: shift.colorBg || 'var(--shift-alt-bg)',
              color: shift.colorText || 'var(--shift-alt-fg)',
            }}
          >
            {shift.shortCode} ({shift.name})
          </Badge>
        )}
      </div>
      {timeLabel && (
        <span className="text-[11px] text-muted-foreground font-mono shrink-0 ml-2">
          {timeLabel}
        </span>
      )}
    </button>
  );
};

export const SwapProposeForm: React.FC<SwapProposeFormProps> = ({
  initialAssignmentId,
  enabled = true,
  formId = 'propose-swap-form',
  showFooterActions = true,
  onCancel,
  onSuccess,
}) => {
  const { user } = useAuth();
  const { currentTeam } = useTeam();
  const [swapType, setSwapType] = useState<'BROADCAST' | 'DIRECT'>('BROADCAST');
  const [chosenAssignmentId, setChosenAssignmentId] = useState<string>('');
  const [chosenColleagueId, setChosenColleagueId] = useState<string>('');
  const [chosenColleagueShiftId, setChosenColleagueShiftId] = useState<string>('');
  const [tradePreference, setTradePreference] = useState<SwapTradePreference>('any');
  const [reasonCategory, setReasonCategory] = useState<string>('');
  const [reason, setReason] = useState<string>('');

  const {
    data: eligibleData,
    isLoading: shiftsLoading,
  } = useEligibleSwapShiftsQuery(enabled ? currentTeam?._id : undefined);

  const {
    data: teamMembers = [],
    isLoading: membersLoading,
  } = useTeamMembersQuery(
    enabled && swapType === 'DIRECT' ? currentTeam?._id : undefined
  );

  const createMutation = useCreateSwapMutation(currentTeam?._id);

  const myShifts = useMemo(
    () => (eligibleData?.myShifts || []).filter((a) => isAssignmentSwappable(a)),
    [eligibleData?.myShifts]
  );

  const selectedAssignmentId =
    (chosenAssignmentId && myShifts.some((a) => a._id === chosenAssignmentId)
      ? chosenAssignmentId
      : undefined) ||
    (initialAssignmentId && myShifts.some((a) => a._id === initialAssignmentId)
      ? initialAssignmentId
      : undefined) ||
    myShifts[0]?._id ||
    '';

  const selectedMyShift = myShifts.find((a) => a._id === selectedAssignmentId) || null;
  const selectedMyDateLabel = selectedMyShift
    ? formatShiftCardMeta(selectedMyShift).dateLabel
    : '';

  const colleagueShifts = useMemo(
    () =>
      (eligibleData?.colleagueShifts || []).filter(
        (a) =>
          isAssignmentSwappable(a) &&
          (!selectedMyShift || isSameAssignmentDay(a, selectedMyShift))
      ),
    [eligibleData?.colleagueShifts, selectedMyShift]
  );

  const currentUserId = user?._id;

  const colleagues = useMemo<ColleagueOption[]>(() => {
    if (!selectedMyShift) return [];
    const byId = new Map<string, ColleagueOption>();

    for (const cs of colleagueShifts) {
      const meta = formatShiftCardMeta(cs);
      if (!meta.ownerId || (currentUserId && meta.ownerId === currentUserId)) continue;

      const existing = byId.get(meta.ownerId);
      if (existing) {
        existing.shifts.push(cs);
      } else {
        byId.set(meta.ownerId, {
          id: meta.ownerId,
          name: meta.ownerName,
          email: meta.owner?.email,
          avatar: meta.owner?.avatar || meta.owner?.avatarUrl,
          shifts: [cs],
        });
      }
    }

    for (const member of teamMembers) {
      if (member.status !== 'ACTIVE') continue;
      const memberUser = resolveMemberUser(member);
      const memberUserId =
        memberUser?._id || (typeof member.userId === 'string' ? member.userId : '');
      if (!memberUserId || (currentUserId && memberUserId === currentUserId)) continue;

      const resolvedName = getUserDisplayName(memberUser, 'Team Member');
      const roleLabel = member.role
        ? `${member.role.charAt(0)}${member.role.slice(1).toLowerCase()}`
        : undefined;
      const existing = byId.get(memberUserId);
      if (existing) {
        if (resolvedName !== 'Team Member' && existing.name === 'Colleague') {
          existing.name = resolvedName;
        }
        existing.email = existing.email || memberUser?.email;
        existing.avatar = existing.avatar || memberUser?.avatar || memberUser?.avatarUrl;
        existing.roleLabel = existing.roleLabel || roleLabel;
      } else {
        byId.set(memberUserId, {
          id: memberUserId,
          name: resolvedName,
          email: memberUser?.email,
          avatar: memberUser?.avatar || memberUser?.avatarUrl,
          roleLabel,
          shifts: [],
        });
      }
    }

    return Array.from(byId.values()).sort((a, b) => {
      if ((a.shifts.length > 0) !== (b.shifts.length > 0)) {
        return a.shifts.length > 0 ? -1 : 1;
      }
      return a.name.localeCompare(b.name);
    });
  }, [selectedMyShift, colleagueShifts, teamMembers, currentUserId]);

  const colleagueSelectOptions = useMemo<SelectOption[]>(
    () =>
      colleagues.map((colleague) => {
        const shiftCount = colleague.shifts.length;
        const shiftCountLabel =
          shiftCount === 0
            ? 'No shift'
            : `${shiftCount} ${shiftCount === 1 ? 'shift' : 'shifts'}`;
        return {
          value: colleague.id,
          disabled: shiftCount === 0,
          label: `${colleague.name} (${shiftCountLabel})`,
          searchText: `${colleague.name} ${colleague.email || ''} ${colleague.roleLabel || ''}`,
          renderOption: (
            <div className="flex flex-1 min-w-0 items-center justify-between gap-2.5 pr-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar size="xs" name={colleague.name} imageUrl={colleague.avatar} />
                <div className="min-w-0">
                  <div className="font-medium text-foreground truncate text-xs">
                    {colleague.name}
                  </div>
                  {(colleague.email || colleague.roleLabel) && (
                    <div className="text-[11px] text-muted-foreground truncate">
                      {colleague.roleLabel || ''}
                      {colleague.roleLabel && colleague.email ? ' • ' : ''}
                      {colleague.email || ''}
                    </div>
                  )}
                </div>
              </div>
              <Badge
                variant={shiftCount > 0 ? 'secondary' : 'outline'}
                className={cn(
                  'text-[11px] shrink-0',
                  shiftCount === 0 && 'text-muted-foreground'
                )}
              >
                {shiftCountLabel}
              </Badge>
            </div>
          ),
        };
      }),
    [colleagues]
  );

  const selectedColleague = useMemo(
    () => colleagues.find((c) => c.id === chosenColleagueId && c.shifts.length > 0) || null,
    [colleagues, chosenColleagueId]
  );

  const selectedColleagueShift =
    selectedColleague?.shifts.find(
      (a) => a._id === chosenColleagueShiftId && isSameAssignmentDay(a, selectedMyShift)
    ) || null;

  const canSubmit = Boolean(
    currentTeam?._id &&
      selectedAssignmentId &&
      (swapType === 'BROADCAST' || selectedColleagueShift)
  );

  const handleSelectMyShift = (assignmentId: string) => {
    setChosenAssignmentId(assignmentId);
    setChosenColleagueId('');
    setChosenColleagueShiftId('');
  };

  const handleSelectColleague = (colleagueId: string) => {
    if (colleagueId === chosenColleagueId) return;
    setChosenColleagueId(colleagueId);
    setChosenColleagueShiftId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTeam?._id || !selectedAssignmentId) return;
    if (swapType === 'DIRECT' && !selectedColleagueShift) return;

    const colleagueOwnerId = selectedColleagueShift
      ? formatShiftCardMeta(selectedColleagueShift).ownerId
      : undefined;

    await createMutation.mutateAsync({
      teamId: currentTeam._id,
      type: swapType,
      requesterAssignmentId: selectedAssignmentId,
      targetAssignmentId: swapType === 'DIRECT' ? selectedColleagueShift?._id : undefined,
      targetUserId: swapType === 'DIRECT' ? colleagueOwnerId : undefined,
      tradePreference: swapType === 'BROADCAST' ? tradePreference : undefined,
      reasonCategory: reasonCategory || undefined,
      reason: reason.trim() || undefined,
    });

    setChosenAssignmentId('');
    setChosenColleagueId('');
    setChosenColleagueShiftId('');
    setReasonCategory('');
    setReason('');
    setTradePreference('any');
    onSuccess?.();
  };

  return (
    <form id={formId} onSubmit={handleSubmit} className="space-y-5">
      {/* Step 1: Swap Mode */}
      <div className="space-y-2">
        <Label>1. Choose Swap Mode</Label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Swap Mode">
          <div
            role="radio"
            aria-checked={swapType === 'BROADCAST'}
            tabIndex={0}
            onClick={() => setSwapType('BROADCAST')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSwapType('BROADCAST');
              }
            }}
            className={cn(
              'flex flex-col items-start p-3.5 rounded-[var(--radius-input)] border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2',
              swapType === 'BROADCAST'
                ? 'border-brand bg-brand-soft/65 text-foreground font-medium ring-1 ring-brand/25'
                : 'border-border hover:bg-brand-surface text-foreground'
            )}
          >
            <div className="flex items-center gap-1.5 font-semibold text-xs whitespace-nowrap">
              <Radio className={cn("h-3.5 w-3.5", swapType === 'BROADCAST' ? "text-brand" : "text-ink-muted")} />
              <span>Post to Team</span>
            </div>
            <span className="text-xs text-muted-foreground mt-1">
              Open notice for cover or swap
            </span>
          </div>

          <div
            role="radio"
            aria-checked={swapType === 'DIRECT'}
            tabIndex={0}
            onClick={() => setSwapType('DIRECT')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setSwapType('DIRECT');
              }
            }}
            className={cn(
              'flex flex-col items-start p-3.5 rounded-[var(--radius-input)] border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-focus focus-visible:outline-offset-2',
              swapType === 'DIRECT'
                ? 'border-brand bg-brand-soft/65 text-foreground font-medium ring-1 ring-brand/25'
                : 'border-border hover:bg-brand-surface text-foreground'
            )}
          >
            <div className="flex items-center gap-1.5 font-semibold text-xs whitespace-nowrap">
              <UserCheck className={cn("h-3.5 w-3.5", swapType === 'DIRECT' ? "text-brand" : "text-ink-muted")} />
              <span>Direct Teammate</span>
            </div>
            <span className="text-xs text-muted-foreground mt-1">
              Direct 1-to-1 same-day trade
            </span>
          </div>
        </div>
      </div>

      {/* Step 2: Offered Shift */}
      <div className="space-y-2">
        <Label>2. Select Your Shift to Offer (Published Future Shifts, Next 28 Days)</Label>
        {shiftsLoading ? (
          <div className="p-4 rounded-[var(--radius-input)] border border-dashed border-border text-center text-xs text-muted-foreground">
            Loading eligible published shifts…
          </div>
        ) : myShifts.length === 0 ? (
          <div className="p-4 rounded-[var(--radius-input)] border border-dashed border-border text-center text-xs text-muted-foreground">
            <Calendar className="h-4 w-4 mx-auto mb-1 opacity-50" />
            No future shifts found on a published roster within the next 28 days.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
            {myShifts.map((a) => (
              <SelectableShiftCard
                key={a._id}
                assignment={a}
                selected={selectedAssignmentId === a._id}
                onSelect={() => handleSelectMyShift(a._id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Step 3A & 4A: Searchable Colleague Dropdown -> Selected Colleague's Same-Day Shifts */}
      {swapType === 'DIRECT' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>
              {selectedMyDateLabel
                ? `3. Select Colleague (${selectedMyDateLabel} Shifts Only)`
                : '3. Select Colleague'}
            </Label>
            {!selectedMyShift && !shiftsLoading ? (
              <div className="p-4 rounded-[var(--radius-input)] border border-dashed border-border text-center text-xs text-muted-foreground">
                Select one of your upcoming shifts above to see colleagues working on the same day.
              </div>
            ) : shiftsLoading && colleagues.length === 0 ? (
              <div className="p-4 rounded-[var(--radius-input)] border border-dashed border-border text-center text-xs text-muted-foreground">
                Loading colleagues…
              </div>
            ) : colleagueShifts.length === 0 && colleagues.length === 0 && !membersLoading ? (
              <div className="p-4 rounded-[var(--radius-input)] border border-dashed border-border text-center text-xs text-muted-foreground">
                No colleagues have an eligible shift on{' '}
                <span className="font-semibold text-foreground">{selectedMyDateLabel}</span>. Shifts
                can only be swapped for the same day; use{' '}
                <span className="font-semibold text-foreground">Post to Team</span> for cover-only
                requests.
              </div>
            ) : (
              <Select
                searchable
                options={colleagueSelectOptions}
                value={chosenColleagueId || null}
                onValueChange={(val) => handleSelectColleague(val || '')}
                placeholder="Search and select a colleague…"
                helperText={
                  colleagueShifts.length === 0 && !shiftsLoading && selectedMyDateLabel
                    ? `No colleagues have an eligible shift on ${selectedMyDateLabel}. Shifts can only be swapped for the same day; use Post to Team for cover-only requests.`
                    : undefined
                }
              />
            )}
          </div>

          {selectedColleague && (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>
                  4. Select {selectedColleague.name}&apos;s Shift on{' '}
                  {selectedMyDateLabel || 'Same Day'} ({selectedColleague.shifts.length})
                </Label>
                <button
                  type="button"
                  onClick={() => {
                    setChosenColleagueId('');
                    setChosenColleagueShiftId('');
                  }}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  Clear selection
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                {selectedColleague.shifts.map((cs) => (
                  <SelectableShiftCard
                    key={cs._id}
                    assignment={cs}
                    selected={chosenColleagueShiftId === cs._id}
                    onSelect={() => setChosenColleagueShiftId(cs._id)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 3B: Broadcast Trade Preference */}
      {swapType === 'BROADCAST' && (
        <div className="space-y-2">
          <Label>3. Trade Preference</Label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(['any', 'morning_preferred', 'relief_only'] as SwapTradePreference[]).map((pref) => (
              <button
                key={pref}
                type="button"
                onClick={() => setTradePreference(pref)}
                className={cn(
                  'px-3 py-2 rounded-lg border text-xs text-center transition-colors cursor-pointer',
                  tradePreference === pref
                    ? 'border-brand bg-brand-soft text-brand font-semibold'
                    : 'border-rule text-ink-muted hover:bg-brand-surface hover:text-foreground'
                )}
              >
                {SWAP_TRADE_PREFERENCE_LABELS[pref]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reason Category & Note */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>
            Reason Category <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
          </Label>
          <div className="coral-groove inline-flex items-center gap-1 p-1 rounded-[var(--radius-card)] flex-wrap">
            {SWAP_REASON_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={reasonCategory === category}
                onClick={() =>
                  setReasonCategory((prev) => (prev === category ? '' : category))
                }
                className={cn(
                  'px-3 py-1 rounded-[var(--radius-input)] border text-xs transition-colors cursor-pointer',
                  reasonCategory === category
                    ? 'bg-card border-brand/25 text-brand font-semibold shadow-xs'
                    : 'border-transparent text-ink-muted hover:text-brand font-medium'
                )}
              >
                {category}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <Label>
            Note for Team / Supervisor{' '}
            <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
          </Label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Urgent family appointment, exam schedule…"
          />
        </div>
      </div>

      {/* Preview Strip */}
      {selectedMyShift && (
        <div className="p-3 rounded-[var(--radius-input)] border border-brand/25 bg-brand-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground">Offering:</span>
            <span>
              {formatShiftCardMeta(selectedMyShift).dateLabel} (
              {formatShiftCardMeta(selectedMyShift).shift?.shortCode}{' '}
              {formatShiftCardMeta(selectedMyShift).timeLabel})
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-ink-muted">
            <ArrowRightLeft className="h-3.5 w-3.5 shrink-0" />
            {swapType === 'DIRECT' ? (
              selectedColleagueShift ? (
                <span className="text-foreground font-medium">
                  {formatShiftCardMeta(selectedColleagueShift).ownerName} ·{' '}
                  {formatShiftCardMeta(selectedColleagueShift).dateLabel} (
                  {formatShiftCardMeta(selectedColleagueShift).shift?.shortCode}{' '}
                  {formatShiftCardMeta(selectedColleagueShift).timeLabel})
                </span>
              ) : selectedColleague ? (
                <span>Select a shift from {selectedColleague.name} above</span>
              ) : (
                <span>Select a colleague above</span>
              )
            ) : (
              <span>{SWAP_TRADE_PREFERENCE_LABELS[tradePreference]}</span>
            )}
          </div>
        </div>
      )}

      {showFooterActions && (
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/60">
          {onCancel && (
            <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            size="sm"
            variant="accent"
            loading={createMutation.isPending}
            disabled={!canSubmit}
          >
            Submit Swap Request
          </Button>
        </div>
      )}
    </form>
  );
};
