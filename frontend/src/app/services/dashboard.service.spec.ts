import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { DashboardSummary } from '../models/dms.models';
import { DashboardService } from './dashboard.service';

describe('DashboardService', () => {
  let service: DashboardService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(DashboardService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getSummary fetches dashboard metrics and recent documents', () => {
    const mockSummary: DashboardSummary = {
      totalDocuments: 12,
      uploadedThisMonth: 4,
      categoryCount: 5,
      recentDocuments: [],
    };

    let result: DashboardSummary | undefined;
    service.getSummary().subscribe((summary) => {
      result = summary;
    });

    const req = httpMock.expectOne('/api/dashboard');
    expect(req.request.method).toBe('GET');
    req.flush(mockSummary);

    expect(result).toEqual(mockSummary);
  });
});
