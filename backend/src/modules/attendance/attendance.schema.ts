import { z } from 'zod';

export const punchBodySchema = z.object({
  notes: z.string().trim().max(500).optional(),
});

export const myAttendanceQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const adminAttendanceQuerySchema = z.object({
  search: z.string().trim().optional(),
  employeeId: z.string().uuid().optional(),
  department: z.string().trim().optional(),
  status: z.enum(['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE']).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const adminUpsertAttendanceSchema = z.object({
  employeeId: z.string().uuid(),
  workDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  punchInAt: z.string().datetime().nullable().optional(),
  punchOutAt: z.string().datetime().nullable().optional(),
  status: z.enum(['PRESENT', 'LATE', 'HALF_DAY', 'ABSENT', 'ON_LEAVE']),
  notes: z.string().trim().max(500).optional().nullable(),
});

export type MyAttendanceQuery = z.infer<typeof myAttendanceQuerySchema>;
export type AdminAttendanceQuery = z.infer<typeof adminAttendanceQuerySchema>;
export type AdminUpsertAttendanceInput = z.infer<typeof adminUpsertAttendanceSchema>;
