import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as payrollService from './payroll.service.js';
import { PayrollListQuery } from './payroll.schema.js';

export async function generatePayrollController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const records = await payrollService.generateMonthlyPayroll(req.body, req.user!.sub);
    sendSuccess(res, records, 'Monthly payroll generated successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function listPayrollsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await payrollService.listPayrolls(req.query as unknown as PayrollListQuery);
    sendSuccess(res, result.items, 'Payroll records fetched', 200, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function updatePayrollStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await payrollService.updatePayrollStatus(
      String(req.params.id),
      req.body.status,
      req.user!.sub,
    );
    sendSuccess(res, updated, 'Payroll status updated');
  } catch (error) {
    next(error);
  }
}

export async function getMyCurrentSalaryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const data = await payrollService.getMyCurrentMonthSalary(req.user!.employeeId);
    sendSuccess(res, data, 'Current month salary fetched');
  } catch (error) {
    next(error);
  }
}

export async function getMyPayrollHistoryController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const items = await payrollService.getMyPayrollHistory(req.user!.employeeId);
    sendSuccess(res, items, 'Payroll history fetched');
  } catch (error) {
    next(error);
  }
}
