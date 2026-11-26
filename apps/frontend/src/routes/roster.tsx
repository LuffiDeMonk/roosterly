import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useAuth } from "@/context/auth-context";
import { useTeam } from "@/context/team-context";
import {
  useRosterQuery,
  usePublishRosterMutation,
} from "@/hooks/queries/use-roster";
import {
  Button,
  Badge,
  Card,
  Alert,
  AlertTitle,
  AlertDescription,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Modal,
  Tooltip,
  Spinner,
} from "@/components/shared";
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Send,
  RefreshCw,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Download,
  Printer,
  FileSpreadsheet,
  Plus,
  Sparkles,
  Lock,
  CalendarOff,
} from "lucide-react";
import { ShiftAssignmentDialog } from "@/components/roster/shift-assignment-dialog";
import { CreateSwapDialog } from "@/components/swaps/create-swap-dialog";
import { CreateShiftTypeDialog } from "@/components/roster/create-shift-type-dialog";
import { useSeedDefaultShiftTypesMutation } from "@/hooks/queries/use-shift-types";
import { requireAuth } from "@/lib/auth-guard";
import { cn } from "@/lib/utils";
import type { ShiftType, Assignment, ShiftConflict } from "@/types";

export const Route = createFileRoute("/roster")({
  beforeLoad: ({ location }) => {
    requireAuth(location.href);
  },
  component: RosterPage,
});

interface MemberRow {
  userId: string;
  name: string;
  role: string;
  assignments: Record<string, Assignment>; // date -> assignment
  leaves: Record<
    string,
    { _id: string; leaveType: string; reason?: string; startDate: string; endDate: string }
  >; // date -> leave
}

