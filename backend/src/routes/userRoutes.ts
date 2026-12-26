import { Router } from 'express';
import { completeOnboarding } from '../controllers/authController';
import {
  getAllUsers,
  getUserByHandle,
  toggleFollow,
  updateProfile,
} from '../controllers/userController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// Static routes MUST come before /:handle or /:id
router.get('/', getAllUsers);
router.put('/onboarding', requireAuth, completeOnboarding);
router.put('/profile', requireAuth, updateProfile);

// Parameterized routes
router.post('/:id/follow', requireAuth, toggleFollow);
router.get('/:handle', getUserByHandle);

export default router;