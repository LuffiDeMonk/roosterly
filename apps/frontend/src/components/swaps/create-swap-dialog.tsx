import React, { useState, useEffect } from 'react';
import {
  Modal,
  Button,
  Input,
  Label,
  Badge,
  Select,
} from '@/components/shared';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import { useCreateSwapMutation } from '@/hooks/queries/use-swaps';
import { useTeamMembersQuery } from '@/hooks/queries/use-team-members';
import { useRosterQuery } from '@/hooks/queries/use-roster';
import { Radio, Repeat, UserCheck, Calendar } from 'lucide-react';
import type { Assignment, ShiftType, Membership } from '@/types';
import { cn } from '@/lib/utils';

interface CreateSwapDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialAssignmentId?: string;
}

export const CreateSwapDialog: React.FC<CreateSwapDialogProps> = ({
  open,
  onOpenChange,
  initialAssignmentId,
}) => {
  const { user } = useAuth();
  const { currentTeam } = useTeam();
  const [swapType, setSwapType] = useState<'BROADCAST' | 'DIRECT'>('BROADCAST');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>('');
  const [targetUserId, setTargetUserId] = useState<string>('');
  const [reason, setReason] = useState<string>('');

  // Fetch current week roster to extract user's assignments
  const todayStr = new Date().toISOString().split('T')[0];
  const { data: rosterData } = useRosterQuery(currentTeam?._id, todayStr);
  const { data: teamMembers = [] } = useTeamMembersQuery(currentTeam?._id);

  const createMutation = useCreateSwapMutation(currentTeam?._id);

  // Extract user's assignments
  const userAssignments: Assignment[] = (rosterData?.assignments || []).filter((a: any) => {
    const empId = typeof a.employeeId === 'object' ? a.employeeId?._id : a.employeeId;
    return empId === user?._id;
  });

  useEffect(() => {
    if (initialAssignmentId) {
      setSelectedAssignmentId(initialAssignmentId);
    } else if (userAssignments.length > 0 && !selectedAssignmentId) {
      setSelectedAssignmentId(userAssignments[0]._id);
    }
  }, [initialAssignmentId, userAssignments, selectedAssignmentId]);

  // Colleague members excluding self
  const colleagues = teamMembers.filter((m: Membership) => {
    const memberUserId = typeof m.userId === 'object' ? (m.userId as any)?._id : m.userId;
    return memberUserId !== user?._id && m.status === 'ACTIVE';
  });

  const colleagueOptions = colleagues.map((m: any) => {
    const u = m.userId;
    const name = u
      ? `${u.firstName || ''} ${u.lastName || ''}`.trim()
      : 'Staff Member';
    const uId = u?._id || m.userId;
    return {
      label: `${name} (${m.role})`,
      value: String(uId),
    };
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentTeam?._id || !selectedAssignmentId) return;

    if (swapType === 'DIRECT' && !targetUserId) {
      return;
    }

    await createMutation.mutateAsync({
      teamId: currentTeam._id,
      type: swapType,
      requesterAssignmentId: selectedAssignmentId,
      targetUserId: swapType === 'DIRECT' ? targetUserId : undefined,
      reason: reason.trim() || undefined,
    });

    onOpenChange(false);
    setReason('');
    setTargetUserId('');
  };

  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title={
        <div className="flex items-center gap-2 text-base font-bold">
          <Repeat className="h-4 w-4 text-primary" />
          <span>Request Shift Swap / Coverage</span>
        </div>
      }
      description="Initiate a 3-phase shift trade or broadcast shift coverage to your ward colleagues."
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
            type="submit"
            form="create-swap-form"
            size="sm"
            loading={createMutation.isPending}
            disabled={!selectedAssignmentId || (swapType === 'DIRECT' && !targetUserId)}
          >
            Submit Swap Request
          </Button>
        </div>
      }
    >
      <form id="create-swap-form" onSubmit={handleSubmit} className="space-y-4 py-1">
        {/* Swap Type Selector */}
        <div className="space-y-1.5">
          <Label>Exchange Type</Label>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSwapType('BROADCAST')}
              className={cn(
                'flex flex-col items-start p-3 rounded-xl border text-left transition-all',
                swapType === 'BROADCAST'
                  ? 'border-primary bg-primary/10 text-primary font-medium'
                  : 'border-border/70 hover:bg-muted/40 text-foreground'
              )}
            >
              <div className="flex items-center gap-1.5 font-semibold text-xs">
                <Radio className="h-3.5 w-3.5" />
                <span>Open Broadcast</span>
              </div>
              <span className="text-[11px] text-muted-foreground mt-1">
                Offer shift to any ward colleague
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSwapType('DIRECT')}
              className={cn(
                'flex flex-col items-start p-3 rounded-xl border text-left transition-all',
                swapType === 'DIRECT'
                  ? 'border-primary bg-primary/10 text-primary font-medium'
                  : 'border-border/70 hover:bg-muted/40 text-foreground'
              )}
            >
              <div className="flex items-center gap-1.5 font-semibold text-xs">
                <UserCheck className="h-3.5 w-3.5" />
                <span>Direct Trade</span>
              </div>
              <span className="text-[11px] text-muted-foreground mt-1">
                Trade with a specific nurse
              </span>
            </button>
          </div>
        </div>

        {/* Select Shift to Give Up */}
        <div className="space-y-1.5">
          <Label>Your Shift to Trade / Broadcast</Label>
          {userAssignments.length === 0 ? (
            <div className="p-3 rounded-xl border border-dashed border-border text-center text-xs text-muted-foreground">
              <Calendar className="h-4 w-4 mx-auto mb-1 opacity-50" />
              No assigned shifts found on the current week's roster.
            </div>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {userAssignments.map((a) => {
                const shift =
                  typeof a.shiftTypeId === 'object'
                    ? (a.shiftTypeId as ShiftType)
                    : rosterData?.shiftTypes.find((s) => s._id === a.shiftTypeId);

                const dateLabel = new Date(a.date).toLocaleDateString('en-US', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                });

                const isSelected = selectedAssignmentId === a._id;

                return (
                  <button
                    type="button"
                    key={a._id}
                    onClick={() => setSelectedAssignmentId(a._id)}
                    className={cn(
                      'w-full flex items-center justify-between p-2.5 rounded-lg border text-xs text-left transition-colors',
                      isSelected
                        ? 'border-primary bg-primary/5 text-foreground font-medium'
                        : 'border-border/60 hover:bg-muted/30 text-muted-foreground'
                    )}
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-foreground">{dateLabel}</span>
                      {shift && (
                        <Badge
                          variant="secondary"
                          className="text-[10px]"
                          style={{
                            backgroundColor: shift.colorBg || '#F1F5F9',
                            color: shift.colorText || '#0F172A',
                          }}
                        >
                          {shift.shortCode} • {shift.name}
                        </Badge>
                      )}
                    </div>
                    {shift && (
                      <span className="text-[11px] text-muted-foreground font-mono">
                        {shift.startTime}–{shift.endTime}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Target Colleague (if DIRECT trade) */}
        {swapType === 'DIRECT' && (
          <div className="space-y-1.5">
            <Select
              label="Select Colleague"
              options={colleagueOptions}
              value={targetUserId || null}
              onValueChange={(val) => setTargetUserId(val || '')}
              placeholder="Select a ward nurse / staff..."
              searchable
            />
          </div>
        )}

        {/* Reason / Notes */}
        <div className="space-y-1.5">
          <Label>
            Reason for Request <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
          </Label>
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Urgent family appointment, exam schedule..."
          />
        </div>
      </form>
    </Modal>
  );
};

export const CreateSwapModal = CreateSwapDialog;
