import { Router } from 'express';
import { restaurantController } from '../controllers/restaurantController.js';
import { requireAuth } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(requireAuth);

router.get('/', restaurantController.getAll);
router.get('/:id', restaurantController.getById);
router.post('/', restaurantController.create);
router.put('/:id', restaurantController.update);
router.delete('/:id', restaurantController.delete);

router.post('/:id/items', restaurantController.addMenuItem);
router.put('/items/:itemId', restaurantController.updateMenuItem);
router.delete('/items/:itemId', restaurantController.deleteMenuItem);

export default router;
