import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { ShiftType } from '../models/ShiftType.js';
import { Team } from '../models/Team.js';

export const createShiftTypeSchema = z.object({
  teamId: z.string().optional(),
  name: z.string().min(2, 'Name is required'),
  shortCode: z.string().min(1).max(5).toUpperCase(),
  startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Invalid time format (HH:mm)'),
  durationHours: z.number().min(0.5).max(24),
  isOvernight: z.boolean().default(false),
  colorBg: z.string().default('#E0F2FE'),
  colorText: z.string().default('#0369A1'),
  description: z.string().optional(),
});

export const DEFAULT_CLINICAL_SHIFTS = [
  {
    name: 'Morning Shift',
    shortCode: 'M',
    startTime: '07:00',
    endTime: '15:30',
    durationHours: 8,
    isOvernight: false,
    colorBg: '#E0F2FE',
    colorText: '#0284C7',
    description: 'Day shift covering morning clinical handover, patient rounds, and medication passes.',
  },
  {
    name: 'Evening Shift',
    shortCode: 'E',
    startTime: '15:00',
    endTime: '23:30',
    durationHours: 8,
    isOvernight: false,
    colorBg: '#FEF3C7',
    colorText: '#D97706',
    description: 'Afternoon and evening shift covering visiting hours and evening care.',
  },
  {
    name: 'Night Shift',
    shortCode: 'N',
    startTime: '23:00',
    endTime: '07:30',
    durationHours: 8,
    isOvernight: true,
    colorBg: '#EDE9FE',
    colorText: '#7C3AED',
    description: 'Overnight shift ensuring continuous clinical monitoring and overnight patient safety.',
  },
];

export const updateShiftTypeSchema = createShiftTypeSchema.partial();

export const getShiftTypes = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const teamId = req.query.teamId as string;
    const organizationId = req.query.organizationId as string;

    const query: Record<string, any> = { active: true };
    if (teamId) {
      query.$or = [{ teamId }, { teamId: { $exists: false } }, { teamId: null }];
    } else if (organizationId) {
      query.organizationId = organizationId;
    }

    const shiftTypes = await ShiftType.find(query).sort({ startTime: 1 });
    res.json({ shiftTypes });
  } catch (error) {
    next(error);
  }
};

export const createShiftType = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const {
      teamId,
      name,
      shortCode,
      startTime,
      endTime,
      durationHours,
      isOvernight,
      colorBg,
      colorText,
      description,
    } = req.body;

    let organizationId = req.body.organizationId;
    if (teamId && !organizationId) {
      const team = await Team.findById(teamId);
      if (team) {
        organizationId = team.organizationId;
      }
    }

    if (!organizationId) {
      res.status(400).json({ error: 'Organization context required' });
      return;
    }

    const shiftType = await ShiftType.create({
      organizationId,
      teamId,
      name,
      shortCode,
      startTime,
      endTime,
      durationHours,
      isOvernight,
      colorBg,
      colorText,
      description,
      active: true,
    });

    res.status(201).json({
      success: true,
      message: 'Shift type created successfully',
      shiftType,
    });
  } catch (error) {
    next(error);
  }
};

export const seedDefaultShiftTypes = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { teamId } = req.body;
    if (!teamId) {
      res.status(400).json({ error: 'teamId is required' });
      return;
    }

    const team = await Team.findById(teamId);
    if (!team) {
      res.status(404).json({ error: 'Team not found' });
      return;
    }

    const existingCount = await ShiftType.countDocuments({
      teamId: team._id,
      active: true,
    });

    if (existingCount > 0) {
      const shiftTypes = await ShiftType.find({ teamId: team._id, active: true }).sort({ startTime: 1 });
      res.json({
        success: true,
        message: 'Shift types already exist for this ward',
        shiftTypes,
      });
      return;
    }

    const created = await Promise.all(
      DEFAULT_CLINICAL_SHIFTS.map((s) =>
        ShiftType.create({
          ...s,
          organizationId: team.organizationId,
          teamId: team._id,
          active: true,
        })
      )
    );

    res.status(201).json({
      success: true,
      message: 'Standard clinical shift templates created successfully',
      shiftTypes: created,
    });
  } catch (error) {
    next(error);
  }
};

export const updateShiftType = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const shiftType = await ShiftType.findByIdAndUpdate(id, req.body, { new: true });
    if (!shiftType) {
      res.status(404).json({ error: 'Shift type not found' });
      return;
    }

    res.json({
      message: 'Shift type updated successfully',
      shiftType,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteShiftType = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const shiftType = await ShiftType.findByIdAndUpdate(id, { active: false }, { new: true });
    if (!shiftType) {
      res.status(404).json({ error: 'Shift type not found' });
      return;
    }

    res.json({ message: 'Shift type deactivated successfully' });
  } catch (error) {
    next(error);
  }
};
