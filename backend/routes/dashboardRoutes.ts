import { Router } from 'express';
import {
  getDashboardSummary,
  getNotifications,
} from '../controllers/dashboardController.ts';
import { asyncHandler } from '../middleware/asyncHandler.ts';

const router = Router();

router.get('/dashboard', asyncHandler(getDashboardSummary));
router.get('/notifications', asyncHandler(getNotifications));

export default router;
