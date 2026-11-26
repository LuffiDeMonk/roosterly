import { Router } from 'express';
import {
  getMyAvailability,
  updateMyAvailability,
  getTeamAvailability,
  updateAvailabilitySchema,
} from '../controllers/availability.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';

const router = Router();

router.use(requireAuth);

router.get('/', getMyAvailability);
router.put('/', validateBody(updateAvailabilitySchema), updateMyAvailability);
router.get('/team', getTeamAvailability);

export default router;
