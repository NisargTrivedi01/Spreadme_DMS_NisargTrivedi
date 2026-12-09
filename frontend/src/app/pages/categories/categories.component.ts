import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Category, extractApiErrorMessage } from '../../models/dms.models';
import { CategoryService } from '../../services/category.service';

@Component({
  imports: [FormsModule],
  selector: 'app-categories',
  styleUrl: './categories.component.css',
  templateUrl: './categories.component.html',
})
export class Categories implements OnInit {
  private readonly categoryService = inject(CategoryService);

  readonly categories = signal<Category[]>([]);
  readonly loading = signal(true);
  readonly loadError = signal<string | null>(null);
  readonly actionError = signal<string | null>(null);
  readonly actionSuccess = signal<string | null>(null);

  readonly newName = signal('');
  readonly creating = signal(false);

  readonly editingId = signal<string | null>(null);
  readonly editingName = signal('');
  readonly savingEdit = signal(false);

  readonly confirmDeleteId = signal<string | null>(null);
  readonly deletingId = signal<string | null>(null);

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.loading.set(true);
    this.loadError.set(null);

    this.categoryService.getAll().subscribe({
      next: (items) => {
        this.categories.set(items);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loadError.set(extractApiErrorMessage(err, 'Failed to load categories.'));
        this.loading.set(false);
      },
    });
  }

  onAddCategory(): void {
    const trimmed = this.newName().trim();
    this.actionError.set(null);
    this.actionSuccess.set(null);

    if (!trimmed) {
      this.actionError.set('Category name cannot be empty.');
      return;
    }
    if (trimmed.length > 60) {
      this.actionError.set('Category name must be at most 60 characters.');
      return;
    }

    this.creating.set(true);
    this.categoryService.create(trimmed).subscribe({
      next: (created) => {
        this.creating.set(false);
        this.newName.set('');
        this.actionSuccess.set(`Category "${created.name}" created.`);
        this.loadCategories();
      },
      error: (err: unknown) => {
        this.creating.set(false);
        this.actionError.set(extractApiErrorMessage(err, 'Failed to create category.'));
      },
    });
  }

  startEdit(category: Category): void {
    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.confirmDeleteId.set(null);
    this.editingId.set(category._id);
    this.editingName.set(category.name);
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.editingName.set('');
  }

  saveEdit(id: string): void {
    const trimmed = this.editingName().trim();
    this.actionError.set(null);
    this.actionSuccess.set(null);

    if (!trimmed) {
      this.actionError.set('Category name cannot be empty.');
      return;
    }
    if (trimmed.length > 60) {
      this.actionError.set('Category name must be at most 60 characters.');
      return;
    }

    this.savingEdit.set(true);
    this.categoryService.update(id, trimmed).subscribe({
      next: (updated) => {
        this.savingEdit.set(false);
        this.editingId.set(null);
        this.editingName.set('');
        this.actionSuccess.set(`Category renamed to "${updated.name}".`);
        this.loadCategories();
      },
      error: (err: unknown) => {
        this.savingEdit.set(false);
        this.actionError.set(extractApiErrorMessage(err, 'Failed to update category.'));
      },
    });
  }

  requestDelete(id: string): void {
    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.editingId.set(null);
    this.confirmDeleteId.set(id);
  }

  cancelDelete(): void {
    this.confirmDeleteId.set(null);
  }

  confirmDelete(category: Category): void {
    this.actionError.set(null);
    this.actionSuccess.set(null);
    this.deletingId.set(category._id);

    this.categoryService.delete(category._id).subscribe({
      next: () => {
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.actionSuccess.set(`Category "${category.name}" deleted.`);
        this.loadCategories();
      },
      error: (err: unknown) => {
        this.deletingId.set(null);
        this.confirmDeleteId.set(null);
        this.actionError.set(extractApiErrorMessage(err, 'Failed to delete category.'));
      },
    });
  }
}
