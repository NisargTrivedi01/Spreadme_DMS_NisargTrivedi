import { HttpErrorResponse } from '@angular/common/http';

export interface Category {
  _id: string;
  name: string;
  normalizedName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CategoryRef {
  _id: string;
  name: string;
}

export interface DocumentItem {
  _id: string;
  name: string;
  description: string;
  category: CategoryRef;
  uploadedBy: string;
  uploadDate: string;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  extension: string;
  size: number;
  sha256: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PaginatedDocuments {
  items: DocumentItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface DocumentQuery {
  search?: string;
  category?: string;
  sort?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface DashboardSummary {
  totalDocuments: number;
  uploadedThisMonth: number;
  categoryCount: number;
  recentDocuments: DocumentItem[];
}

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface DeleteResponse {
  deleted: boolean;
  id: string;
}

export function extractApiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof HttpErrorResponse) {
    const body = err.error as ApiErrorBody | null | undefined;
    if (body && typeof body === 'object' && body.error?.message) {
      return body.error.message;
    }
    if (err.status === 0) {
      return 'Cannot reach the server. Please check that the backend is running.';
    }
  }
  return fallback;
}
