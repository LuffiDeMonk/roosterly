import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import { Availability } from '../models/Availability.js';
import { Membership } from '../models/Membership.js';
import { Team } from '../models/Team.js';

export const updateAvailabilitySchema = z.object({
  teamId: z.string().optional(),
  unavailableDates: z.array(z.string()).default([]),
  preferredWorkingDays: z.array(z.number().min(0).max(6)).default([1, 2, 3, 4, 5]),
  avoidWorkingDays: z.array(z.number().min(0).max(6)).default([]),
  preferredShiftTypeIds: z.array(z.string()).default([]),
  avoidShiftTypeIds: z.array(z.string()).default([]),
  maxHoursPerWeek: z.number().min(1).max(80).optional(),
  notes: z.string().optional(),
});

export const getMyAvailability = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const employeeId = (req.query.employeeId as string) || req.user._id;

    // Check if viewing someone else's availability - must be supervisor
    if (employeeId !== req.user._id) {
      const isSupervisor = req.user.roles?.includes('SUPERVISOR') || req.user.roles?.includes('ORG_ADMIN');
      if (!isSupervisor) {
        res.status(403).json({ error: 'Permission denied to view other employee availability' });
        return;
      }
    }

    let availability = await Availability.findOne({ employeeId })
      .populate('preferredShiftTypeIds', 'name shortCode startTime endTime colorBg colorText')
      .populate('avoidShiftTypeIds', 'name shortCode startTime endTime colorBg colorText');

    if (!availability) {
      // Default empty availability
      availability = {
        employeeId: new Types.ObjectId(employeeId),
        unavailableDates: [],
        preferredWorkingDays: [1, 2, 3, 4, 5],
        avoidWorkingDays: [],
        preferredShiftTypeIds: [],
        avoidShiftTypeIds: [],
        maxHoursPerWeek: 40,
        notes: '',
      } as any;
    }

    res.json({
      success: true,
      availability,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMyAvailability = async (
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
      unavailableDates,
      preferredWorkingDays,
      avoidWorkingDays,
      preferredShiftTypeIds,
      avoidShiftTypeIds,
      maxHoursPerWeek,
      notes,
    } = req.body;

    // Determine organizationId
    let organizationId: any;
    if (teamId) {
      const team = await Team.findById(teamId);
      if (team) organizationId = team.organizationId;
    }

    if (!organizationId) {
      const membership = await Membership.findOne({ userId: req.user._id, status: 'ACTIVE' });
      if (membership) {
        organizationId = membership.organizationId;
      }
    }

    if (!organizationId) {
      res.status(400).json({ error: 'Active organization context required to set availability' });
      return;
    }

    const formattedDates = (unavailableDates || []).map((d: string) => {
      const date = new Date(d);
      date.setUTCHours(0, 0, 0, 0);
      return date;
    });

    const availability = await Availability.findOneAndUpdate(
      { employeeId: req.user._id },
      {
        organizationId,
        employeeId: req.user._id,
        unavailableDates: formattedDates,
        preferredWorkingDays,
        avoidWorkingDays,
        preferredShiftTypeIds: (preferredShiftTypeIds || []).map((id: string) => new Types.ObjectId(id)),
        avoidShiftTypeIds: (avoidShiftTypeIds || []).map((id: string) => new Types.ObjectId(id)),
        maxHoursPerWeek: maxHoursPerWeek || 40,
        notes,
        effectiveFrom: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .populate('preferredShiftTypeIds', 'name shortCode startTime endTime colorBg colorText')
      .populate('avoidShiftTypeIds', 'name shortCode startTime endTime colorBg colorText');

    res.json({
      success: true,
      message: 'Availability preferences updated successfully',
      availability,
    });
  } catch (error) {
    next(error);
  }
};

export const getTeamAvailability = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId } = req.query;
    if (!teamId) {
      res.status(400).json({ error: 'teamId is required' });
      return;
    }

    const members = await Membership.find({ teamId, status: 'ACTIVE' }).populate('userId', 'name email avatar roles');
    const userIds = members.map((m) => m.userId);

    const availabilities = await Availability.find({ employeeId: { $in: userIds } })
      .populate('preferredShiftTypeIds', 'name shortCode startTime endTime colorBg colorText')
      .populate('avoidShiftTypeIds', 'name shortCode startTime endTime colorBg colorText');

    const result = members.map((member) => {
      const user = member.userId as any;
      const avail = availabilities.find((a) => a.employeeId.toString() === user._id.toString());
      return {
        member: {
          _id: member._id,
          userId: user._id,
          name: user.name,
          email: user.email,
          avatar: user.avatar,
          teamRole: member.role,
        },
        availability: avail || {
          unavailableDates: [],
          preferredWorkingDays: [1, 2, 3, 4, 5],
          avoidWorkingDays: [],
          preferredShiftTypeIds: [],
          avoidShiftTypeIds: [],
          maxHoursPerWeek: 40,
        },
      };
    });

    res.json({
      success: true,
      teamAvailability: result,
    });
  } catch (error) {
    next(error);
  }
};
