import { Router } from 'express';
import { getDashboardHandler } from '../controllers/dashboardController.js';

const router = Router();

router.get('/', getDashboardHandler);

export default router;
