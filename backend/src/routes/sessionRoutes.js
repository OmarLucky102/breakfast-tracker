import { Router } from 'express';
import { sessionController } from '../controllers/sessionController.js';

const router = Router();

router.get('/', sessionController.getAll);
router.get('/current', sessionController.getCurrent);
router.get('/:id', sessionController.getById);
router.get('/:id/overview', sessionController.getOverview);
router.post('/', sessionController.create);
router.patch('/:id/round', sessionController.updateRound);
router.patch('/:id/status', sessionController.updateStatus);

export default router;
