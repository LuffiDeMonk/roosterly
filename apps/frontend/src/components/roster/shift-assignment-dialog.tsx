import React, { useState } from 'react';
import {
  Modal,
  Button,
  Input,
  Label,
  Badge,
} from '@/components/shared';
import {
  useSetAssignmentMutation,
  useRemoveAssignmentMutation,
} from '@/hooks/queries/use-roster';
import { Clock, Trash2, Repeat, Check, User, Lock, CalendarOff } from 'lucide-react';
import type { ShiftType, Assignment } from '@/types';

interface ShiftAssignmentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string;
  rosterId?: string;
  employeeId: string;
  employeeName: string;
  date: string;
  currentAssignment?: Assignment;
  leave?: { leaveType: string; reason?: string; startDate?: string; endDate?: string } | null;
  shiftTypes: ShiftType[];
  isSupervisor: boolean;
  isSelf: boolean;
  onRequestSwap?: (assignmentId: string) => void;
}

export const ShiftAssignmentDialog: React.FC<ShiftAssignmentDialogProps> = ({
  open,
  onOpenChange,
  teamId,
  rosterId,
  employeeId,
  employeeName,
  date,
  currentAssignment,
  leave,
  shiftTypes,
  isSupervisor,
  isSelf,
  onRequestSwap,
}) => {
  const [selectedShiftTypeId, setSelectedShiftTypeId] = useState<string>(() => {
    if (!currentAssignment) return '';
    return typeof currentAssignment.shiftTypeId === 'object'
      ? (currentAssignment.shiftTypeId as ShiftType)._id
      : (currentAssignment.shiftTypeId as string);
  });
  const [notes, setNotes] = useState<string>(currentAssignment?.notes || '');

  const setMutation = useSetAssignmentMutation(teamId);
  const removeMutation = useRemoveAssignmentMutation(teamId);

  const todayStr = (() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  })();

  const isPast = Boolean(date && date < todayStr);
  const isToday = Boolean(date && date === todayStr);
  const isFuture = Boolean(date && date > todayStr);
  const isOnLeave = Boolean(leave);

  const formattedDate = date
    ? new Date(date + 'T00:00:00').toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      })
    : '';

  const handleSave = async (shiftId: string) => {
    if (!isFuture || isOnLeave) return;
    await setMutation.mutateAsync({
      teamId,
      rosterId,
      employeeId,
      shiftTypeId: shiftId,
      date,
      notes: notes.trim() || undefined,
    });
    onOpenChange(false);
  };

  const handleRemove = async () => {
    if (!isFuture || !currentAssignment?._id) return;
    await removeMutation.mutateAsync(currentAssignment._id);
    onOpenChange(false);
  };

  const currentShift =
    currentAssignment && typeof currentAssignment.shiftTypeId === 'object'
      ? (currentAssignment.shiftTypeId as ShiftType)
      : shiftTypes.find((s) => s._id === currentAssignment?.shiftTypeId);

  return (
    <Modal
      open={open}
      onCancel={() => onOpenChange(false)}
      title={
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <User className="h-4 w-4" />
          </div>
          <div>
            <div className="text-base font-bold text-foreground">
              {employeeName}
            </div>
            <div className="text-xs font-normal text-muted-foreground flex items-center gap-1.5">
              <span>{formattedDate}</span>
              <span>•</span>
              {isPast ? (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <Lock className="h-3 w-3" />
                  Past Date (Locked)
                </span>
              ) : isToday ? (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <Lock className="h-3 w-3" />
                  Today (Locked)
                </span>
              ) : isOnLeave ? (
                <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                  <CalendarOff className="h-3 w-3" />
                  Staff is on leave
                </span>
              ) : (
                <span>Shift Assignment</span>
              )}
            </div>
          </div>
        </div>
      }
      width={480}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div>
            {isSupervisor && currentAssignment && isFuture && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRemove}
                loading={removeMutation.isPending}
                className="text-xs text-destructive hover:bg-destructive/10 gap-1.5 h-8"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Unassign / Clear
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => onOpenChange(false)}
          >
            Close
          </Button>
        </div>
      }
    >
      <div className="space-y-4 py-1">
        {/* On Leave Notice */}
        {isOnLeave && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-300">
            <CalendarOff className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Staff is on leave: </span>
              <span>
                {employeeName} has approved {leave?.leaveType?.toLowerCase()} leave on this date ({formattedDate}). Shift assignments are disabled.
              </span>
            </div>
          </div>
        )}

        {/* Past or Today Date Locked Notice */}
        {(isPast || isToday) && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-300">
            <Lock className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">
                {isPast ? 'Past Date (Locked): ' : 'Today (Locked): '}
              </span>
              <span>
                {isPast
                  ? `This date has already passed (${formattedDate}). Historical shifts are archived for record-keeping and cannot be scheduled, modified, or unassigned.`
                  : `Same-day shift scheduling is disabled (${formattedDate}). Shifts can only be assigned or modified for future dates.`}
              </span>
            </div>
          </div>
        )}

        {/* Current Assignment Status */}
        {currentShift ? (
          <div className="flex items-center justify-between p-3 rounded-xl border border-border/80 bg-muted/20">
            <div className="space-y-0.5">
              <span className="text-[11px] text-muted-foreground uppercase font-semibold">
                Currently Assigned
              </span>
              <div className="flex items-center gap-2">
                <Badge
                  variant="secondary"
                  className="text-xs font-bold"
                  style={{
                    backgroundColor: currentShift.colorBg || '#E0F2FE',
                    color: currentShift.colorText || '#0369A1',
                  }}
                >
                  {currentShift.shortCode} • {currentShift.name}
                </Badge>
                <span className="text-xs text-muted-foreground font-mono">
                  {currentShift.startTime}–{currentShift.endTime}
                </span>
              </div>
            </div>

            {isSelf && onRequestSwap && currentAssignment && !isPast && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onRequestSwap(currentAssignment._id);
                }}
                className="text-xs gap-1.5 h-8 border-primary/30 text-primary hover:bg-primary/5"
              >
                <Repeat className="h-3.5 w-3.5" />
                Swap Shift
              </Button>
            )}
          </div>
        ) : (
          <div className="p-3 rounded-xl border border-dashed border-border/70 text-center text-xs text-muted-foreground">
            {isPast
              ? 'No shift was scheduled for this day (Past Date).'
              : isToday
                ? 'No shift scheduled for today. New shifts can only be added for future dates.'
                : 'No shift currently scheduled for this day (RDO / Off).'}
          </div>
        )}

        {/* Supervisor Shift Selector */}
        {isSupervisor && isFuture && !isOnLeave ? (
          <div className="space-y-3">
            <Label>
              {currentShift ? 'Change Shift Template' : 'Assign Shift Template'}
            </Label>
            {shiftTypes.length === 0 ? (
              <div className="p-4 text-center border border-dashed rounded-xl bg-muted/20 text-xs text-muted-foreground">
                No shift templates defined for this ward yet. Use the "Shift Template" button on the Weekly Roster to create one or load standard shifts.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {shiftTypes.map((st) => {
                  const isCurrent =
                    st._id === (currentShift?._id || selectedShiftTypeId);

                  return (
                    <button
                      type="button"
                      key={st._id}
                      onClick={() => {
                        setSelectedShiftTypeId(st._id);
                        handleSave(st._id);
                      }}
                      disabled={setMutation.isPending}
                      className={`flex items-center justify-between p-3 rounded-xl border text-left transition-all ${
                        isCurrent
                          ? 'border-primary ring-1 ring-primary bg-primary/5'
                          : 'border-border/70 hover:border-border hover:bg-muted/40'
                      }`}
                    >
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="text-[11px] font-bold px-1.5 py-0.5 rounded"
                            style={{
                              backgroundColor: st.colorBg || '#E0F2FE',
                              color: st.colorText || '#0369A1',
                            }}
                          >
                            {st.shortCode}
                          </span>
                          <span className="text-xs font-semibold text-foreground">
                            {st.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-muted-foreground font-mono flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          <span>{st.startTime}–{st.endTime}</span>
                        </div>
                      </div>
                      {isCurrent && <Check className="h-4 w-4 text-primary shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Optional Shift Notes */}
            <div className="space-y-1.5 pt-1">
              <Label>
                Shift Notes <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
              </Label>
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Charge Nurse duties, Triage station..."
              />
            </div>
          </div>
        ) : isSupervisor && isOnLeave ? (
          <div className="p-3 rounded-xl border border-dashed border-amber-500/30 bg-amber-500/5 text-center text-xs text-amber-700 dark:text-amber-400 font-medium">
            Shift assignments are disabled because this staff member is on approved leave.
          </div>
        ) : isSupervisor && (isPast || isToday) ? (
          <div className="p-3 rounded-xl border border-dashed border-border/60 bg-muted/20 text-center text-xs text-muted-foreground">
            {isToday
              ? 'Shift template assignment and editing is disabled for today. Only future dates can be scheduled.'
              : 'Shift template assignment and editing is disabled for past dates.'}
          </div>
        ) : (
          !isSelf && (
            <p className="text-xs text-muted-foreground">
              Only ward supervisors can edit or reassign roster shifts.
            </p>
          )
        )}
      </div>
    </Modal>
  );
};

export const ShiftAssignmentModal = ShiftAssignmentDialog;
