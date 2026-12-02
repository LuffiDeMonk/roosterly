import React, { useState } from 'react';
import { Badge, Button, Card, CardContent } from '@/components/shared';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CalendarOff,
  Clock,
  Lock,
  Plus,
  Radio,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface GuideWorkflowLabProps {
  defaultRole: 'SUPERVISOR' | 'STAFF';
  onInteract?: () => void;
}

type CellScenarioId = 'past' | 'today' | 'leave' | 'conflict' | 'future';

interface CellScenario {
  id: CellScenarioId;
  dayLabel: string;
  chipLabel: string;
  subLabel: string;
  badgeTone: 'past' | 'today' | 'leave' | 'conflict' | 'future';
  title: string;
  staffRule: string;
  supervisorRule: string;
}

const CELL_SCENARIOS: CellScenario[] = [
  {
    id: 'past',
    dayLabel: 'Mon (Past)',
    chipLabel: 'M',
    subLabel: '07:00',
    badgeTone: 'past',
    title: 'Past date: locked for audit continuity',
    staffRule:
      'Completed shifts stay visible but dimmed. They cannot be swapped or changed.',
    supervisorRule:
      'Past cells are read-only so historical ward schedules and recorded hours stay intact.',
  },
  {
    id: 'today',
    dayLabel: 'Today',
    chipLabel: 'E',
    subLabel: '15:00',
    badgeTone: 'today',
    title: 'Today: same-day edits disabled',
    staffRule:
      'You can check today’s shift window here. Swap requests apply only to upcoming dates.',
    supervisorRule:
      'Same-day assignments are locked so active coverage is not altered mid-day. Editable cells start tomorrow.',
  },
  {
    id: 'leave',
    dayLabel: 'Thu (Leave)',
    chipLabel: 'On Leave',
    subLabel: 'Annual',
    badgeTone: 'leave',
    title: 'Approved leave: cell blocked',
    staffRule:
      'Once a leave request is approved under Leave & Availability, matching roster dates lock automatically.',
    supervisorRule:
      'Shift assignment is disabled on approved leave dates to prevent scheduling over confirmed time off.',
  },
  {
    id: 'conflict',
    dayLabel: 'Fri (Warning)',
    chipLabel: 'M',
    subLabel: 'Rest ▲',
    badgeTone: 'conflict',
    title: 'Short turnaround warning (Night into Morning)',
    staffRule:
      'Short recovery intervals between shifts are flagged automatically before a draft roster is published.',
    supervisorRule:
      'Placing Morning (07:00–15:00) right after Night (23:00–07:00) raises a turnaround warning in the conflict banner.',
  },
  {
    id: 'future',
    dayLabel: 'Sat (Future)',
    chipLabel: 'N',
    subLabel: '23:00',
    badgeTone: 'future',
    title: 'Upcoming published shift',
    staffRule:
      'Click your own future shift on a published roster (next 28 days) to view timings or start a swap.',
    supervisorRule:
      'Click any future cell to assign a shift template, add notes, or clear the assignment.',
  },
];

