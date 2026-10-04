import { Router } from 'express';
import { runCode, submitCode, getSubmissions, getSubmission } from '../controllers/codeController.js';
import { authenticate } from '../middleware/auth.js';
import { codeExecutionRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

router.use(authenticate);

router.post('/run', codeExecutionRateLimiter, runCode);
router.post('/submit', codeExecutionRateLimiter, submitCode);
router.get('/submissions', getSubmissions);
router.get('/submissions/:id', getSubmission);

export default router;
