import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Categories } from './categories.component';

describe('Categories', () => {
  let component: Categories;
  let fixture: ComponentFixture<Categories>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Categories],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Categories);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const initialReq = httpMock.expectOne('/api/categories');
    initialReq.flush({
      items: [
        { _id: 'c1', name: 'Contracts' },
        { _id: 'c2', name: 'Invoices' },
      ],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads and renders categories', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Contracts');
    expect(compiled.textContent).toContain('Invoices');
  });

  it('shows 409 error when adding a duplicate category', () => {
    component.newName.set('contracts');
    component.onAddCategory();

    const postReq = httpMock.expectOne('/api/categories');
    expect(postReq.request.method).toBe('POST');
    postReq.flush(
      {
        error: {
          code: 'DUPLICATE_CATEGORY',
          message: 'Category "Contracts" already exists.',
        },
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.actionError()).toBe('Category "Contracts" already exists.');
  });

  it('shows 409 in-use error when deleting a category with documents', () => {
    const cat = { _id: 'c1', name: 'Contracts' };
    component.requestDelete('c1');
    component.confirmDelete(cat);

    const delReq = httpMock.expectOne('/api/categories/c1');
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(
      {
        error: {
          code: 'CATEGORY_IN_USE',
          message: 'Cannot delete category "Contracts" because it is assigned to one or more documents.',
        },
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.actionError()).toContain('assigned to one or more documents');
  });
});
