import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import mongoose, { Types } from 'mongoose';
import { SwapRequest } from '../models/SwapRequest.js';
import { Assignment } from '../models/Assignment.js';
import { Roster } from '../models/Roster.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';

export const SWAP_SHIFT_LOOKAHEAD_DAYS = 28;
const ACTIVE_SWAP_STATUSES = ['OPEN', 'ACCEPTED', 'PENDING_APPROVAL'] as const;

export const createSwapSchema = z.object({
  teamId: z.string(),
  type: z.enum(['DIRECT', 'BROADCAST']).default('BROADCAST'),
  requesterAssignmentId: z.string(),
  targetUserId: z.string().optional(),
  targetAssignmentId: z.string().optional(),
  tradePreference: z.enum(['any', 'morning_preferred', 'relief_only']).optional().default('any'),
  reasonCategory: z.string().trim().optional(),
  reason: z.string().optional(),
  expiresAt: z.string().optional(),
});

export const acceptSwapSchema = z
  .object({
    targetAssignmentId: z.string().nullish(), // Optional counter-shift for Broadcast claims; omitted/null means cover-only
  })
  .default({});

export const reviewSwapSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  supervisorNote: z.string().optional(),
  rejectionRemarks: z.string().optional(),
  remarks: z.string().optional(),
});

function getSwapLookaheadBounds(
  days = SWAP_SHIFT_LOOKAHEAD_DAYS,
  clientTodayYmd?: string
) {
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setUTCHours(0, 0, 0, 0);

  // If the client is ahead of UTC (e.g. +05:45 after local midnight), honor local today when within 1 day
  let effectiveToday = new Date(todayStart);
  if (clientTodayYmd && /^\d{4}-\d{2}-\d{2}$/.test(clientTodayYmd)) {
    const parsedClient = new Date(`${clientTodayYmd}T00:00:00.000Z`);
    const maxAheadMs = todayStart.getTime() + 24 * 60 * 60 * 1000;
    if (
      !Number.isNaN(parsedClient.getTime()) &&
      parsedClient.getTime() > effectiveToday.getTime() &&
      parsedClient.getTime() <= maxAheadMs
    ) {
      effectiveToday = parsedClient;
    }
  }

  // Only future shifts (strictly after today) are eligible for swapping
  const tomorrowStart = new Date(effectiveToday);
  tomorrowStart.setUTCDate(tomorrowStart.getUTCDate() + 1);

  const lookaheadEnd = new Date(effectiveToday);
  lookaheadEnd.setUTCDate(lookaheadEnd.getUTCDate() + days);
  lookaheadEnd.setUTCHours(23, 59, 59, 999);

  return { now, todayStart: effectiveToday, tomorrowStart, lookaheadEnd };
}