export function RosterPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { currentTeam, isSupervisor, isLoading: teamLoading } = useTeam();

  const [assignmentModal, setAssignmentModal] = useState<{
    open: boolean;
    employeeId: string;
    employeeName: string;
    date: string;
    currentAssignment?: Assignment;
    leave?: { _id: string; leaveType: string; reason?: string; startDate: string; endDate: string } | null;
  }>({
    open: false,
    employeeId: "",
    employeeName: "",
    date: "",
    leave: null,
  });

  const [swapModal, setSwapModal] = useState<{
    open: boolean;
    assignmentId?: string;
  }>({
    open: false,
  });

  // Anchor to current Monday
  const [currentMonday, setCurrentMonday] = useState<Date>(() => {
    const d = new Date();
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Monday
    const monday = new Date(d.setDate(diff));
    monday.setHours(0, 0, 0, 0);
    return monday;
  });

  const formatDateYMD = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  };

  const todayStr = formatDateYMD(new Date());
  const dateStr = formatDateYMD(currentMonday);

  // TanStack Query for weekly roster data
  const {
    data,
    isLoading: loading,
    isFetching,
    refetch,
  } = useRosterQuery(currentTeam?._id, dateStr);

  const publishMutation = usePublishRosterMutation(currentTeam?._id);

  // Compute 7 days of the week starting from currentMonday
  const weekDates = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(currentMonday);
    d.setDate(d.getDate() + i);
    return d;
  });

  const rosterId = data?.roster?._id || null;
  const rosterStatus = data?.roster?.status || "DRAFT";
  const shiftTypes: ShiftType[] = data?.shiftTypes || [];
  const fetchedMembers = data?.members || [];
  const fetchedAssignments: Assignment[] = data?.assignments || [];
  const conflicts: ShiftConflict[] = data?.conflicts || [];
  const errorConflicts = conflicts.filter((c) => c.severity === "ERROR");
  const warningConflicts = conflicts.filter((c) => c.severity === "WARNING");
  const [showOverrideDialog, setShowOverrideDialog] = useState(false);
  const [showCreateShift, setShowCreateShift] = useState(false);
  const seedMutation = useSeedDefaultShiftTypesMutation(currentTeam?._id);
  const [showConflictsList, setShowConflictsList] = useState(true);

  // Build grid rows
  const matrixData = data?.matrix;
  const rawLeaves = data?.leaves || [];

  const members: MemberRow[] = matrixData
    ? matrixData.map((row: any) => {
        const uId = row.member.userId?._id || row.member.userId;
        const memberAssignments: Record<string, Assignment> = {};
        const memberLeaves: Record<
          string,
          { _id: string; leaveType: string; reason?: string; startDate: string; endDate: string }
        > = {};

        row.days.forEach((day: any) => {
          if (day.assignment) {
            memberAssignments[day.date] = day.assignment;
          }
          if (day.leave) {
            memberLeaves[day.date] = day.leave;
          }
        });

        // Also cross-reference top-level leaves array if available
        rawLeaves.forEach((l: any) => {
          const lEmpId = typeof l.employeeId === "object" ? l.employeeId?._id : l.employeeId;
          if (String(lEmpId) === String(uId) && l.status === "APPROVED") {
            const startStr = (typeof l.startDate === "string" ? l.startDate : l.startDate.toISOString()).split("T")[0];
            const endStr = (typeof l.endDate === "string" ? l.endDate : l.endDate.toISOString()).split("T")[0];
            weekDates.forEach((d) => {
              const dStr = formatDateYMD(d);
              if (dStr >= startStr && dStr <= endStr) {
                memberLeaves[dStr] = {
                  _id: l._id,
                  leaveType: l.leaveType,
                  reason: l.reason,
                  startDate: startStr,
                  endDate: endStr,
                };
              }
            });
          }
        });

        return {
          userId: uId,
          name: row.member.name || "Nurse",
          role: row.member.teamRole || "MEMBER",
          assignments: memberAssignments,
          leaves: memberLeaves,
        };
      })
    : fetchedMembers.map((m: any) => {
        const userObj = m.user || m.userId;
        const uId = userObj?._id || m.userId;
        const name = userObj
          ? `${userObj.firstName || ""} ${userObj.lastName || ""}`.trim()
          : "Staff Member";

        const memberAssignments: Record<string, Assignment> = {};
        const memberLeaves: Record<
          string,
          { _id: string; leaveType: string; reason?: string; startDate: string; endDate: string }
        > = {};

        fetchedAssignments.forEach((a) => {
          const aEmpId =
            typeof a.employeeId === "object"
              ? (a.employeeId as any)._id
              : a.employeeId;
          if (aEmpId === uId) {
            const aDate =
              typeof a.date === "string" ? a.date.split("T")[0] : "";
            memberAssignments[aDate] = a;
          }
        });

        rawLeaves.forEach((l: any) => {
          const lEmpId = typeof l.employeeId === "object" ? l.employeeId?._id : l.employeeId;
          if (String(lEmpId) === String(uId) && l.status === "APPROVED") {
            const startStr = (typeof l.startDate === "string" ? l.startDate : l.startDate.toISOString()).split("T")[0];
            const endStr = (typeof l.endDate === "string" ? l.endDate : l.endDate.toISOString()).split("T")[0];
            weekDates.forEach((d) => {
              const dStr = formatDateYMD(d);
              if (dStr >= startStr && dStr <= endStr) {
                memberLeaves[dStr] = {
                  _id: l._id,
                  leaveType: l.leaveType,
                  reason: l.reason,
                  startDate: startStr,
                  endDate: endStr,
                };
              }
            });
          }
        });

        return {
          userId: uId,
          name: name || "Nurse",
          role: m.role,
          assignments: memberAssignments,
          leaves: memberLeaves,
        };
      });

  const prevWeek = () => {
    setCurrentMonday((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 7);
      return d;
    });
  };

  const nextWeek = () => {
    setCurrentMonday((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 7);
      return d;
    });
  };

  const currentWeekLabel = `${weekDates[0].toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${weekDates[6].toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;

  const handlePublish = () => {
    if (!rosterId) return;
    if (errorConflicts.length > 0) {
      setShowOverrideDialog(true);
    } else {
      publishMutation.mutate(rosterId);
    }
  };

  const handleConfirmOverride = () => {
    if (rosterId) {
      publishMutation.mutate({ rosterId, overrideConflicts: true });
      setShowOverrideDialog(false);
    }
  };

  const handleDownloadCsv = () => {
    if (!currentTeam) return;
    const url = rosterId
      ? `/api/rosters/${rosterId}/export?format=csv`
      : `/api/rosters/export?teamId=${currentTeam._id}&date=${dateStr}&format=csv`;
    window.open(url, "_blank");
  };

  const handlePrint = () => {
    window.print();
  };

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="container mx-auto max-w-4xl py-24 px-4 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-muted-foreground animate-pulse">Loading ward schedule...</p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="container mx-auto max-w-4xl py-12 px-4 text-center">
        <div className="p-8 border border-dashed rounded-2xl bg-card">
          <CalendarIcon className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-base font-semibold">No Ward Selected</h2>
          <p className="text-xs text-muted-foreground mt-1">
            Please join or select a clinical ward from the top menu to view the
            weekly roster.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Print-only Ward Roster Header */}
      <div className="hidden print:block mb-4 border-b border-black pb-3">
        <h1 className="text-xl font-bold tracking-tight text-black">
          {currentTeam.name} – Weekly Ward Roster
        </h1>
        <p className="text-xs text-black/80 mt-1">
          Schedule Period: {currentWeekLabel} • Status: {rosterStatus} • Ward
          Access Code: {currentTeam.code}
        </p>
      </div>

      {/* Top Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {currentTeam.name}
            </h1>
            <Badge
              variant={rosterStatus === "PUBLISHED" ? "default" : "secondary"}
              className="text-[10px] uppercase font-semibold"
            >
              {rosterStatus}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground mt-0.5">
            Weekly 7-Day Shift Matrix • Monday to Sunday
          </p>
        </div>

        {/* Date Navigator & Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center border border-border rounded-xl bg-card shadow-xs">
            <Tooltip title="Previous Week">
              <Button variant="ghost" size="icon-sm" onClick={prevWeek}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
            </Tooltip>
            <span className="px-3 text-xs font-medium text-foreground select-none whitespace-nowrap">
              {currentWeekLabel}
            </span>
            <Tooltip title="Next Week">
              <Button variant="ghost" size="icon-sm" onClick={nextWeek}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </Tooltip>
          </div>

          <Tooltip title="Refresh Roster">
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              disabled={loading || isFetching}
              className="h-9 px-2.5"
              aria-label="Refresh roster"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", (loading || isFetching) && "animate-spin")} />
            </Button>
          </Tooltip>

          {/* Export Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className="h-9 text-xs gap-1.5 shadow-xs"
              >
                <Download className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Export</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-44 shadow-lg rounded-xl"
            >
              <DropdownMenuItem
                onClick={handleDownloadCsv}
                className="text-xs gap-2 py-2"
              >
                <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                <span>Download CSV</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handlePrint}
                className="text-xs gap-2 py-2"
              >
                <Printer className="h-4 w-4 text-sky-600" />
                <span>Print Schedule</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {isSupervisor && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowCreateShift(true)}
              className="h-9 text-xs gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Shift Template</span>
            </Button>
          )}

          {isSupervisor && (
            <Button
              size="sm"
              onClick={handlePublish}
              loading={publishMutation.isPending}
              disabled={rosterStatus === "PUBLISHED" || !rosterId}
              className="h-9 text-xs gap-1.5"
            >
              <Send className="h-3.5 w-3.5" />
              {rosterStatus === "PUBLISHED" ? "Published" : "Publish Roster"}
            </Button>
          )}
        </div>
      </div>

      {/* Shift Conflict & Rest Rule Summary Banner */}
      {conflicts.length > 0 && (
        <Alert
          variant={errorConflicts.length > 0 ? "destructive" : "warning"}
          className="border shadow-xs print:hidden"
        >
          {errorConflicts.length > 0 ? (
            <ShieldAlert className="h-5 w-5 mt-0.5 text-red-600 dark:text-red-400 shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 mt-0.5 text-amber-600 dark:text-amber-400 shrink-0" />
          )}
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <AlertTitle className="text-sm font-semibold flex items-center gap-2">
                {errorConflicts.length > 0
                  ? `${errorConflicts.length} Blocking Conflict${errorConflicts.length > 1 ? "s" : ""} Detected`
                  : `${warningConflicts.length} Rest / Shift Warning${warningConflicts.length > 1 ? "s" : ""}`}
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase font-mono"
                >
                  {conflicts.length} Rules Flagged
                </Badge>
              </AlertTitle>
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => setShowConflictsList((prev) => !prev)}
              >
                {showConflictsList ? "Hide Details" : "Show Details"}
              </Button>
            </div>
            <AlertDescription className="text-xs">
              {errorConflicts.length > 0
                ? "These shift assignments violate mandatory scheduling rules (double-booking or scheduled on approved leave). They must be resolved or explicitly overridden prior to publication."
                : "Turnaround rest-hour or consecutive shift thresholds are exceeded. Review workload distribution."}
            </AlertDescription>

            {showConflictsList && (
              <div className="mt-3 pt-3 border-t border-border/40 space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {conflicts.map((c, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-2 text-xs rounded-md bg-background/60 p-2 border border-border/40"
                  >
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase shrink-0 ${
                        c.severity === "ERROR"
                          ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                      }`}
                    >
                      {c.type.replace(/_/g, " ")}
                    </span>
                    <div className="flex-1 text-[11px]">
                      <span className="font-semibold text-foreground">
                        {c.employeeName || "Staff Member"}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        ({c.date.split("T")[0]}):
                      </span>{" "}
                      <span>{c.message}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Alert>
      )}

      {/* Roster Matrix Table */}
      <Card className="overflow-hidden border border-border/80 shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-muted-foreground font-medium">
                <th className="py-3 px-4 w-48 sticky left-0 bg-muted/90 backdrop-blur-xs z-10 font-semibold text-foreground">
                  Staff Member
                </th>
                {weekDates.map((date, idx) => {
                  const dateFormatted = formatDateYMD(date);
                  const isToday = dateFormatted === todayStr;
                  const isPast = dateFormatted < todayStr;
                  const headerNode = (
                    <div className="flex flex-col items-center justify-center">
                      <div className="text-[11px] uppercase tracking-wide">
                        {date.toLocaleDateString("en-US", {
                          weekday: "short",
                        })}
                      </div>
                      <div
                        className={`text-sm font-semibold ${
                          isToday
                            ? "text-primary"
                            : isPast
                              ? "text-muted-foreground/60"
                              : "text-foreground"
                        }`}
                      >
                        {date.getDate()}
                      </div>
                    </div>
                  );

                  return (
                    <th
                      key={idx}
                      className={`py-3 px-3 min-w-27.5 text-center border-l border-border/60 ${
                        isToday
                          ? "bg-primary/5 text-primary font-bold"
                          : isPast
                            ? "bg-muted/15 text-muted-foreground/60"
                            : ""
                      }`}
                    >
                      {isPast ? (
                        <Tooltip title={`Past date (${dateFormatted}) — historical view`}>
                          {headerNode}
                        </Tooltip>
                      ) : isToday ? (
                        <Tooltip title={`Today (${dateFormatted}) — shifts can only be added for future dates`}>
                          {headerNode}
                        </Tooltip>
                      ) : (
                        headerNode
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {members.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-muted-foreground"
                  >
                    No active members in this ward yet. Share the code{" "}
                    <span className="font-mono font-bold text-foreground">
                      {currentTeam.code}
                    </span>{" "}
                    with staff to populate the schedule.
                  </td>
                </tr>
              ) : (
                members.map((member) => (
                  <tr
                    key={member.userId}
                    className="border-b border-border/60 hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-3 px-4 sticky left-0 bg-background/95 backdrop-blur-xs z-10 border-r border-border/40 font-medium text-foreground">
                      <div className="truncate max-w-42.5">
                        {member.name}
                      </div>
                      <div className="text-[10px] text-muted-foreground uppercase tracking-wider">
                        {member.role}
                      </div>
                    </td>

                    {weekDates.map((date, idx) => {
                      const dateKey = formatDateYMD(date);
                      const isPast = dateKey < todayStr;
                      const isToday = dateKey === todayStr;
                      const isFuture = dateKey > todayStr;
                      const assignment = member.assignments[dateKey];
                      const memberLeave = member.leaves?.[dateKey];
                      const isOnLeave = Boolean(memberLeave);
                      const shift =
                        assignment && typeof assignment.shiftTypeId === "object"
                          ? (assignment.shiftTypeId as ShiftType)
                          : shiftTypes.find(
                              (s) => s._id === assignment?.shiftTypeId,
                            );

                      const cellConflicts = conflicts.filter(
                        (c) =>
                          (c.employeeId === member.userId ||
                            c.employeeName === member.name) &&
                          c.date.split("T")[0] === dateKey,
                      );
                      const hasCellError = cellConflicts.some(
                        (c) => c.severity === "ERROR",
                      );
                      const hasCellWarning = cellConflicts.some(
                        (c) => c.severity === "WARNING",
                      );

                      const isSelf = member.userId === user?._id;
                      const canSchedule = isSupervisor && isFuture;
                      const canInteract = !isOnLeave && (canSchedule || (!isPast && isSelf && Boolean(shift)));

                      return (
                        <td
                          key={idx}
                          className={`py-2.5 px-2 text-center border-l border-border/40 align-middle ${
                            isOnLeave
                              ? "bg-amber-500/5"
                              : isPast
                              ? "bg-muted/10"
                              : ""
                          }`}
                        >
                          {isOnLeave ? (
                            <Tooltip
                              placement="top"
                              title={
                                <div className="space-y-1.5 p-0.5 text-left max-w-xs">
                                  <div className="flex items-center gap-1.5 font-semibold text-xs text-amber-300">
                                    <CalendarOff className="h-3.5 w-3.5 shrink-0" />
                                    <span>Staff is in leave</span>
                                  </div>
                                  <div className="text-[11px] text-zinc-300">
                                    {member.name} is on approved {memberLeave?.leaveType?.toLowerCase()} leave
                                  </div>
                                  {memberLeave?.reason && (
                                    <div className="text-[10px] text-zinc-400 italic">
                                      "{memberLeave.reason}"
                                    </div>
                                  )}
                                  {memberLeave?.startDate && memberLeave?.endDate && (
                                    <div className="text-[10px] text-zinc-400 border-t border-zinc-700/60 pt-1 font-mono">
                                      {new Date(memberLeave.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} – {new Date(memberLeave.endDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                    </div>
                                  )}
                                  <div className="text-[10px] text-amber-400/90 font-medium pt-0.5 border-t border-zinc-700/40">
                                    Shift assignment disabled
                                  </div>
                                </div>
                              }
                            >
                              <div
                                className="flex flex-col items-center justify-center w-full max-w-22.5 mx-auto h-8 rounded-lg border border-dashed border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-400 select-none cursor-not-allowed opacity-90 transition-opacity hover:opacity-100"
                                aria-disabled="true"
                              >
                                <div className="flex items-center gap-1 text-[10px] font-bold tracking-tight">
                                  <CalendarOff className="h-3 w-3 shrink-0" />
                                  <span>On Leave</span>
                                </div>
                                <span className="text-[8px] opacity-80 capitalize truncate max-w-18 font-medium">
                                  {memberLeave?.leaveType?.toLowerCase()}
                                </span>
                              </div>
                            </Tooltip>
                          ) : shift ? (
                            <Tooltip
                              placement="top"
                              title={
                                <div className="space-y-1.5 p-0.5 text-left max-w-xs">
                                  <div className="flex items-center gap-1.5 font-semibold text-xs text-white">
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                                      style={{
                                        backgroundColor:
                                          shift.colorBg || "#E0F2FE",
                                        color: shift.colorText || "#0369A1",
                                      }}
                                    >
                                      {shift.shortCode}
                                    </span>
                                    <span>{shift.name}</span>
                                  </div>

                                  <div className="text-[11px] text-zinc-300 font-mono flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    <span>
                                      {shift.startTime} – {shift.endTime}
                                    </span>
                                  </div>

                                  {isPast ? (
                                    <div className="flex items-center gap-1 text-[10px] text-amber-300 font-medium pt-0.5">
                                      <Lock className="h-3 w-3" />
                                      <span>Locked (Past date)</span>
                                    </div>
                                  ) : isToday && isSupervisor ? (
                                    <div className="flex items-center gap-1 text-[10px] text-amber-300 font-medium pt-0.5">
                                      <Lock className="h-3 w-3" />
                                      <span>Locked (Future dates only)</span>
                                    </div>
                                  ) : null}

                                  {cellConflicts.length > 0 && (
                                    <div className="pt-1 border-t border-zinc-700 space-y-1">
                                      {cellConflicts.map((c, i) => (
                                        <div
                                          key={i}
                                          className="flex items-start gap-1 text-[10px] text-red-300"
                                        >
                                          <span className="font-bold">⚠️</span>
                                          <span>{c.message}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {canInteract && (
                                    <div className="text-[10px] text-zinc-400 pt-0.5 border-t border-zinc-800">
                                      {canSchedule ? "Click to edit or trade shift" : "Click to view or trade shift"}
                                    </div>
                                  )}
                                </div>
                              }
                            >
                              <button
                                type="button"
                                disabled={!canInteract}
                                onClick={() => {
                                  if (canInteract) {
                                    setAssignmentModal({
                                      open: true,
                                      employeeId: member.userId,
                                      employeeName: member.name,
                                      date: dateKey,
                                      currentAssignment: assignment,
                                      leave: memberLeave || null,
                                    });
                                  }
                                }}
                                className={`relative inline-flex flex-col items-center justify-center w-full max-w-22.5 text-left transition-transform ${
                                  canInteract
                                    ? "cursor-pointer hover:scale-105 active:scale-95"
                                    : "cursor-default"
                                }`}
                              >
                                <div
                                  className={`inline-flex flex-col items-center justify-center rounded-lg px-2 py-1 shadow-2xs text-[11px] font-semibold w-full ${
                                    hasCellError
                                      ? "ring-2 ring-red-500 ring-offset-1"
                                      : hasCellWarning
                                        ? "ring-1 ring-amber-500"
                                        : ""
                                  } ${isPast ? "opacity-60 grayscale-[25%]" : ""}`}
                                  style={{
                                    backgroundColor: shift.colorBg || "#E0F2FE",
                                    color: shift.colorText || "#0369A1",
                                  }}
                                >
                                  <span>{shift.shortCode}</span>
                                  <span className="text-[9px] opacity-80 font-normal">
                                    {shift.startTime}
                                  </span>
                                </div>
                                {hasCellError ? (
                                  <span className="absolute -top-1.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-600 text-[9px] font-bold text-white shadow-xs">
                                    !
                                  </span>
                                ) : hasCellWarning ? (
                                  <span className="absolute -top-1.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] font-bold text-white shadow-xs">
                                    ▲
                                  </span>
                                ) : null}
                              </button>
                            </Tooltip>
                          ) : isPast ? (
                            <Tooltip
                              title={`Past date (${dateKey}) — shifts cannot be assigned retrospectively`}
                            >
                              <div className="flex items-center justify-center w-full h-8 select-none text-muted-foreground/30 font-mono">
                                <span className="text-[11px]">—</span>
                              </div>
                            </Tooltip>
                          ) : isToday && isSupervisor ? (
                            <Tooltip
                              title={`Today (${dateKey}) — shifts can only be assigned for future dates`}
                            >
                              <div className="flex items-center justify-center w-full h-8 select-none text-muted-foreground/40 font-mono cursor-not-allowed">
                                <span className="text-[11px]">—</span>
                              </div>
                            </Tooltip>
                          ) : canSchedule ? (
                            <Tooltip
                              title={`Assign shift for ${member.name} on ${dateKey}`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setAssignmentModal({
                                    open: true,
                                    employeeId: member.userId,
                                    employeeName: member.name,
                                    date: dateKey,
                                    currentAssignment: undefined,
                                    leave: memberLeave || null,
                                  })
                                }
                                className="group/empty flex items-center justify-center w-full h-8 rounded-lg border border-transparent hover:border-dashed hover:border-primary/40 hover:bg-primary/5 transition-all cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5 text-muted-foreground/30 group-hover/empty:text-primary transition-colors" />
                              </button>
                            </Tooltip>
                          ) : (
                            <span className="text-[11px] text-muted-foreground/40 font-mono">
                              —
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Shift Types Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-muted-foreground border-t border-border/60">
        <div className="flex items-center gap-2 flex-wrap">
          <Clock className="h-3.5 w-3.5" />
          <span className="font-medium text-foreground">Shift Templates:</span>
          {shiftTypes.length > 0 ? (
            shiftTypes.map((st) => (
              <div
                key={st._id}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px]"
                style={{
                  backgroundColor: st.colorBg || "#F1F5F9",
                  color: st.colorText || "#0F172A",
                }}
              >
                <span className="font-bold">{st.shortCode}</span>
                <span>{st.name}</span>
                <span className="opacity-75">
                  ({st.startTime}–{st.endTime})
                </span>
              </div>
            ))
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <span>No shift templates defined for this ward.</span>
              {isSupervisor && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => seedMutation.mutate()}
                  loading={seedMutation.isPending}
                  className="h-6 text-[11px] px-2 gap-1 text-emerald-600 border-emerald-500/30"
                >
                  <Sparkles className="h-3 w-3" />
                  Load Standard Shifts (M, E, N)
                </Button>
              )}
            </div>
          )}

          {isSupervisor && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowCreateShift(true)}
              className="h-6 text-[11px] px-2 gap-1 text-primary hover:bg-primary/10"
            >
              <Plus className="h-3 w-3" />
              Add Template
            </Button>
          )}
        </div>

        <div className="text-[11px]">
          Ward Code:{" "}
          <Tooltip title="Share this code with staff to let them join this ward">
            <span className="font-mono font-bold text-foreground cursor-help underline decoration-dotted underline-offset-2">
              {currentTeam.code}
            </span>
          </Tooltip>
        </div>
      </div>

      {/* Supervisor Conflict Override Modal */}
      <Modal
        open={showOverrideDialog}
        onCancel={() => setShowOverrideDialog(false)}
        title={
          <div className="flex items-center gap-2 text-destructive">
            <ShieldAlert className="h-5 w-5" />
            <span>Schedule Conflicts Detected</span>
          </div>
        }
        description={
          <span>
            This draft roster has{" "}
            <strong>
              {errorConflicts.length} blocking conflict
              {errorConflicts.length > 1 ? "s" : ""}
            </strong>{" "}
            that violate mandatory scheduling rules.
          </span>
        }
        width={520}
        footer={
          <div className="flex w-full items-center justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => setShowOverrideDialog(false)}
            >
              Cancel & Review
            </Button>
            <Button
              variant="destructive"
              onClick={handleConfirmOverride}
              loading={publishMutation.isPending}
            >
              Override & Publish Roster
            </Button>
          </div>
        }
      >
        <div className="py-2 space-y-2 max-h-60 overflow-y-auto">
          {errorConflicts.map((c, i) => (
            <div
              key={i}
              className="p-2.5 rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900/50 text-xs"
            >
              <div className="font-semibold text-red-800 dark:text-red-300">
                {c.employeeName || "Staff Member"} • {c.date.split("T")[0]} (
                {c.type.replace(/_/g, " ")})
              </div>
              <div className="text-red-700 dark:text-red-400 mt-0.5">
                {c.message}
              </div>
            </div>
          ))}
        </div>
      </Modal>

      {/* Shift Assignment & Quick Action Dialog */}
      <ShiftAssignmentDialog
        open={assignmentModal.open}
        onOpenChange={(open) =>
          setAssignmentModal((prev) => ({ ...prev, open }))
        }
        teamId={currentTeam._id}
        rosterId={rosterId || undefined}
        employeeId={assignmentModal.employeeId}
        employeeName={assignmentModal.employeeName}
        date={assignmentModal.date}
        currentAssignment={assignmentModal.currentAssignment}
        leave={assignmentModal.leave}
        shiftTypes={shiftTypes}
        isSupervisor={isSupervisor}
        isSelf={assignmentModal.employeeId === user?._id}
        onRequestSwap={(assignmentId) =>
          setSwapModal({ open: true, assignmentId })
        }
      />

      {/* Create Shift Swap Dialog */}
      <CreateSwapDialog
        open={swapModal.open}
        onOpenChange={(open) => setSwapModal((prev) => ({ ...prev, open }))}
        initialAssignmentId={swapModal.assignmentId}
      />

      {/* Create Shift Template Dialog */}
      <CreateShiftTypeDialog
        open={showCreateShift}
        onOpenChange={setShowCreateShift}
        teamId={currentTeam._id}
      />
    </div>
  );
}
