import { z } from 'zod';

export const payrollListQuerySchema = z.object({
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(2000).max(2100).optional(),
  status: z.enum(['DRAFT', 'PROCESSED', 'PAID']).optional(),
  employeeId: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export const generatePayrollSchema = z.object({
  month: z.coerce.number().int().min(1).max(12),
  year: z.coerce.number().int().min(2000).max(2100),
});

export const payrollIdParamSchema = z.object({
  id: z.string().uuid('Invalid payroll ID'),
});

export const updatePayrollStatusSchema = z.object({
  status: z.enum(['DRAFT', 'PROCESSED', 'PAID']),
});

export type PayrollListQuery = z.infer<typeof payrollListQuerySchema>;
export type GeneratePayrollInput = z.infer<typeof generatePayrollSchema>;
