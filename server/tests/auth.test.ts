import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';

const mockPrisma = vi.hoisted(() => ({
  user: {
    findUnique: vi.fn(),
    create: vi.fn(),
  },
}));

vi.mock('../src/utils/prisma', () => ({
  prisma: mockPrisma,
}));

import { createApp } from '../src/app';

describe('Auth API (/api/auth)', () => {
  const app = createApp();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POST /api/auth/register — registers a new user and returns tokens without passwordHash', async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.create.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      baseCurrency: 'INR',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      password: 'Password@123',
      baseCurrency: 'INR',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.refreshToken).toBeTruthy();
    expect(res.body.user.email).toBe('ravi@example.com');
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('POST /api/auth/login — fails with 401 on wrong password', async () => {
    const validHash = await bcrypt.hash('CorrectPassword@123', 10);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Ravi Kumar',
      email: 'ravi@example.com',
      passwordHash: validHash,
      baseCurrency: 'INR',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await request(app).post('/api/auth/login').send({
      email: 'ravi@example.com',
      password: 'WrongPassword',
    });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/invalid email or password/i);
  });

  it('GET /api/auth/me — rejects protected route without Bearer token with 401', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });
});
