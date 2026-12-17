import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  createEmployeeController,
  getEmployeeController,
  listEmployeesController,
  updateEmployeeController,
  updateEmployeeStatusController,
} from './employees.controller.js';
import {
  createEmployeeSchema,
  employeeIdParamSchema,
  listEmployeesQuerySchema,
  updateEmployeeSchema,
  updateEmployeeStatusSchema,
} from './employees.schema.js';

export const employeesRouter = Router();

employeesRouter.use(authenticate, authorize('ADMIN'));

employeesRouter.get('/', validate({ query: listEmployeesQuerySchema }), listEmployeesController);
employeesRouter.get('/:id', validate({ params: employeeIdParamSchema }), getEmployeeController);
employeesRouter.post('/', validate({ body: createEmployeeSchema }), createEmployeeController);
employeesRouter.patch(
  '/:id',
  validate({ params: employeeIdParamSchema, body: updateEmployeeSchema }),
  updateEmployeeController,
);
employeesRouter.patch(
  '/:id/status',
  validate({ params: employeeIdParamSchema, body: updateEmployeeStatusSchema }),
  updateEmployeeStatusController,
);
