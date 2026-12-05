import { Router } from 'express';
import { login, logoutHandler, me, register, updatePassword } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { loginLimiter, registerLimiter } from '../middleware/rateLimits.js';
import { validate } from '../middleware/validate.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.schemas.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authRouter = Router();

authRouter.post('/register', registerLimiter, validate({ body: registerSchema }), asyncHandler(register));
authRouter.post('/login', loginLimiter, validate({ body: loginSchema }), asyncHandler(login));
authRouter.post('/logout', asyncHandler(logoutHandler));
authRouter.get('/me', requireAuth, asyncHandler(me));
authRouter.patch(
  '/password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  asyncHandler(updatePassword),
);
