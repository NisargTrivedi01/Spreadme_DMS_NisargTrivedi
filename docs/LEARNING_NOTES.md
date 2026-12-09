# Learning Notes (Angular, TypeScript & System Design)

This guide explains every Angular and TypeScript concept used in this project in plain language, traces a complete upload from the browser form to MongoDB, and summarizes the main technical decisions and trade-offs.

---

## (a) Angular & TypeScript Concepts Used (With File Locations)

### Angular Concepts

1. **Standalone Components (`@Component` with `imports: [...]`)**
   - Every page and root component lists the directives/pipes it uses directly in its own `imports` array instead of belonging to an `NgModule`.
   - *Where:* [app.component.ts](../frontend/src/app/app.component.ts), [dashboard.component.ts](../frontend/src/app/pages/dashboard/dashboard.component.ts), [document-list.component.ts](../frontend/src/app/pages/document-list/document-list.component.ts), [document-upload.component.ts](../frontend/src/app/pages/document-upload/document-upload.component.ts), [document-detail.component.ts](../frontend/src/app/pages/document-detail/document-detail.component.ts), [categories.component.ts](../frontend/src/app/pages/categories/categories.component.ts).

2. **Application Config & Providers (`ApplicationConfig`, `provideRouter`, `provideHttpClient`)**
   - Configures global services (router + HTTP client) once when the app starts, instead of importing `RouterModule.forRoot` / `HttpClientModule`.
   - *Where:* [app.config.ts](../frontend/src/app/app.config.ts).

3. **Routing (`Routes`, `<router-outlet />`, `routerLink`, `routerLinkActive`, `ActivatedRoute`, `Router`)**
   - Maps URL paths (`/dashboard`, `/documents`, `/upload`, `/documents/:id`, `/categories`) to components without full page reloads. `ActivatedRoute` reads `:id` from the URL; `Router.navigate` switches pages from TypeScript after deleting a document.
   - *Where:* [app.routes.ts](../frontend/src/app/app.routes.ts), [app.component.html](../frontend/src/app/app.component.html), [document-detail.component.ts](../frontend/src/app/pages/document-detail/document-detail.component.ts).

4. **Dependency Injection (`@Injectable({ providedIn: 'root' })` and `inject(...)`)**
   - Services are marked `@Injectable({ providedIn: 'root' })` so Angular creates one shared instance. Components request them with `inject(DocumentService)` rather than constructor parameters.
   - *Where:* [category.service.ts](../frontend/src/app/services/category.service.ts), [document.service.ts](../frontend/src/app/services/document.service.ts), [dashboard.service.ts](../frontend/src/app/services/dashboard.service.ts).

5. **Signals (`signal(...)`)**
   - A reactive container holding a value (like `loading = signal(true)`). Calling `loading()` reads it in templates/code; `loading.set(false)` updates it and tells Angular to re-render. *(Simplification: signals can also be combined with `computed()`/`effect()`, though here simple `signal()` state is enough.)*
   - *Where:* All 5 page components, e.g. [dashboard.component.ts](../frontend/src/app/pages/dashboard/dashboard.component.ts), [document-list.component.ts](../frontend/src/app/pages/document-list/document-list.component.ts).

6. **Modern Template Control Flow (`@if`, `@else`, `@for (...; track ...)`)**
   - Built-in template syntax for conditional blocks and loops (replaces older `*ngIf` / `*ngFor`). `track cat._id` lets Angular reuse DOM nodes efficiently when items change.
   - *Where:* [document-list.component.html](../frontend/src/app/pages/document-list/document-list.component.html), [categories.component.html](../frontend/src/app/pages/categories/categories.component.html).

7. **Lifecycle Hook (`OnInit` / `ngOnInit`)**
   - Runs initialization logic (loading initial data from the API) once Angular finishes creating the component.
   - *Where:* [dashboard.component.ts](../frontend/src/app/pages/dashboard/dashboard.component.ts), [document-upload.component.ts](../frontend/src/app/pages/document-upload/document-upload.component.ts).

8. **Typed Reactive Forms (`FormBuilder.nonNullable.group`, `Validators`, custom `ValidatorFn`)**
   - Manages form inputs, touched state, and validation rules in TypeScript (`uploadForm`) instead of only in HTML. `.nonNullable` guarantees resetting a field goes back to `''` instead of `null`.
   - *Where:* [document-upload.component.ts](../frontend/src/app/pages/document-upload/document-upload.component.ts), [document-upload.component.html](../frontend/src/app/pages/document-upload/document-upload.component.html).

