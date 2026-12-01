import type { Request, Response, NextFunction } from 'express';
import { Assignment } from '../models/Assignment.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { Membership } from '../models/Membership.js';
import { Team } from '../models/Team.js';
import { ShiftType } from '../models/ShiftType.js';

export const getDailyStaffingCoverage = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const teamId = req.query.teamId as string;
    if (!teamId) {
      res.status(400).json({ error: 'teamId is required' });
      return;
    }

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    const targetDate = req.query.date ? new Date(req.query.date as string) : new Date();
    const dayStart = new Date(targetDate);
    dayStart.setUTCHours(0, 0, 0, 0);

    const dayEnd = new Date(targetDate);
    dayEnd.setUTCHours(23, 59, 59, 999);

    const [assignments, shiftTypes] = await Promise.all([
      Assignment.find({
        teamId: team._id,
        date: { $gte: dayStart, $lte: dayEnd },
        status: 'ASSIGNED',
      })
        .populate('employeeId', 'name email avatar roles')
        .populate('shiftTypeId', 'name shortCode startTime endTime isOvernight durationHours colorBg colorText'),
      ShiftType.find({
        organizationId: team.organizationId,
        active: true,
        $or: [{ teamId: team._id }, { teamId: { $exists: false } }, { teamId: null }],
      }).sort({ startTime: 1 }),
    ]);

    const assignmentsByShift = new Map<string, any[]>();
    for (const a of assignments) {
      const shift = a.shiftTypeId as any;
      const shiftId = shift?._id ? shift._id.toString() : shift?.toString();
      if (!shiftId) continue;

      if (!assignmentsByShift.has(shiftId)) {
        assignmentsByShift.set(shiftId, []);
      }
      assignmentsByShift.get(shiftId)!.push(a);
    }

    const coverage = shiftTypes.map((st) => {
      const shiftAssignments = assignmentsByShift.get(st._id.toString()) || [];

      return {
        shiftTypeId: st._id.toString(),
        shiftName: st.name,
        shortCode: st.shortCode,
        startTime: st.startTime,
        endTime: st.endTime,
        isOvernight: st.isOvernight,
        colorBg: st.colorBg,
        colorText: st.colorText,
        assignedCount: shiftAssignments.length,
        assignedStaff: shiftAssignments.map((a) => ({
          assignmentId: a._id.toString(),
          employee: a.employeeId,
        })),
      };
    });

    res.json({
      date: dayStart.toISOString().split('T')[0],
      team: {
        _id: team._id,
        name: team.name,
      },
      totalAssignedCount: assignments.length,
      coverage,
    });
  } catch (error) {
    next(error);
  }
};

export const getPendingSupervisorActions = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const teamId = req.query.teamId as string;
    if (!teamId) {
      res.status(400).json({ error: 'teamId is required' });
      return;
    }

    const [pendingMembers, pendingSwaps] = await Promise.all([
      Membership.find({ teamId, status: 'PENDING' })
        .populate('userId', 'name email avatar roles')
        .sort({ createdAt: -1 }),
      SwapRequest.find({ teamId, status: { $in: ['PENDING_APPROVAL', 'ACCEPTED'] } })
        .populate('requesterId', 'name email avatar roles')
        .populate('targetUserId', 'name email avatar roles')
        .populate({
          path: 'requesterAssignmentId',
          populate: { path: 'shiftTypeId', select: 'name shortCode startTime endTime' },
        })
        .populate({
          path: 'targetAssignmentId',
          populate: { path: 'shiftTypeId', select: 'name shortCode startTime endTime' },
        })
        .sort({ createdAt: -1 }),
    ]);

    res.json({
      teamId,
      counts: {
        pendingMembers: pendingMembers.length,
        pendingSwaps: pendingSwaps.length,
        totalActionsRequired: pendingMembers.length + pendingSwaps.length,
      },
      stats: {
        pendingMembers: pendingMembers.length,
        pendingSwaps: pendingSwaps.length,
      },
      pendingMembersCount: pendingMembers.length,
      pendingSwapsCount: pendingSwaps.length,
      pendingMembers,
      pendingSwaps,
    });
  } catch (error) {
    next(error);
  }
};
