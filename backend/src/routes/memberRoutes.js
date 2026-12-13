import { Router } from 'express';
import { memberController } from '../controllers/memberController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(requireAuth);

router.get('/', memberController.getAll);
router.get('/me/report', memberController.getMyReport);
router.get('/:id', memberController.getById);
router.post('/', memberController.create);
router.put('/:id', memberController.update);
router.delete('/:id', memberController.delete);

export default router;