function getNormalizedUtcDate(dateValue: Date | string): Date {
  const d = new Date(dateValue);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function isSameUtcCalendarDay(
  firstDate: Date | string,
  secondDate: Date | string
): boolean {
  return (
    getNormalizedUtcDate(firstDate).getTime() ===
    getNormalizedUtcDate(secondDate).getTime()
  );
}

function withSwapPopulation<T extends mongoose.Query<any, any>>(query: T): T {
  return query
    .populate('requesterId', 'name firstName lastName email avatar roles')
    .populate('targetUserId', 'name firstName lastName email avatar roles')
    .populate('reviewedBy', 'name firstName lastName email avatar roles')
    .populate({
      path: 'requesterAssignmentId',
      populate: [
        { path: 'shiftTypeId', select: 'name shortCode startTime endTime isOvernight colorBg colorText' },
        { path: 'employeeId', select: 'name firstName lastName email avatar roles' },
      ],
    })
    .populate({
      path: 'targetAssignmentId',
      populate: [
        { path: 'shiftTypeId', select: 'name shortCode startTime endTime isOvernight colorBg colorText' },
        { path: 'employeeId', select: 'name firstName lastName email avatar roles' },
      ],
    }) as T;
}

async function validateEligibleAssignmentOrRespond(options: {
  assignmentId: string;
  teamId?: string;
  expectedOwnerId?: string;
  excludeOwnerId?: string;
  label: string;
  res: Response;
}) {
  const { assignmentId, teamId, expectedOwnerId, excludeOwnerId, label, res } = options;

  if (!Types.ObjectId.isValid(assignmentId)) {
    res.status(400).json({ error: `Invalid ${label} assignment ID` });
    return null;
  }

  const assignment = await Assignment.findById(assignmentId);
  if (!assignment) {
    res.status(404).json({ error: `${label} assignment not found` });
    return null;
  }

  if (teamId && assignment.teamId.toString() !== String(teamId)) {
    res.status(400).json({ error: `${label} assignment does not belong to the selected team` });
    return null;
  }

  if (assignment.status !== 'ASSIGNED') {
    res.status(400).json({ error: `${label} shift is no longer active (status: ${assignment.status})` });
    return null;
  }

  if (expectedOwnerId && assignment.employeeId.toString() !== String(expectedOwnerId)) {
    res.status(403).json({ error: `You can only offer shifts assigned to you` });
    return null;
  }

  if (excludeOwnerId && assignment.employeeId.toString() === String(excludeOwnerId)) {
    res.status(400).json({ error: 'Cannot propose a direct swap with your own shift' });
    return null;
  }

  const { tomorrowStart, lookaheadEnd } = getSwapLookaheadBounds();
  const assignmentDate = getNormalizedUtcDate(assignment.date);
  if (assignmentDate.getTime() < tomorrowStart.getTime()) {
    res.status(400).json({
      error: `${label} shift must be on a future date (today and past dates cannot be swapped)`,
    });
    return null;
  }

  if (assignmentDate.getTime() > lookaheadEnd.getTime()) {
    res.status(400).json({
      error: `${label} shift must be within the ${SWAP_SHIFT_LOOKAHEAD_DAYS}-day lookahead window`,
    });
    return null;
  }

  const roster = await Roster.findById(assignment.rosterId).select('status');
  if (!roster || roster.status !== 'PUBLISHED') {
    res.status(400).json({ error: 'Only shifts from published rosters can be swapped' });
    return null;
  }

  return assignment;
}

async function findOpenSwapOrRespond(
  id: string,
  actionLabel: string,
  res: Response
) {
  if (!Types.ObjectId.isValid(id)) {
    res.status(400).json({ error: 'Invalid swap request ID' });
    return null;
  }

  const swap = await SwapRequest.findById(id);
  if (!swap) {
    res.status(404).json({ error: 'Swap request not found' });
    return null;
  }

  if (swap.status !== 'OPEN') {
    res.status(400).json({ error: `Cannot ${actionLabel} swap with status: ${swap.status}` });
    return null;
  }

  if (swap.expiresAt < new Date()) {
    swap.status = 'EXPIRED';
    await swap.save();
    res.status(400).json({ error: 'This swap request has expired' });
    return null;
  }

  return swap;
}

export const getEligibleSwapShifts = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const teamId = req.query.teamId as string;
    if (!teamId || !Types.ObjectId.isValid(teamId)) {
      res.status(400).json({ error: 'Valid teamId query parameter is required' });
      return;
    }

    const parsedDays = Number(req.query.days);
    const days = Number.isFinite(parsedDays) && parsedDays > 0 ? Math.min(parsedDays, 60) : SWAP_SHIFT_LOOKAHEAD_DAYS;
    const scope = (req.query.scope as string) || 'all';
    const clientToday = typeof req.query.today === 'string' ? req.query.today : undefined;
    const { tomorrowStart, lookaheadEnd } = getSwapLookaheadBounds(days, clientToday);

    const publishedRosters = await Roster.find({
      teamId,
      status: 'PUBLISHED',
      endDate: { $gte: tomorrowStart },
      startDate: { $lte: lookaheadEnd },
    }).select('_id');

    const rosterIds = publishedRosters.map((r) => r._id);
    if (rosterIds.length === 0) {
      res.json({ myShifts: [], colleagueShifts: [], shifts: [], lookaheadDays: days });
      return;
    }

    const assignmentQuery: Record<string, unknown> = {
      teamId,
      rosterId: { $in: rosterIds },
      status: 'ASSIGNED',
      date: { $gte: tomorrowStart, $lte: lookaheadEnd },
    };

    if (scope === 'mine') {
      assignmentQuery.employeeId = req.user._id;
    } else if (scope === 'colleagues') {
      assignmentQuery.employeeId = { $ne: req.user._id };
    }

    const shifts = await Assignment.find(assignmentQuery)
      .populate('shiftTypeId', 'name shortCode startTime endTime isOvernight colorBg colorText durationHours')
      .populate('employeeId', 'name firstName lastName email avatar roles')
      .sort({ date: 1, startAt: 1 });

    const currentUserId = String(req.user._id);
    const myShifts = shifts.filter((a) => {
      const emp = a.employeeId as any;
      const empId = emp?._id ? String(emp._id) : String(emp);
      return empId === currentUserId;
    });
    const colleagueShifts = shifts.filter((a) => {
      const emp = a.employeeId as any;
      const empId = emp?._id ? String(emp._id) : String(emp);
      return empId !== currentUserId;
    });

    res.json({
      myShifts,
      colleagueShifts,
      shifts,
      lookaheadDays: days,
    });
  } catch (error) {
    next(error);
  }
};

