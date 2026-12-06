import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    include: ['tests/**/*.test.ts'],
    env: {
      NODE_ENV: 'test',
      PORT: '5001',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/smart_expense_tracker?schema=public',
      FRONTEND_URL: 'http://localhost:3000',
      JWT_SECRET: 'test-jwt-secret-key-at-least-16-chars',
      JWT_EXPIRES_IN: '15m',
      JWT_REFRESH_SECRET: 'test-jwt-refresh-secret-at-least-16-chars',
      JWT_REFRESH_EXPIRES_IN: '7d',
    },
  },
});
