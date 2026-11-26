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
  AlertTriangle,
  CheckCircle2,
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

export function InChargePage() {
  const { isLoading: authLoading } = useAuth();
  const { currentTeam, isLoading: teamLoading } = useTeam();

  const [dateStr, setDateStr] = useState<string>(() => new Date().toISOString().split('T')[0]);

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
  const pendingSwaps = data?.pendingSwapsCount || 0;
  const pendingMembers = data?.pendingMembersCount || 0;
  const pendingMembersList = data?.pendingMembers || [];

  const shiftDate = new Date(dateStr + 'T00:00:00');
  const isToday = dateStr === new Date().toISOString().split('T')[0];

  const prevDay = () => {
    const d = new Date(shiftDate);
    d.setDate(d.getDate() - 1);
    setDateStr(d.toISOString().split('T')[0]);
  };

  const nextDay = () => {
    const d = new Date(shiftDate);
    d.setDate(d.getDate() + 1);
    setDateStr(d.toISOString().split('T')[0]);
  };

  const setToday = () => {
    setDateStr(new Date().toISOString().split('T')[0]);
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
            Please select a clinical ward from the top menu to view staffing ratios.
          </p>
        </div>
      </div>
    );
  }

  const hasUnderstaffing = coverageSlots.some((s) => s.isUnderstaffed);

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
            In-Charge Unit Oversight & Staffing Ratios
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Real-time coverage vs required minimum nurse-to-patient staffing targets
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

      {/* Safety Alert Banner */}
      {hasUnderstaffing ? (
        <div className="p-4 rounded-2xl border border-red-500/30 bg-red-50/50 dark:bg-red-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <h3 className="text-xs font-semibold text-destructive">
                Understaffing Warning for {formattedDateTitle}
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                One or more shifts do not meet minimum patient safety staffing thresholds. Action required.
              </p>
            </div>
          </div>
          <Link to="/roster">
            <Button size="sm" variant="destructive" className="h-8 text-xs gap-1.5 shrink-0 shadow-xs">
              <Calendar className="h-3.5 w-3.5" />
              <span>Assign Staff on Roster</span>
            </Button>
          </Link>
        </div>
      ) : (
        <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-50/50 dark:bg-emerald-950/20 flex items-center gap-3 shadow-2xs">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <div>
            <h3 className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              Optimal Safe Staffing Coverage Confirmed
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              All scheduled shifts meet or exceed ward patient safety guidelines for {formattedDateTitle}.
            </p>
          </div>
        </div>
      )}

      {/* Coverage Shift Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {coverageSlots.length === 0 ? (
          <div className="col-span-full py-10 px-4 text-center border border-dashed rounded-2xl bg-card space-y-3">
            <Clock className="h-8 w-8 text-muted-foreground mx-auto mb-1 opacity-50" />
            <h3 className="text-sm font-semibold text-foreground">No shift templates configured for this ward yet</h3>
            <p className="text-xs text-muted-foreground max-w-md mx-auto">
              Shift templates define standard working hours (e.g. Morning, Evening, Night) to monitor safe staffing coverage ratios.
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
            const percentage = Math.min(Math.round((slot.assignedCount / (slot.targetCount || 1)) * 100), 100);
            return (
              <Card key={slot.shiftTypeId} className="border border-border/80 shadow-2xs hover:border-primary/40 transition-colors">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-muted/60">
                        {getShiftIcon(slot.shiftName)}
                      </div>
                      <CardTitle className="text-sm font-semibold">{slot.shiftName}</CardTitle>
                    </div>
                    <Badge
                      variant={slot.isUnderstaffed ? 'destructive' : 'secondary'}
                      className="text-[10px] font-bold"
                    >
                      {slot.assignedCount} / {slot.targetCount} Required
                    </Badge>
                  </div>
                  <CardDescription className="text-xs">
                    Code: <span className="font-bold">{slot.shortCode}</span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="pt-2 space-y-2">
                  {/* Progress bar */}
                  <div className="w-full bg-muted rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 rounded-full ${
                        slot.isUnderstaffed ? 'bg-destructive' : 'bg-emerald-600'
                      }`}
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground">
                    <span>Target Fulfillment: {percentage}%</span>
                    <span className={slot.isUnderstaffed ? 'text-destructive font-semibold' : 'text-emerald-600 font-medium'}>
                      {slot.isUnderstaffed ? `Short by ${slot.targetCount - slot.assignedCount} staff` : 'Fully Staffed'}
                    </span>
                  </div>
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
