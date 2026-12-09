import { Router } from 'express';
import { getExercises, getExercise, testFix, submitAttempt, getHint } from '../controllers/debuggingController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', getExercises);
router.get('/:id', getExercise);
router.post('/:id/test', testFix);
router.post('/:id/attempt', submitAttempt);
router.post('/:id/hint', getHint);

export default router;
