import { Category } from '../models/Category.js';
import { DocumentModel } from '../models/Document.js';

export async function getDashboardSummary(referenceDate = new Date()) {
  // "This month" uses the server's local calendar month: [1st 00:00:00.000, next 1st 00:00:00.000).
  const startOfMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    1,
    0,
    0,
    0,
    0,
  );
  const startOfNextMonth = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth() + 1,
    1,
    0,
    0,
    0,
    0,
  );

  const [totalDocuments, uploadedThisMonth, categoryCount, recentDocuments] = await Promise.all([
    DocumentModel.countDocuments(),
    DocumentModel.countDocuments({
      uploadDate: {
        $gte: startOfMonth,
        $lt: startOfNextMonth,
      },
    }),
    Category.countDocuments(),
    DocumentModel.find()
      .populate('category', 'name')
      .sort({ uploadDate: -1, _id: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    totalDocuments,
    uploadedThisMonth,
    categoryCount,
    recentDocuments,
  };
}
