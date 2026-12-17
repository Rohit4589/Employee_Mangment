import { NextFunction, Request, Response } from 'express';
import { UserRole } from '../utils/jwt.js';
import { AppError } from './error.middleware.js';

export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(
        new AppError(
          `Access denied: requires role ${allowedRoles.join(' or ')}`,
          403,
          'FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}
