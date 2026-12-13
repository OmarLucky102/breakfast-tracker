import { Router } from 'express';
import { orderController } from '../controllers/orderController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(requireAuth);

router.get('/last', orderController.getLast);
router.get('/suggestion', orderController.getSuggestion);
router.get('/:id', orderController.getById);
router.post('/', orderController.create);
router.put('/:id', orderController.update);
router.patch('/:id/paid', orderController.updatePaid);
router.delete('/:id', orderController.delete);

export default router;
