import fs from 'node:fs';
import {
  deleteDocument,
  getDocumentById,
  getDocumentDownloadInfo,
  listDocuments,
  uploadDocument,
} from '../services/documentService.js';

function buildContentDisposition(originalName) {
  const asciiSafe = originalName.replace(/["\\\r\n]/g, '_');
  const encoded = encodeURIComponent(originalName);
  return `attachment; filename="${asciiSafe}"; filename*=UTF-8''${encoded}`;
}

export async function uploadDocumentHandler(req, res) {
  const uploadDir = req.app.locals.uploadDir;
  const item = await uploadDocument({
    file: req.file,
    name: req.body?.name,
    categoryId: req.body?.categoryId,
    description: req.body?.description,
    uploadedBy: req.body?.uploadedBy,
    uploadDir,
  });

  res.status(201).json({ item });
}

export async function listDocumentsHandler(req, res) {
  const result = await listDocuments({
    search: req.query?.search,
    category: req.query?.category,
    sort: req.query?.sort,
    page: req.query?.page,
    limit: req.query?.limit,
  });

  res.json(result);
}

export async function getDocumentByIdHandler(req, res) {
  const item = await getDocumentById(req.params.id);
  res.json({ item });
}

export async function downloadDocumentHandler(req, res, next) {
  const uploadDir = req.app.locals.uploadDir;
  const { document, filePath } = await getDocumentDownloadInfo(req.params.id, uploadDir);

  res.setHeader('Content-Type', document.mimeType);
  res.setHeader('Content-Disposition', buildContentDisposition(document.originalName));
  res.setHeader('Content-Length', String(document.size));

  const stream = fs.createReadStream(filePath);
  stream.on('error', next);
  stream.pipe(res);
}

export async function deleteDocumentHandler(req, res) {
  const uploadDir = req.app.locals.uploadDir;
  const result = await deleteDocument(req.params.id, uploadDir);
  res.json(result);
}
