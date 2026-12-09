import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { DocumentItem } from '../../models/dms.models';
import { DocumentList } from './document-list.component';

const SAMPLE_DOC: DocumentItem = {
  _id: 'doc-1',
  name: 'Vendor Contract',
  description: 'Signed agreement',
  category: { _id: 'cat-1', name: 'Contracts' },
  uploadedBy: 'Alice',
  uploadDate: '2026-12-01T10:00:00.000Z',
  originalName: 'contract.pdf',
  storedFilename: 'uuid-1.pdf',
  mimeType: 'application/pdf',
  extension: 'pdf',
  size: 2048,
  sha256: 'a'.repeat(64),
};

describe('DocumentList', () => {
  let component: DocumentList;
  let fixture: ComponentFixture<DocumentList>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    vi.useFakeTimers();

    await TestBed.configureTestingModule({
      imports: [DocumentList],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentList);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const catReq = httpMock.expectOne('/api/categories');
    catReq.flush({ items: [{ _id: 'cat-1', name: 'Contracts' }] });

    const docReq = httpMock.expectOne(
      (r) => r.url === '/api/documents' && r.params.get('page') === '1',
    );
    docReq.flush({
      items: [SAMPLE_DOC],
      total: 1,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
  });

  it('renders loaded documents with category badge and metadata', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Vendor Contract');
    expect(compiled.textContent).toContain('Contracts');
    expect(compiled.textContent).toContain('contract.pdf');
  });

  it('debounces search input before calling GET /api/documents', () => {
    component.onSearchInput('v');
    component.onSearchInput('ven');
    component.onSearchInput('vendor');

    vi.advanceTimersByTime(250);
    httpMock.expectNone((r) => r.url === '/api/documents');

    vi.advanceTimersByTime(60);
    const searchReq = httpMock.expectOne(
      (r) =>
        r.url === '/api/documents' &&
        r.params.get('search') === 'vendor' &&
        r.params.get('page') === '1',
    );
    searchReq.flush({ items: [SAMPLE_DOC], total: 1, page: 1, limit: 10, totalPages: 1 });
  });

  it('updates category filter, sort order, and pagination', () => {
    component.onCategoryChange('cat-1');
    const filterReq = httpMock.expectOne(
      (r) => r.url === '/api/documents' && r.params.get('category') === 'cat-1',
    );
    filterReq.flush({ items: [SAMPLE_DOC], total: 12, page: 1, limit: 10, totalPages: 2 });

    component.onSortChange('asc');
    const sortReq = httpMock.expectOne(
      (r) => r.url === '/api/documents' && r.params.get('sort') === 'asc',
    );
    sortReq.flush({ items: [SAMPLE_DOC], total: 12, page: 1, limit: 10, totalPages: 2 });

    component.goToPage(2);
    const pageReq = httpMock.expectOne(
      (r) => r.url === '/api/documents' && r.params.get('page') === '2',
    );
    pageReq.flush({ items: [], total: 12, page: 2, limit: 10, totalPages: 2 });
  });

  it('requires confirmation before deleting a document and reloads list', () => {
    component.requestDelete('doc-1');
    expect(component.confirmDeleteId()).toBe('doc-1');
    httpMock.expectNone('/api/documents/doc-1');

    component.confirmDelete(SAMPLE_DOC);
    const delReq = httpMock.expectOne('/api/documents/doc-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ deleted: true, id: 'doc-1' });

    const reloadReq = httpMock.expectOne((r) => r.url === '/api/documents');
    reloadReq.flush({ items: [], total: 0, page: 1, limit: 10, totalPages: 0 });

    expect(component.actionMessage()).toBe('Document "Vendor Contract" deleted.');
  });
});
