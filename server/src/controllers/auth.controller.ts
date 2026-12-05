import type { Request, Response } from 'express';
import { bodyOf } from '../middleware/validate.js';
import {
  changePassword,
  getSelfUser,
  loginUser,
  logout,
  registerUser,
} from '../services/auth.service.js';
import type { ChangePasswordInput, LoginInput, RegisterInput } from '../validators/auth.schemas.js';
import { clearSessionCookie, setSessionCookie } from '../utils/session.js';

export async function register(req: Request, res: Response): Promise<void> {
  const result = await registerUser(bodyOf<RegisterInput>(req), req);
  setSessionCookie(res, result.session.token);
  res.status(201).json({ user: result.user });
}

export async function login(req: Request, res: Response): Promise<void> {
  const result = await loginUser(bodyOf<LoginInput>(req), req);
  setSessionCookie(res, result.session.token);
  res.status(200).json({ user: result.user });
}

export async function logoutHandler(req: Request, res: Response): Promise<void> {
  await logout(req);
  clearSessionCookie(res);
  res.status(204).send();
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await getSelfUser(req.user!.id);
  res.status(200).json({ user });
}

export async function updatePassword(req: Request, res: Response): Promise<void> {
  const session = await changePassword(
    req.user!.id,
    bodyOf<ChangePasswordInput>(req),
    req,
  );
  setSessionCookie(res, session.token);
  res.status(204).send();
}
