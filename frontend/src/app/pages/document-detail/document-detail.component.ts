import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { DocumentItem, extractApiErrorMessage } from '../../models/dms.models';
import { DocumentService } from '../../services/document.service';
import { triggerBlobDownload } from '../../shared/download.helper';
import { FileSizePipe } from '../../shared/file-size.pipe';

@Component({
  imports: [RouterLink, DatePipe, FileSizePipe],
  selector: 'app-document-detail',
  styleUrl: './document-detail.component.css',
  templateUrl: './document-detail.component.html',
})
export class DocumentDetail implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly documentService = inject(DocumentService);

  readonly document = signal<DocumentItem | null>(null);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly downloading = signal(false);
  readonly confirmDelete = signal(false);
  readonly deleting = signal(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.loading.set(false);
      this.loadError.set('Document ID is missing.');
      return;
    }
    this.loadDocument(id);
  }

  loadDocument(id: string): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.documentService.getById(id).subscribe({
      next: (item) => {
        this.document.set(item);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(extractApiErrorMessage(err, 'Failed to load document details.'));
        this.loading.set(false);
      },
    });
  }

  onDownload(): void {
    const doc = this.document();
    if (!doc) {
      return;
    }

    this.actionError.set(null);
    this.downloading.set(true);

    this.documentService.download(doc._id).subscribe({
      next: (res) => {
        this.downloading.set(false);
        triggerBlobDownload(res, doc.originalName);
      },
      error: (err: unknown) => {
        this.downloading.set(false);
        this.actionError.set(extractApiErrorMessage(err, 'Failed to download document.'));
      },
    });
  }

  requestDelete(): void {
    this.actionError.set(null);
    this.confirmDelete.set(true);
  }

  cancelDelete(): void {
    this.confirmDelete.set(false);
  }

  confirmDeleteDocument(): void {
    const doc = this.document();
    if (!doc) {
      return;
    }

    this.actionError.set(null);
    this.deleting.set(true);

    this.documentService.delete(doc._id).subscribe({
      next: () => {
        this.deleting.set(false);
        void this.router.navigate(['/documents']);
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.confirmDelete.set(false);
        this.actionError.set(extractApiErrorMessage(err, 'Failed to delete document.'));
      },
    });
  }
}
