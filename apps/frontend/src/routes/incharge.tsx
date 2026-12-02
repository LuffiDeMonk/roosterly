import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { useTeam } from '@/context/team-context';
import { useInChargeQuery } from '@/hooks/queries/use-incharge';
import { useUpdateMemberStatusMutation } from '@/hooks/queries/use-team-members';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  Button,
  Avatar,
  AvatarFallback,
  Tooltip,
  DatePicker,
  Spinner,
} from '@/components/shared';
import {
  ShieldAlert,
  Users,
  Repeat,
  RefreshCw,
  Sun,
  Sunset,
  Moon,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Calendar,
  UserCheck,
  UserX,
  Clock,
  Plus,
} from 'lucide-react';
import { CreateShiftTypeDialog } from '@/components/roster/create-shift-type-dialog';
import { useSeedDefaultShiftTypesMutation } from '@/hooks/queries/use-shift-types';
import { useReviewSwapMutation } from '@/hooks/queries/use-swaps';
import { RejectSwapDialog } from '@/components/swaps/reject-swap-dialog';
import { formatTimeRange12Hr } from '@/lib/roster-utils';
import { getShiftSummary, getSwapDisplaySides, getSwapParticipants } from '@/lib/swap-utils';
import { ProtectedRoute } from '@/components/auth/protected-route';
import { requireSupervisor } from '@/lib/auth-guard';
import { cn } from '@/lib/utils';
import type { CoverageSlot, Membership, SwapRequest } from '@/types';

export const Route = createFileRoute('/incharge')({
  beforeLoad: ({ location }) => {
    requireSupervisor(location.href);
  },
  component: ProtectedInChargeRoute,
});

function ProtectedInChargeRoute() {
  return (
    <ProtectedRoute supervisorOnly loadingMessage="Loading ward staffing…">
      <InChargePage />
    </ProtectedRoute>
  );
}

