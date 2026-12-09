import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MAX_UPLOAD_SIZE_BYTES } from '../../services/document.service';
import { DocumentUpload, validateSelectedFile } from './document-upload.component';

describe('DocumentUpload', () => {
  let component: DocumentUpload;
  let fixture: ComponentFixture<DocumentUpload>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DocumentUpload],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(DocumentUpload);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const catReq = httpMock.expectOne('/api/categories');
    catReq.flush({
      items: [{ _id: 'cat-1', name: 'Contracts' }],
    });
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('rejects disallowed extensions, empty files, and >10 MB files in validateSelectedFile', () => {
    expect(validateSelectedFile(null)).toBe('Please choose a file to upload.');

    const emptyPdf = new File([], 'empty.pdf', { type: 'application/pdf' });
    expect(validateSelectedFile(emptyPdf)).toBe('Selected file cannot be empty.');

    const badTxt = new File(['abc'], 'notes.txt', { type: 'text/plain' });
    expect(validateSelectedFile(badTxt)).toContain('Unsupported file extension');

    const bigFile = new File([new Uint8Array(MAX_UPLOAD_SIZE_BYTES + 1)], 'large.pdf', {
      type: 'application/pdf',
    });
    expect(validateSelectedFile(bigFile)).toBe('File size cannot exceed 10 MB.');

    const validPdf = new File(['%PDF-1.4'], 'contract.pdf', { type: 'application/pdf' });
    expect(validateSelectedFile(validPdf)).toBeNull();
  });

  it('prevents submission when required fields or file are missing', () => {
    const fakeInput = { value: '' } as HTMLInputElement;
    component.uploadForm.patchValue({ name: '   ', categoryId: '', uploadedBy: '' });

    component.onSubmit(fakeInput);

    expect(component.uploadForm.invalid).toBe(true);
    expect(component.fileError()).toBe('Please choose a file to upload.');
    httpMock.expectNone('/api/documents');
  });

  it('displays server 409 duplicate error message when upload fails', () => {
    const validFile = new File(['%PDF-1.4'], 'contract.pdf', { type: 'application/pdf' });
    component.uploadForm.setValue({
      name: 'Duplicate Test',
      categoryId: 'cat-1',
      uploadedBy: 'Nisarg',
      description: 'Notes',
    });
    component.selectedFile.set(validFile);
    component.fileError.set(null);

    const fakeInput = { value: 'contract.pdf' } as HTMLInputElement;
    component.onSubmit(fakeInput);

    const uploadReq = httpMock.expectOne('/api/documents');
    expect(uploadReq.request.method).toBe('POST');
    uploadReq.flush(
      {
        error: {
          code: 'DUPLICATE_FILE',
          message: 'Duplicate file: identical content already exists as "Original Doc".',
        },
      },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(component.submitError()).toBe(
      'Duplicate file: identical content already exists as "Original Doc".',
    );
  });
});
