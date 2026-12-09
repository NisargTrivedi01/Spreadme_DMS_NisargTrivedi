import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Category, DeleteResponse } from '../models/dms.models';

@Injectable({
  providedIn: 'root',
})
export class CategoryService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = '/api/categories';

  getAll(): Observable<Category[]> {
    return this.http
      .get<{ items: Category[] }>(this.baseUrl)
      .pipe(map((res) => res.items));
  }

  create(name: string): Observable<Category> {
    return this.http
      .post<{ item: Category }>(this.baseUrl, { name })
      .pipe(map((res) => res.item));
  }

  update(id: string, name: string): Observable<Category> {
    return this.http
      .put<{ item: Category }>(`${this.baseUrl}/${encodeURIComponent(id)}`, { name })
      .pipe(map((res) => res.item));
  }

  delete(id: string): Observable<DeleteResponse> {
    return this.http.delete<DeleteResponse>(
      `${this.baseUrl}/${encodeURIComponent(id)}`,
    );
  }
}
