import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { Roster } from '../models/Roster.js';
import { Assignment } from '../models/Assignment.js';
import { Membership } from '../models/Membership.js';
import { ShiftType } from '../models/ShiftType.js';
import { Team } from '../models/Team.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { detectShiftConflicts } from '../services/conflict.service.js';

// Helper to calculate Monday anchor for a given date
export const getMondayAnchor = (d: Date): Date => {
  const date = new Date(d);
  const day = date.getUTCDay(); // 0 is Sunday, 1 is Monday...
  const diff = day === 0 ? -6 : 1 - day;
  date.setUTCDate(date.getUTCDate() + diff);
  date.setUTCHours(0, 0, 0, 0);
  return date;
};

// Helper to get 7 days array from Monday
export const getWeekDays = (monday: Date): Date[] => {
  const days: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() + i);
    days.push(d);
  }
  return days;
};

const getUtcTodayMidnight = (): Date => {
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  return today;
};

const parseUtcDateMidnight = (value: string | Date): Date | null => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  parsed.setUTCHours(0, 0, 0, 0);
  return parsed;
};

// Safe atomic find-or-create helper to prevent MongoDB E11000 duplicate key errors under concurrency
export const findOrCreateRoster = async (
  team: { _id: Types.ObjectId | any; organizationId: Types.ObjectId | any },
  monday: Date,
  sunday: Date,
  userId?: Types.ObjectId | string
) => {
  let roster = await Roster.findOne({
    teamId: team._id,
    startDate: {
      $gte: new Date(monday.getTime() - 1000 * 60 * 60 * 12),
      $lte: new Date(monday.getTime() + 1000 * 60 * 60 * 12),
    },
  });

  if (!roster) {
    try {
      roster = await Roster.create({
        organizationId: team.organizationId,
        teamId: team._id,
        startDate: monday,
        endDate: sunday,
        status: 'DRAFT',
        createdBy: userId || new Types.ObjectId(),
      });
    } catch (err: any) {
      // 11000 is MongoDB Duplicate Key Error (E11000) triggered by concurrent requests
      if (err.code === 11000 || (err.name === 'MongoServerError' && err.code === 11000)) {
        roster = await Roster.findOne({
          teamId: team._id,
          startDate: {
            $gte: new Date(monday.getTime() - 1000 * 60 * 60 * 12),
            $lte: new Date(monday.getTime() + 1000 * 60 * 60 * 12),
          },
        });
        if (!roster) {
          roster = await Roster.findOne({
            teamId: team._id,
            startDate: monday,
          });
        }
      } else {
        throw err;
      }
    }
  }

  return roster;
};

export const getWeekRosterSchema = z.object({
  teamId: z.string(),
  date: z.string().optional(), // YYYY-MM-DD
});

export const saveDraftAssignmentsSchema = z.object({
  teamId: z.string(),
  startDate: z.string(), // ISO or YYYY-MM-DD
  assignments: z.array(
    z.object({
      employeeId: z.string(),
      shiftTypeId: z.string(),
      date: z.string(),
      startAt: z.string().optional(),
      endAt: z.string().optional(),
      notes: z.string().optional(),
    })
  ),
});

export const updateAssignmentSchema = z.object({
  teamId: z.string(),
  rosterId: z.string().optional(),
  employeeId: z.string(),
  shiftTypeId: z.string(),
  date: z.string(),
  startAt: z.string().optional(),
  endAt: z.string().optional(),
  notes: z.string().optional(),
});

