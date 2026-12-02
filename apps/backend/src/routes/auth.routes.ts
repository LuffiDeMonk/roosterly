import { Router } from 'express';
import {
  register,
  login,
  logout,
  getMe,
  updateProfile,
  updateOnboarding,
  changePassword,
  initiateGoogleOAuth,
  handleGoogleOAuthCallback,
  exchangeGoogleCode,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  updateOnboardingSchema,
  changePasswordSchema,
  googleCallbackSchema,
} from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.post('/register', validateBody(registerSchema), register);
router.post('/login', validateBody(loginSchema), login);
router.post('/logout', logout);
router.get('/oauth/google', initiateGoogleOAuth);
router.get('/google/callback', handleGoogleOAuthCallback);
router.post('/google/callback', validateBody(googleCallbackSchema), exchangeGoogleCode);
router.get('/me', requireAuth, getMe);
router.patch('/profile', requireAuth, validateBody(updateProfileSchema), updateProfile);
router.patch('/onboarding', requireAuth, validateBody(updateOnboardingSchema), updateOnboarding);
router.post('/change-password', requireAuth, validateBody(changePasswordSchema), changePassword);

export default router;
