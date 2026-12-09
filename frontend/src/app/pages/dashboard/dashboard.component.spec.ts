import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { DashboardSummary } from '../../models/dms.models';
import { Dashboard } from './dashboard.component';

describe('Dashboard', () => {
  let component: Dashboard;
  let fixture: ComponentFixture<Dashboard>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('renders total documents, uploaded this month, category count, and recent documents', () => {
    const summary: DashboardSummary = {
      totalDocuments: 8,
      uploadedThisMonth: 3,
      categoryCount: 5,
      recentDocuments: [
        {
          _id: 'doc-1',
          name: 'Q4 Contract',
          description: '',
          category: { _id: 'cat-1', name: 'Contracts' },
          uploadedBy: 'Alice',
          uploadDate: '2026-12-08T10:00:00.000Z',
          originalName: 'contract.pdf',
          storedFilename: 'uuid-1.pdf',
          mimeType: 'application/pdf',
          extension: 'pdf',
          size: 2048,
          sha256: 'a'.repeat(64),
        },
      ],
    };

    const req = httpMock.expectOne('/api/dashboard');
    expect(req.request.method).toBe('GET');
    req.flush(summary);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="metric-total-documents"]')?.textContent?.trim()).toBe('8');
    expect(compiled.querySelector('[data-testid="metric-uploaded-this-month"]')?.textContent?.trim()).toBe('3');
    expect(compiled.querySelector('[data-testid="metric-category-count"]')?.textContent?.trim()).toBe('5');
    expect(compiled.textContent).toContain('Q4 Contract');
    expect(compiled.textContent).toContain('Contracts');
    expect(compiled.textContent).toContain('Alice');
  });

  it('renders empty state when there are no uploaded documents', () => {
    const req = httpMock.expectOne('/api/dashboard');
    req.flush({
      totalDocuments: 0,
      uploadedThisMonth: 0,
      categoryCount: 5,
      recentDocuments: [],
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-testid="metric-total-documents"]')?.textContent?.trim()).toBe('0');
    expect(compiled.querySelector('[data-testid="metric-category-count"]')?.textContent?.trim()).toBe('5');
    expect(compiled.textContent).toContain('No documents uploaded yet.');
  });

  it('renders error alert and retries when Retry is clicked', () => {
    const req1 = httpMock.expectOne('/api/dashboard');
    req1.flush(
      { error: { code: 'INTERNAL_SERVER_ERROR', message: 'Database unavailable.' } },
      { status: 500, statusText: 'Server Error' },
    );
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(component.error()).toBe('Database unavailable.');
    expect(compiled.textContent).toContain('Database unavailable.');

    const retryBtn = compiled.querySelector('.alert-error button') as HTMLButtonElement;
    retryBtn.click();

    const req2 = httpMock.expectOne('/api/dashboard');
    req2.flush({
      totalDocuments: 1,
      uploadedThisMonth: 1,
      categoryCount: 5,
      recentDocuments: [],
    });
    fixture.detectChanges();

    expect(component.error()).toBeNull();
    expect(compiled.querySelector('[data-testid="metric-total-documents"]')?.textContent?.trim()).toBe('1');
  });
});
