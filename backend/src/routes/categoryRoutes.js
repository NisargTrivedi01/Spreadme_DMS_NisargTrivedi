import { Router } from 'express';
import {
  createCategoryHandler,
  deleteCategoryHandler,
  getAllCategories,
  updateCategoryHandler,
} from '../controllers/categoryController.js';

const router = Router();

router.get('/', getAllCategories);
router.post('/', createCategoryHandler);
router.put('/:id', updateCategoryHandler);
router.delete('/:id', deleteCategoryHandler);

export default router;
