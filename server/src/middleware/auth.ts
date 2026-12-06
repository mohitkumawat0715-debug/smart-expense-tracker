import { Request, Response, NextFunction } from 'express';
import { prisma } from '../utils/prisma';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from '../utils/AppError';

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new AppError('Unauthorized: Missing or malformed Authorization header', 401));
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    next(new AppError('Unauthorized: Bearer token is empty', 401));
    return;
  }

  try {
    const payload = verifyAccessToken(token);

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        name: true,
        email: true,
        baseCurrency: true,
      },
    });

    if (!user) {
      next(new AppError('Unauthorized: User no longer exists', 401));
      return;
    }

    req.user = user;
    next();
  } catch {
    next(new AppError('Unauthorized: Invalid or expired access token', 401));
  }
}
