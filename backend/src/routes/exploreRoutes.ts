import { Router } from 'express';
import { getTrendsAndNews, searchAll } from '../controllers/exploreController';

const router = Router();

router.get('/trends', getTrendsAndNews);
router.get('/search', searchAll);

export default router;