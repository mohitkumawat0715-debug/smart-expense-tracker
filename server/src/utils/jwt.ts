import jwt, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';

export interface AccessTokenPayload {
  userId: string;
  email: string;
}

export interface RefreshTokenPayload {
  userId: string;
  email: string;
  tokenType: 'refresh';
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function signRefreshToken(payload: AccessTokenPayload): string {
  const refreshPayload: RefreshTokenPayload = {
    userId: payload.userId,
    email: payload.email,
    tokenType: 'refresh',
  };
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
  };
  return jwt.sign(refreshPayload, env.JWT_REFRESH_SECRET, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload & AccessTokenPayload;
  if (!decoded.userId || !decoded.email) {
    throw new Error('Malformed access token payload');
  }
  return {
    userId: decoded.userId,
    email: decoded.email,
  };
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as jwt.JwtPayload &
    RefreshTokenPayload;
  if (!decoded.userId || !decoded.email || decoded.tokenType !== 'refresh') {
    throw new Error('Malformed refresh token payload');
  }
  return {
    userId: decoded.userId,
    email: decoded.email,
    tokenType: 'refresh',
  };
}
