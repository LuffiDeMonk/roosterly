import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { LeaveRequest } from '../models/LeaveRequest.js';
import { Assignment } from '../models/Assignment.js';
import { SwapRequest } from '../models/SwapRequest.js';
import { Membership } from '../models/Membership.js';
import { Team } from '../models/Team.js';
import { Notification } from '../models/Notification.js';
import { AuditLog } from '../models/AuditLog.js';

export const createLeaveSchema = z.object({
  teamId: z.string(),
  leaveType: z.enum(['ANNUAL', 'SICK', 'CASUAL', 'MATERNITY', 'PATERNITY', 'UNPAID', 'OTHER']).default('ANNUAL'),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
});

export const reviewLeaveSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  reviewNotes: z.string().optional(),
});

export const createLeaveRequest = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const { teamId, leaveType, startDate, endDate, reason } = req.body;

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Ward not found' });
      return;
    }

    const membership = await Membership.findOne({
      userId: req.user._id,
      teamId: team._id,
      status: 'ACTIVE',
    });

    if (!membership) {
      res.status(403).json({ error: 'You are not an active member of this ward' });
      return;
    }

    const start = new Date(startDate);
    start.setUTCHours(0, 0, 0, 0);

    const end = new Date(endDate);
    end.setUTCHours(23, 59, 59, 999);

    if (end < start) {
      res.status(400).json({ error: 'End date cannot be earlier than start date' });
      return;
    }

    // Check for overlapping pending or approved leave requests
    const overlapping = await LeaveRequest.findOne({
      employeeId: req.user._id,
      status: { $in: ['PENDING', 'APPROVED'] },
      $or: [
        { startDate: { $lte: end }, endDate: { $gte: start } },
      ],
    });

    if (overlapping) {
      res.status(409).json({
        error: `You already have a ${overlapping.status.toLowerCase()} leave request covering this date range (${overlapping.startDate.toISOString().split('T')[0]} to ${overlapping.endDate.toISOString().split('T')[0]}).`,
      });
      return;
    }

    const diffMs = end.getTime() - start.getTime();
    const totalDays = Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));

    const leaveRequest = await LeaveRequest.create({
      organizationId: team.organizationId,
      employeeId: req.user._id,
      leaveType,
      startDate: start,
      endDate: end,
      totalDays,
      reason,
      status: 'PENDING',
    });

    // Notify team supervisors
    const userName = req.user.name || 'An employee';
    const supervisors = await Membership.find({
      teamId: team._id,
      role: { $in: ['ADMIN', 'SUPERVISOR'] },
      status: 'ACTIVE',
    });

    const notifications = supervisors.map((s) => ({
      userId: s.userId,
      organizationId: team.organizationId,
      type: 'LEAVE_REQUESTED',
      title: 'New Leave Request',
      message: `${userName} submitted a ${leaveType.toLowerCase()} leave request for ${totalDays} day(s).`,
      data: { leaveId: leaveRequest._id, teamId: team._id },
    }));

    if (notifications.length > 0) {
      await Notification.insertMany(notifications);
    }

    res.status(201).json({
      success: true,
      message: 'Leave request submitted successfully',
      leaveRequest,
    });
  } catch (error) {
    next(error);
  }
};

export const getLeaveRequests = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId, status, view } = req.query;

    const query: Record<string, any> = {};

    if (status) {
      query.status = status;
    }

    if (view === 'my' && req.user) {
      query.employeeId = req.user._id;
    } else if (teamId) {
      // Find all employees belonging to this team
      const members = await Membership.find({ teamId, status: 'ACTIVE' });
      const userIds = members.map((m) => m.userId);
      query.employeeId = { $in: userIds };
    }

    const leaveRequests = await LeaveRequest.find(query)
      .populate('employeeId', 'name email avatar roles')
      .populate('reviewedBy', 'name email avatar roles')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      leaveRequests,
    });
  } catch (error) {
    next(error);
  }
};

