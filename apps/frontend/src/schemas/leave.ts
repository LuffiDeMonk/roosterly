import { z } from 'zod';

export const createLeaveFormSchema = z.object({
  leaveType: z.enum(['ANNUAL', 'SICK', 'CASUAL', 'MATERNITY', 'PATERNITY', 'UNPAID', 'OTHER'], {
    message: 'Please select a valid leave category',
  }),
  startDate: z.string().min(1, 'Start date is required'),
  endDate: z.string().min(1, 'End date is required'),
  reason: z.string().min(3, 'Reason must be at least 3 characters'),
}).refine((data) => new Date(data.endDate) >= new Date(data.startDate), {
  message: 'End date cannot be earlier than start date',
  path: ['endDate'],
});

export type CreateLeaveFormValues = z.infer<typeof createLeaveFormSchema>;

export const availabilityFormSchema = z.object({
  preferredWorkingDays: z.array(z.number()),
  avoidWorkingDays: z.array(z.number()),
  maxHoursPerWeek: z.number().min(1).max(80),
  notes: z.string().optional(),
});

export type AvailabilityFormValues = z.infer<typeof availabilityFormSchema>;
