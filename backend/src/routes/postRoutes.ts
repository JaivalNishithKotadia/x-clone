import { Router } from 'express';
import {
  createPost,
  deletePost,
  flushPendingPosts,
  getBookmarks,
  getFollowingFeed,
  getPostById,
  getPosts,
  incrementView,
  toggleBookmark,
  toggleLike,
  toggleRepost,
} from '../controllers/postController';
import { requireAuth } from '../middleware/auth';
import { postCreateLimiter } from '../middleware/rateLimiter';

const router = Router();

// Collection & static routes FIRST
router.get('/', getPosts);
router.get('/feed/following', requireAuth, getFollowingFeed);
router.get('/bookmarks', requireAuth, getBookmarks);
router.post('/flush-pending', requireAuth, flushPendingPosts);
router.post('/', requireAuth, postCreateLimiter, createPost);

// Single-post & interaction routes
router.get('/:id', getPostById);
router.delete('/:id', requireAuth, deletePost);

router.post('/:id/like', requireAuth, toggleLike);
router.post('/:id/repost', requireAuth, toggleRepost);
router.post('/:id/bookmark', requireAuth, toggleBookmark);
router.post('/:id/view', incrementView);

export default router;