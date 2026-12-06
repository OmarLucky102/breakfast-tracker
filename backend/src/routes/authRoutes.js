import { Router } from 'express';
import { authController } from '../controllers/authController.js';

const router = Router();

router.get('/config', authController.getConfig);
router.get('/google/url', authController.getGoogleUrl);
router.get('/google/callback', authController.handleGoogleCallback);
router.post('/google/verify', authController.verifyGoogleCredential);
router.get('/me', authController.getMe);
router.post('/logout', authController.logout);

export default router;
