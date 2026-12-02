import { createFileRoute, useNavigate } from "@tanstack/react-router";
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
  Lock,
  CalendarOff,
} from "lucide-react";
import { ShiftAssignmentDialog } from "@/components/roster/shift-assignment-dialog";
import { CreateShiftTypeDialog } from "@/components/roster/create-shift-type-dialog";
import { useSeedDefaultShiftTypesMutation } from "@/hooks/queries/use-shift-types";
import { ProtectedRoute } from "@/components/auth/protected-route";
import { requireAuth } from "@/lib/auth-guard";
import { formatTime12Hr, formatTimeRange12Hr } from "@/lib/roster-utils";
import { cn } from "@/lib/utils";
import type { ShiftType, Assignment, ShiftConflict } from "@/types";

export const Route = createFileRoute("/roster")({
  beforeLoad: ({ location }) => {
    requireAuth(location.href);
  },
  component: ProtectedRosterRoute,
});

function ProtectedRosterRoute() {
  return (
    <ProtectedRoute loadingMessage="Loading ward schedule…">
      <RosterPage />
    </ProtectedRoute>
  );
}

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
  const navigate = useNavigate();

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
    // Allow dropdown menu portal to finish closing before capturing print layout
    window.setTimeout(() => {
      window.print();
    }, 100);
  };

  if (authLoading || (teamLoading && !currentTeam)) {
    return (
      <div className="hm-container py-24 text-center flex flex-col items-center justify-center space-y-3">
        <Spinner size="lg" className="text-primary" />
        <p className="text-xs text-ink-muted">Loading ward schedule…</p>
      </div>
    );
  }

  if (!currentTeam) {
    return (
      <div className="hm-container py-12 text-center">
        <div className="p-8 border border-dashed rounded-[var(--radius-card)] bg-card">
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
    <div className="hm-container py-6 space-y-5 print:max-w-none print:w-full print:px-0 print:py-0 print:space-y-2">
      {/* Print-only Ward Roster Header */}
      <div className="hidden print:flex print:items-baseline print:justify-between border-b border-rule-2 pb-1.5">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-black leading-tight">
            {currentTeam.name}: Weekly Ward Roster
          </h1>
          <div className="text-[11px] text-black leading-tight mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span>Schedule Period: {currentWeekLabel}</span>
            <span>Status: {rosterStatus}</span>
            <span>Ward Code: {currentTeam.code}</span>
          </div>
        </div>
        <span className="text-[11px] text-black tabular-nums">
          Monday to Sunday
        </span>
      </div>

      {/* Top Header & Controls */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-foreground">
              {currentTeam.name}
            </h1>
            <Badge
              variant={rosterStatus === "PUBLISHED" ? "success" : "accent"}
              className="text-[11px] font-semibold"
            >
              {rosterStatus === "PUBLISHED" ? "Published" : "Draft"}
            </Badge>
          </div>
          <p className="text-xs text-ink-muted mt-0.5">
            Weekly 7-Day Shift Matrix · Monday to Sunday
          </p>
        </div>

        {/* Date Navigator & Actions */}
        <div data-tour="roster-controls" className="flex items-center gap-2 flex-wrap">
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
                <FileSpreadsheet className="h-4 w-4 text-success" />
                <span>Download CSV</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={handlePrint}
                className="text-xs gap-2 py-2"
              >
                <Printer className="h-4 w-4 text-info" />
                <span>Print Schedule</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {isSupervisor && (
            <Button
              size="sm"
              variant={rosterStatus === "PUBLISHED" ? "tinted" : "accent"}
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
          className="border print:hidden"
        >
          {errorConflicts.length > 0 ? (
            <ShieldAlert className="h-5 w-5 mt-0.5 text-error shrink-0" />
          ) : (
            <AlertTriangle className="h-5 w-5 mt-0.5 text-warning shrink-0" />
          )}
          <div className="flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <AlertTitle className="text-sm font-semibold flex items-center gap-2">
                {errorConflicts.length > 0
                  ? `${errorConflicts.length} Blocking Conflict${errorConflicts.length > 1 ? "s" : ""} Detected`
                  : `${warningConflicts.length} Rest / Shift Warning${warningConflicts.length > 1 ? "s" : ""}`}
                <Badge
                  variant="outline"
                  className="text-[11px] tabular-nums"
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
                      className={`text-[11px] font-semibold px-1.5 py-0.5 rounded shrink-0 ${
                        c.severity === "ERROR"
                          ? "bg-error-bg text-error"
                          : "bg-warning-bg text-warning"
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
      <Card
        data-tour="roster-matrix"
        className="overflow-hidden border border-rule p-0 gap-0 print:overflow-visible print:border-black/25 print:shadow-none print:rounded-lg print:p-0 print:gap-0 print:bg-white print:text-black"
      >
        <div className="overflow-x-auto print:overflow-visible">
          <table className="w-full text-left text-xs border-collapse print:table-fixed print:text-[10px]">
            <thead>
              <tr className="border-b border-brand/20 bg-brand-surface text-brand font-medium print:bg-black/5 print:text-black print:border-black/25">
                <th className="py-3 px-4 w-48 sticky left-0 bg-brand-surface z-10 font-semibold text-foreground print:static print:w-40 print:py-1 print:px-2 print:bg-white print:text-black">
                  Staff Member
                </th>
                {weekDates.map((date, idx) => {
                  const dateFormatted = formatDateYMD(date);
                  const isToday = dateFormatted === todayStr;
                  const isPast = dateFormatted < todayStr;
                  const headerNode = (
                    <div className="flex flex-col items-center justify-center">
                      <div className="text-[11px] flex items-center gap-1 print:text-[11px] print:text-black">
                        <span>
                          {date.toLocaleDateString("en-US", {
                            weekday: "short",
                          })}
                        </span>
                        {isToday && (
                          <span className="h-1.5 w-1.5 rounded-full bg-signal print:hidden" />
                        )}
                      </div>
                      <div
                        className={`text-sm font-semibold print:text-xs print:text-black ${
                          isToday
                            ? "text-brand"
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
                      className={`py-3 px-3 min-w-27.5 text-center border-l border-rule print:min-w-0 print:py-1 print:px-1 print:border-black/25 print:bg-black/5 print:text-black ${
                        isToday
                          ? "bg-brand-soft text-brand font-semibold border-t-2 border-t-signal print:border-t-0"
                          : isPast
                            ? "bg-paper-2/70 text-muted-foreground/60"
                            : ""
                      }`}
                    >
                      {isPast ? (
                        <Tooltip title={`Past date (${dateFormatted}): historical view`}>
                          {headerNode}
                        </Tooltip>
                      ) : isToday ? (
                        <Tooltip title={`Today (${dateFormatted}): shifts can only be added for future dates`}>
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
                    <span className="font-mono font-semibold text-foreground">
                      {currentTeam.code}
                    </span>{" "}
                    with staff to populate the schedule.
                  </td>
                </tr>
              ) : (
                members.map((member) => (
                  <tr
                    key={member.userId}
                    className="group border-b border-rule hover:bg-brand-surface/40 transition-colors print:break-inside-avoid print:border-black/25"
                  >
                    <td className="py-3 px-4 sticky left-0 bg-card group-hover:bg-brand-surface/40 z-10 border-r border-rule font-medium text-foreground transition-colors print:static print:py-1 print:px-2 print:bg-white print:text-black print:border-black/25">
                      <div className="truncate max-w-42.5 print:max-w-none print:whitespace-normal print:break-words print:text-[11px] print:leading-tight">
                        {member.name}
                      </div>
                      <div
                        className={cn(
                          "text-[11px] capitalize print:text-[11px] print:leading-tight print:text-black",
                          member.role === "SUPERVISOR" || member.role === "ADMIN"
                            ? "text-brand font-medium"
                            : "text-ink-muted",
                        )}
                      >
                        {member.role.toLowerCase()}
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

                      const isSelf = String(member.userId) === String(user?._id);
                      const canSchedule = isSupervisor && isFuture;
                      const canInteract = !isOnLeave && (canSchedule || (!isPast && isSelf && Boolean(shift)));

                      return (
                        <td
                          key={idx}
                          className={`py-2.5 px-2 text-center border-l border-rule align-middle print:py-0.5 print:px-1 print:border-black/25 print:bg-white ${
                            isOnLeave
                              ? "bg-warning-bg/45"
                              : isPast
                              ? "bg-paper-2/60"
                              : isToday
                              ? "bg-brand-surface/45"
                              : ""
                          }`}
                        >
                          {isOnLeave ? (
                            <Tooltip
                              placement="top"
                              title={
                                <div className="space-y-1.5 p-0.5 text-left max-w-xs text-board-type">
                                  <div className="flex items-center gap-1.5 font-semibold text-xs text-board-type">
                                    <CalendarOff className="h-3.5 w-3.5 shrink-0" />
                                    <span>Staff is on leave</span>
                                  </div>
                                  <div className="text-xs text-board-type/85">
                                    {member.name} is on approved {memberLeave?.leaveType?.toLowerCase()} leave
                                  </div>
                                  {memberLeave?.reason && (
                                    <div className="text-[11px] text-board-type/75 italic">
                                      "{memberLeave.reason}"
                                    </div>
                                  )}
                                  {memberLeave?.startDate && memberLeave?.endDate && (
                                    <div className="text-[11px] text-board-type/80 border-t border-board-type/20 pt-1 tabular-nums">
                                      {new Date(memberLeave.startDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })} to {new Date(memberLeave.endDate).toLocaleDateString("en-US", { month: "short", day: "numeric" })}
                                    </div>
                                  )}
                                  <div className="text-[11px] font-medium pt-0.5 border-t border-board-type/20 text-board-type/90">
                                    Shift assignment disabled
                                  </div>
                                </div>
                              }
                            >
                              <div
                                className="flex flex-col items-center justify-center w-full max-w-22.5 print:max-w-none mx-auto h-8 print:h-auto print:py-0.5 rounded-[var(--radius-input)] border border-dashed border-warning/45 bg-warning-bg text-warning print:border-black/40 print:bg-white print:text-black select-none cursor-not-allowed opacity-90 print:opacity-100 transition-opacity hover:opacity-100"
                                aria-disabled="true"
                              >
                                <div className="flex items-center gap-1 text-[11px] font-semibold tracking-tight">
                                  <CalendarOff className="h-3 w-3 shrink-0" />
                                  <span>On Leave</span>
                                </div>
                                <span className="text-[11px] opacity-85 capitalize truncate max-w-18 print:max-w-none font-medium">
                                  {memberLeave?.leaveType?.toLowerCase()}
                                </span>
                              </div>
                            </Tooltip>
                          ) : shift ? (
                            <Tooltip
                              placement="top"
                              title={
                                <div className="space-y-1.5 p-0.5 text-left max-w-xs text-board-type">
                                  <div className="flex items-center gap-1.5 font-semibold text-xs text-board-type">
                                    <span
                                      className="px-1.5 py-0.5 rounded text-[11px] font-semibold"
                                      style={{
                                        backgroundColor:
                                          shift.colorBg || "var(--shift-default-bg)",
                                        color: shift.colorText || "var(--shift-default-fg)",
                                      }}
                                    >
                                      {shift.shortCode}
                                    </span>
                                    <span>{shift.name}</span>
                                  </div>

                                  <div className="text-xs text-board-type/85 tabular-nums flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    <span>
                                      {formatTimeRange12Hr(shift.startTime, shift.endTime, " to ")}
                                    </span>
                                  </div>

                                  {isPast ? (
                                    <div className="flex items-center gap-1 text-[11px] font-medium pt-0.5 text-board-type/90">
                                      <Lock className="h-3 w-3" />
                                      <span>Locked (Past date)</span>
                                    </div>
                                  ) : isToday && isSupervisor ? (
                                    <div className="flex items-center gap-1 text-[11px] font-medium pt-0.5 text-board-type/90">
                                      <Lock className="h-3 w-3" />
                                      <span>Locked (Future dates only)</span>
                                    </div>
                                  ) : null}

                                  {cellConflicts.length > 0 && (
                                    <div className="pt-1 border-t border-board-type/20 space-y-1">
                                      {cellConflicts.map((c, i) => (
                                        <div
                                          key={i}
                                          className="flex items-start gap-1 text-[11px] rounded px-1.5 py-0.5 bg-error-bg text-error"
                                        >
                                          <AlertTriangle className="h-3 w-3 shrink-0 mt-0.5" />
                                          <span>{c.message}</span>
                                        </div>
                                      ))}
                                    </div>
                                  )}

                                  {canInteract && (
                                    <div className="text-[11px] text-board-type/75 pt-0.5 border-t border-board-type/20">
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
                                className={`relative inline-flex flex-col items-center justify-center w-full max-w-22.5 print:max-w-none text-left transition-opacity ${
                                  canInteract
                                    ? "cursor-pointer hover:opacity-90 active:opacity-80"
                                    : "cursor-default"
                                }`}
                              >
                                  <div
                                  className={`inline-flex flex-col items-center justify-center rounded-[var(--radius-input)] px-2 py-1 text-[11px] font-semibold w-full print:px-1 print:py-0.5 print:text-[11px] print:leading-tight print:opacity-100 print:grayscale-0 ${
                                    hasCellError
                                      ? "ring-2 ring-error ring-offset-1"
                                      : hasCellWarning
                                        ? "ring-1 ring-warning"
                                        : ""
                                  } ${isPast ? "opacity-60 grayscale-[25%]" : ""}`}
                                  style={{
                                    backgroundColor: shift.colorBg || "var(--shift-default-bg)",
                                    color: shift.colorText || "var(--shift-default-fg)",
                                  }}
                                >
                                  <span>{shift.shortCode}</span>
                                  <span className="text-[11px] opacity-85 font-normal whitespace-nowrap">
                                    {formatTime12Hr(shift.startTime)}
                                  </span>
                                </div>
                                {hasCellError ? (
                                  <span className="absolute -top-1.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-error-bg text-[11px] font-semibold text-error border border-error/50">
                                    !
                                  </span>
                                ) : hasCellWarning ? (
                                  <span className="absolute -top-1.5 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-warning-bg text-[11px] font-semibold text-warning border border-warning/50">
                                    ▲
                                  </span>
                                ) : null}
                              </button>
                            </Tooltip>
                          ) : isPast ? (
                            <Tooltip
                              title={`Past date (${dateKey}): shifts cannot be assigned retrospectively`}
                            >
                              <div className="flex items-center justify-center w-full h-8 select-none text-muted-foreground/45 font-mono">
                                <span className="text-[11px]">-</span>
                              </div>
                            </Tooltip>
                          ) : isToday && isSupervisor ? (
                            <Tooltip
                              title={`Today (${dateKey}): shifts can only be assigned for future dates`}
                            >
                              <div className="flex items-center justify-center w-full h-8 select-none text-muted-foreground/50 font-mono cursor-not-allowed">
                                <span className="text-[11px]">-</span>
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
                                className="group/empty flex items-center justify-center w-full h-8 rounded-[var(--radius-input)] border border-transparent hover:border-dashed hover:border-brand/50 hover:bg-brand-soft/60 transition-colors cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5 text-muted-foreground/30 group-hover/empty:text-brand transition-colors" />
                              </button>
                            </Tooltip>
                          ) : (
                            <span className="text-[11px] text-muted-foreground/45 font-mono">
                              -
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
      <div
        data-tour="roster-legend"
        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs text-muted-foreground rounded-[var(--radius-card)] border border-brand/15 bg-brand-surface/70 print:hidden"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Clock className="h-3.5 w-3.5 text-brand" />
          <span className="font-semibold text-foreground">Shift Templates:</span>
          {shiftTypes.length > 0 ? (
            shiftTypes.map((st) => (
              <div
                key={st._id}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px]"
                style={{
                  backgroundColor: st.colorBg || "var(--shift-alt-bg)",
                  color: st.colorText || "var(--shift-alt-fg)",
                }}
              >
                <span className="font-semibold">{st.shortCode}</span>
                <span>{st.name}</span>
                <span className="opacity-75">
                  ({formatTimeRange12Hr(st.startTime, st.endTime)})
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
                  className="h-6 text-[11px] px-2 gap-1"
                >
                  <Plus className="h-3 w-3" />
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
            <span className="font-mono font-semibold text-foreground cursor-help underline decoration-dotted underline-offset-2">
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
              className="p-2.5 rounded-lg border border-error/30 bg-error-bg text-xs"
            >
              <div className="font-semibold text-error">
                {c.employeeName || "Staff Member"} · {c.date.split("T")[0]} (
                {c.type.replace(/_/g, " ")})
              </div>
              <div className="text-foreground mt-0.5">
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
        rosterStatus={rosterStatus}
        isSupervisor={isSupervisor}
        isSelf={String(assignmentModal.employeeId) === String(user?._id)}
        onRequestSwap={(assignmentId) =>
          void navigate({ to: "/swaps/propose", search: { shiftId: assignmentId } })
        }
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
