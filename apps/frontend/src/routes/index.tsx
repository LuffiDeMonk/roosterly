import { createFileRoute, Link } from "@tanstack/react-router";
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
  CardTitle,
  CardDescription,
  CardContent,
  Badge,
  toast,
} from "@/components/shared";
import { CreateSwapDialog } from "@/components/swaps/create-swap-dialog";
import {
  Calendar,
  Repeat,
  ShieldCheck,
  Users,
  Sparkles,
  ArrowRight,
  Hospital,
  Clock,
  ShieldAlert,
  CalendarDays,
  Copy,
  Check,
} from "lucide-react";
import type { Assignment, ShiftType, SwapRequest } from "@/types";

export const Route = createFileRoute("/")({
  component: HomeComponent,
});

function HomeComponent() {
  const { user, isAuthenticated } = useAuth();
  const { currentTeam, isSupervisor } = useTeam();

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
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [selectedSwapAssignmentId, setSelectedSwapAssignmentId] = useState<
    string | undefined
  >(undefined);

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
    const assignments: Assignment[] = rosterData?.assignments || [];
    const shiftTypes: ShiftType[] = rosterData?.shiftTypes || [];

    // Filter user's assignments for this week
    const userAssignments = assignments.filter((a) => {
      const empId =
        typeof a.employeeId === "object" ? a.employeeId?._id : a.employeeId;
      return empId === user._id;
    });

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
      <div className="container mx-auto max-w-5xl py-8 px-4 sm:px-6 space-y-8">
        {/* Welcome Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-border/50 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                {greeting}, {user.firstName || "Nurse"} 👋
              </h1>
              {isSupervisor && (
                <Badge
                  variant="outline"
                  className="text-[10px] bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-500/30"
                >
                  Supervisor
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {today.toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
              {currentTeam ? ` • Ward: ${currentTeam.name}` : ""}
            </p>
          </div>

          {currentTeam && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border/70 bg-card text-xs shadow-2xs">
                <Hospital className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="font-semibold text-foreground">
                  {currentTeam.name}
                </span>
                <span className="text-muted-foreground font-mono">
                  ({currentTeam.code})
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="p-1 hover:text-foreground text-muted-foreground transition-colors cursor-pointer"
                  title="Copy Ward Access Code"
                >
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4 Stat Overview Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Next Shift */}
          <Card className="border border-border/80 shadow-xs hover:border-primary/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Your Next Shift
                </span>
                <div className="p-1.5 rounded-lg bg-blue-500/10 text-blue-600">
                  <Clock className="h-3.5 w-3.5" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {upcomingShift && upcomingShiftType ? (
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge
                      variant="secondary"
                      className="text-xs font-bold"
                      style={{
                        backgroundColor: upcomingShiftType.colorBg || "#E0F2FE",
                        color: upcomingShiftType.colorText || "#0369A1",
                      }}
                    >
                      {upcomingShiftType.shortCode} • {upcomingShiftType.name}
                    </Badge>
                  </div>
                  <p className="text-xs font-semibold text-foreground pt-1">
                    {new Date(upcomingShift.date).toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </p>
                  <p className="text-[11px] text-muted-foreground font-mono">
                    {upcomingShiftType.startTime} – {upcomingShiftType.endTime}
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  <span className="text-sm font-semibold text-foreground">
                    Rest Day (RDO)
                  </span>
                  <p className="text-[11px] text-muted-foreground">
                    No upcoming shifts scheduled this week.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Total Week Shifts */}
          <Card className="border border-border/80 shadow-xs hover:border-primary/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Week Commitments
                </span>
                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600">
                  <Calendar className="h-3.5 w-3.5" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                <div className="text-2xl font-bold tracking-tight text-foreground">
                  {userAssignments.length}
                  <span className="text-xs font-normal text-muted-foreground ml-1.5">
                    shifts scheduled
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  approx. {userAssignments.length * 8} clinical hours
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Card 3: Shift Swaps */}
          <Card className="border border-border/80 shadow-xs hover:border-primary/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  Open Shift Swaps
                </span>
                <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-600">
                  <Repeat className="h-3.5 w-3.5" />
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-1">
                <div className="text-2xl font-bold tracking-tight text-foreground">
                  {openBroadcastCount}
                  <span className="text-xs font-normal text-muted-foreground ml-1.5">
                    available
                  </span>
                </div>
                <Link
                  to="/swaps"
                  className="text-[11px] text-primary hover:underline font-medium inline-flex items-center gap-1"
                >
                  <span>Browse broadcasts</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Staffing Health / Supervisor Review */}
          <Card className="border border-border/80 shadow-xs hover:border-primary/40 transition-colors">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {isSupervisor ? "Review Pending" : "Ward Roster"}
                </span>
                <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-600">
                  {isSupervisor ? (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isSupervisor ? (
                <div className="space-y-1">
                  <div className="text-2xl font-bold tracking-tight text-foreground">
                    {pendingReviewCount + pendingJoinCount}
                    <span className="text-xs font-normal text-muted-foreground ml-1.5">
                      pending action
                      {pendingReviewCount + pendingJoinCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1 pt-0.5">
                    {pendingJoinCount > 0 && (
                      <Link
                        to="/team"
                        className="text-[11px] text-amber-600 dark:text-amber-400 hover:underline font-medium inline-flex items-center gap-1"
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
                      className="text-[11px] text-primary hover:underline font-medium inline-flex items-center gap-1"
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
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck className="h-4 w-4" />
                    <span>Schedule Active</span>
                  </div>
                  <Link
                    to="/roster"
                    className="text-[11px] text-primary hover:underline font-medium inline-flex items-center gap-1"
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
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
                <Calendar className="h-4 w-4 text-primary" />
                Your Shifts This Week
              </h2>
              <Link
                to="/roster"
                className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1"
              >
                <span>View Full Roster</span>
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {rosterLoading ? (
              <div className="p-8 text-center text-xs text-muted-foreground border rounded-xl">
                Loading shift schedule...
              </div>
            ) : userAssignments.length === 0 ? (
              <Card className="border border-dashed p-6 text-center">
                <Calendar className="h-8 w-8 text-muted-foreground mx-auto mb-2 opacity-50" />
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
                      className={`border border-border/80 shadow-2xs transition-all ${
                        isPast
                          ? "opacity-60 bg-muted/20"
                          : "hover:border-primary/40"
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
                                className="text-[10px]"
                                style={{
                                  backgroundColor: shift.colorBg || "#E0F2FE",
                                  color: shift.colorText || "#0369A1",
                                }}
                              >
                                {shift.shortCode}
                              </Badge>
                              <span className="text-[11px] text-muted-foreground font-mono">
                                {shift.startTime}–{shift.endTime}
                              </span>
                            </div>
                          )}
                        </div>

                        {!isPast && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedSwapAssignmentId(a._id);
                              setSwapModalOpen(true);
                            }}
                            className="h-7 text-[11px] gap-1 border-primary/20 hover:bg-primary/5"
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
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Quick Actions
            </h2>

            <div className="space-y-2">
              <Link to="/roster" className="block">
                <Button className="w-full justify-between h-10 text-xs shadow-xs font-semibold">
                  <span className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    Open Weekly Matrix
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>

              <Button
                variant="outline"
                onClick={() => {
                  setSelectedSwapAssignmentId(undefined);
                  setSwapModalOpen(true);
                }}
                className="w-full justify-between h-10 text-xs font-medium border-border/80"
              >
                <span className="flex items-center gap-2">
                  <Repeat className="h-4 w-4 text-purple-600" />
                  Request Shift Swap / Trade
                </span>
                <ArrowRight className="h-4 w-4 text-muted-foreground" />
              </Button>

              <Link to="/leaves" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-between h-10 text-xs font-medium border-border/80"
                >
                  <span className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-amber-600" />
                    Book Leave & Availability
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Button>
              </Link>

              {isSupervisor && (
                <Link to="/incharge" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-between h-10 text-xs font-medium border-border/80"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-red-600" />
                      In-Charge Staffing Oversight
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  </Button>
                </Link>
              )}

              <Link to="/team" className="block">
                <Button
                  variant="outline"
                  className="w-full justify-between h-10 text-xs font-medium border-border/80"
                >
                  <span className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-600" />
                    Ward Staff Directory
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Create Swap Modal */}
        <CreateSwapDialog
          open={swapModalOpen}
          onOpenChange={setSwapModalOpen}
          initialAssignmentId={selectedSwapAssignmentId}
        />
      </div>
    );
  }

  // If not authenticated, render landing page
  return (
    <div className="container mx-auto max-w-5xl py-12 px-4 sm:px-6 space-y-12">
      {/* Hero Header */}
      <div className="text-center space-y-4 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-primary/20 bg-primary/5 text-primary text-xs font-semibold shadow-2xs">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Clinical Workforce Scheduling & Shift OS</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-foreground leading-tight">
          Calm, Patient-Safe Rostering for Clinical Teams
        </h1>

        <p className="text-sm sm:text-base text-muted-foreground max-w-2xl mx-auto leading-relaxed">
          Monday-anchored 7-day shift matrix, 3-phase atomic swaps, and
          flexible shift coverage oversight designed specifically for
          ward supervisors and bedside clinicians.
        </p>

        {/* Primary Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-4">
          <Link to="/login">
            <Button
              size="lg"
              className="gap-2 h-11 px-6 text-sm font-semibold shadow-sm"
            >
              Sign In to Your Ward
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/register">
            <Button
              size="lg"
              variant="outline"
              className="h-11 px-6 text-sm font-semibold"
            >
              Create New Ward / Join
            </Button>
          </Link>
        </div>
      </div>

      {/* Realistic Interactive Shift Preview Mockup */}
      <div className="rounded-2xl border border-border/80 bg-card/60 backdrop-blur-xs p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border/40 pb-3">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full bg-emerald-500" />
            <span className="text-xs font-bold text-foreground">
              ICU Ward 4B – Live Schedule View
            </span>
          </div>
          <Badge
            variant="secondary"
            className="text-[10px] uppercase font-mono"
          >
            PUBLISHED • Oct 14–20
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-border/40 text-muted-foreground font-semibold">
                <th className="py-2 px-3">Nurse</th>
                <th className="py-2 px-2 text-center">Mon 14</th>
                <th className="py-2 px-2 text-center">Tue 15</th>
                <th className="py-2 px-2 text-center">Wed 16</th>
                <th className="py-2 px-2 text-center">Thu 17</th>
                <th className="py-2 px-2 text-center">Fri 18</th>
                <th className="py-2 px-2 text-center">Sat 19</th>
                <th className="py-2 px-2 text-center">Sun 20</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/30">
              <tr>
                <td className="py-2.5 px-3 font-semibold text-foreground">
                  Sarah Connor, RN
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                    M (07–15)
                  </span>
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                    M (07–15)
                  </span>
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    E (15–23)
                  </span>
                </td>
                <td className="py-2 px-2 text-center text-muted-foreground font-mono">
                  —
                </td>
                <td className="py-2 px-2 text-center text-muted-foreground font-mono">
                  —
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                    N (23–07)
                  </span>
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
                    N (23–07)
                  </span>
                </td>
              </tr>
              <tr>
                <td className="py-2.5 px-3 font-semibold text-foreground">
                  James Wilson, RN
                </td>
                <td className="py-2 px-2 text-center text-muted-foreground font-mono">
                  —
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    E (15–23)
                  </span>
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200">
                    E (15–23)
                  </span>
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                    M (07–15)
                  </span>
                </td>
                <td className="py-2 px-2 text-center">
                  <span className="px-2 py-1 rounded-md text-[10px] font-bold bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200">
                    M (07–15)
                  </span>
                </td>
                <td className="py-2 px-2 text-center text-muted-foreground font-mono">
                  —
                </td>
                <td className="py-2 px-2 text-center text-muted-foreground font-mono">
                  —
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Feature Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border border-border/70 shadow-2xs hover:border-primary/40 transition-colors">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600">
                <Calendar className="h-4 w-4" />
              </div>
              <CardTitle className="text-sm font-semibold">
                7-Day Weekly Matrix
              </CardTitle>
            </div>
            <CardDescription className="text-xs pt-1">
              Monday-anchored rosters with draft and published states, employee
              shift assignments, and instant week navigation.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border border-border/70 shadow-2xs hover:border-primary/40 transition-colors">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600">
                <Repeat className="h-4 w-4" />
              </div>
              <CardTitle className="text-sm font-semibold">
                3-Phase Atomic Shift Swaps
              </CardTitle>
            </div>
            <CardDescription className="text-xs pt-1">
              Direct trades and open broadcast claims executed with
              transactional Mongoose integrity upon supervisor approval.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border border-border/70 shadow-2xs hover:border-primary/40 transition-colors">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600">
                <ShieldAlert className="h-4 w-4" />
              </div>
              <CardTitle className="text-sm font-semibold">
                In-Charge Staffing Oversight
              </CardTitle>
            </div>
            <CardDescription className="text-xs pt-1">
              Shift-by-shift daily staff assignment visibility across Morning,
              Evening, Night, and custom ward shifts.
            </CardDescription>
          </CardHeader>
        </Card>

        <Card className="border border-border/70 shadow-2xs hover:border-primary/40 transition-colors">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-purple-500/10 text-purple-600">
                <Users className="h-4 w-4" />
              </div>
              <CardTitle className="text-sm font-semibold">
                Multi-Tenant Ward Teams
              </CardTitle>
            </div>
            <CardDescription className="text-xs pt-1">
              Unambiguous 6-character invite codes, supervisor member approvals,
              and strict departmental boundary enforcement.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    </div>
  );
}
