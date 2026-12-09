import { Router } from 'express';
import {
  deleteDocumentHandler,
  downloadDocumentHandler,
  getDocumentByIdHandler,
  listDocumentsHandler,
  uploadDocumentHandler,
} from '../controllers/documentController.js';
import { uploadSingleFile } from '../middleware/uploadMiddleware.js';

const router = Router();

router.post('/', uploadSingleFile, uploadDocumentHandler);
router.get('/', listDocumentsHandler);
router.get('/:id', getDocumentByIdHandler);
router.get('/:id/download', downloadDocumentHandler);
router.delete('/:id', deleteDocumentHandler);

export default router;
