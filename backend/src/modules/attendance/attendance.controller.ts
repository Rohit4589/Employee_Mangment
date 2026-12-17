import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as attendanceService from './attendance.service.js';
import { AdminAttendanceQuery, MyAttendanceQuery } from './attendance.schema.js';

export async function getMyTodayController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const todayLog = await attendanceService.getMyTodayAttendance(req.user!.employeeId);
    sendSuccess(res, todayLog, 'Today attendance fetched');
  } catch (error) {
    next(error);
  }
}

export async function punchInController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const log = await attendanceService.punchIn(req.user!.employeeId, req.body?.notes);
    sendSuccess(res, log, 'Punched in successfully', 201);
  } catch (error) {
    next(error);
  }
}

export async function punchOutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const log = await attendanceService.punchOut(req.user!.employeeId, req.body?.notes);
    sendSuccess(res, log, 'Punched out successfully');
  } catch (error) {
    next(error);
  }
}

export async function getMyAttendanceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await attendanceService.getMyAttendance(
      req.user!.employeeId,
      req.query as unknown as MyAttendanceQuery,
    );
    sendSuccess(res, result, 'Attendance history fetched');
  } catch (error) {
    next(error);
  }
}

export async function listAdminAttendanceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await attendanceService.getAdminAttendanceLogs(
      req.query as unknown as AdminAttendanceQuery,
    );
    sendSuccess(res, result.items, 'Attendance logs fetched', 200, result.meta);
  } catch (error) {
    next(error);
  }
}

export async function adminUpsertAttendanceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const saved = await attendanceService.adminUpsertAttendance(req.body, req.user!.sub);
    sendSuccess(res, saved, 'Attendance log saved');
  } catch (error) {
    next(error);
  }
}
