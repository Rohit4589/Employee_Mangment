import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodEffects } from 'zod';

type ValidationSchema = AnyZodObject | ZodEffects<AnyZodObject>;

interface RequestValidationTarget {
  body?: ValidationSchema;
  query?: ValidationSchema;
  params?: ValidationSchema;
}

export function validate(target: RequestValidationTarget) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      if (target.body) {
        req.body = target.body.parse(req.body);
      }
      if (target.query) {
        req.query = target.query.parse(req.query);
      }
      if (target.params) {
        req.params = target.params.parse(req.params);
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