export const reviewLeaveRequest = async (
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
    const { status, reviewNotes } = req.body;

    const leaveRequest = await LeaveRequest.findById(id);
    if (!leaveRequest) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    if (leaveRequest.status !== 'PENDING') {
      res.status(400).json({ error: `Cannot review leave request in ${leaveRequest.status} state` });
      return;
    }

    leaveRequest.status = status;
    leaveRequest.reviewedBy = new Types.ObjectId(req.user._id);
    leaveRequest.reviewedAt = new Date();
    if (reviewNotes) {
      leaveRequest.reviewNotes = reviewNotes;
    }
    await leaveRequest.save();

    // If leave is approved, automatically remove shift assignments between leave dates
    if (status === 'APPROVED') {
      const start = new Date(leaveRequest.startDate);
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(leaveRequest.endDate);
      end.setUTCHours(23, 59, 59, 999);

      const matchingAssignments = await Assignment.find({
        employeeId: leaveRequest.employeeId,
        $or: [
          { date: { $gte: start, $lte: end } },
          { startAt: { $gte: start, $lte: end } },
        ],
      });

      if (matchingAssignments.length > 0) {
        const assignmentIds = matchingAssignments.map((a) => a._id);

        await SwapRequest.updateMany(
          {
            $or: [
              { requesterAssignmentId: { $in: assignmentIds } },
              { targetAssignmentId: { $in: assignmentIds } },
            ],
            status: { $in: ['OPEN', 'ACCEPTED', 'PENDING_APPROVAL'] },
          },
          {
            status: 'WITHDRAWN',
            supervisorNote: 'Automatically withdrawn due to approved leave.',
          }
        );

        await Assignment.deleteMany({
          _id: { $in: assignmentIds },
        });

        await AuditLog.create({
          organizationId: leaveRequest.organizationId,
          actorId: req.user._id,
          action: 'ASSIGNMENT.REMOVE_ON_LEAVE',
          resourceType: 'Assignment',
          resourceId: leaveRequest._id.toString(),
          metadata: {
            employeeId: leaveRequest.employeeId,
            removedCount: matchingAssignments.length,
            startDate: start,
            endDate: end,
          },
        });
      }
    }

    // Notify employee
    const reviewerName = req.user.name || 'Supervisor';
    await Notification.create({
      userId: leaveRequest.employeeId,
      organizationId: leaveRequest.organizationId,
      type: status === 'APPROVED' ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED',
      title: `Leave Request ${status === 'APPROVED' ? 'Approved' : 'Rejected'}`,
      message: `Your ${leaveRequest.leaveType.toLowerCase()} leave request has been ${status.toLowerCase()} by ${reviewerName}.`,
      data: { leaveId: leaveRequest._id },
    });

    await AuditLog.create({
      organizationId: leaveRequest.organizationId,
      actorId: req.user._id,
      action: status === 'APPROVED' ? 'LEAVE.APPROVE' : 'LEAVE.REJECT',
      resourceType: 'LeaveRequest',
      resourceId: leaveRequest._id.toString(),
      metadata: {
        employeeId: leaveRequest.employeeId,
        totalDays: leaveRequest.totalDays,
        reviewNotes,
      },
    });

    res.json({
      success: true,
      message: `Leave request ${status.toLowerCase()} successfully`,
      leaveRequest,
    });
  } catch (error) {
    next(error);
  }
};

export const cancelLeaveRequest = async (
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
    const leaveRequest = await LeaveRequest.findById(id);
    if (!leaveRequest) {
      res.status(404).json({ error: 'Leave request not found' });
      return;
    }

    if (leaveRequest.employeeId.toString() !== req.user._id.toString()) {
      res.status(403).json({ error: 'You can only cancel your own leave requests' });
      return;
    }

    if (leaveRequest.status !== 'PENDING') {
      res.status(400).json({ error: `Cannot cancel leave request in ${leaveRequest.status} state` });
      return;
    }

    leaveRequest.status = 'CANCELLED';
    await leaveRequest.save();

    res.json({
      success: true,
      message: 'Leave request cancelled successfully',
      leaveRequest,
    });
  } catch (error) {
    next(error);
  }
};