9. **Template-Driven Binding (`FormsModule` + `[(ngModel)]` / `[ngModel]`, `(ngModelChange)`)**
   - Used for simple single-field controls like search/filter dropdowns and category add/edit inputs where a full `FormGroup` is unnecessary.
   - *Where:* [document-list.component.html](../frontend/src/app/pages/document-list/document-list.component.html), [categories.component.html](../frontend/src/app/pages/categories/categories.component.html).

10. **HTTP Client & RxJS (`HttpClient`, `HttpParams`, `Observable`, `map`, `Subject`, `debounceTime`, `distinctUntilChanged`, `takeUntilDestroyed`)**
    - `HttpClient` returns `Observable` streams that only run when `.subscribe(...)` is called.
    - `map(...)` unwraps `{ item }` / `{ items }` responses inside services.
    - `Subject` + `debounceTime(300)` + `distinctUntilChanged()` waits 300 ms after typing stops before calling search.
    - `takeUntilDestroyed(this.destroyRef)` unsubscribes automatically when leaving the page so there is no memory leak.
    - *Where:* [document.service.ts](../frontend/src/app/services/document.service.ts), [document-list.component.ts](../frontend/src/app/pages/document-list/document-list.component.ts).

11. **Pipes (`DatePipe` and custom `@Pipe` `FileSizePipe`)**
    - Transform values for display inside templates (`doc.size | fileSize`, `doc.uploadDate | date: 'mediumDate'`) without mutating the underlying data.
    - *Where:* [file-size.pipe.ts](../frontend/src/app/shared/file-size.pipe.ts), [dashboard.component.html](../frontend/src/app/pages/dashboard/dashboard.component.html).

12. **Unit Testing (`TestBed`, `provideHttpClientTesting`, `HttpTestingController`)**
    - Lets tests instantiate components/services in isolation and intercept outgoing HTTP calls via `httpMock.expectOne(...)` instead of hitting a live backend.
    - The frontend test runner is **Vitest** (run via `ng test --watch=false`).
    - *Where:* All `*.spec.ts` files in `frontend/src/app/`.

### TypeScript Concepts

1. **`interface` vs Global Types (`DocumentItem`)**
   - Interfaces describe the shape of JSON objects from the API so the compiler catches typos. We named the interface `DocumentItem` instead of `Document` so it never shadows the browser's built-in DOM `Document` type. Interfaces exist only at compile time. They do not check what the server actually sends.
   - *Where:* [dms.models.ts](../frontend/src/app/models/dms.models.ts).

2. **Union Types & String Literal Types (`string | null`, `'asc' | 'desc'`)**
   - Restricts variables to exact allowed values (`sortOrder = signal<'asc' | 'desc'>('desc')`) and forces checking for `null` when an error or selection can be absent.
   - *Where:* [dms.models.ts](../frontend/src/app/models/dms.models.ts), [document-list.component.ts](../frontend/src/app/pages/document-list/document-list.component.ts).

3. **Generics (`Observable<DocumentItem>`, `signal<Category[]>([])`)**
   - Angle brackets `<T>` tell TypeScript what data type flows through an `Observable`, `signal`, or `HttpResponse<Blob>`.
   - *Where:* [document.service.ts](../frontend/src/app/services/document.service.ts), [dashboard.component.ts](../frontend/src/app/pages/dashboard/dashboard.component.ts).

4. **`unknown` & Type Narrowing (`err instanceof HttpErrorResponse`)**
   - Safer than `any`: `extractApiErrorMessage(err: unknown, ...)` forces us to prove what `err` is with `instanceof` before accessing `err.error`.
   - *Where:* [dms.models.ts](../frontend/src/app/models/dms.models.ts).

5. **`readonly` & `as const`**
   - `readonly` stops a property from being reassigned after it is set. It does not make the object immutable. `as const` turns `ALLOWED_UPLOAD_EXTENSIONS` into a fixed tuple of literal strings.
   - *Where:* [document.service.ts](../frontend/src/app/services/document.service.ts), [document-upload.component.ts](../frontend/src/app/pages/document-upload/document-upload.component.ts).

---

