import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  generatePayrollController,
  getMyCurrentSalaryController,
  getMyPayrollHistoryController,
  listPayrollsController,
  updatePayrollStatusController,
} from './payroll.controller.js';
import {
  generatePayrollSchema,
  payrollIdParamSchema,
  payrollListQuerySchema,
  updatePayrollStatusSchema,
} from './payroll.schema.js';

export const payrollRouter = Router();

payrollRouter.use(authenticate);

// Employee self-service salary endpoints
payrollRouter.get('/me/current', authorize('EMPLOYEE', 'ADMIN'), getMyCurrentSalaryController);
payrollRouter.get('/me/history', authorize('EMPLOYEE', 'ADMIN'), getMyPayrollHistoryController);

// Admin payroll management endpoints
payrollRouter.get(
  '/',
  authorize('ADMIN'),
  validate({ query: payrollListQuerySchema }),
  listPayrollsController,
);
payrollRouter.post(
  '/generate',
  authorize('ADMIN'),
  validate({ body: generatePayrollSchema }),
  generatePayrollController,
);
payrollRouter.patch(
  '/:id/status',
  authorize('ADMIN'),
  validate({ params: payrollIdParamSchema, body: updatePayrollStatusSchema }),
  updatePayrollStatusController,
);
