import fs from 'node:fs/promises';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Category } from '../models/Category.js';
import { DocumentModel } from '../models/Document.js';
import { AppError } from '../utils/AppError.js';
import { escapeRegex } from '../utils/regex.js';
import {
  deleteFileFromDisk,
  resolveSafeUploadPath,
  saveFileToDisk,
  validateUploadedFile,
} from './fileService.js';

function validateRequiredText(value, fieldLabel, maxLength) {
  if (typeof value !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldLabel} is required.`);
  }
  const trimmed = value.trim();
  if (!trimmed) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldLabel} cannot be empty.`);
  }
  if (trimmed.length > maxLength) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `${fieldLabel} must be at most ${maxLength} characters.`,
    );
  }
  return trimmed;
}

function validateOptionalDescription(value) {
  if (value === undefined || value === null) {
    return '';
  }
  if (typeof value !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Description must be a string.');
  }
  const trimmed = value.trim();
  if (trimmed.length > 1000) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Description must be at most 1000 characters.');
  }
  return trimmed;
}

function parsePositiveInt(rawValue, fieldName, defaultValue) {
  if (rawValue === undefined || rawValue === '') {
    return defaultValue;
  }
  const str = String(rawValue).trim();
  if (!/^\d+$/.test(str)) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldName} must be a positive integer.`);
  }
  const num = Number(str);
  if (!Number.isSafeInteger(num) || num < 1) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldName} must be at least 1.`);
  }
  return num;
}

function assertValidDocumentId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid document ID.');
  }
}

export async function uploadDocument({
  file,
  name,
  categoryId,
  description,
  uploadedBy,
  uploadDir = env.uploadDir,
}) {
  const cleanName = validateRequiredText(name, 'Document name', 150);
  const cleanUploadedBy = validateRequiredText(uploadedBy, 'Uploaded by', 100);
  const cleanDescription = validateOptionalDescription(description);

  if (typeof categoryId !== 'string' || !categoryId.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Category ID is required.');
  }
  const cleanCategoryId = categoryId.trim();
  if (!mongoose.isValidObjectId(cleanCategoryId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid category ID.');
  }

  const categoryExists = await Category.exists({ _id: cleanCategoryId });
  if (!categoryExists) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Selected category does not exist.');
  }

  const fileMeta = await validateUploadedFile(file);

  const existing = await DocumentModel.findOne({ sha256: fileMeta.sha256 }).lean();
  if (existing) {
    throw new AppError(
      409,
      'DUPLICATE_FILE',
      `Duplicate file: identical content already exists as "${existing.name}".`,
    );
  }

  const storedFilename = await saveFileToDisk(file.buffer, fileMeta.extension, uploadDir);

  try {
    const created = await DocumentModel.create({
      name: cleanName,
      description: cleanDescription,
      category: cleanCategoryId,
      uploadedBy: cleanUploadedBy,
      originalName: fileMeta.originalName,
      storedFilename,
      mimeType: fileMeta.mimeType,
      extension: fileMeta.extension,
      size: fileMeta.size,
      sha256: fileMeta.sha256,
    });

    return DocumentModel.findById(created._id).populate('category', 'name').lean();
  } catch (err) {
    // Always delete the saved disk file if inserting the DB record fails.
    await deleteFileFromDisk(storedFilename, uploadDir);

    if (err.code === 11000 && err.keyPattern?.sha256) {
      const concurrentExisting = await DocumentModel.findOne({ sha256: fileMeta.sha256 }).lean();
      const existingLabel = concurrentExisting ? `"${concurrentExisting.name}"` : 'another document';
      throw new AppError(
        409,
        'DUPLICATE_FILE',
        `Duplicate file: identical content already exists as ${existingLabel}.`,
      );
    }

    throw err;
  }
}

export async function listDocuments({ search, category, sort, page, limit } = {}) {
  const parsedPage = parsePositiveInt(page, 'page', 1);
  const parsedLimit = parsePositiveInt(limit, 'limit', 10);
  if (parsedLimit > 50) {
    throw new AppError(400, 'VALIDATION_ERROR', 'limit must be between 1 and 50.');
  }

  let sortDir = -1;
  if (sort !== undefined && sort !== '') {
    if (sort === 'asc') {
      sortDir = 1;
    } else if (sort === 'desc') {
      sortDir = -1;
    } else {
      throw new AppError(400, 'VALIDATION_ERROR', 'sort must be "asc" or "desc".');
    }
  }

  const filter = {};
  if (typeof category === 'string' && category.trim()) {
    const cleanCategory = category.trim();
    if (!mongoose.isValidObjectId(cleanCategory)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid category filter ID.');
    }
    filter.category = cleanCategory;
  }

  if (typeof search === 'string' && search.trim()) {
    const escaped = escapeRegex(search.trim());
    const regex = { $regex: escaped, $options: 'i' };
    filter.$or = [{ name: regex }, { description: regex }, { originalName: regex }];
  }

  const skip = (parsedPage - 1) * parsedLimit;

  const [items, total] = await Promise.all([
    DocumentModel.find(filter)
      .populate('category', 'name')
      .sort({ uploadDate: sortDir, _id: sortDir })
      .skip(skip)
      .limit(parsedLimit)
      .lean(),
    DocumentModel.countDocuments(filter),
  ]);

  const totalPages = total === 0 ? 0 : Math.ceil(total / parsedLimit);

  return {
    items,
    total,
    page: parsedPage,
    limit: parsedLimit,
    totalPages,
  };
}

export async function getDocumentById(id) {
  assertValidDocumentId(id);

  const item = await DocumentModel.findById(id).populate('category', 'name').lean();
  if (!item) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
  }
  return item;
}

export async function getDocumentDownloadInfo(id, uploadDir = env.uploadDir) {
  const document = await getDocumentById(id);
  const filePath = resolveSafeUploadPath(uploadDir, document.storedFilename);

  try {
    await fs.access(filePath);
  } catch {
    throw new AppError(404, 'FILE_NOT_FOUND', 'Stored file is missing on disk.');
  }

  return { document, filePath };
}

export async function deleteDocument(id, uploadDir = env.uploadDir) {
  assertValidDocumentId(id);

  const document = await DocumentModel.findById(id).lean();
  if (!document) {
    throw new AppError(404, 'DOCUMENT_NOT_FOUND', 'Document not found.');
  }

  await DocumentModel.deleteOne({ _id: id });
  await deleteFileFromDisk(document.storedFilename, uploadDir);

  return { deleted: true, id: String(document._id) };
}
