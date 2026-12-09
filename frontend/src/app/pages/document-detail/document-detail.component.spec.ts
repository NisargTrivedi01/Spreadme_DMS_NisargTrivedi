import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { DocumentItem } from '../../models/dms.models';
import { DocumentDetail } from './document-detail.component';

const SAMPLE_DOC: DocumentItem = {
  _id: 'doc-1',
  name: 'Annual Audit',
  description: 'FY26 report',
  category: { _id: 'cat-1', name: 'Reports' },
  uploadedBy: 'Nisarg',
  uploadDate: '2026-12-01T10:00:00.000Z',
  originalName: 'audit.pdf',
  storedFilename: 'uuid-1.pdf',
  mimeType: 'application/pdf',
  extension: 'pdf',
  size: 4096,
  sha256: 'b'.repeat(64),
};

describe('DocumentDetail', () => {
  let component: DocumentDetail;
  let fixture: ComponentFixture<DocumentDetail>;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentDetail],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: 'doc-1' }),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentDetail);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads and displays document metadata', () => {
    const req = httpMock.expectOne('/api/documents/doc-1');
    expect(req.request.method).toBe('GET');
    req.flush({ item: SAMPLE_DOC });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Annual Audit');
    expect(compiled.textContent).toContain('Reports');
    expect(compiled.textContent).toContain('audit.pdf');
    expect(compiled.textContent).toContain('Nisarg');
  });

  it('requires confirmation before deleting and navigates back to /documents', () => {
    const req = httpMock.expectOne('/api/documents/doc-1');
    req.flush({ item: SAMPLE_DOC });
    fixture.detectChanges();

    const navSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    component.requestDelete();
    expect(component.confirmDelete()).toBe(true);
    httpMock.expectNone('/api/documents/doc-1');

    component.confirmDeleteDocument();
    const delReq = httpMock.expectOne('/api/documents/doc-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ deleted: true, id: 'doc-1' });

    expect(navSpy).toHaveBeenCalledWith(['/documents']);
  });

  it('displays error message when document is not found', () => {
    const req = httpMock.expectOne('/api/documents/doc-1');
    req.flush(
      { error: { code: 'DOCUMENT_NOT_FOUND', message: 'Document not found.' } },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    expect(component.loadError()).toBe('Document not found.');
  });
});
