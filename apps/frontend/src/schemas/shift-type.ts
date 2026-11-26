import { z } from 'zod';

export const createShiftTypeFormSchema = z
  .object({
    name: z.string().min(2, 'Name must be at least 2 characters'),
    shortCode: z.string().min(1, 'Code required').max(5, 'Max 5 characters'),
    startTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Valid time format required (HH:mm)'),
    endTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Valid time format required (HH:mm)'),
    durationHours: z.number().min(0.5, 'Minimum 0.5 hours').max(24, 'Maximum 24 hours'),
    isOvernight: z.boolean(),
    colorBg: z.string(),
    colorText: z.string(),
    description: z.string().optional(),
  })
  .refine(
    (data) => {
      const [sh, sm] = data.startTime.split(':').map(Number);
      const [eh, em] = data.endTime.split(':').map(Number);
      return eh * 60 + em > sh * 60 + sm;
    },
    {
      message: 'End time must be after start time',
      path: ['endTime'],
    }
  );

export type CreateShiftTypeFormValues = z.infer<typeof createShiftTypeFormSchema>;
