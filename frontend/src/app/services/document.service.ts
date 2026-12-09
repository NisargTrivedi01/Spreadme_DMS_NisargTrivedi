import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  DeleteResponse,
  DocumentItem,
  DocumentQuery,
  PaginatedDocuments,
} from '../models/dms.models';

export const ALLOWED_UPLOAD_EXTENSIONS = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'png',
  'jpg',
  'jpeg',
] as const;

export const MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024;

export interface UploadDocumentPayload {
  name: string;
  categoryId: string;
  uploadedBy: string;
  description: string;
  file: File;
}

@Injectable({
  providedIn: 'root',
})
export class DocumentService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/documents';

  list(query: DocumentQuery = {}): Observable<PaginatedDocuments> {
    let params = new HttpParams();
    if (query.search?.trim()) {
      params = params.set('search', query.search.trim());
    }
    if (query.category?.trim()) {
      params = params.set('category', query.category.trim());
    }
    if (query.sort) {
      params = params.set('sort', query.sort);
    }
    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.limit !== undefined) {
      params = params.set('limit', String(query.limit));
    }

    return this.http.get<PaginatedDocuments>(this.baseUrl, { params });
  }

  getById(id: string): Observable<DocumentItem> {
    return this.http
      .get<{ item: DocumentItem }>(`${this.baseUrl}/${encodeURIComponent(id)}`)
      .pipe(map((res) => res.item));
  }

  upload(payload: UploadDocumentPayload): Observable<DocumentItem> {
    const formData = new FormData();
    formData.append('name', payload.name.trim());
    formData.append('categoryId', payload.categoryId);
    formData.append('uploadedBy', payload.uploadedBy.trim());
    formData.append('description', payload.description.trim());
    formData.append('file', payload.file);

    return this.http
      .post<{ item: DocumentItem }>(this.baseUrl, formData)
      .pipe(map((res) => res.item));
  }

  download(id: string): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.baseUrl}/${encodeURIComponent(id)}/download`, {
      observe: 'response',
      responseType: 'blob',
    });
  }

  delete(id: string): Observable<DeleteResponse> {
    return this.http.delete<DeleteResponse>(
      `${this.baseUrl}/${encodeURIComponent(id)}`,
    );
  }
}
