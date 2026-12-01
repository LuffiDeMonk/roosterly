import type { Assignment, RosterStatus } from '@/types';
import type { RosterWeekData } from '@/hooks/queries/use-roster/types';

export const SWAP_SHIFT_LOOKAHEAD_DAYS = 28;

export interface NameableUser {
  _id?: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
}

/**
 * Formats a Date in the client's local timezone as YYYY-MM-DD.
 */
export function formatLocalDateYMD(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the Monday YYYY-MM-DD anchor for the week containing `date`.
 */
export function getLocalMondayYMD(date = new Date()): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return formatLocalDateYMD(d);
}

/**
 * Resolves a human-readable display name from either `name`, `firstName`/`lastName`, or `email`.
 */
export function getUserDisplayName(
  user?: NameableUser | string | null,
  fallback = 'Staff Member'
): string {
  if (!user || typeof user === 'string') return fallback;
  const fullName =
    user.name?.trim() ||
    `${user.firstName || ''} ${user.lastName || ''}`.trim();
  return fullName || user.email || fallback;
}

/**
 * Extracts all assignments belonging to `userId` from a weekly roster payload,
 * supporting both top-level `assignments` and `matrix` row structures.
 */
export function extractUserAssignmentsFromRoster(
  rosterData?: RosterWeekData | null,
  userId?: string | null
): Assignment[] {
  if (!rosterData || !userId) return [];
  const targetId = String(userId);

  const byId = new Map<string, Assignment>();

  for (const a of rosterData.assignments || []) {
    const empId =
      typeof a.employeeId === 'object' ? a.employeeId?._id : a.employeeId;
    if (empId && String(empId) === targetId && a._id) {
      byId.set(a._id, a);
    }
  }

  if (byId.size === 0 && Array.isArray(rosterData.matrix)) {
    for (const row of rosterData.matrix) {
      const memberUserId =
        typeof row.member?.userId === 'object'
          ? row.member.userId?._id
          : row.member?.userId;
      if (!memberUserId || String(memberUserId) !== targetId) continue;

      for (const day of row.days || []) {
        if (day.assignment?._id) {
          byId.set(day.assignment._id, day.assignment);
        }
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );
}

/**
 * Extracts the YYYY-MM-DD calendar date portion of an Assignment's `date`.
 */
export function getAssignmentDateYMD(
  assignment?: { date?: string | Date | null } | null
): string {
  if (!assignment?.date) return '';
  return typeof assignment.date === 'string'
    ? assignment.date.split('T')[0]
    : formatLocalDateYMD(new Date(assignment.date));
}

/**
 * Returns true when two assignments fall on the exact same YYYY-MM-DD calendar date.
 */
export function isSameAssignmentDay(
  first?: { date?: string | Date | null } | null,
  second?: { date?: string | Date | null } | null
): boolean {
  const firstYmd = getAssignmentDateYMD(first);
  const secondYmd = getAssignmentDateYMD(second);
  return Boolean(firstYmd && secondYmd && firstYmd === secondYmd);
}

/**
 * Mirrors backend swap eligibility: assignment must be ASSIGNED, on a PUBLISHED roster (if known),
 * strictly on a future date (after today), and within the 28-day lookahead window.
 */
export function isAssignmentSwappable(
  assignment?: Assignment | null,
  rosterStatus?: RosterStatus | string | null
): boolean {
  if (!assignment) return false;
  if (rosterStatus && rosterStatus !== 'PUBLISHED') {
    return false;
  }
  if (assignment.status && assignment.status !== 'ASSIGNED') {
    return false;
  }
  const now = new Date();
  const maxDate = new Date(now);
  maxDate.setDate(maxDate.getDate() + SWAP_SHIFT_LOOKAHEAD_DAYS);

  const todayStr = formatLocalDateYMD(now);
  const maxStr = formatLocalDateYMD(maxDate);
  const assignmentDate = getAssignmentDateYMD(assignment);

  if (!assignmentDate) return false;
  return assignmentDate > todayStr && assignmentDate <= maxStr;
}

/**
 * Converts a 24-hour ("HH:mm") or already 12-hour time string into 12-hour format (e.g. "7:00 AM", "3:30 PM").
 */
export function formatTime12Hr(timeStr?: string | null): string {
  if (!timeStr) return '';
  const trimmed = timeStr.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
  if (!match) return trimmed;

  const rawHours = Number.parseInt(match[1], 10);
  const minutes = Number.parseInt(match[2], 10);
  const explicitPeriod = match[3]?.toUpperCase();

  if (Number.isNaN(rawHours) || Number.isNaN(minutes) || minutes < 0 || minutes > 59) {
    return trimmed;
  }

  let hours24: number;
  if (explicitPeriod) {
    if (rawHours < 1 || rawHours > 12) return trimmed;
    hours24 =
      explicitPeriod === 'PM'
        ? rawHours === 12
          ? 12
          : rawHours + 12
        : rawHours === 12
          ? 0
          : rawHours;
  } else {
    if (rawHours < 0 || rawHours > 23) return trimmed;
    hours24 = rawHours;
  }

  const period = hours24 >= 12 ? 'PM' : 'AM';
  const hour12 = hours24 % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${period}`;
}

/**
 * Formats a start/end shift window into 12-hour format (e.g. "7:00 AM – 3:30 PM").
 */
export function formatTimeRange12Hr(
  startTime?: string | null,
  endTime?: string | null,
  separator = '–'
): string {
  const start = formatTime12Hr(startTime);
  const end = formatTime12Hr(endTime);
  if (start && end) return `${start}${separator}${end}`;
  return start || end;
}
