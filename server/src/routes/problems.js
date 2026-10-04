import { Router } from 'express';
import {
  getProblems,
  getProblem,
  createProblem,
  updateProblem,
  deleteProblem,
} from '../controllers/problemsController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, getProblems);
router.get('/:id', authenticate, getProblem);
router.post('/', authenticate, requireAdmin, createProblem);
router.patch('/:id', authenticate, requireAdmin, updateProblem);
router.delete('/:id', authenticate, requireAdmin, deleteProblem);

export default router;