export const getSwapRequests = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId, status, statuses, type, view, excludeRequester } = req.query;

    const query: Record<string, any> = {};
    if (teamId) query.teamId = teamId;
    if (type) query.type = type;
    if (status) {
      query.status = status;
    } else if (typeof statuses === 'string' && statuses.trim()) {
      query.status = { $in: statuses.split(',').map((s) => s.trim()).filter(Boolean) };
    }

    if (view === 'my' && req.user) {
      query.$or = [{ requesterId: req.user._id }, { targetUserId: req.user._id }];
    }

    if (excludeRequester === 'true' && req.user) {
      query.requesterId = { $ne: req.user._id };
    }

    const swaps = await withSwapPopulation(SwapRequest.find(query)).sort({ createdAt: -1 });

    res.json({ swaps });
  } catch (error) {
    next(error);
  }
};

export const getSwapRequestById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    if (!Types.ObjectId.isValid(String(id))) {
      res.status(400).json({ error: 'Invalid swap request ID' });
      return;
    }

    const swap = await withSwapPopulation(SwapRequest.findById(id));
    if (!swap) {
      res.status(404).json({ error: 'Swap request not found' });
      return;
    }

    res.json({ swap });
  } catch (error) {
    next(error);
  }
};

export const createSwapRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const {
      teamId,
      type,
      requesterAssignmentId,
      targetUserId,
      targetAssignmentId,
      tradePreference,
      reasonCategory,
      reason,
      expiresAt,
    } = req.body;

    const requesterAssignment = await validateEligibleAssignmentOrRespond({
      assignmentId: requesterAssignmentId,
      teamId,
      expectedOwnerId: String(req.user._id),
      label: 'Offered',
      res,
    });
    if (!requesterAssignment) return;

    // Prevent duplicate active swap requests for the same offered shift
    const existingActiveSwap = await SwapRequest.findOne({
      requesterAssignmentId: requesterAssignment._id,
      status: { $in: ACTIVE_SWAP_STATUSES },
    });
    if (existingActiveSwap) {
      res.status(409).json({
        error: 'An active swap request already exists for this shift',
      });
      return;
    }

    let resolvedTargetUserId: Types.ObjectId | undefined;
    let resolvedTargetAssignmentId: Types.ObjectId | undefined;

    if (type === 'DIRECT') {
      if (!targetAssignmentId) {
        res.status(400).json({
          error: 'Please select a colleague shift to trade with for direct swaps (use Broadcast for cover-only)',
        });
        return;
      }

      const targetAssignment = await validateEligibleAssignmentOrRespond({
        assignmentId: targetAssignmentId,
        teamId,
        excludeOwnerId: String(req.user._id),
        label: 'Colleague',
        res,
      });
      if (!targetAssignment) return;

      if (targetUserId && String(targetUserId) !== targetAssignment.employeeId.toString()) {
        res.status(400).json({
          error: 'Selected colleague does not match the owner of the target shift',
        });
        return;
      }

      if (!isSameUtcCalendarDay(requesterAssignment.date, targetAssignment.date)) {
        res.status(400).json({
          error: 'Shifts can only be swapped for the same day',
        });
        return;
      }

      resolvedTargetAssignmentId = targetAssignment._id;
      resolvedTargetUserId = targetAssignment.employeeId;
    }

    let defaultExpiry = new Date(requesterAssignment.startAt);
    defaultExpiry.setHours(defaultExpiry.getHours() - 2);
    if (defaultExpiry <= new Date()) {
      defaultExpiry = new Date(
        Math.max(new Date(requesterAssignment.startAt).getTime(), Date.now() + 24 * 60 * 60 * 1000)
      );
    }

    const swap = await SwapRequest.create({
      organizationId: requesterAssignment.organizationId,
      teamId,
      type,
      requesterId: req.user._id,
      requesterAssignmentId: requesterAssignment._id,
      targetUserId: resolvedTargetUserId,
      targetAssignmentId: resolvedTargetAssignmentId,
      tradePreference: tradePreference || 'any',
      reasonCategory: reasonCategory || undefined,
      status: 'OPEN',
      reason,
      expiresAt: expiresAt ? new Date(expiresAt) : defaultExpiry,
    });

    if (type === 'DIRECT' && resolvedTargetUserId) {
      await Notification.create({
        userId: resolvedTargetUserId,
        organizationId: requesterAssignment.organizationId,
        type: 'SWAP_REQUESTED',
        title: 'New Shift Swap Offer',
        message: `${req.user.name} sent you a direct shift swap request.`,
        data: { swapId: swap._id, teamId, entityType: 'SWAP_REQUEST' },
      });
    }

    res.status(201).json({
      success: true,
      message: 'Swap request created successfully',
      swap,
    });
  } catch (error) {
    next(error);
  }
};

