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
  Sparkles,
} from 'lucide-react';
import { CreateShiftTypeDialog } from '@/components/roster/create-shift-type-dialog';
import { useSeedDefaultShiftTypesMutation } from '@/hooks/queries/use-shift-types';
import { requireSupervisor } from '@/lib/auth-guard';
import { cn } from '@/lib/utils';
import type { CoverageSlot, Membership } from '@/types';

export const Route = createFileRoute('/incharge')({
  beforeLoad: ({ location }) => {
    requireSupervisor(location.href);
  },
  component: InChargePage,
});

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
  const [showCreateShift, setShowCreateShift] = useState(false);

  const coverageSlots: CoverageSlot[] = data?.coverage || [];
  const totalAssignedCount =
    data?.totalAssignedCount ??
    coverageSlots.reduce((sum, slot) => sum + (slot.assignedCount || 0), 0);
  const pendingSwaps = data?.pendingSwapsCount || 0;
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
      <div className="container mx-auto max-w-4xl py-24 px-4 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-muted-foreground animate-pulse">Loading ward staffing...</p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="container mx-auto max-w-4xl py-12 px-4 text-center">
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
    if (lower.includes('morning') || lower.includes('day')) return <Sun className="h-4 w-4 text-amber-500" />;
    if (lower.includes('evening')) return <Sunset className="h-4 w-4 text-orange-500" />;
    return <Moon className="h-4 w-4 text-indigo-500" />;
  };

  const formattedDateTitle = shiftDate.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  return (
    <div className="container mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            In-Charge Unit Oversight
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time daily shift coverage and ward staffing overview
          </p>
        </div>

        {/* Date Navigator */}
        <div className="flex items-center gap-2 flex-wrap">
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
              placeholder="Select date..."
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

      {/* Daily Coverage Summary Banner */}
      <div className="p-4 rounded-2xl border border-border/80 bg-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-xl bg-primary/10 text-primary shrink-0">
            <Users className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-foreground">
              Daily Shift Coverage for {formattedDateTitle}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {totalAssignedCount} staff member{totalAssignedCount === 1 ? '' : 's'} assigned across{' '}
              {coverageSlots.length} active shift{coverageSlots.length === 1 ? '' : 's'}. You can assign any number of staff to each shift.
            </p>
          </div>
        </div>
        <Link to="/roster">
          <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5 shrink-0 shadow-xs">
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
                className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <Sparkles className="h-3.5 w-3.5" />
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
              <Card key={slot.shiftTypeId} className="border border-border/80 shadow-2xs hover:border-primary/40 transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-muted/60 shrink-0">
                        {getShiftIcon(slot.shiftName)}
                      </div>
                      <CardTitle className="text-sm font-semibold truncate">{slot.shiftName}</CardTitle>
                    </div>
                    <Badge
                      variant="secondary"
                      className="text-[10px] font-bold shrink-0"
                      style={{
                        backgroundColor: slot.colorBg || '#E0F2FE',
                        color: slot.colorText || '#0369A1',
                      }}
                    >
                      {slot.assignedCount} Assigned
                    </Badge>
                  </div>
                  <CardDescription className="text-xs flex items-center gap-2">
                    <span>
                      Code: <span className="font-bold">{slot.shortCode}</span>
                    </span>
                    {slot.startTime && slot.endTime && (
                      <>
                        <span>•</span>
                        <span className="font-mono">
                          {slot.startTime}–{slot.endTime}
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
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-muted/70 text-[11px] font-medium text-foreground border border-border/50"
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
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

      {/* Action Hub Cards (Clickable Links) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
        <Link to="/swaps" className="block group">
          <Card className="border border-border/80 shadow-2xs group-hover:border-primary/50 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-purple-500/10 text-purple-600">
                  <Repeat className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Pending Shift Swaps</p>
                  <h3 className="text-lg font-bold text-foreground">{pendingSwaps}</h3>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
                <span>Review Swaps</span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link to="/team" className="block group">
          <Card className="border border-border/80 shadow-2xs group-hover:border-primary/50 transition-colors">
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-600">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground font-medium">Ward Join Requests</p>
                  <h3 className="text-lg font-bold text-foreground">{pendingMembers}</h3>
                </div>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-primary font-medium">
                <span>Manage Staff</span>
                <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Pending Join Requests Queue */}
      {pendingMembersList.length > 0 && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Users className="h-4 w-4 text-amber-500" />
              Pending Ward Join Requests ({pendingMembersList.length})
            </h2>
            <Link to="/team" className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1">
              <span>View in Ward Staff</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="space-y-2">
            {pendingMembersList.map((member: Membership) => {
              const u = member.user || (member as any).userId;
              const name = u ? (u.name || `${u.firstName || ''} ${u.lastName || ''}`.trim() || 'Prospective Staff') : 'Prospective Staff';
              const email = u?.email || 'No email';
              const isUpdating =
                statusMutation.isPending && statusMutation.variables?.memberId === member._id;

              return (
                <Card key={member._id} className="border border-amber-500/30 bg-amber-50/10 dark:bg-amber-950/10">
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarFallback className="text-xs font-semibold bg-amber-500/10 text-amber-700">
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
                        className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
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
    </div>
  );
}