export const getWeekRoster = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const teamId = req.query.teamId as string;
    if (!teamId) {
      res.status(400).json({ error: 'teamId query parameter is required' });
      return;
    }

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    const queryDate = req.query.date ? new Date(req.query.date as string) : new Date();
    const monday = getMondayAnchor(queryDate);
    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    sunday.setUTCHours(23, 59, 59, 999);

    const weekDays = getWeekDays(monday);

    // 1. Find or create Roster document
    const roster = await findOrCreateRoster(team, monday, sunday, req.user?._id);

    // 2. Fetch all active team members
    const memberships = await Membership.find({
      teamId: team._id,
      status: 'ACTIVE',
    }).populate('userId', 'name email avatar roles');

    // 3. Fetch all active shift types for this team/org
    const shiftTypes = await ShiftType.find({
      organizationId: team.organizationId,
      active: true,
      $or: [{ teamId: team._id }, { teamId: { $exists: false } }, { teamId: null }],
    });

    // 4. Fetch all assignments for this roster / date range
    const assignments = await Assignment.find({
      teamId: team._id,
      date: { $gte: monday, $lte: sunday },
    }).populate('shiftTypeId', 'name shortCode startTime endTime colorBg colorText durationHours');

    // 4b. Fetch all approved leaves for team members covering this week
    const memberUserIds = memberships.map((m) => (m.userId as any)?._id || m.userId);
    const approvedLeaves = await LeaveRequest.find({
      employeeId: { $in: memberUserIds },
      status: 'APPROVED',
      startDate: { $lte: sunday },
      endDate: { $gte: monday },
    });

    // 5. Structure Matrix: mapping each employee to their 7-day assignments and leaves
    const matrix = memberships.map((member) => {
      const user = member.userId as any;
      const employeeAssignments = assignments.filter(
        (a) => a.employeeId.toString() === user._id.toString()
      );
      const employeeLeaves = approvedLeaves.filter(
        (l) => l.employeeId.toString() === user._id.toString()
      );

      const days = weekDays.map((d) => {
        const dateStr = d.toISOString().split('T')[0];
        const dayAssignment = employeeAssignments.find(
          (a) => a.date.toISOString().split('T')[0] === dateStr
        );
        const dayLeave = employeeLeaves.find((l) => {
          const lStart = l.startDate.toISOString().split('T')[0];
          const lEnd = l.endDate.toISOString().split('T')[0];
          return dateStr >= lStart && dateStr <= lEnd;
        });

        return {
          date: dateStr,
          assignment: dayAssignment || null,
          leave: dayLeave
            ? {
                _id: dayLeave._id,
                leaveType: dayLeave.leaveType,
                reason: dayLeave.reason,
                startDate: dayLeave.startDate.toISOString(),
                endDate: dayLeave.endDate.toISOString(),
              }
            : null,
        };
      });

      return {
        member: {
          _id: member._id,
          userId: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          roles: user.roles,
          teamRole: member.role,
        },
        days,
      };
    });

    const conflicts = await detectShiftConflicts(team.organizationId, team._id, assignments, {
      startDate: monday,
      endDate: sunday,
    });

    res.json({
      success: true,
      roster,
      team: {
        _id: team._id,
        name: team.name,
        code: team.code,
      },
      weekRange: {
        startDate: monday.toISOString(),
        endDate: sunday.toISOString(),
        days: weekDays.map((d) => d.toISOString().split('T')[0]),
      },
      shiftTypes,
      assignments,
      matrix,
      leaves: approvedLeaves,
      conflicts,
    });
  } catch (error) {
    next(error);
  }
};

