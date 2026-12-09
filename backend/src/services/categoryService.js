import mongoose from 'mongoose';
import { Category } from '../models/Category.js';
import { DocumentModel } from '../models/Document.js';
import { AppError } from '../utils/AppError.js';

export const DEFAULT_CATEGORIES = ['Contracts', 'Invoices', 'Reports', 'HR', 'Other'];

function validateCategoryName(rawName) {
  if (typeof rawName !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Category name is required.');
  }
  const trimmed = rawName.trim();
  if (!trimmed) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Category name cannot be empty.');
  }
  if (trimmed.length > 60) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Category name must be at most 60 characters.');
  }
  return trimmed;
}

function assertValidObjectId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid category ID.');
  }
}

export async function seedDefaultCategories() {
  const normalizedDefaults = DEFAULT_CATEGORIES.map((name) => name.toLowerCase());
  const existing = await Category.find({ normalizedName: { $in: normalizedDefaults } })
    .select('normalizedName')
    .lean();
  const existingSet = new Set(existing.map((item) => item.normalizedName));

  for (const name of DEFAULT_CATEGORIES) {
    const normalizedName = name.toLowerCase();
    if (existingSet.has(normalizedName)) {
      continue;
    }

    try {
      await Category.create({ name, normalizedName });
    } catch (err) {
      // Ignore duplicate key only if two processes race during initial startup.
      if (err.code !== 11000) {
        throw err;
      }
    }
  }
}

export async function listCategories() {
  return Category.find().sort({ normalizedName: 1 }).lean();
}

export async function createCategory(rawName) {
  const name = validateCategoryName(rawName);
  const normalizedName = name.toLowerCase();

  const existing = await Category.findOne({ normalizedName }).lean();
  if (existing) {
    throw new AppError(409, 'DUPLICATE_CATEGORY', `Category "${existing.name}" already exists.`);
  }

  try {
    const created = await Category.create({ name });
    return created.toObject();
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'DUPLICATE_CATEGORY', `Category "${name}" already exists.`);
    }
    throw err;
  }
}

export async function updateCategory(id, rawName) {
  assertValidObjectId(id);
  const name = validateCategoryName(rawName);
  const normalizedName = name.toLowerCase();

  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }

  const duplicate = await Category.findOne({
    normalizedName,
    _id: { $ne: id },
  }).lean();
  if (duplicate) {
    throw new AppError(409, 'DUPLICATE_CATEGORY', `Category "${duplicate.name}" already exists.`);
  }

  category.name = name;
  try {
    await category.save();
    return category.toObject();
  } catch (err) {
    if (err.code === 11000) {
      throw new AppError(409, 'DUPLICATE_CATEGORY', `Category "${name}" already exists.`);
    }
    throw err;
  }
}

export async function deleteCategory(id) {
  assertValidObjectId(id);

  const category = await Category.findById(id);
  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }

  const inUse = await DocumentModel.exists({ category: id });
  if (inUse) {
    throw new AppError(
      409,
      'CATEGORY_IN_USE',
      `Cannot delete category "${category.name}" because it is assigned to one or more documents.`,
    );
  }

  await Category.deleteOne({ _id: id });
  return { deleted: true, id: String(category._id) };
}
