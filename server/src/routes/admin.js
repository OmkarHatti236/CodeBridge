import { Router } from 'express';
import {
  getUsers,
  updateUserStatus,
  getUserDetail,
  getPlatformAnalytics,
  getProjectSubmissionsForReview,
  reviewProjectSubmission,
} from '../controllers/adminController.js';
import {
  createProblem,
  updateProblem,
  deleteProblem,
} from '../controllers/problemsController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requireAdmin);

// Users
router.get('/users', getUsers);
router.get('/users/:id', getUserDetail);
router.patch('/users/:id/status', updateUserStatus);

// Platform analytics
router.get('/analytics', getPlatformAnalytics);

// Problem management
router.post('/problems', createProblem);
router.patch('/problems/:id', updateProblem);
router.delete('/problems/:id', deleteProblem);

// Project submission reviews
router.get('/submissions', getProjectSubmissionsForReview);
router.patch('/submissions/:id/review', reviewProjectSubmission);

export default router;