export const acceptSwapRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const { id } = req.params;
    const { targetAssignmentId } = req.body ?? {};

    const swap = await findOpenSwapOrRespond(String(id), 'accept', res);
    if (!swap) return;

    const { tomorrowStart } = getSwapLookaheadBounds();

    // Ensure requester's offered shift still exists, is in the future, and is still assigned to requester
    const reqAssignment = await Assignment.findById(swap.requesterAssignmentId);
    if (
      !reqAssignment ||
      reqAssignment.status !== 'ASSIGNED' ||
      reqAssignment.employeeId.toString() !== swap.requesterId.toString() ||
      getNormalizedUtcDate(reqAssignment.date).getTime() < tomorrowStart.getTime()
    ) {
      res.status(400).json({ error: 'The requester shift is no longer available for swapping' });
      return;
    }

    if (swap.type === 'DIRECT') {
      if (swap.targetUserId?.toString() !== String(req.user._id)) {
        res.status(403).json({ error: 'You are not the designated recipient of this swap request' });
        return;
      }

      if (swap.targetAssignmentId) {
        const targetAssignment = await Assignment.findById(swap.targetAssignmentId);
        if (
          !targetAssignment ||
          targetAssignment.status !== 'ASSIGNED' ||
          targetAssignment.employeeId.toString() !== String(req.user._id) ||
          getNormalizedUtcDate(targetAssignment.date).getTime() < tomorrowStart.getTime()
        ) {
          res.status(400).json({ error: 'Your target shift is no longer eligible for swapping' });
          return;
        }
        if (!isSameUtcCalendarDay(reqAssignment.date, targetAssignment.date)) {
          res.status(400).json({ error: 'Shifts can only be swapped for the same day' });
          return;
        }
      }
    } else {
      // Broadcast claim
      if (swap.requesterId.toString() === String(req.user._id)) {
        res.status(400).json({ error: 'You cannot claim your own broadcast' });
        return;
      }

      if (targetAssignmentId) {
        if (swap.tradePreference === 'relief_only') {
          res.status(400).json({
            error: 'This broadcast notice only requests shift coverage (no trade shift)',
          });
          return;
        }

        const offeredShift = await validateEligibleAssignmentOrRespond({
          assignmentId: String(targetAssignmentId),
          teamId: swap.teamId.toString(),
          expectedOwnerId: String(req.user._id),
          label: 'Counter-offer',
          res,
        });
        if (!offeredShift) return;

        if (!isSameUtcCalendarDay(reqAssignment.date, offeredShift.date)) {
          res.status(400).json({ error: 'Shifts can only be swapped for the same day' });
          return;
        }

        swap.targetAssignmentId = offeredShift._id;
      } else {
        swap.targetAssignmentId = undefined;
      }

      swap.targetUserId = new Types.ObjectId(req.user._id);
    }

    // Advance to Phase 2: In review (awaiting supervisor/in-charge decision)
    swap.status = 'PENDING_APPROVAL';
    await swap.save();

    await Notification.create({
      userId: swap.requesterId,
      organizationId: swap.organizationId,
      type: 'SWAP_ACCEPTED',
      title: 'Shift Swap Accepted',
      message: `${req.user.name} accepted your shift swap. It is now awaiting in-charge approval.`,
      data: { swapId: swap._id, teamId: swap.teamId, entityType: 'SWAP_REQUEST' },
    });

    res.json({
      success: true,
      message: 'Swap accepted and submitted for supervisor approval',
      swap,
    });
  } catch (error) {
    next(error);
  }
};

