import { Router } from 'express';
import { getDashboard, getSkills, getActivity } from '../controllers/analyticsController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/dashboard', getDashboard);
router.get('/skills', getSkills);
router.get('/activity', getActivity);

export default router;
