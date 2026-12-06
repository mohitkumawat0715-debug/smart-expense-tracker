import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';
import { comparePassword, hashPassword } from '../utils/password';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { LoginInput, RegisterInput } from '../schemas/auth.schema';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  baseCurrency: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthResult {
  token: string;
  refreshToken: string;
  user: SafeUser;
}

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  baseCurrency: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      baseCurrency: input.baseCurrency,
    },
    select: SAFE_USER_SELECT,
  });

  const payload = { userId: user.id, email: user.email };
  const token = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  return { token, refreshToken, user };
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const userRecord = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!userRecord) {
    throw new AppError('Invalid email or password', 401);
  }

  const isPasswordValid = await comparePassword(input.password, userRecord.passwordHash);
  if (!isPasswordValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const { passwordHash: _omitted, ...safeUser } = userRecord;
  void _omitted;

  const payload = { userId: safeUser.id, email: safeUser.email };
  const token = signAccessToken(payload);
  const refreshToken = signRefreshToken(payload);

  return { token, refreshToken, user: safeUser };
}

export async function refreshAccessToken(refreshToken: string): Promise<{ accessToken: string }> {
  let payload: { userId: string; email: string };
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    select: { id: true, email: true },
  });

  if (!user) {
    throw new AppError('User associated with token no longer exists', 401);
  }

  const accessToken = signAccessToken({ userId: user.id, email: user.email });
  return { accessToken };
}