export const reviewSwapRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const { id } = req.params;
    const { action, supervisorNote, rejectionRemarks, remarks } = req.body;
    const resolvedNote = (supervisorNote || rejectionRemarks || remarks || '').trim();

    if (!Types.ObjectId.isValid(String(id))) {
      res.status(400).json({ error: 'Invalid swap request ID' });
      return;
    }

    const swap = await SwapRequest.findById(id);
    if (!swap) {
      res.status(404).json({ error: 'Swap request not found' });
      return;
    }

    if (swap.status !== 'PENDING_APPROVAL' && swap.status !== 'ACCEPTED') {
      res.status(400).json({ error: `Swap cannot be reviewed in status: ${swap.status}` });
      return;
    }

    if (action === 'REJECT') {
      if (!resolvedNote) {
        res.status(400).json({ error: 'Rejection remarks are required when rejecting a swap' });
        return;
      }

      swap.status = 'REJECTED';
      swap.supervisorNote = resolvedNote;
      swap.reviewedBy = new Types.ObjectId(req.user._id);
      swap.reviewedAt = new Date();
      await swap.save();

      await Notification.create([
        {
          userId: swap.requesterId,
          organizationId: swap.organizationId,
          type: 'SWAP_REJECTED',
          title: 'Shift Swap Rejected',
          message: `Your shift swap was rejected by supervisor: ${resolvedNote}`,
          data: { swapId: swap._id, teamId: swap.teamId, entityType: 'SWAP_REQUEST' },
        },
        ...(swap.targetUserId
          ? [
              {
                userId: swap.targetUserId,
                organizationId: swap.organizationId,
                type: 'SWAP_REJECTED' as const,
                title: 'Shift Swap Rejected',
                message: `A shift swap you accepted was rejected by supervisor: ${resolvedNote}`,
                data: { swapId: swap._id, teamId: swap.teamId, entityType: 'SWAP_REQUEST' },
              },
            ]
          : []),
      ]);

      res.json({ success: true, message: 'Swap request rejected', swap });
      return;
    }

    // APPROVAL: Perform Atomic Assignment Exchange
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { tomorrowStart } = getSwapLookaheadBounds();
      const reqAssignment = await Assignment.findById(swap.requesterAssignmentId).session(session);
      if (!reqAssignment || reqAssignment.status !== 'ASSIGNED') {
        throw new Error('Requester assignment record is no longer active');
      }
      if (getNormalizedUtcDate(reqAssignment.date).getTime() < tomorrowStart.getTime()) {
        throw new Error('Cannot approve swap for a shift on today or a past date');
      }
      if (reqAssignment.employeeId.toString() !== swap.requesterId.toString()) {
        throw new Error('Requester no longer owns the offered shift assignment');
      }

      if (swap.targetAssignmentId) {
        // Two-way trade
        const targetAssignment = await Assignment.findById(swap.targetAssignmentId).session(session);
        if (!targetAssignment || targetAssignment.status !== 'ASSIGNED') {
          throw new Error('Target assignment record is no longer active');
        }
        if (getNormalizedUtcDate(targetAssignment.date).getTime() < tomorrowStart.getTime()) {
          throw new Error('Cannot approve swap involving a colleague shift on today or a past date');
        }
        if (!isSameUtcCalendarDay(reqAssignment.date, targetAssignment.date)) {
          throw new Error('Shifts can only be swapped for the same day');
        }
        if (swap.targetUserId && targetAssignment.employeeId.toString() !== swap.targetUserId.toString()) {
          throw new Error('Counterpart no longer owns the target shift assignment');
        }

        const originalReqEmployee = reqAssignment.employeeId;
        const originalTargetEmployee = targetAssignment.employeeId;

        reqAssignment.employeeId = originalTargetEmployee;
        reqAssignment.source = 'SWAP';
        await reqAssignment.save({ session });

        targetAssignment.employeeId = originalReqEmployee;
        targetAssignment.source = 'SWAP';
        await targetAssignment.save({ session });
      } else if (swap.targetUserId) {
        // One-way shift transfer / cover-only claim
        reqAssignment.employeeId = swap.targetUserId;
        reqAssignment.source = 'SWAP';
        await reqAssignment.save({ session });
      } else {
        throw new Error('No colleague is assigned to take over this swap');
      }

      swap.status = 'APPROVED';
      if (resolvedNote) {
        swap.supervisorNote = resolvedNote;
      }
      swap.reviewedBy = new Types.ObjectId(req.user._id);
      swap.reviewedAt = new Date();
      await swap.save({ session });

      await AuditLog.create(
        [
          {
            organizationId: swap.organizationId,
            actorId: req.user._id,
            action: 'SWAP.APPROVE',
            resourceType: 'SwapRequest',
            resourceId: swap._id.toString(),
            metadata: {
              requesterId: swap.requesterId,
              targetUserId: swap.targetUserId,
              requesterAssignmentId: swap.requesterAssignmentId,
              targetAssignmentId: swap.targetAssignmentId,
            },
          },
        ],
        { session }
      );

      await session.commitTransaction();
      session.endSession();

      await Notification.create([
        {
          userId: swap.requesterId,
          organizationId: swap.organizationId,
          type: 'SWAP_APPROVED',
          title: 'Shift Swap Approved',
          message: 'Your shift swap was approved by supervisor and your schedule is updated.',
          data: { swapId: swap._id, teamId: swap.teamId, entityType: 'SWAP_REQUEST' },
        },
        ...(swap.targetUserId
          ? [
              {
                userId: swap.targetUserId,
                organizationId: swap.organizationId,
                type: 'SWAP_APPROVED' as const,
                title: 'Shift Swap Approved',
                message: 'The shift swap was approved and your schedule has been updated.',
                data: { swapId: swap._id, teamId: swap.teamId, entityType: 'SWAP_REQUEST' },
              },
            ]
          : []),
      ]);

      res.json({
        success: true,
        message: 'Shift swap approved and assignments reconciled atomically',
        swap,
      });
    } catch (err: any) {
      await session.abortTransaction();
      session.endSession();
      res.status(409).json({ error: err.message || 'Failed to reconcile shift swap' });
    }
  } catch (error) {
    next(error);
  }
};

