import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/context/auth-context";
import { useTeam } from "@/context/team-context";
import { useRosterQuery } from "@/hooks/queries/use-roster";
import { useSwapsQuery } from "@/hooks/queries/use-swaps";
import { useInChargeQuery } from "@/hooks/queries/use-incharge";
import {
  Button,
  Card,
  CardHeader,
  CardContent,
  Badge,
  toast,
} from "@/components/shared";
import {
  Calendar,
  Repeat,
  ShieldCheck,
  Users,
  ClipboardList,
  ArrowRight,
  Hospital,
  Clock,
  ShieldAlert,
  CalendarDays,
  Copy,
  Check,
} from "lucide-react";
import { WardWorkbenchHero } from "@/components/landing/ward-workbench";
import type { Assignment, ShiftType, SwapRequest } from "@/types";
import {
  extractUserAssignmentsFromRoster,
  formatTimeRange12Hr,
  isAssignmentSwappable,
} from "@/lib/roster-utils";

export const Route = createFileRoute("/")({
  component: HomeComponent,
});

function HomeComponent() {
  const { user, isAuthenticated } = useAuth();
  const { currentTeam, isSupervisor } = useTeam();
  const navigate = useNavigate();

  // Anchor to current Monday
  const formatDateYMD = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const today = new Date();
  const todayStr = formatDateYMD(today);

  const [currentMonday] = useState<Date>(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    const monday = new Date(d.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  const mondayStr = formatDateYMD(currentMonday);

  const { data: rosterData, isLoading: rosterLoading } = useRosterQuery(
    currentTeam?._id,
    mondayStr,
  );
  const { data: swaps = [] } = useSwapsQuery(currentTeam?._id);
  const { data: inChargeData } = useInChargeQuery(currentTeam?._id, todayStr);
  const pendingJoinCount = inChargeData?.pendingMembersCount || 0;

  const [copiedCode, setCopiedCode] = useState(false);
  const [activePhase, setActivePhase] = useState<0 | 1 | 2>(2);

  const handleCopyCode = () => {
    if (currentTeam?.code) {
      navigator.clipboard.writeText(currentTeam.code);
      setCopiedCode(true);
      toast.success(`Copied invite code "${currentTeam.code}" to clipboard!`);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  // If user is authenticated, render the Clinical Dashboard
  if (isAuthenticated && user) {
    const shiftTypes: ShiftType[] = rosterData?.shiftTypes || [];
    const userAssignments: Assignment[] = extractUserAssignmentsFromRoster(
      rosterData,
      user._id,
    );

    // Find next shift today or upcoming
    const sortedAssignments = [...userAssignments].sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
    const upcomingShift =
      sortedAssignments.find((a) => {
        const aDate = a.date.split("T")[0];
        return aDate >= todayStr;
      }) || sortedAssignments[0];

    const upcomingShiftType =
      upcomingShift && typeof upcomingShift.shiftTypeId === "object"
        ? (upcomingShift.shiftTypeId as ShiftType)
        : shiftTypes.find((s) => s._id === upcomingShift?.shiftTypeId);

    const openBroadcastCount = swaps.filter(
      (s: SwapRequest) => s.type === "BROADCAST" && s.status === "OPEN",
    ).length;
    const pendingReviewCount = swaps.filter(
      (s: SwapRequest) =>
        s.status === "PENDING_APPROVAL" || s.status === "ACCEPTED",
    ).length;

    // Greeting according to time of day
    const hour = today.getHours();
    const greeting =
      hour < 12
        ? "Good morning"
        : hour < 17
          ? "Good afternoon"
          : "Good evening";

    return (
      <div className="hm-container py-8 space-y-8">
        {/* Welcome Banner (30% Deep Aegean Clinical Anchor) */}
        <div
          data-tour="dashboard-banner"
          className="ward-banner rounded-[var(--radius-card)] p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-brand-banner-ink">
                {greeting}, {user.firstName || "Nurse"}
              </h1>
              {isSupervisor && (
                <Badge
                  variant="outline"
                  className="text-xs bg-white/15 text-brand-banner-ink border-white/25"
                >
                  Supervisor
                </Badge>
              )}
            </div>
            <p className="text-xs text-brand-banner-muted flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                {today.toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
              {currentTeam ? <span>• Ward: {currentTeam.name}</span> : null}
            </p>
          </div>

          {currentTeam && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-[var(--radius-input)] border border-white/20 bg-white/10 text-xs text-brand-banner-ink backdrop-blur-xs">
                <Hospital className="h-3.5 w-3.5 text-brand-banner-muted shrink-0" />
                <span className="font-semibold">
                  {currentTeam.name}
                </span>
                <span className="text-brand-banner-muted font-mono">
                  ({currentTeam.code})
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-1 hover:bg-white/15 rounded-md text-brand-banner-muted hover:text-brand-banner-ink transition-colors cursor-pointer"
                  title="Copy Ward Access Code"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4 Stat Overview Cards */}
        <div data-tour="dashboard-stats" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Next Shift */}
          <Card className="border border-border hover:border-brand/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Your Next Shift
                </span>
                <span className="p-1.5 rounded-[var(--radius-input)] bg-brand-soft text-brand">
                  <Clock className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {upcomingShift && upcomingShiftType ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="secondary"
                      className="text-xs font-semibold"
                      style={{
                        backgroundColor:
                          upcomingShiftType.colorBg || "var(--shift-default-bg)",
                        color:
                          upcomingShiftType.colorText || "var(--shift-default-fg)",
                      }}
                    >
                      {upcomingShiftType.shortCode} ({upcomingShiftType.name})
                    </Badge>
                  </div>
                  <p className="text-xs font-semibold text-foreground pt-1">
                    {new Date(upcomingShift.date).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-xs text-muted-foreground font-mono fig">
                    {upcomingShiftType.startTime} to {upcomingShiftType.endTime}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <span className="text-sm font-semibold text-foreground">
                    Rest Day (RDO)
                  </span>
                  <p className="text-xs text-muted-foreground">
                    No upcoming shifts scheduled this week.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Total Week Shifts */}
          <Card className="border border-border hover:border-brand/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Week Commitments
                </span>
                <span className="p-1.5 rounded-[var(--radius-input)] bg-brand-soft text-brand">
                  <Calendar className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                <div className="text-2xl font-semibold tracking-tight text-foreground fig">
                  {userAssignments.length}
                  <span className="text-xs font-normal text-muted-foreground ml-1.5 font-sans">
                    shifts scheduled
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  approx. {userAssignments.length * 8} clinical hours
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Shift Swaps */}
          <Card className="border border-border hover:border-brand/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Open Shift Swaps
                </span>
                <span className="p-1.5 rounded-[var(--radius-input)] bg-signal-soft text-signal-deep">
                  <Repeat className="h-3.5 w-3.5" />
                </span>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                <div className="text-2xl font-semibold tracking-tight text-foreground fig">
                  {openBroadcastCount}
                  <span className="text-xs font-normal text-muted-foreground ml-1.5 font-sans">
                    available
                  </span>
                </div>
                <Link
                  to="/swaps"
                  className="text-xs text-signal-deep hover:underline font-semibold inline-flex items-center gap-1"
                >
                  <span>Browse broadcasts</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Staffing Health / Supervisor Review */}
          <Card className="border border-border hover:border-brand/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {isSupervisor ? "Review Pending" : "Ward Roster"}
                </span>
                {isSupervisor ? (
                  <span className="p-1.5 rounded-[var(--radius-input)] bg-signal-soft text-signal-deep">
                    <ShieldAlert className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <span className="p-1.5 rounded-[var(--radius-input)] bg-success-bg text-success">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {isSupervisor ? (
                <div className="space-y-1">
                  <div className="text-2xl font-semibold tracking-tight text-foreground fig">
                    {pendingReviewCount + pendingJoinCount}
                    <span className="text-xs font-normal text-muted-foreground ml-1.5 font-sans">
                      pending action
                      {pendingReviewCount + pendingJoinCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pt-0.5">
                    {pendingJoinCount > 0 && (
                      <Link
                        to="/team"
                        className="text-xs text-warning hover:underline font-medium inline-flex items-center gap-1"
                      >
                        <span>
                          {pendingJoinCount} join request
                          {pendingJoinCount === 1 ? "" : "s"}
                        </span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                    <Link
                      to="/swaps"
                      className="text-xs text-brand hover:underline font-semibold inline-flex items-center gap-1"
                    >
                      <span>
                        {pendingReviewCount} swap review
                        {pendingReviewCount === 1 ? "" : "s"}
                      </span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-success">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Schedule Active</span>
                  </div>
                  <Link
                    to="/roster"
                    className="text-xs text-brand hover:underline font-semibold inline-flex items-center gap-1"
                  >
                    <span>View weekly roster</span>
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Quick Action Hub & Upcoming Shifts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Your Shifts this Week */}
          <div data-tour="dashboard-shifts" className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4 text-brand" />
                Your Shifts This Week
              </h2>
              <Link
                to="/roster"
                className="text-xs text-brand font-semibold hover:underline inline-flex items-center gap-1"
              >
                <span>View Full Roster</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {rosterLoading ? (
              <div className="p-8 text-center text-xs text-muted-foreground border border-border rounded-[var(--radius-card)] bg-card">
                Loading shift schedule…
              </div>
            ) : userAssignments.length === 0 ? (
              <Card className="border border-dashed border-brand/25 bg-brand-surface/40 p-6 text-center">
                <Calendar className="h-8 w-8 text-brand mx-auto mb-2 opacity-60" />
                <h3 className="text-sm font-semibold text-foreground">
                  No Shifts Scheduled This Week
                </h3>
                <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                  You are not rostered for any shifts between Monday and Sunday.
                  Check back when the supervisor publishes new schedules.
                </p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {userAssignments.map((a) => {
                  const shift =
                    typeof a.shiftTypeId === "object"
                      ? (a.shiftTypeId as ShiftType)
                      : shiftTypes.find((s) => s._id === a.shiftTypeId);

                  const aDate = new Date(a.date);
                  const isPast = a.date.split("T")[0] < todayStr;

                  return (
                    <Card
                      key={a._id}
                      className={`border border-border transition-colors ${
                        isPast
                          ? "opacity-60 bg-muted/30"
                          : "hover:border-brand/40"
                      }`}
                    >
                      <CardContent className="p-4 flex items-center justify-between gap-3">
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-foreground">
                            {aDate.toLocaleDateString("en-US", {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          {shift && (
                            <div className="flex items-center gap-1.5">
                              <Badge
                                variant="secondary"
                                className="text-xs"
                                style={{
                                  backgroundColor:
                                    shift.colorBg || "var(--shift-default-bg)",
                                  color:
                                    shift.colorText || "var(--shift-default-fg)",
                                }}
                              >
                                {shift.shortCode}
                              </Badge>
                              <span className="text-xs text-muted-foreground font-mono fig">
                                {formatTimeRange12Hr(shift.startTime, shift.endTime)}
                              </span>
                            </div>
                          )}
                        </div>

                        {isAssignmentSwappable(a, rosterData?.roster?.status) && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              void navigate({
                                to: "/swaps/propose",
                                search: { shiftId: a._id },
                              });
                            }}
                            className="h-8 text-xs gap-1"
                          >
                            <Repeat className="h-3 w-3" />
                            Swap
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Quick Action Hub */}
          <div data-tour="dashboard-actions" className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-brand" />
              Quick Actions
            </h2>

            <div className="space-y-2">
              <Link to="/roster" className="block">
                <Button variant="accent" className="w-full justify-between h-10 text-xs font-semibold">
                  <span className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Open Weekly Matrix
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>

              <Link to="/swaps/propose" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-between h-10 text-xs font-medium"
                >
                  <span className="flex items-center gap-2">
                    <Repeat className="h-4 w-4 text-brand" />
                    Request Shift Swap / Trade
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Button>
              </Link>

              <Link to="/leaves" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-between h-10 text-xs font-medium"
                >
                  <span className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-brand" />
                    Book Leave & Availability
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Button>
              </Link>

              {isSupervisor && (
                <Link to="/incharge" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-between h-10 text-xs font-medium"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-signal-deep" />
                      In-Charge Staffing Oversight
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </Link>
              )}

              <Link to="/team" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-between h-10 text-xs font-medium"
                >
                  <span className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-brand" />
                    Ward Staff Directory
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // If not authenticated, render landing page
  const swapPhases = [
    {
      step: "01",
      title: "Propose a direct trade or team notice",
      detail:
        "Pick an upcoming shift from the next 28 days on a published roster. Send a 1-to-1 trade to a colleague or open a ward-wide notice for cover.",
      status: "Open offer",
    },
    {
      step: "02",
      title: "Peer accepts with turnaround checks",
      detail:
        "Teammates review the shift window and reply directly or claim an open broadcast. Leave clashes and short rest intervals are flagged before submission.",
      status: "Pending review",
    },
    {
      step: "03",
      title: "In-charge supervisor signs off once",
      detail:
        "Supervisors inspect both shifts side by side and approve or reject with remarks. Approved trades update the ward roster atomically.",
      status: "Approved",
    },
  ];

  return (
    <div>
      {/* Stage Hero */}
      <section className="coral-desk border-b border-rule -mt-[68px] pt-[68px]">
        <div className="hm-container min-h-[calc(100dvh-68px)] flex items-center py-8 sm:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 lg:gap-12 w-full">
            <div className="lg:col-span-5 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-soft text-brand border border-brand/20 text-xs font-semibold">
                <span className="h-1.5 w-1.5 rounded-full bg-signal" />
                <span>Clinical Ward Scheduling · 7-Day Matrix</span>
              </div>

              <h1 className="text-[clamp(2.5rem,4.4vw,4.5rem)] font-semibold leading-[1.03] tracking-[-0.03em] text-ink max-w-[15ch]">
                Ward rosters built for{" "}
                <span className="text-brand">safe shift swaps.</span>
              </h1>

              <p className="lead text-ink-2 max-w-[42ch]">
                Monday-anchored seven-day schedules, three-phase shift trades,
                and daily in-charge coverage.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/login"
                  className="coral-btn coral-btn-ink inline-flex items-center justify-center whitespace-nowrap no-underline"
                >
                  Sign in to your ward
                </Link>
                <Link
                  to="/register"
                  className="coral-btn coral-btn-card border border-brand/20 inline-flex items-center justify-center whitespace-nowrap no-underline"
                >
                  Create or join a ward
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 min-w-0">
              <WardWorkbenchHero />
            </div>
          </div>
        </div>
      </section>

      {/* Pinned: Three-phase shift exchange */}
      <section
        id="workflow"
        className="bg-paper border-b border-rule py-[var(--section-gap-s)]"
      >
        <div className="hm-container space-y-12">
          <div className="max-w-2xl space-y-4">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-brand-soft text-brand text-xs font-semibold">
              Shift Exchange Docket
            </span>
            <h2 className="text-[var(--text-section)] font-semibold tracking-[-0.03em] leading-[1.06] text-ink">
              One docket from offer to sign-off
            </h2>
            <p className="lead text-ink-2">
              Every trade keeps both sides visible until the ward supervisor
              approves it.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            <div className="lg:col-span-7 lg:sticky lg:top-24">
              <div className="coral-stock rounded-[var(--radius-card)] overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 bg-brand-surface/85 border-b border-rule px-6 sm:px-8 py-5">
                  <div>
                    <p className="text-base font-semibold text-print">
                      Swap record · {swapPhases[activePhase].step} of 03
                    </p>
                    <p className="text-sm text-ink-muted">
                      Example Ward 4B · 28-day published window
                    </p>
                  </div>
                  <span
                    className={
                      activePhase === 2
                        ? "coral-stamp text-2xl"
                        : "text-xs font-semibold text-brand bg-brand-soft border border-brand/25 px-3 py-1 rounded-full"
                    }
                  >
                    {swapPhases[activePhase].status}
                  </span>
                </div>

                <div className="p-6 sm:p-8 space-y-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-1">
                      <p className="text-xs font-medium text-brand">
                        Offered shift
                      </p>
                      <p className="text-base font-semibold text-print">
                        Evening (E)
                      </p>
                      <p className="text-sm text-ink-2 fig">
                        Wed 16 Oct · 15:00 to 23:00
                      </p>
                    </div>
                    <div className="space-y-1 sm:border-l sm:border-rule sm:pl-6">
                      <p className="text-xs font-medium text-brand">
                        Returned shift
                      </p>
                      <p className="text-base font-semibold text-print">
                        Morning (M)
                      </p>
                      <p className="text-sm text-ink-2 fig">
                        Thu 17 Oct · 07:00 to 15:00
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-rule pt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-muted">
                    <span>{swapPhases[activePhase].title}</span>
                    <span className="fig text-success font-medium">
                      Turnaround check: clear
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 divide-y divide-rule border-y border-rule">
              {swapPhases.map((phase, idx) => {
                const selected = activePhase === idx;
                return (
                  <button
                    key={phase.step}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setActivePhase(idx as 0 | 1 | 2)}
                    className={
                      selected
                        ? "w-full text-left py-7 px-4 bg-brand-surface/85 border-l-2 border-l-brand transition-colors cursor-pointer flex items-start gap-5"
                        : "w-full text-left py-7 px-4 transition-colors hover:bg-brand-surface/45 border-l-2 border-l-transparent cursor-pointer flex items-start gap-5"
                    }
                  >
                    <span
                      className={
                        selected
                          ? "text-lg font-semibold text-signal-deep fig shrink-0 pt-0.5"
                          : "text-lg font-medium text-brand/70 fig shrink-0 pt-0.5"
                      }
                    >
                      {phase.step}
                    </span>
                    <div className="space-y-2">
                      <h3 className="text-[var(--text-title)] font-semibold text-ink leading-snug">
                        {phase.title}
                      </h3>
                      <p className="text-base text-ink-2 leading-relaxed">
                        {phase.detail}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Rows: Scheduling guardrails */}
      <section
        id="capabilities"
        className="bg-brand-surface/65 border-b border-rule py-[var(--section-gap)]"
      >
        <div className="hm-container space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-baseline">
            <h2 className="lg:col-span-6 text-[var(--text-section)] font-semibold tracking-[-0.03em] leading-[1.06] text-ink">
              Safeguards built into every cell
            </h2>
            <p className="lg:col-span-6 lead text-ink-2">
              Rest intervals, approved absences, and audit history stay enforced
              at edit time before any draft is published.
            </p>
          </div>

          <div className="divide-y divide-rule border-y border-rule bg-card/85 rounded-[var(--radius-card)] px-6 sm:px-8 shadow-[var(--shadow-card)]">
            {[
              {
                num: "01",
                title: "Rest-hour turnaround warnings",
                body: "Checks back-to-back assignments across adjacent dates so short recovery gaps such as Night into Morning surface before supervisors publish.",
              },
              {
                num: "02",
                title: "Approved-leave cell locks",
                body: "Annual, sick, and parental absences approved in the leave queue block matching roster cells automatically across the week.",
              },
              {
                num: "03",
                title: "Past and same-day immutability",
                body: "Completed shifts remain read-only for clinical audit continuity while advance edits and swaps operate strictly on upcoming days.",
              },
              {
                num: "04",
                title: "Print-ready and CSV extracts",
                body: "Exports any Monday-anchored ward schedule cleanly to tabular CSV or landscape print format without re-entering hours.",
              },
            ].map((item) => (
              <div
                key={item.num}
                className="py-7 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-8 items-baseline"
              >
                <div className="lg:col-span-5 flex items-baseline gap-4">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-brand-soft text-brand border border-brand/20 fig">
                    {item.num}
                  </span>
                  <h3 className="text-[var(--text-title)] font-semibold text-ink">
                    {item.title}
                  </h3>
                </div>
                <p className="lg:col-span-7 text-base text-ink-2 leading-relaxed">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Schedule Table & Close */}
      <section
        id="coverage"
        className="bg-paper py-[var(--section-gap-s)]"
      >
        <div className="hm-container space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-baseline">
            <h2 className="lg:col-span-6 text-[var(--text-section)] font-semibold tracking-[-0.03em] leading-[1.06] text-ink">
              Three standard shifts, one shared ledger
            </h2>
            <p className="lg:col-span-6 lead text-ink-2">
              Load standard Morning, Evening, and Night shifts or define custom
              ward rotations.
            </p>
          </div>

          <div className="coral-stock rounded-[var(--radius-card)] overflow-hidden overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-rule bg-brand-surface/85 text-xs font-semibold text-brand">
                  <th className="py-3.5 px-6">Shift template</th>
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Window</th>
                  <th className="py-3.5 px-6">Safeguard check</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule text-sm text-print">
                <tr>
                  <td className="py-4 px-6 font-semibold">Morning</td>
                  <td className="py-4 px-4 fig">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--shift-default-bg)] text-[var(--shift-default-fg)]">
                      M
                    </span>
                  </td>
                  <td className="py-4 px-4 fig">07:00 to 15:00</td>
                  <td className="py-4 px-6 text-ink-2">
                    Flags consecutive night-to-morning turnaround
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-semibold">Evening</td>
                  <td className="py-4 px-4 fig">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--shift-alt-bg)] text-[var(--shift-alt-fg)]">
                      E
                    </span>
                  </td>
                  <td className="py-4 px-4 fig">15:00 to 23:00</td>
                  <td className="py-4 px-6 text-ink-2">
                    Verifies approved leave and rest intervals
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-semibold">Night</td>
                  <td className="py-4 px-4 fig">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-[var(--shift-night-bg)] text-[var(--shift-night-fg)]">
                      N
                    </span>
                  </td>
                  <td className="py-4 px-4 fig">23:00 to 07:00</td>
                  <td className="py-4 px-6 text-ink-2">
                    Tracks in-charge headcount before publication
                  </td>
                </tr>
                <tr>
                  <td className="py-4 px-6 font-semibold">Custom ward shift</td>
                  <td className="py-4 px-4 fig">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold bg-brand-soft text-brand">
                      Custom
                    </span>
                  </td>
                  <td className="py-4 px-4 fig">Ward hours</td>
                  <td className="py-4 px-6 text-ink-2">
                    Supports variable-length clinical blocks
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="ward-banner rounded-[var(--radius-card)] p-6 sm:p-10 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-brand-banner-muted">
                Ready for clinical handover
              </p>
              <p className="text-xl sm:text-2xl font-semibold text-brand-banner-ink tracking-tight max-w-xl">
                Open your ward’s weekly schedule or start a new team in minutes.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/login"
                className="coral-btn coral-btn-ink inline-flex items-center justify-center whitespace-nowrap no-underline"
              >
                Sign in to your ward
              </Link>
              <Link
                to="/register"
                className="coral-btn bg-white text-[#0C4350] hover:bg-[#E3F1F4] inline-flex items-center justify-center whitespace-nowrap no-underline shadow-sm"
              >
                Create or join a ward
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
