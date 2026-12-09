import mongoose from 'mongoose';

export const ALLOWED_EXTENSIONS = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'png', 'jpg', 'jpeg'];
export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const documentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Document name is required.'],
      trim: true,
      minlength: [1, 'Document name cannot be empty.'],
      maxlength: [150, 'Document name must be at most 150 characters.'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description must be at most 1000 characters.'],
      default: '',
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required.'],
      index: true,
    },
    uploadedBy: {
      type: String,
      required: [true, 'Uploaded by is required.'],
      trim: true,
      minlength: [1, 'Uploaded by cannot be empty.'],
      maxlength: [100, 'Uploaded by must be at most 100 characters.'],
    },
    uploadDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    originalName: {
      type: String,
      required: [true, 'Original filename is required.'],
      trim: true,
      maxlength: [255, 'Original filename must be at most 255 characters.'],
    },
    storedFilename: {
      type: String,
      required: [true, 'Stored filename is required.'],
      unique: true,
    },
    mimeType: {
      type: String,
      required: [true, 'MIME type is required.'],
    },
    extension: {
      type: String,
      required: [true, 'File extension is required.'],
      lowercase: true,
      enum: ALLOWED_EXTENSIONS,
    },
    size: {
      type: Number,
      required: [true, 'File size is required.'],
      min: [1, 'File cannot be empty.'],
      max: [MAX_FILE_SIZE_BYTES, 'File size cannot exceed 10 MB.'],
    },
    // Unique SHA-256 index prevents duplicate file content even under concurrent uploads.
    sha256: {
      type: String,
      required: [true, 'File hash is required.'],
      unique: true,
      match: [/^[a-f0-9]{64}$/, 'sha256 must be a 64-character lowercase hex digest.'],
    },
  },
  {
    timestamps: true,
  },
);

// Supports stable uploadDate pagination with _id as tie-breaker.
documentSchema.index({ uploadDate: -1, _id: -1 });

export const DocumentModel = mongoose.model('Document', documentSchema);
