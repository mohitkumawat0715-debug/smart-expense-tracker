import { Router } from 'express';
import { validate } from '../middleware/validate';
import { authMiddleware } from '../middleware/auth';
import { loginSchema, refreshTokenSchema, registerSchema } from '../schemas/auth.schema';
import { getMe, login, logout, refresh, register } from '../controllers/auth.controller';

const router = Router();

router.post('/register', validate(registerSchema), register);
router.post('/login', validate(loginSchema), login);
router.post('/refresh', validate(refreshTokenSchema), refresh);
router.post('/logout', logout);
router.get('/me', authMiddleware, getMe);

export default router;