export const cancelSwapRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const { id } = req.params;
    const swap = await SwapRequest.findById(id);
    if (!swap) {
      res.status(404).json({ error: 'Swap request not found' });
      return;
    }

    if (swap.requesterId.toString() !== String(req.user._id)) {
      res.status(403).json({ error: 'Only the requester can withdraw this swap request' });
      return;
    }

    if (['APPROVED', 'REJECTED', 'DECLINED', 'WITHDRAWN', 'EXPIRED'].includes(swap.status)) {
      res.status(400).json({ error: 'Cannot cancel a resolved swap request' });
      return;
    }

    swap.status = 'WITHDRAWN';
    await swap.save();

    res.json({ success: true, message: 'Swap request withdrawn successfully', swap });
  } catch (error) {
    next(error);
  }
};

export const declineSwapRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const swap = await findOpenSwapOrRespond(String(req.params.id), 'decline', res);
    if (!swap) return;

    if (swap.type !== 'DIRECT') {
      res.status(400).json({ error: 'Only direct swap requests can be declined' });
      return;
    }

    if (swap.targetUserId?.toString() !== String(req.user._id)) {
      res.status(403).json({ error: 'You are not the designated recipient of this swap request' });
      return;
    }

    swap.status = 'DECLINED';
    await swap.save();

    await Notification.create({
      userId: swap.requesterId,
      organizationId: swap.organizationId,
      type: 'SWAP_REJECTED',
      title: 'Shift Swap Declined',
      message: `${req.user.name} declined your shift swap request.`,
      data: { swapId: swap._id, teamId: swap.teamId, entityType: 'SWAP_REQUEST' },
    });

    res.json({
      success: true,
      message: 'Swap request declined',
      swap,
    });
  } catch (error) {
    next(error);
  }
};
