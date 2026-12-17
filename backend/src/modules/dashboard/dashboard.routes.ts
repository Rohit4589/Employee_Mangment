import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { authorize } from '../../middlewares/rbac.middleware.js';
import {
  adminDashboardController,
  employeeDashboardController,
} from './dashboard.controller.js';

export const dashboardRouter = Router();

dashboardRouter.use(authenticate);

dashboardRouter.get('/admin', authorize('ADMIN'), adminDashboardController);
dashboardRouter.get('/employee', authorize('EMPLOYEE', 'ADMIN'), employeeDashboardController);
