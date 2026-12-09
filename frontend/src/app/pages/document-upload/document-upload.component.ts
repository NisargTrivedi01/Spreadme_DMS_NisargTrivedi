import { Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  Category,
  DocumentItem,
  extractApiErrorMessage,
} from '../../models/dms.models';
import { CategoryService } from '../../services/category.service';
import {
  ALLOWED_UPLOAD_EXTENSIONS,
  DocumentService,
  MAX_UPLOAD_SIZE_BYTES,
} from '../../services/document.service';
import { FileSizePipe } from '../../shared/file-size.pipe';

function requiredTrimmed(control: AbstractControl<string>): ValidationErrors | null {
  return control.value.trim().length > 0 ? null : { requiredTrimmed: true };
}

export function validateSelectedFile(file: File | null): string | null {
  if (!file) {
    return 'Please choose a file to upload.';
  }
  if (file.size === 0) {
    return 'Selected file cannot be empty.';
  }
  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return 'File size cannot exceed 10 MB.';
  }
  const dotIndex = file.name.lastIndexOf('.');
  const ext = dotIndex >= 0 ? file.name.slice(dotIndex + 1).toLowerCase() : '';
  if (!(ALLOWED_UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) {
    return `Unsupported file extension ".${ext || 'none'}". Allowed: ${ALLOWED_UPLOAD_EXTENSIONS.join(', ')}.`;
  }
  return null;
}

@Component({
  imports: [ReactiveFormsModule, RouterLink, FileSizePipe],
  selector: 'app-document-upload',
  styleUrl: './document-upload.component.css',
  templateUrl: './document-upload.component.html',
})
export class DocumentUpload implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly categoryService = inject(CategoryService);
  private readonly documentService = inject(DocumentService);

  readonly allowedAccept = ALLOWED_UPLOAD_EXTENSIONS.map((ext) => `.${ext}`).join(',');

  readonly uploadForm = this.fb.nonNullable.group({
    name: ['', [requiredTrimmed, Validators.maxLength(150)]],
    categoryId: ['', [Validators.required]],
    uploadedBy: ['', [requiredTrimmed, Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(1000)]],
  });

  readonly categories = signal<Category[]>([]);
  readonly loadingCategories = signal(true);
  readonly categoryLoadError = signal<string | null>(null);

  readonly selectedFile = signal<File | null>(null);
  readonly fileError = signal<string | null>(null);
  readonly fileTouched = signal(false);

  readonly submitting = signal(false);
  readonly submitError = signal<string | null>(null);
  readonly uploadedDocument = signal<DocumentItem | null>(null);

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loadingCategories.set(true);
    this.categoryLoadError.set(null);

    this.categoryService.getAll().subscribe({
      next: (items) => {
        this.categories.set(items);
        this.loadingCategories.set(false);
      },
      error: (err: unknown) => {
        this.categoryLoadError.set(
          extractApiErrorMessage(err, 'Failed to load categories.'),
        );
        this.loadingCategories.set(false);
      },
    });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files.length > 0 ? input.files[0] : null;
    this.fileTouched.set(true);
    this.selectedFile.set(file);
    this.fileError.set(validateSelectedFile(file));
    this.submitError.set(null);
  }

  onSubmit(fileInput: HTMLInputElement): void {
    this.submitError.set(null);
    this.uploadedDocument.set(null);
    this.uploadForm.markAllAsTouched();
    this.fileTouched.set(true);

    const file = this.selectedFile();
    const currentFileError = validateSelectedFile(file);
    this.fileError.set(currentFileError);

    if (this.uploadForm.invalid || currentFileError || !file) {
      return;
    }

    const raw = this.uploadForm.getRawValue();
    this.submitting.set(true);

    this.documentService
      .upload({
        name: raw.name,
        categoryId: raw.categoryId,
        uploadedBy: raw.uploadedBy,
        description: raw.description,
        file,
      })
      .subscribe({
        next: (created) => {
          this.submitting.set(false);
          this.uploadedDocument.set(created);
          this.uploadForm.reset({
            name: '',
            categoryId: '',
            uploadedBy: '',
            description: '',
          });
          this.selectedFile.set(null);
          this.fileError.set(null);
          this.fileTouched.set(false);
          fileInput.value = '';
        },
        error: (err: unknown) => {
          this.submitting.set(false);
          this.submitError.set(
            extractApiErrorMessage(err, 'Failed to upload document.'),
          );
        },
      });
  }
}
