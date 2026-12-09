import { Router } from 'express';
import { reviewCode, explainCode, getAIHint, getRecommendations } from '../controllers/aiController.js';
import { authenticate } from '../middleware/auth.js';
import { aiRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(authenticate, aiRateLimiter);

router.post('/review', reviewCode);
router.post('/explain', explainCode);
router.post('/hint', getAIHint);
router.get('/recommendations', getRecommendations);
router.post('/recommendations', getRecommendations);

export default router;
