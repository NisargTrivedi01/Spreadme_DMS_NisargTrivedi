import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { Category, DocumentItem, extractApiErrorMessage } from '../../models/dms.models';
import { CategoryService } from '../../services/category.service';
import { DocumentService } from '../../services/document.service';
import { triggerBlobDownload } from '../../shared/download.helper';
import { FileSizePipe } from '../../shared/file-size.pipe';

@Component({
  imports: [FormsModule, RouterLink, DatePipe, FileSizePipe],
  selector: 'app-document-list',
  styleUrl: './document-list.component.css',
  templateUrl: './document-list.component.html',
})
export class DocumentList implements OnInit {
  private readonly documentService = inject(DocumentService);
  private readonly categoryService = inject(CategoryService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly searchInput$ = new Subject<string>();

  readonly documents = signal<DocumentItem[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly actionMessage = signal<string | null>(null);

  readonly search = signal('');
  readonly selectedCategory = signal('');
  readonly sortOrder = signal<'asc' | 'desc'>('desc');
  readonly page = signal(1);
  readonly limit = signal(10);
  readonly total = signal(0);
  readonly totalPages = signal(0);

  readonly confirmDeleteId = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);
  readonly downloadingId = signal<string | null>(null);

  ngOnInit(): void {
    this.searchInput$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((term) => {
        this.search.set(term);
        this.page.set(1);
        this.loadDocuments();
      });

    this.loadCategories();
    this.loadDocuments();
  }

  loadCategories(): void {
    this.categoryService.getAll().subscribe({
      next: (items) => this.categories.set(items),
      error: () => {
        // Categories dropdown failure does not block viewing the documents table.
      },
    });
  }

  loadDocuments(): void {
    this.loading.set(true);
    this.error.set(null);

    this.documentService
      .list({
        search: this.search(),
        category: this.selectedCategory(),
        sort: this.sortOrder(),
        page: this.page(),
        limit: this.limit(),
      })
      .subscribe({
        next: (res) => {
          this.documents.set(res.items);
          this.total.set(res.total);
          this.page.set(res.page);
          this.limit.set(res.limit);
          this.totalPages.set(res.totalPages);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(extractApiErrorMessage(err, 'Failed to load documents.'));
          this.loading.set(false);
        },
      });
  }

  onSearchInput(value: string): void {
    this.search.set(value);
    this.searchInput$.next(value);
  }

  onCategoryChange(categoryId: string): void {
    this.selectedCategory.set(categoryId);
    this.page.set(1);
    this.loadDocuments();
  }

  onSortChange(sort: string): void {
    this.sortOrder.set(sort === 'asc' ? 'asc' : 'desc');
    this.page.set(1);
    this.loadDocuments();
  }

  onLimitChange(rawLimit: number | string): void {
    const parsed = Number(rawLimit);
    this.limit.set(parsed >= 1 && parsed <= 50 ? parsed : 10);
    this.page.set(1);
    this.loadDocuments();
  }

  clearFilters(): void {
    this.search.set('');
    this.selectedCategory.set('');
    this.sortOrder.set('desc');
    this.page.set(1);
    this.loadDocuments();
  }

  goToPage(nextPage: number): void {
    if (nextPage < 1 || (this.totalPages() > 0 && nextPage > this.totalPages())) {
      return;
    }
    this.page.set(nextPage);
    this.loadDocuments();
  }

  onDownload(doc: DocumentItem): void {
    this.error.set(null);
    this.downloadingId.set(doc._id);

    this.documentService.download(doc._id).subscribe({
      next: (res) => {
        this.downloadingId.set(null);
        triggerBlobDownload(res, doc.originalName);
      },
      error: (err: unknown) => {
        this.downloadingId.set(null);
        this.error.set(extractApiErrorMessage(err, 'Failed to download document.'));
      },
    });
  }

  requestDelete(id: string): void {
    this.actionMessage.set(null);
    this.confirmDeleteId.set(id);
  }

  cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  confirmDelete(doc: DocumentItem): void {
    this.error.set(null);
    this.actionMessage.set(null);
    this.deletingId.set(doc._id);

    this.documentService.delete(doc._id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.actionMessage.set(`Document "${doc.name}" deleted.`);

        // Step back one page if we deleted the last remaining item on a later page.
        if (this.documents().length === 1 && this.page() > 1) {
          this.page.set(this.page() - 1);
        }
        this.loadDocuments();
      },
      error: (err: unknown) => {
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.error.set(extractApiErrorMessage(err, 'Failed to delete document.'));
      },
    });
  }

  hasActiveFilters(): boolean {
    return this.search().trim().length > 0 || this.selectedCategory().length > 0;
  }
}
