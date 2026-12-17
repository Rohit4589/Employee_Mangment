import { Router } from 'express';
import { authenticate } from '../../middlewares/auth.middleware.js';
import { validate } from '../../middlewares/validate.middleware.js';
import {
  changePasswordController,
  loginController,
  logoutController,
  meController,
  refreshController,
} from './auth.controller.js';
import { changePasswordSchema, loginSchema, refreshSchema } from './auth.schema.js';

export const authRouter = Router();

authRouter.post('/login', validate({ body: loginSchema }), loginController);
authRouter.post('/refresh', validate({ body: refreshSchema }), refreshController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', authenticate, meController);
authRouter.patch(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  changePasswordController,
);
