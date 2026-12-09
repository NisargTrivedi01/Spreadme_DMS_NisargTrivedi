import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CategoryService } from './category.service';

describe('CategoryService', () => {
  let service: CategoryService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(CategoryService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getAll fetches and unwraps category items', () => {
    const mockItems = [{ _id: '1', name: 'Contracts' }];

    let result: unknown;
    service.getAll().subscribe((items) => {
      result = items;
    });

    const req = httpMock.expectOne('/api/categories');
    expect(req.request.method).toBe('GET');
    req.flush({ items: mockItems });

    expect(result).toEqual(mockItems);
  });

  it('create, update, and delete call expected endpoints', () => {
    let created: unknown;
    service.create('Legal').subscribe((item) => {
      created = item;
    });
    const createReq = httpMock.expectOne('/api/categories');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ name: 'Legal' });
    createReq.flush({ item: { _id: 'c1', name: 'Legal' } });
    expect(created).toEqual({ _id: 'c1', name: 'Legal' });

    let updated: unknown;
    service.update('c1', 'Compliance').subscribe((item) => {
      updated = item;
    });
    const updateReq = httpMock.expectOne('/api/categories/c1');
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual({ name: 'Compliance' });
    updateReq.flush({ item: { _id: 'c1', name: 'Compliance' } });
    expect(updated).toEqual({ _id: 'c1', name: 'Compliance' });

    let deleted: unknown;
    service.delete('c1').subscribe((res) => {
      deleted = res;
    });
    const delReq = httpMock.expectOne('/api/categories/c1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush({ deleted: true, id: 'c1' });
    expect(deleted).toEqual({ deleted: true, id: 'c1' });
  });
});
