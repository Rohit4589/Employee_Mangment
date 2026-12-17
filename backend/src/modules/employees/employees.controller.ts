import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as employeesService from './employees.service.js';
import { ListEmployeesQuery } from './employees.schema.js';

export async function listEmployeesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await employeesService.getEmployees(req.query as unknown as ListEmployeesQuery);
    sendSuccess(res, result.items, 'Employees fetched', 200, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function getEmployeeController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const employee = await employeesService.getEmployeeById(String(req.params.id));
    sendSuccess(res, employee, 'Employee fetched');
  } catch (error) {
    next(error);
  }
}

export async function createEmployeeController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const created = await employeesService.createEmployee(req.body, req.user!.sub);
    sendSuccess(res, created, 'Employee created successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function updateEmployeeController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await employeesService.updateEmployee(String(req.params.id), req.body, req.user!.sub);
    sendSuccess(res, updated, 'Employee updated successfully');
  } catch (error) {
    next(error);
  }
}

export async function updateEmployeeStatusController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const updated = await employeesService.updateEmployeeStatus(
      String(req.params.id),
      req.body.status,
      req.user!.sub,
    );
    sendSuccess(res, updated, 'Employee status updated');
  } catch (error) {
    next(error);
  }
}