export const GuideWorkflowLab: React.FC<GuideWorkflowLabProps> = ({
  defaultRole,
  onInteract,
}) => {
  const [simRole, setSimRole] = useState<'SUPERVISOR' | 'STAFF'>(defaultRole);
  const [selectedCell, setSelectedCell] = useState<CellScenarioId>('future');
  const [swapMode, setSwapMode] = useState<'DIRECT' | 'BROADCAST'>('DIRECT');
  const [swapPhase, setSwapPhase] = useState<1 | 2 | 3>(1);
  const [leaveApprovedSim, setLeaveApprovedSim] = useState<boolean>(true);

  const activeCell = CELL_SCENARIOS.find((c) => c.id === selectedCell) || CELL_SCENARIOS[4];

  return (
    <div className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Nothing you click here changes a real ward roster. Use these examples to see how cell locks, turnaround checks, and swaps behave.
      </p>

      {/* 1. Roster Cell Rules */}
      <Card className="border border-rule bg-card shadow-none" size="sm">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                1. How roster cells behave
              </h3>
              <p className="text-xs text-muted-foreground">
                Select a day below, then switch between Staff and Supervisor permissions.
              </p>
            </div>

            <div
              role="group"
              aria-label="Preview cell rules by role"
              className="coral-groove inline-flex items-center p-0.5 rounded-[var(--radius-input)] gap-0.5"
            >
              {(['STAFF', 'SUPERVISOR'] as const).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => {
                    setSimRole(role);
                    onInteract?.();
                  }}
                  className={cn(
                    'px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-colors cursor-pointer',
                    simRole === role
                      ? 'bg-card text-brand shadow-xs border border-brand/20'
                      : 'text-ink-muted hover:text-brand'
                  )}
                >
                  {role === 'STAFF' ? 'As Staff' : 'As Supervisor'}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {CELL_SCENARIOS.map((cell) => {
              const isSelected = cell.id === selectedCell;
              return (
                <button
                  key={cell.id}
                  type="button"
                  onClick={() => {
                    setSelectedCell(cell.id);
                    onInteract?.();
                  }}
                  aria-pressed={isSelected}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-[var(--radius-input)] border text-center transition-all cursor-pointer',
                    isSelected
                      ? 'border-brand bg-brand-soft/60 ring-1 ring-brand/30'
                      : 'border-border bg-paper hover:bg-brand-surface/60'
                  )}
                >
                  <span className="text-[11px] font-medium text-ink-muted">
                    {cell.dayLabel}
                  </span>

                  {cell.badgeTone === 'leave' ? (
                    <span className="inline-flex items-center gap-1 px-2 py-1 rounded-[6px] border border-dashed border-warning/50 bg-warning-bg text-warning text-[11px] font-semibold">
                      <CalendarOff className="h-3 w-3 shrink-0" />
                      {cell.chipLabel}
                    </span>
                  ) : (
                    <span
                      className={cn(
                        'relative inline-flex flex-col items-center px-2.5 py-1 rounded-[6px] text-[11px] font-semibold min-w-[60px]',
                        cell.badgeTone === 'past' && 'opacity-60 grayscale-[30%]',
                        cell.badgeTone === 'conflict' && 'ring-1 ring-warning'
                      )}
                      style={
                        cell.badgeTone === 'future'
                          ? {
                              backgroundColor: 'var(--shift-night-bg)',
                              color: 'var(--shift-night-fg)',
                            }
                          : cell.badgeTone === 'today'
                            ? {
                                backgroundColor: 'var(--shift-alt-bg)',
                                color: 'var(--shift-alt-fg)',
                              }
                            : {
                                backgroundColor: 'var(--shift-default-bg)',
                                color: 'var(--shift-default-fg)',
                              }
                      }
                    >
                      <span>{cell.chipLabel}</span>
                      <span className="text-[10px] opacity-85 font-normal fig">
                        {cell.subLabel}
                      </span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="rounded-[var(--radius-input)] border border-brand/20 bg-brand-surface/75 p-3.5 space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                {activeCell.id === 'past' || activeCell.id === 'today' ? (
                  <Lock className="h-3.5 w-3.5 text-warning shrink-0" />
                ) : activeCell.id === 'leave' ? (
                  <CalendarOff className="h-3.5 w-3.5 text-warning shrink-0" />
                ) : activeCell.id === 'conflict' ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-warning shrink-0" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-brand shrink-0" />
                )}
                <span>{activeCell.title}</span>
              </div>
              <Badge variant="brand" className="text-[11px]">
                {simRole === 'STAFF' ? 'Staff view' : 'Supervisor view'}
              </Badge>
            </div>
            <p className="text-xs text-ink-2 leading-relaxed">
              {simRole === 'STAFF' ? activeCell.staffRule : activeCell.supervisorRule}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* 2. Three-Step Shift Swap */}
      <Card className="border border-rule bg-card shadow-none" size="sm">
        <CardContent className="p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                2. How a shift swap moves through three steps
              </h3>
              <p className="text-xs text-muted-foreground">
                Compare a direct 1-to-1 trade with an open team notice.
              </p>
            </div>

            <div className="coral-groove inline-flex items-center p-0.5 rounded-[var(--radius-input)] gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setSwapMode('DIRECT');
                  setSwapPhase(1);
                  onInteract?.();
                }}
                className={cn(
                  'px-2.5 py-1 rounded-[6px] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors',
                  swapMode === 'DIRECT'
                    ? 'bg-card text-brand shadow-xs border border-brand/20'
                    : 'text-ink-muted hover:text-brand'
                )}
              >
                <UserCheck className="h-3 w-3" />
                Direct 1-to-1
              </button>
              <button
                type="button"
                onClick={() => {
                  setSwapMode('BROADCAST');
                  setSwapPhase(1);
                  onInteract?.();
                }}
                className={cn(
                  'px-2.5 py-1 rounded-[6px] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors',
                  swapMode === 'BROADCAST'
                    ? 'bg-card text-brand shadow-xs border border-brand/20'
                    : 'text-ink-muted hover:text-brand'
                )}
              >
                <Radio className="h-3 w-3" />
                Post to Team
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                [1, '01 · Offer', 'Published shift offered'],
                [
                  2,
                  swapMode === 'DIRECT' ? '02 · Colleague' : '02 · Claimed',
                  swapMode === 'DIRECT' ? 'Teammate accepts trade' : 'Peer claims notice',
                ],
                [3, '03 · Sign-off', 'Supervisor approves'],
              ] as const
            ).map(([phaseNum, label, sub]) => {
              const active = swapPhase === phaseNum;
              const passed = swapPhase > phaseNum;
              return (
                <button
                  key={phaseNum}
                  type="button"
                  onClick={() => {
                    setSwapPhase(phaseNum);
                    onInteract?.();
                  }}
                  className={cn(
                    'p-2.5 rounded-[var(--radius-input)] border text-left transition-colors cursor-pointer',
                    active
                      ? 'border-brand bg-brand-soft/65 text-foreground'
                      : passed
                        ? 'border-success/35 bg-success-bg/50 text-foreground'
                        : 'border-border bg-paper text-ink-muted hover:bg-brand-surface'
                  )}
                >
                  <div className="text-[11px] font-semibold fig">{label}</div>
                  <div className="text-[11px] text-ink-muted mt-0.5 line-clamp-1">{sub}</div>
                </button>
              );
            })}
          </div>

          <div className="rounded-[var(--radius-input)] border border-rule bg-paper-2/70 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-semibold text-foreground">
                  {swapMode === 'DIRECT'
                    ? 'Direct same-day trade (Sat)'
                    : 'Open team notice (Sat)'}
                </span>
                <Badge
                  variant={
                    swapPhase === 3
                      ? 'success'
                      : swapPhase === 2
                        ? 'warning'
                        : 'accent'
                  }
                  className="text-[11px]"
                >
                  {swapPhase === 1
                    ? 'Open offer'
                    : swapPhase === 2
                      ? 'Pending approval'
                      : 'Approved & updated'}
                </Badge>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-ink-2">
                <span>
                  {swapPhase === 3 ? 'ICU RN 2 now:' : 'ICU RN 1 offers:'}{' '}
                  <strong className="text-foreground">Sat · Evening (E)</strong>
                </span>
                <ArrowRightLeft className="h-3 w-3 text-ink-muted shrink-0" />
                <span>
                  {swapMode === 'DIRECT' ? (
                    <>
                      {swapPhase === 3 ? 'ICU RN 1 now:' : 'ICU RN 2 holds:'}{' '}
                      <strong className="text-foreground">Sat · Morning (M)</strong>
                    </>
                  ) : swapPhase === 1 ? (
                    <span className="italic text-ink-muted">Waiting for a colleague to claim</span>
                  ) : (
                    <>
                      {swapPhase === 3 ? 'Covered by:' : 'Claimed by:'}{' '}
                      <strong className="text-foreground">ICU RN 2 (Relief)</strong>
                    </>
                  )}
                </span>
              </div>
            </div>

            <Button
              type="button"
              size="sm"
              variant={swapPhase === 3 ? 'outline' : 'accent'}
              onClick={() => {
                setSwapPhase((prev) => (prev === 3 ? 1 : ((prev + 1) as 1 | 2 | 3)));
                onInteract?.();
              }}
              className="h-8 text-xs gap-1 shrink-0"
            >
              <span>
                {swapPhase === 1
                  ? 'Next: Peer accepts'
                  : swapPhase === 2
                    ? 'Next: Supervisor approves'
                    : 'Reset example'}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 3. Approved Leave Roster Lock */}
      <Card className="border border-rule bg-card shadow-none" size="sm">
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-brand shrink-0" />
              3. How approved leave locks roster dates
            </h3>
            <p className="text-xs text-muted-foreground">
              {leaveApprovedSim
                ? 'Approved leave marks Friday as "On Leave" on the Weekly Matrix and disables shift assignment for that cell.'
                : 'Pending leave keeps Friday open ("+") on the Weekly Matrix until a supervisor approves the request.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setLeaveApprovedSim((prev) => !prev);
                onInteract?.();
              }}
              className={cn(
                'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--radius-input)] border text-xs font-semibold transition-colors cursor-pointer',
                leaveApprovedSim
                  ? 'bg-warning-bg text-warning border-warning/40'
                  : 'bg-brand-soft text-brand border-brand/30'
              )}
            >
              {leaveApprovedSim ? (
                <>
                  <CalendarOff className="h-3.5 w-3.5" />
                  <span>Approved (Cell Locked)</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Pending (Cell Open)</span>
                </>
              )}
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
