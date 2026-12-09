import mongoose from 'mongoose';

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required.'],
      trim: true,
      minlength: [1, 'Category name cannot be empty.'],
      maxlength: [60, 'Category name must be at most 60 characters.'],
    },
    // Stored lowercase so the unique index enforces case-insensitive uniqueness cleanly.
    normalizedName: {
      type: String,
      required: true,
      unique: true,
    },
  },
  {
    timestamps: true,
  },
);

categorySchema.pre('validate', function () {
  if (typeof this.name === 'string') {
    this.name = this.name.trim();
    this.normalizedName = this.name.toLowerCase();
  }
});

export const Category = mongoose.model('Category', categorySchema);