export const saveDraftAssignments = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId, startDate, assignments: rawAssignments } = req.body;

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    const monday = getMondayAnchor(new Date(startDate));
    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    sunday.setUTCHours(23, 59, 59, 999);

    const roster = await findOrCreateRoster(team, monday, sunday, req.user?._id);

    // Process assignments in bulk
    const savedAssignments = [];

    for (const item of rawAssignments) {
      const shiftDate = new Date(item.date);
      shiftDate.setUTCHours(0, 0, 0, 0);

      // Block assigning shift if employee has an approved leave covering this date
      const shiftDateEnd = new Date(shiftDate);
      shiftDateEnd.setUTCHours(23, 59, 59, 999);
      const onLeave = await LeaveRequest.findOne({
        employeeId: item.employeeId,
        status: 'APPROVED',
        startDate: { $lte: shiftDateEnd },
        endDate: { $gte: shiftDate },
      });
      if (onLeave) continue;

      const shiftType = await ShiftType.findById(item.shiftTypeId);
      if (!shiftType) continue;

      // Calculate startAt and endAt based on shiftType 24h format
      const [startH, startM] = shiftType.startTime.split(':').map(Number);
      const [endH, endM] = shiftType.endTime.split(':').map(Number);

      const startAt = new Date(shiftDate);
      startAt.setUTCHours(startH, startM, 0, 0);

      const endAt = new Date(shiftDate);
      if (shiftType.isOvernight) {
        endAt.setUTCDate(endAt.getUTCDate() + 1);
      }
      endAt.setUTCHours(endH, endM, 0, 0);

      const updated = await Assignment.findOneAndUpdate(
        {
          teamId: team._id,
          employeeId: item.employeeId,
          date: shiftDate,
        },
        {
          organizationId: team.organizationId,
          rosterId: roster._id,
          shiftTypeId: item.shiftTypeId,
          startAt: item.startAt ? new Date(item.startAt) : startAt,
          endAt: item.endAt ? new Date(item.endAt) : endAt,
          status: 'ASSIGNED',
          source: 'MANUAL',
          notes: item.notes,
        },
        { upsert: true, new: true }
      );

      savedAssignments.push(updated);
    }

    const conflicts = await detectShiftConflicts(team.organizationId, team._id, savedAssignments, {
      startDate: monday,
      endDate: sunday,
    });

    res.json({
      success: true,
      message: 'Draft assignments saved successfully',
      rosterId: roster._id,
      count: savedAssignments.length,
      conflicts,
    });
  } catch (error) {
    next(error);
  }
};

export const publishRoster = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    const roster = await Roster.findById(id);
    if (!roster) {
      res.status(404).json({ error: 'Roster not found' });
      return;
    }

    // Check for blocking conflicts before publishing
    const assignments = await Assignment.find({
      teamId: roster.teamId,
      date: { $gte: roster.startDate, $lte: roster.endDate },
    });

    const conflicts = await detectShiftConflicts(roster.organizationId, roster.teamId, assignments, {
      startDate: roster.startDate,
      endDate: roster.endDate,
    });

    const blockingErrors = conflicts.filter((c) => c.severity === 'ERROR');
    if (blockingErrors.length > 0 && !req.body?.overrideConflicts) {
      res.status(409).json({
        success: false,
        error: `Cannot publish schedule: ${blockingErrors.length} blocking conflict(s) detected. Please resolve them or enable supervisor override.`,
        conflicts: blockingErrors,
        allConflicts: conflicts,
      });
      return;
    }

    roster.status = 'PUBLISHED';
    roster.publishedBy = req.user?._id ? new Types.ObjectId(req.user._id) : undefined;
    roster.publishedAt = new Date();
    await roster.save();

    // Create notifications for all active team members
    const members = await Membership.find({ teamId: roster.teamId, status: 'ACTIVE' });
    const notifications = members.map((m) => ({
      userId: m.userId,
      organizationId: roster.organizationId,
      type: 'ROSTER_PUBLISHED',
      title: 'Weekly Schedule Published',
      message: `The schedule for week starting ${roster.startDate.toISOString().split('T')[0]} is now live.`,
      data: { rosterId: roster._id, teamId: roster.teamId },
    }));

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    if (req.user) {
      await AuditLog.create({
        organizationId: roster.organizationId,
        actorId: req.user._id,
        action: 'ROSTER.PUBLISH',
        resourceType: 'Roster',
        resourceId: roster._id.toString(),
        metadata: {
          teamId: roster.teamId,
          startDate: roster.startDate,
          endDate: roster.endDate,
        },
      });
    }

    res.json({
      success: true,
      message: 'Roster published successfully',
      roster,
      conflicts,
    });
  } catch (error) {
    next(error);
  }
};

