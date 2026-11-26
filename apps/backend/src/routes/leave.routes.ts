import { Router } from 'express';
import {
  createLeaveRequest,
  getLeaveRequests,
  reviewLeaveRequest,
  cancelLeaveRequest,
  createLeaveSchema,
  reviewLeaveSchema,
} from '../controllers/leave.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { requireTeamRole } from '../middleware/tenant.js';

const router = Router();

router.use(requireAuth);

router.get('/', getLeaveRequests);
router.post('/', validateBody(createLeaveSchema), createLeaveRequest);
router.patch(
  '/:id/review',
  requireTeamRole(['ADMIN', 'SUPERVISOR']),
  validateBody(reviewLeaveSchema),
  reviewLeaveRequest
);
router.post('/:id/cancel', cancelLeaveRequest);

export default router;
