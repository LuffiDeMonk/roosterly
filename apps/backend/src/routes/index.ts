import { Router, type NextFunction, type Request, type Response } from 'express';
import mongoose from 'mongoose';
import connectDB from '../db/index.js';
import authRoutes from './auth.routes.js';
import teamRoutes from './team.routes.js';
import shiftTypeRoutes from './shift-type.routes.js';
import rosterRoutes from './roster.routes.js';
import swapRoutes from './swap.routes.js';
import inchargeRoutes from './incharge.routes.js';
import leaveRoutes from './leave.routes.js';
import availabilityRoutes from './availability.routes.js';
import notificationRoutes from './notification.routes.js';

const router = Router();

const ensureDatabaseConnection = async (
  _req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    await connectDB();
    next();
  } catch (error) {
    next(error);
  }
};

// Base health & info
router.get('/', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'Roosterly API',
    message: 'Roosterly backend running',
    version: '1.0.0',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

router.get('/health', async (_req: Request, res: Response) => {
  try {
    await connectDB();
    res.json({
      status: 'healthy',
      service: 'Roosterly API',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: 'degraded',
      service: 'Roosterly API',
      database: 'disconnected',
      error: error instanceof Error ? error.message : 'Database connection failed',
      timestamp: new Date().toISOString(),
    });
  }
});

// Ensure MongoDB connection is active before running any domain route handler
router.use(ensureDatabaseConnection);

// Domain API routes
router.use('/auth', authRoutes);
router.use('/teams', teamRoutes);
router.use('/shift-types', shiftTypeRoutes);
router.use('/rosters', rosterRoutes);
router.use('/swaps', swapRoutes);
router.use('/incharge', inchargeRoutes);
router.use('/leaves', leaveRoutes);
router.use('/availability', availabilityRoutes);
router.use('/notifications', notificationRoutes);

export default router;