export const validateRosterConflicts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId, startDate, assignments: rawAssignments } = req.body;
    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    const monday = getMondayAnchor(new Date(startDate));
    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    sunday.setUTCHours(23, 59, 59, 999);

    const shiftTypes = await ShiftType.find({ organizationId: team.organizationId });
    const shiftTypeMap = new Map(shiftTypes.map((s) => [s._id.toString(), s]));

    const mappedAssignments = (rawAssignments || []).map((item: any) => {
      const shiftDate = new Date(item.date);
      shiftDate.setUTCHours(0, 0, 0, 0);

      const shiftType = shiftTypeMap.get(item.shiftTypeId);
      let startAt = new Date(shiftDate);
      let endAt = new Date(shiftDate);

      if (shiftType) {
        const [startH, startM] = shiftType.startTime.split(':').map(Number);
        const [endH, endM] = shiftType.endTime.split(':').map(Number);
        startAt.setUTCHours(startH, startM, 0, 0);
        if (shiftType.isOvernight) {
          endAt.setUTCDate(endAt.getUTCDate() + 1);
        }
        endAt.setUTCHours(endH, endM, 0, 0);
      }

      return {
        employeeId: item.employeeId,
        shiftTypeId: item.shiftTypeId,
        date: shiftDate,
        startAt: item.startAt ? new Date(item.startAt) : startAt,
        endAt: item.endAt ? new Date(item.endAt) : endAt,
      };
    });

    const conflicts = await detectShiftConflicts(team.organizationId, team._id, mappedAssignments, {
      startDate: monday,
      endDate: sunday,
    });

    res.json({
      success: true,
      conflicts,
      hasBlockingErrors: conflicts.some((c) => c.severity === 'ERROR'),
      totalConflicts: conflicts.length,
    });
  } catch (error) {
    next(error);
  }
};

export const setSingleAssignment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId, rosterId: inputRosterId, employeeId, shiftTypeId, date, notes } = req.body;

    const shiftDate = parseUtcDateMidnight(date);
    if (!shiftDate) {
      res.status(400).json({ error: 'Invalid shift date' });
      return;
    }

    // Only allow assigning shifts for future dates (block today and past dates)
    const today = getUtcTodayMidnight();
    if (shiftDate.getTime() <= today.getTime()) {
      res.status(400).json({ error: 'Shifts can only be assigned for future dates' });
      return;
    }

    // Block assigning shifts if employee has an approved leave on this date
    const shiftDateEnd = new Date(shiftDate);
    shiftDateEnd.setUTCHours(23, 59, 59, 999);
    const onLeave = await LeaveRequest.findOne({
      employeeId,
      status: 'APPROVED',
      startDate: { $lte: shiftDateEnd },
      endDate: { $gte: shiftDate },
    });
    if (onLeave) {
      res.status(400).json({
        error: `Cannot assign shift: Staff is on approved ${onLeave.leaveType.toLowerCase()} leave on this date.`,
      });
      return;
    }

    const shiftType = await ShiftType.findById(shiftTypeId);
    if (!shiftType) {
      res.status(404).json({ error: 'Shift type not found' });
      return;
    }

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    let rosterId = inputRosterId;
    if (!rosterId) {
      const monday = getMondayAnchor(shiftDate);
      const sunday = new Date(monday);
      sunday.setUTCDate(sunday.getUTCDate() + 6);
      sunday.setUTCHours(23, 59, 59, 999);
      const roster = await findOrCreateRoster(team, monday, sunday, req.user?._id);
      rosterId = roster?._id;
    }

    const [startH, startM] = shiftType.startTime.split(':').map(Number);
    const [endH, endM] = shiftType.endTime.split(':').map(Number);

    const startAt = new Date(shiftDate);
    startAt.setUTCHours(startH, startM, 0, 0);

    const endAt = new Date(shiftDate);
    if (shiftType.isOvernight) endAt.setUTCDate(endAt.getUTCDate() + 1);
    endAt.setUTCHours(endH, endM, 0, 0);

    const assignment = await Assignment.findOneAndUpdate(
      {
        teamId: team._id,
        employeeId,
        date: shiftDate,
      },
      {
        organizationId: team.organizationId,
        rosterId,
        shiftTypeId,
        startAt,
        endAt,
        status: 'ASSIGNED',
        source: 'MANUAL',
        notes,
      },
      { upsert: true, new: true }
    ).populate('shiftTypeId');

    res.json({
      message: 'Assignment updated',
      assignment,
    });
  } catch (error) {
    next(error);
  }
};

