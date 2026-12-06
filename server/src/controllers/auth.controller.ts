import { Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from '../utils/AppError';
import { asyncHandler } from '../utils/asyncHandler';
import { loginUser, refreshAccessToken, registerUser } from '../services/auth.service';
import { LoginInput, RefreshTokenInput, RegisterInput } from '../schemas/auth.schema';

const REFRESH_COOKIE_NAME = 'refreshToken';
const REFRESH_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

function setRefreshTokenCookie(res: Response, refreshToken: string): void {
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: REFRESH_COOKIE_MAX_AGE_MS,
    path: '/api/auth',
  });
}

export const register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const input = req.body as RegisterInput;
  const result = await registerUser(input);

  setRefreshTokenCookie(res, result.refreshToken);

  res.status(201).json({
    token: result.token,
    refreshToken: result.refreshToken,
    user: result.user,
  });
});

export const login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const input = req.body as LoginInput;
  const result = await loginUser(input);

  setRefreshTokenCookie(res, result.refreshToken);

  res.status(200).json({
    token: result.token,
    refreshToken: result.refreshToken,
    user: result.user,
  });
});

export const refresh = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as RefreshTokenInput;
  const cookies = (req.cookies ?? {}) as Record<string, string | undefined>;
  const tokenFromRequest = body?.refreshToken ?? cookies[REFRESH_COOKIE_NAME];

  if (!tokenFromRequest) {
    throw new AppError('Refresh token is required', 401);
  }

  const result = await refreshAccessToken(tokenFromRequest);
  res.status(200).json(result);
});

export const logout = asyncHandler(async (_req: Request, res: Response): Promise<void> => {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api/auth',
  });

  res.status(200).json({
    message: 'Logged out successfully',
  });
});

export const getMe = asyncHandler(async (req: Request, res: Response): Promise<void> => {
  if (!req.user) {
    throw new AppError('Unauthorized', 401);
  }

  res.status(200).json({
    user: req.user,
  });
});
