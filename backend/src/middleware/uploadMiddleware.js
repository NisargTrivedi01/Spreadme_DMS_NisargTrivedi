import multer from 'multer';
import { MAX_FILE_SIZE_BYTES } from '../models/Document.js';
import { AppError } from '../utils/AppError.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single('file');

export function uploadSingleFile(req, res, next) {
  upload(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError(413, 'FILE_TOO_LARGE', 'File size exceeds the 10 MB limit.'));
      }
      return next(new AppError(400, 'UPLOAD_ERROR', err.message));
    }

    return next(err);
  });
}
