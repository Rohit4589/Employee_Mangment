import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  adminUpsertAttendanceController,
  getMyAttendanceController,
  getMyTodayController,
  listAdminAttendanceController,
  punchInController,
  punchOutController,
} from './attendance.controller.js';
import {
  adminAttendanceQuerySchema,
  adminUpsertAttendanceSchema,
  myAttendanceQuerySchema,
  punchBodySchema,
} from './attendance.schema.js';

export const attendanceRouter = Router();

attendanceRouter.use(authenticate);

// Employee self-service attendance endpoints (Admins with employee profile can also use or Employees)
attendanceRouter.get('/me/today', authorize('EMPLOYEE', 'ADMIN'), getMyTodayController);
attendanceRouter.get(
  '/me',
  authorize('EMPLOYEE', 'ADMIN'),
  validate({ query: myAttendanceQuerySchema }),
  getMyAttendanceController,
);
attendanceRouter.post(
  '/punch-in',
  authorize('EMPLOYEE', 'ADMIN'),
  validate({ body: punchBodySchema }),
  punchInController,
);
attendanceRouter.post(
  '/punch-out',
  authorize('EMPLOYEE', 'ADMIN'),
  validate({ body: punchBodySchema }),
  punchOutController,
);

// Admin attendance logs & manual overrides
attendanceRouter.get(
  '/',
  authorize('ADMIN'),
  validate({ query: adminAttendanceQuerySchema }),
  listAdminAttendanceController,
);
attendanceRouter.put(
  '/admin/upsert',
  authorize('ADMIN'),
  validate({ body: adminUpsertAttendanceSchema }),
  adminUpsertAttendanceController,
);
