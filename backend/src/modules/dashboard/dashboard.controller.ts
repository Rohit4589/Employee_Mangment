import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as dashboardService from './dashboard.service.js';

export async function adminDashboardController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await dashboardService.getAdminDashboard();
    sendSuccess(res, data, 'Admin dashboard loaded');
  } catch (error) {
    next(error);
  }
}

export async function employeeDashboardController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await dashboardService.getEmployeeDashboard(req.user!.employeeId);
    sendSuccess(res, data, 'Employee dashboard loaded');
  } catch (error) {
    next(error);
  }
}
