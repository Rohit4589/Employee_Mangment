import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { env } from '../config/env.js';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

interface PgError extends Error {
  code?: string;
  detail?: string;
  constraint?: string;
}

export function notFoundHandler(req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'ROUTE_NOT_FOUND'));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): Response {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.flatten().fieldErrors,
    });
  }

  const pgErr = err as PgError;
  if (pgErr?.code === '23505') {
    let message = 'A record with the same unique identifier already exists';
    if (pgErr.constraint === 'users_email_key' || pgErr.detail?.includes('(email)')) {
      message = 'An account with this email already exists';
    } else if (
      pgErr.constraint === 'employees_employee_code_key' ||
      pgErr.detail?.includes('(employee_code)')
    ) {
      message = 'An employee with this employee code already exists';
    }

    return res.status(409).json({
      success: false,
      message,
      code: 'DUPLICATE_ENTRY',
      ...(env.NODE_ENV === 'development' ? { details: pgErr.detail } : {}),
    });
  }

  if (pgErr?.code === '23503') {
    return res.status(400).json({
      success: false,
      message: 'Referenced resource does not exist',
      code: 'FOREIGN_KEY_VIOLATION',
    });
  }

  if (pgErr?.code === '23514') {
    return res.status(400).json({
      success: false,
      message: 'Input violates database constraint',
      code: 'CHECK_CONSTRAINT_VIOLATION',
    });
  }

  console.error('Unhandled error:', err);
  return res.status(500).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : (err as Error)?.message || 'Internal server error',
    code: 'INTERNAL_SERVER_ERROR',
  });
}
