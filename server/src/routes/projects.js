import { Router } from 'express';
import { getProjects, getProject, getMyProjects, submitTask } from '../controllers/projectsController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

router.get('/', getProjects);
router.get('/my-projects', getMyProjects);
router.get('/:id', getProject);
router.post('/:id/tasks/:taskId/submit', submitTask);

export default router;
