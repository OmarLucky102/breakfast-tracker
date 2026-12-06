import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';

const router = Router();

router.get('/last', orderController.getLast);
router.get('/:id', orderController.getById);
router.post('/', orderController.create);
router.put('/:id', orderController.update);
router.patch('/:id/paid', orderController.updatePaid);
router.delete('/:id', orderController.delete);

export default router;
