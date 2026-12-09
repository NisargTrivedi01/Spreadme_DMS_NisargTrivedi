import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '../services/categoryService.js';

export async function getAllCategories(_req, res) {
  const items = await listCategories();
  res.json({ items });
}

export async function createCategoryHandler(req, res) {
  const item = await createCategory(req.body?.name);
  res.status(201).json({ item });
}

export async function updateCategoryHandler(req, res) {
  const item = await updateCategory(req.params.id, req.body?.name);
  res.json({ item });
}

export async function deleteCategoryHandler(req, res) {
  const result = await deleteCategory(req.params.id);
  res.json(result);
}