export const removeAssignment = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { assignmentId } = req.params;
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) {
      res.status(404).json({ error: 'Assignment not found' });
      return;
    }

    // Only allow removing shifts for future dates (block today and past dates)
    const today = getUtcTodayMidnight();
    const shiftDate = parseUtcDateMidnight(assignment.date);

    if (shiftDate && shiftDate.getTime() <= today.getTime()) {
      res.status(400).json({ error: 'Shifts can only be modified or removed for future dates' });
      return;
    }

    await Assignment.findByIdAndDelete(assignmentId);

    res.json({ message: 'Assignment removed successfully' });
  } catch (error) {
    next(error);
  }
};

function escapeCsv(val: any): string {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/"/g, '""');
  return `"${str}"`;
}

export const exportRoster = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    let teamId = req.query.teamId as string;
    let monday: Date;

    let roster: any = null;
    if (id) {
      roster = await Roster.findById(id);
      if (!roster) {
        res.status(404).json({ error: 'Roster not found' });
        return;
      }
      teamId = roster.teamId.toString();
      monday = getMondayAnchor(new Date(roster.startDate));
    } else {
      if (!teamId) {
        res.status(400).json({ error: 'Either roster :id or teamId is required' });
        return;
      }
      const queryDate = req.query.date ? new Date(req.query.date as string) : new Date();
      monday = getMondayAnchor(queryDate);
      roster = await Roster.findOne({
        teamId,
        startDate: {
          $gte: new Date(monday.getTime() - 1000 * 60 * 60 * 12),
          $lte: new Date(monday.getTime() + 1000 * 60 * 60 * 12),
        },
      });
    }

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    const sunday = new Date(monday);
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    sunday.setUTCHours(23, 59, 59, 999);

    const weekDays = getWeekDays(monday);

    const [memberships, assignments] = await Promise.all([
      Membership.find({ teamId: team._id, status: 'ACTIVE' }).populate(
        'userId',
        'name email avatar roles'
      ),
      Assignment.find({
        teamId: team._id,
        date: { $gte: monday, $lte: sunday },
      }).populate('shiftTypeId', 'name shortCode startTime endTime durationHours'),
    ]);

    const format = (req.query.format as string) || 'csv';

    if (format === 'json') {
      res.json({
        success: true,
        team: { _id: team._id, name: team.name, code: team.code },
        weekRange: {
          startDate: monday.toISOString(),
          endDate: sunday.toISOString(),
          days: weekDays.map((d) => d.toISOString().split('T')[0]),
        },
        membershipsCount: memberships.length,
        assignmentsCount: assignments.length,
      });
      return;
    }

    // Generate RFC 4180 compliant CSV
    const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const headers = [
      'Staff Member',
      'Role',
      'Email',
      ...weekDays.map((d, i) => `${dayNames[i]} (${d.toISOString().split('T')[0]})`),
      'Total Shifts',
      'Total Hours',
    ];

    const rows: string[] = [];
    rows.push(headers.map(escapeCsv).join(','));

    for (const member of memberships) {
      const user = member.userId as any;
      const empId = user?._id?.toString() || member.userId?.toString();
      const empAssignments = assignments.filter(
        (a) => a.employeeId.toString() === empId
      );

      let totalShifts = 0;
      let totalHours = 0;

      const dayCells = weekDays.map((d) => {
        const dateStr = d.toISOString().split('T')[0];
        const dayAssignment = empAssignments.find(
          (a) => a.date.toISOString().split('T')[0] === dateStr
        );
        if (dayAssignment && dayAssignment.shiftTypeId) {
          const st = dayAssignment.shiftTypeId as any;
          totalShifts++;
          totalHours += st.durationHours || 8;
          return `${st.name} [${st.shortCode}] (${st.startTime}-${st.endTime})`;
        }
        return 'OFF';
      });

      const row = [
        user?.name || 'Staff Member',
        member.role || 'MEMBER',
        user?.email || '',
        ...dayCells,
        totalShifts,
        totalHours.toFixed(1),
      ];

      rows.push(row.map(escapeCsv).join(','));
    }

    const csvContent = '\uFEFF' + rows.join('\r\n');
    const safeTeamName = team.name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const dateStamp = monday.toISOString().split('T')[0];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="roster_${safeTeamName}_${dateStamp}.csv"`
    );
    res.status(200).send(csvContent);
  } catch (error) {
    next(error);
  }
};