const formatDateYMD = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export function InChargePage() {
  const { isLoading: authLoading } = useAuth();
  const { currentTeam, isLoading: teamLoading } = useTeam();

  const [dateStr, setDateStr] = useState<string>(() => formatDateYMD(new Date()));

  // TanStack Query & Mutation
  const {
    data,
    isLoading: loading,
    isFetching,
    refetch,
  } = useInChargeQuery(currentTeam?._id, dateStr);

  const statusMutation = useUpdateMemberStatusMutation(currentTeam?._id);
  const seedMutation = useSeedDefaultShiftTypesMutation(currentTeam?._id);
  const reviewSwapMutation = useReviewSwapMutation(currentTeam?._id);
  const [showCreateShift, setShowCreateShift] = useState(false);
  const [rejectTargetSwap, setRejectTargetSwap] = useState<SwapRequest | null>(null);

  const coverageSlots: CoverageSlot[] = data?.coverage || [];
  const totalAssignedCount =
    data?.totalAssignedCount ??
    coverageSlots.reduce((sum, slot) => sum + (slot.assignedCount || 0), 0);
  const pendingSwaps = data?.pendingSwapsCount || 0;
  const pendingSwapsList: SwapRequest[] = data?.pendingSwaps || [];
  const pendingMembers = data?.pendingMembersCount || 0;
  const pendingMembersList = data?.pendingMembers || [];

  const shiftDate = new Date(dateStr + 'T00:00:00');
  const isToday = dateStr === formatDateYMD(new Date());

  const prevDay = () => {
    const d = new Date(shiftDate);
    d.setDate(d.getDate() - 1);
    setDateStr(formatDateYMD(d));
  };

  const nextDay = () => {
    const d = new Date(shiftDate);
    d.setDate(d.getDate() + 1);
    setDateStr(formatDateYMD(d));
  };

  const setToday = () => {
    setDateStr(formatDateYMD(new Date()));
  };

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-ink-muted">Loading ward staffing…</p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="hm-container py-12 text-center">
        <div className="p-8 border border-dashed rounded-2xl bg-card">
          <ShieldAlert className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-base font-semibold">No Ward Selected</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Please select a clinical ward from the top menu to view shift coverage.
          </p>
        </div>
      </div>
    );
  }

  const getShiftIcon = (name: string) => {
    const lower = name.toLowerCase();
    if (lower.includes('morning') || lower.includes('day')) return <Sun className="h-4 w-4 text-warning" />;
    if (lower.includes('evening')) return <Sunset className="h-4 w-4 text-signal-deep" />;
    return <Moon className="h-4 w-4 text-info" />;
  };

  const formattedDateTitle = shiftDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="hm-container py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground flex items-center gap-2.5">
            <span className="p-1.5 rounded-[var(--radius-input)] bg-brand-soft text-brand">
              <ShieldAlert className="h-4.5 w-4.5" />
            </span>
            <span>In-Charge Unit Oversight</span>
          </h1>
          <p className="text-xs text-muted-foreground mt-1">
            Real-time daily shift coverage and ward staffing overview
          </p>
        </div>

        {/* Date Navigator */}
        <div data-tour="incharge-date-nav" className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center border border-border rounded-xl bg-card shadow-xs">
            <Tooltip title="Previous Day">
              <Button variant="ghost" size="icon-sm" onClick={prevDay}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </Tooltip>
            <span className="px-3 text-xs font-semibold text-foreground select-none whitespace-nowrap">
              {formattedDateTitle}
            </span>
            <Tooltip title="Next Day">
              <Button variant="ghost" size="icon-sm" onClick={nextDay}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Tooltip>
          </div>

          {!isToday && (
            <Button variant="outline" size="sm" onClick={setToday} className="h-9 text-xs">
              Today
            </Button>
          )}

          <div className="w-36">
            <DatePicker
              size="sm"
              value={dateStr}
              onChange={(val) => val && setDateStr(val)}
              placeholder="Select date…"
            />
          </div>

          <Tooltip title="Refresh Oversight">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={loading || isFetching}
              className="h-9 px-2.5"
              aria-label="Refresh oversight"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", (loading || isFetching) && "animate-spin")} />
            </Button>
          </Tooltip>
        </div>
      </div>

      {/* Daily Coverage Summary Banner (30% Deep Aegean Clinical Anchor) */}
      <div data-tour="incharge-coverage" className="space-y-6">
      <div className="ward-banner rounded-[var(--radius-card)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="p-2.5 rounded-[var(--radius-input)] bg-white/12 border border-white/20 text-brand-banner-ink shrink-0">
            <Users className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-brand-banner-ink">
              Daily Shift Coverage for {formattedDateTitle}
            </h2>
            <p className="text-xs text-brand-banner-muted mt-0.5">
              {totalAssignedCount} staff member{totalAssignedCount === 1 ? '' : 's'} assigned across{' '}
              {coverageSlots.length} active shift{coverageSlots.length === 1 ? '' : 's'}. You can assign any number of staff to each shift.
            </p>
          </div>
        </div>
        <Link to="/roster" className="shrink-0">
          <Button
            size="sm"
            variant="outline"
            className="h-9 text-xs gap-1.5 shrink-0 bg-white text-[#0C4350] border-transparent hover:bg-[#E3F1F4] hover:text-[#0A4653] shadow-xs"
          >
            <Calendar className="h-3.5 w-3.5" />
            <span>Assign Staff on Roster</span>
          </Button>
        </Link>
      </div>

      {/* Coverage Shift Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {coverageSlots.length === 0 ? (
          <div className="col-span-full py-10 px-4 text-center border border-dashed rounded-2xl bg-card space-y-3">
            <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-1 opacity-50" />
            <h3 className="text-sm font-semibold text-foreground">No shift templates configured for this ward yet</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Shift templates define standard working hours (e.g. Morning, Evening, Night) so you can assign any number of staff to each shift.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
              <Button
                size="sm"
                onClick={() => seedMutation.mutate()}
                loading={seedMutation.isPending}
                className="text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Load Standard Shifts (M, E, N)</span>
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowCreateShift(true)}
                className="text-xs gap-1.5"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Create Custom Shift</span>
              </Button>
            </div>
          </div>
        ) : (
          coverageSlots.map((slot) => {
            const assignedStaff = slot.assignedStaff || [];
            return (
              <Card key={slot.shiftTypeId} className="border border-border hover:border-brand/40 transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-[var(--radius-input)] bg-brand-surface border border-brand/15 shrink-0">
                        {getShiftIcon(slot.shiftName)}
                      </div>
                      <CardTitle className="text-sm font-semibold truncate">{slot.shiftName}</CardTitle>
                    </div>
                    <Badge
                      variant="secondary"
                      className="text-[11px] font-semibold shrink-0"
                      style={{
                        backgroundColor: slot.colorBg || 'var(--shift-default-bg)',
                        color: slot.colorText || 'var(--shift-default-fg)',
                      }}
                    >
                      {slot.assignedCount} Assigned
                    </Badge>
                  </div>
                  <CardDescription className="text-xs flex items-center gap-2">
                    <span>
                      Code: <span className="font-semibold">{slot.shortCode}</span>
                    </span>
                    {slot.startTime && slot.endTime && (
                      <>
                        <span>·</span>
                        <span className="font-mono">
                          {formatTimeRange12Hr(slot.startTime, slot.endTime)}
                        </span>
                      </>
                    )}
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-2 space-y-2">
                  {assignedStaff.length === 0 ? (
                    <p className="text-[11px] text-muted-foreground italic py-1">
                      No staff assigned to this shift yet.
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-1">
                      {assignedStaff.map((entry) => {
                        const emp = entry.employee;
                        const empName =
                          emp?.name ||
                          `${emp?.firstName || ''} ${emp?.lastName || ''}`.trim() ||
                          emp?.email ||
                          'Staff Member';
                        return (
                          <span
                            key={entry.assignmentId}
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-brand-surface text-[11px] font-medium text-foreground border border-brand/15"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-success shrink-0" />
                            <span className="truncate max-w-36">{empName}</span>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
      </div>

      {/* Action Hub Cards (Clickable Links) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <Link to="/swaps" className="block group">
          <Card className="border border-border group-hover:border-brand/45 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-signal-soft border border-signal/20 text-signal-deep">
                  <Repeat className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Pending Shift Swaps</p>
                  <p className="text-lg font-semibold text-foreground tabular-nums">{pendingSwaps}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-brand font-semibold">
                <span>Review Swaps</span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/team" className="block group">
          <Card className="border border-border group-hover:border-brand/45 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-brand-soft border border-brand/20 text-brand">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Ward Join Requests</p>
                  <p className="text-lg font-semibold text-foreground tabular-nums">{pendingMembers}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-brand font-semibold">
                <span>Manage Staff</span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Pending Swap Approvals Section */}
      {pendingSwapsList.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Repeat className="h-4 w-4 text-signal-deep" />
              Pending Swap Approvals ({pendingSwapsList.length})
            </h2>
            <Link to="/swaps" className="text-xs text-brand font-semibold hover:underline inline-flex items-center gap-1">
              <span>View all swaps</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {pendingSwapsList.map((swap) => {
              const { reqName, targetName } = getSwapParticipants(swap);
              const sides = getSwapDisplaySides(swap);
              const left = getShiftSummary(sides.requesterShift);
              const right = getShiftSummary(sides.counterpartShift);
              const isReviewing =
                reviewSwapMutation.isPending && reviewSwapMutation.variables?.swapId === swap._id;

              return (
                <Card key={swap._id} className="border border-brand/30 bg-brand-surface/70">
                  <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold text-foreground">
                        {reqName} ↔ {targetName}
                      </div>
                      <div className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5">
                        {left && (
                          <span>
                            {left.dateLabel} ({left.shift?.shortCode} {left.timeRange12Hr})
                          </span>
                        )}
                        <span>↔</span>
                        {right ? (
                          <span>
                            {right.dateLabel} ({right.shift?.shortCode} {right.timeRange12Hr})
                          </span>
                        ) : (
                          <span>Cover only</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setRejectTargetSwap(swap)}
                        disabled={isReviewing}
                        className="h-8 text-xs text-destructive hover:bg-destructive/10"
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => reviewSwapMutation.mutate({ swapId: swap._id, action: 'APPROVE' })}
                        loading={isReviewing && reviewSwapMutation.variables?.action === 'APPROVE'}
                        className="h-8 text-xs"
                      >
                        Approve Swap
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Pending Join Requests Queue */}
      {pendingMembersList.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-warning" />
              Pending Ward Join Requests ({pendingMembersList.length})
            </h2>
            <Link to="/team" className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1">
              <span>View in Ward Staff</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {pendingMembersList.map((member: Membership) => {
              const u = member.user || (member as Membership & { userId?: Membership['user'] }).userId;
              const name = u ? (u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Prospective Staff') : 'Prospective Staff';
              const email = u?.email || 'No email';
              const isUpdating =
                statusMutation.isPending && statusMutation.variables?.memberId === member._id;

              return (
                <Card key={member._id} className="border border-warning/35 bg-warning-bg/50">
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="text-xs font-semibold bg-warning-bg text-warning border border-warning/25">
                          {name[0] || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <h4 className="text-xs font-semibold text-foreground">{name}</h4>
                        <p className="text-[11px] text-muted-foreground">{email}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => statusMutation.mutate({ memberId: member._id, status: 'REJECTED' })}
                        loading={isUpdating && statusMutation.variables?.status === 'REJECTED'}
                        className="h-8 text-xs text-destructive hover:bg-destructive/10"
                      >
                        <UserX className="h-3.5 w-3.5 mr-1" />
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => statusMutation.mutate({ memberId: member._id, status: 'ACTIVE' })}
                        loading={isUpdating && statusMutation.variables?.status === 'ACTIVE'}
                        className="h-8 text-xs"
                      >
                        <UserCheck className="h-3.5 w-3.5 mr-1" />
                        Approve
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
      {/* Create Shift Template Dialog */}
      <CreateShiftTypeDialog
        open={showCreateShift}
        onOpenChange={setShowCreateShift}
        teamId={currentTeam?._id}
      />

      <RejectSwapDialog
        open={Boolean(rejectTargetSwap)}
        onOpenChange={(open) => {
          if (!open) setRejectTargetSwap(null);
        }}
        loading={
          reviewSwapMutation.isPending && reviewSwapMutation.variables?.action === 'REJECT'
        }
        onConfirmReject={async (remarks) => {
          if (!rejectTargetSwap) return;
          await reviewSwapMutation.mutateAsync({
            swapId: rejectTargetSwap._id,
            action: 'REJECT',
            supervisorNote: remarks,
          });
          setRejectTargetSwap(null);
        }}
      />
    </div>
  );
}