## (b) File-by-File Walkthrough of the Upload Flow

1. **[document-upload.component.html](../frontend/src/app/pages/document-upload/document-upload.component.html):** User fills `name`, `categoryId`, `uploadedBy`, optional `description`, and chooses a file via `<input type="file">`.
2. **[document-upload.component.ts](../frontend/src/app/pages/document-upload/document-upload.component.ts):**
   - `onFileSelected()` validates non-empty, <= 10 MB, and allowed extension immediately via `validateSelectedFile()`.
   - `onSubmit()` touches all fields, aborts if client validation fails, or calls `documentService.upload(...)`.
3. **[document.service.ts](../frontend/src/app/services/document.service.ts):** Packs fields and `File` into a `FormData` object and sends `POST /api/documents`.
4. **[proxy.conf.json](../frontend/proxy.conf.json):** In development (`ng serve` on `:4200`), the proxy forwards all `/api` requests to Express on `http://localhost:3000`. This proxy is development-only (in production, a reverse proxy or unified host serves both).
5. **[app.js](../backend/src/app.js) & [documentRoutes.js](../backend/src/routes/documentRoutes.js):** Routes `POST /api/documents` through `uploadSingleFile` before `uploadDocumentHandler`.
6. **[uploadMiddleware.js](../backend/src/middleware/uploadMiddleware.js):** Multer parses `multipart/form-data` into memory (`req.file.buffer`) with a strict 10 MB cap (`LIMIT_FILE_SIZE` → `413 FILE_TOO_LARGE`).
7. **[documentController.js](../backend/src/controllers/documentController.js):** Passes `req.file` and `req.body` fields to `uploadDocument(...)` and responds `201 { item }`.
8. **[documentService.js](../backend/src/services/documentService.js) & [fileService.js](../backend/src/services/fileService.js):**
   - Validates `name`, `uploadedBy`, `description`, and verifies `categoryId` exists in `Category`.
   - `validateUploadedFile()` sanitizes `originalName`, checks extension allowlist, inspects real binary magic bytes via `file-type` + `@file-type/cfbf`, checks detected type matches extension, and computes SHA-256.
   - Checks `DocumentModel.findOne({ sha256 })` (`409 DUPLICATE_FILE` if found).
   - Writes buffer to `backend/uploads/<uuid>.<ext>` via `saveFileToDisk()`.
9. **[Document.js](../backend/src/models/Document.js) & MongoDB:** `DocumentModel.create(...)` saves metadata into `documents` (enforcing unique `sha256` index). If `create()` fails for any reason, `documentService.js` deletes the disk file in `catch`.
10. **Response back to UI:** Populated `{ item }` returns `201` to `DocumentUpload`, which resets the form and displays the success alert with links to Details and Documents List.

---

## (c) Main Technical Decisions & Trade-Offs

| Decision | Chosen Approach | Trade-Off / Alternative |
|---|---|---|
| **Database: MongoDB vs MySQL** | MongoDB + Mongoose (`Category` + `Document` collections) | Fast schema setup in JS/JSON and easy single-document metadata queries; trade-off is no SQL foreign-key `ON DELETE RESTRICT` built into the DB engine, so the "category in use" check and the delete are two steps in `categoryService.js`, meaning it is not atomic like a SQL foreign key. |
| **File Storage: Local Disk vs GridFS / S3** | Random UUID files in `backend/uploads/` + metadata in MongoDB | Simple, fast streaming downloads via `fs.createReadStream`; keeps the database small and fast; MongoDB documents are limited to 16 MB, so storing files inside would stop working if the size limit grew (GridFS exists for that). Trade-off is single-server storage (files aren't shared across multiple backend replicas without shared storage/S3) and manual orphan cleanup if the process crashes mid-request. |
| **Duplicate Detection: SHA-256 Content Hash** | Unique `sha256` index on `documents` + pre-check | Guarantees identical files are rejected (`409`) regardless of filename while allowing different versions to share the same document `name`; trade-off is rejecting byte-identical files even across different categories (our design decision; the assessment only asks for appropriate duplicate handling). |
| **No Auth (`uploadedBy` String)** | Required plain text field, no `users` collection or JWT/session | Keeps scope focused on document management and easy to test; trade-off is anyone can enter any `uploadedBy` string and edit/delete any document or category (not suitable for multi-user production without adding authentication + authorization). |
