import { Router } from 'express';
import { memberController } from '../controllers/memberController.js';

const router = Router();

router.get('/', memberController.getAll);
router.get('/:id', memberController.getById);
router.post('/', memberController.create);
router.put('/:id', memberController.update);
router.delete('/:id', memberController.delete);

export default router;
