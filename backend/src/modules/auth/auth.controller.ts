import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '../../utils/response.js';
import * as authService from './auth.service.js';

export async function loginController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.login(req.body);
    sendSuccess(res, result, 'Logged in successfully');
  } catch (error) {
    next(error);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await authService.refreshSession(req.body.refreshToken);
    sendSuccess(res, result, 'Token refreshed successfully');
  } catch (error) {
    next(error);
  }
}

export async function logoutController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    await authService.logout(req.body?.refreshToken);
    sendSuccess(res, null, 'Logged out successfully');
  } catch (error) {
    next(error);
  }
}

export async function meController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const profile = await authService.getMe(req.user!.sub);
    sendSuccess(res, profile, 'Profile fetched');
  } catch (error) {
    next(error);
  }
}

export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.changePassword(req.user!.sub, req.body);
    sendSuccess(res, null, 'Password updated successfully');
  } catch (error) {
    next(error);
  }
}
