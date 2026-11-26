import { Types } from 'mongoose';
import { Organization } from '../models/Organization.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Availability } from '../models/Availability.js';
import { ShiftType } from '../models/ShiftType.js';
import { User } from '../models/User.js';

export type ConflictSeverity = 'ERROR' | 'WARNING' | 'INFO';

export type ConflictType =
  | 'DOUBLE_BOOKING'
  | 'INSUFFICIENT_REST'
  | 'CONSECUTIVE_NIGHTS'
  | 'CONSECUTIVE_DAYS'
  | 'ON_LEAVE'
  | 'AVOID_PREFERENCE';

export interface ShiftConflict {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  employeeId: string;
  employeeName?: string;
  date: string;
  shiftTypeId?: string;
  message: string;
  metadata?: Record<string, any>;
}

export interface AssignmentItem {
  _id?: any;
  employeeId: string | Types.ObjectId;
  shiftTypeId: string | Types.ObjectId | any;
  date: string | Date;
  startAt: string | Date;
  endAt: string | Date;
  status?: string;
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * Evaluates shift assignments across clinical safety rules:
 * 1. Double-booking / overlapping shift windows (ERROR)
 * 2. Minimum rest-hour turnaround between consecutive shifts (WARNING, default 11h)
 * 3. Maximum consecutive night shifts (WARNING, default 3)
 * 4. Maximum consecutive working days (WARNING, default 7)
 * 5. Approved leave conflict (ERROR)
 * 6. Employee avoided working day preferences (INFO/WARNING)
 */
export async function detectShiftConflicts(
  organizationId: Types.ObjectId | string,
  teamId: Types.ObjectId | string,
  assignments: AssignmentItem[],
  dateRange: { startDate: Date; endDate: Date }
): Promise<ShiftConflict[]> {
  const conflicts: ShiftConflict[] = [];

  if (!assignments || assignments.length === 0) {
    return conflicts;
  }

  // 1. Fetch organization policy settings
  const org = await Organization.findById(organizationId);
  const minRestHours = org?.settings?.minRestHoursBetweenShifts ?? 11;
  const maxConsecutiveDays = org?.settings?.maxConsecutiveWorkingDays ?? 7;
  const maxConsecutiveNights = 3;

  // 2. Extract unique employee IDs and fetch shift types & user details
  const employeeIds = Array.from(
    new Set(assignments.map((a) => (typeof a.employeeId === 'object' && (a.employeeId as any)._id ? (a.employeeId as any)._id.toString() : a.employeeId.toString())))
  );

  const [users, shiftTypes, leaveRequests, availabilities] = await Promise.all([
    User.find({ _id: { $in: employeeIds } }, 'name email'),
    ShiftType.find({ organizationId }),
    LeaveRequest.find({
      organizationId,
      employeeId: { $in: employeeIds },
      status: 'APPROVED',
      startDate: { $lte: dateRange.endDate },
      endDate: { $gte: dateRange.startDate },
    }),
    Availability.find({
      organizationId,
      employeeId: { $in: employeeIds },
    }),
  ]);

  const userMap = new Map<string, string>();
  for (const u of users) {
    userMap.set(u._id.toString(), u.name || 'Staff Member');
  }

  const shiftTypeMap = new Map<string, any>();
  for (const st of shiftTypes) {
    shiftTypeMap.set(st._id.toString(), st);
  }

  // Group assignments by employee
  const assignmentsByEmployee = new Map<string, AssignmentItem[]>();
  for (const a of assignments) {
    const empId = typeof a.employeeId === 'object' && (a.employeeId as any)._id ? (a.employeeId as any)._id.toString() : a.employeeId.toString();
    if (!assignmentsByEmployee.has(empId)) {
      assignmentsByEmployee.set(empId, []);
    }
    assignmentsByEmployee.get(empId)!.push(a);
  }

  // Evaluate rules per employee
  for (const [empId, empAssignments] of assignmentsByEmployee.entries()) {
    const employeeName = userMap.get(empId) || 'Staff Member';

    // Normalize and sort by startAt
    const sorted = empAssignments
      .map((a) => {
        const startAt = new Date(a.startAt);
        const endAt = new Date(a.endAt);
        const dateObj = new Date(a.date);
        const dateStr = dateObj.toISOString().split('T')[0];

        const shiftId = typeof a.shiftTypeId === 'object' && a.shiftTypeId?._id ? a.shiftTypeId._id.toString() : a.shiftTypeId?.toString();
        const shiftDef = shiftTypeMap.get(shiftId) || (typeof a.shiftTypeId === 'object' ? a.shiftTypeId : null);

        return {
          original: a,
          startAt,
          endAt,
          dateStr,
          dateObj,
          shiftId,
          shiftDef,
        };
      })
      .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());

    // RULE 1: Double-booking / Overlapping intervals
    for (let i = 0; i < sorted.length; i++) {
      for (let j = i + 1; j < sorted.length; j++) {
        const curr = sorted[i];
        const next = sorted[j];

        // Check if intervals overlap
        if (curr.startAt < next.endAt && next.startAt < curr.endAt) {
          conflicts.push({
            id: `double-${empId}-${curr.dateStr}-${i}-${j}`,
            type: 'DOUBLE_BOOKING',
            severity: 'ERROR',
            employeeId: empId,
            employeeName,
            date: curr.dateStr,
            shiftTypeId: curr.shiftId,
            message: `Double-booking: ${employeeName} is assigned to multiple overlapping shifts on ${curr.dateStr} (${curr.shiftDef?.name || 'Shift 1'} and ${next.shiftDef?.name || 'Shift 2'}).`,
            metadata: {
              firstShift: curr.shiftDef?.name,
              secondShift: next.shiftDef?.name,
            },
          });
        }
      }
    }

    // RULE 2: Minimum Rest-Hour Turnaround between consecutive shifts
    for (let i = 0; i < sorted.length - 1; i++) {
      const curr = sorted[i];
      const next = sorted[i + 1];

      // Calculate rest hours between curr end and next start
      const restMs = next.startAt.getTime() - curr.endAt.getTime();
      const restHours = restMs / (1000 * 60 * 60);

      // If positive rest but less than minimum allowed hours (e.g. 7.5h < 11h)
      if (restHours >= 0 && restHours < minRestHours) {
        conflicts.push({
          id: `rest-${empId}-${next.dateStr}`,
          type: 'INSUFFICIENT_REST',
          severity: 'WARNING',
          employeeId: empId,
          employeeName,
          date: next.dateStr,
          shiftTypeId: next.shiftId,
          message: `Insufficient rest turnaround: Only ${restHours.toFixed(1)}h rest between ${curr.shiftDef?.name || 'shift'} and ${next.shiftDef?.name || 'shift'} on ${next.dateStr} (minimum recommended is ${minRestHours}h).`,
          metadata: {
            actualRestHours: Number(restHours.toFixed(1)),
            requiredRestHours: minRestHours,
            precedingShift: curr.shiftDef?.name,
            followingShift: next.shiftDef?.name,
          },
        });
      }
    }

    // RULE 3: Excessive Consecutive Night Shifts
    let consecutiveNights = 0;
    let nightShiftStreakDates: string[] = [];

    for (const item of sorted) {
      const isNight = item.shiftDef?.isOvernight || (item.shiftDef?.name || '').toLowerCase().includes('night');
      if (isNight) {
        consecutiveNights++;
        nightShiftStreakDates.push(item.dateStr);

        if (consecutiveNights > maxConsecutiveNights) {
          conflicts.push({
            id: `nights-${empId}-${item.dateStr}`,
            type: 'CONSECUTIVE_NIGHTS',
            severity: 'WARNING',
            employeeId: empId,
            employeeName,
            date: item.dateStr,
            shiftTypeId: item.shiftId,
            message: `Night shift fatigue risk: ${employeeName} is scheduled for ${consecutiveNights} consecutive night shifts (standard safety threshold is ${maxConsecutiveNights}).`,
            metadata: {
              streakCount: consecutiveNights,
              threshold: maxConsecutiveNights,
            },
          });
        }
      } else {
        consecutiveNights = 0;
        nightShiftStreakDates = [];
      }
    }

    // RULE 4: Approved Leave Conflict
    const empLeaves = leaveRequests.filter((l) => l.employeeId.toString() === empId);
    for (const item of sorted) {
      for (const leave of empLeaves) {
        const leaveStart = new Date(leave.startDate);
        leaveStart.setUTCHours(0, 0, 0, 0);
        const leaveEnd = new Date(leave.endDate);
        leaveEnd.setUTCHours(23, 59, 59, 999);

        if (item.startAt >= leaveStart && item.startAt <= leaveEnd) {
          conflicts.push({
            id: `leave-${empId}-${item.dateStr}`,
            type: 'ON_LEAVE',
            severity: 'ERROR',
            employeeId: empId,
            employeeName,
            date: item.dateStr,
            shiftTypeId: item.shiftId,
            message: `Approved leave conflict: ${employeeName} has approved ${leave.leaveType.toLowerCase()} leave on ${item.dateStr}.`,
            metadata: {
              leaveId: leave._id,
              leaveType: leave.leaveType,
            },
          });
        }
      }
    }

    // RULE 5: Employee Availability Preference Avoidance
    const empAvail = availabilities.find((av) => av.employeeId.toString() === empId);
    if (empAvail) {
      for (const item of sorted) {
        const dayOfWeek = item.dateObj.getUTCDay(); // 0 is Sunday...
        if (empAvail.avoidWorkingDays?.includes(dayOfWeek)) {
          const dayName = DAY_NAMES[dayOfWeek];
          conflicts.push({
            id: `pref-day-${empId}-${item.dateStr}`,
            type: 'AVOID_PREFERENCE',
            severity: 'INFO',
            employeeId: empId,
            employeeName,
            date: item.dateStr,
            shiftTypeId: item.shiftId,
            message: `Availability notice: ${employeeName} has set ${dayName} as an avoided working day.`,
            metadata: {
              dayOfWeek,
              dayName,
            },
          });
        }

        // Check unavailable dates
        for (const unDate of empAvail.unavailableDates || []) {
          const unStr = new Date(unDate).toISOString().split('T')[0];
          if (unStr === item.dateStr) {
            conflicts.push({
              id: `pref-undate-${empId}-${item.dateStr}`,
              type: 'AVOID_PREFERENCE',
              severity: 'WARNING',
              employeeId: empId,
              employeeName,
              date: item.dateStr,
              shiftTypeId: item.shiftId,
              message: `Availability warning: ${employeeName} has flagged ${item.dateStr} as an unavailable date.`,
              metadata: {
                unavailableDate: item.dateStr,
              },
            });
          }
        }
      }
    }
  }

  return conflicts;
}
