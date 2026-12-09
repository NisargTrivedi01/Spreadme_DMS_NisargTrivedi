import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DocumentService } from './document.service';

describe('DocumentService', () => {
  let service: DocumentService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DocumentService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('list sends query parameters for search, category, sort, page, and limit', () => {
    service
      .list({
        search: 'invoice',
        category: 'cat-1',
        sort: 'asc',
        page: 2,
        limit: 5,
      })
      .subscribe();

    const req = httpMock.expectOne(
      (r) =>
        r.url === '/api/documents' &&
        r.params.get('search') === 'invoice' &&
        r.params.get('category') === 'cat-1' &&
        r.params.get('sort') === 'asc' &&
        r.params.get('page') === '2' &&
        r.params.get('limit') === '5',
    );
    expect(req.request.method).toBe('GET');
    req.flush({ items: [], total: 0, page: 2, limit: 5, totalPages: 0 });
  });

  it('upload sends multipart FormData and unwraps item', () => {
    const file = new File(['hello'], 'sample.pdf', { type: 'application/pdf' });
    let uploaded: unknown;

    service
      .upload({
        name: 'Contract',
        categoryId: 'cat-1',
        uploadedBy: 'Nisarg',
        description: 'Notes',
        file,
      })
      .subscribe((item) => {
        uploaded = item;
      });

    const req = httpMock.expectOne('/api/documents');
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBe(true);
    const body = req.request.body as FormData;
    expect(body.get('name')).toBe('Contract');
    expect(body.get('categoryId')).toBe('cat-1');
    expect(body.get('uploadedBy')).toBe('Nisarg');
    expect(body.get('description')).toBe('Notes');
    expect(body.get('file')).toBe(file);

    req.flush({ item: { _id: 'doc-1', name: 'Contract' } });
    expect(uploaded).toEqual({ _id: 'doc-1', name: 'Contract' });
  });

  it('getById, download, and delete hit expected endpoints', () => {
    service.getById('doc-1').subscribe();
    const getReq = httpMock.expectOne('/api/documents/doc-1');
    expect(getReq.request.method).toBe('GET');
    getReq.flush({ item: { _id: 'doc-1' } });

    service.download('doc-1').subscribe();
    const dlReq = httpMock.expectOne('/api/documents/doc-1/download');
    expect(dlReq.request.method).toBe('GET');
    expect(dlReq.request.responseType).toBe('blob');
    dlReq.flush(new Blob(['pdf']));

    service.delete('doc-1').subscribe();
    const delReq = httpMock.expectOne('/api/documents/doc-1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ deleted: true, id: 'doc-1' });
  });
});
