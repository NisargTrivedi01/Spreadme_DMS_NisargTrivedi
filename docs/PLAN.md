# Document Management System (DMS) — Implementation Plan

## 1. Requirement Understanding

We are building a full-stack Document Management System using **Angular (v22)**, **Node.js / Express (v5)**, and **MongoDB / Mongoose (v9)**. Because the owner is a beginner in Angular and TypeScript and must explain every part in an interview, the codebase must stay simple, readable, well-structured, and free of clever abstractions.

### Core Requirements (Strictly Within Spec)
- **Document Upload:** Support `PDF`, `DOC/DOCX`, `XLS/XLSX`, and `PNG/JPG` (`JPEG`). Store `name`, `file` (stored on disk, metadata in DB), `category`, `description`, `uploadedBy`, and `uploadDate`. Validate required fields, file extension, real file content (magic bytes), file size (max 10 MB), and duplicates (SHA-256 hash).
- **Document List:** Search (case-insensitive over `name`, `description`, and `originalName`), filter by category, sort by `uploadDate` (`asc`/`desc`, default `desc`), paginate (`page`, `limit` default 10, max 50), view details, download, and delete (with confirmation).
- **Document Details:** View full metadata for a single document, download it, or delete it.
- **Categories Management:** Add, edit, and delete categories. Idempotent seed for: `Contracts`, `Invoices`, `Reports`, `HR`, `Other`. Category names are unique (case-insensitive). Deleting a category that still has documents is blocked with HTTP `409` and a clear message.
- **Dashboard:** Show total documents, documents uploaded this calendar month (server time), category count, and recently uploaded documents.
- **Authentication:** Explicitly out of scope. No login/users collection; `uploadedBy` is a required plain text field.

### Non-Functional & Security Rules (from `AGENTS.md`)
- Validate all inputs on the server; never trust client validation alone.
- File uploads: allowlist extensions (`pdf`, `doc`, `docx`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`), verify real binary content via magic bytes (including testing legacy `.doc` / `.xls` CFBF files with real sample files), max 10 MB, random UUID filename on disk in `backend/uploads/`, sanitize original filename, prevent path traversal, never serve `backend/uploads/` statically, and serve files only through `GET /api/documents/:id/download`.
- If a database write fails after writing a file to disk, delete the orphaned file immediately.
- Escape user search input before building MongoDB regular expressions.
- Consistent API error format:
  ```json
  { "error": { "code": "...", "message": "..." } }
  ```
- Secrets and environment config live in `.env` (gitignored), with `.env.example` committed.
- Root scripts:
  - `npm run verify`: lint + backend tests + frontend tests + backend/frontend checks & builds.
  - `npm run smoke`: end-to-end check against a running backend (`upload -> list -> download & byte comparison -> delete`).

---

## 2. Architecture

The repository uses a clean two-folder monorepo layout managed from a root `package.json`:

```text
DMS/
├── package.json              # Root scripts: dev, verify, smoke, lint, test, build
├── docker-compose.yml        # Local MongoDB service
├── .env.example              # Environment template (PORT, MONGODB_URI, UPLOAD_DIR, CORS_ORIGIN)
├── docs/                     # Planning, tasks, API docs, testing report, learning notes, AI usage
├── backend/                  # Express 5 (ES Modules) REST API + Mongoose 9
│   ├── src/
│   │   ├── app.js            # Express app wiring (JSON parser, CORS, routes, 404, error handler)
│   │   ├── server.js         # Env load, DB connect, idempotent seed, HTTP listen
│   │   ├── config/           # env.js, db.js
│   │   ├── models/           # Category.js, Document.js
│   │   ├── services/         # categoryService.js, fileService.js, documentService.js, dashboardService.js
│   │   ├── controllers/      # healthController.js, categoryController.js, documentController.js, dashboardController.js
│   │   ├── routes/           # healthRoutes.js, categoryRoutes.js, documentRoutes.js, dashboardRoutes.js
│   │   ├── middleware/       # uploadMiddleware.js (Multer), errorHandler.js
│   │   └── utils/            # AppError.js, regex.js
│   ├── uploads/              # UUID-named files on disk (not served statically; gitignored except .gitkeep)
│   ├── scripts/smoke.js      # Real-server E2E smoke test
│   └── tests/                # Jest + Supertest + mongodb-memory-server + real sample fixtures
└── frontend/                 # Angular 22 standalone app (TypeScript strict, plain CSS, Vitest)
    ├── proxy.conf.json       # Dev proxy forwarding /api to backend
    └── src/app/
        ├── models/           # TypeScript interfaces matching API responses
        ├── services/         # CategoryService, DocumentService, DashboardService (all HTTP calls here)
        ├── pages/            # Dashboard, DocumentList, DocumentUpload, DocumentDetail, Categories
        ├── shared/           # Simple helpers (FileSizePipe, ConfirmDialog / status banners)
        ├── app.routes.ts
        ├── app.config.ts
        └── app.component.ts / app.component.html / app.component.css / app.component.spec.ts
```

### Layering Decisions
- **Backend (`routes -> controllers -> services -> models`):**
  - Routes map URLs and attach Multer upload middleware where needed.
  - Controllers extract request parameters/body, call services, and format HTTP responses.
  - Services hold business logic (duplicate SHA-256 checks, file validation/storage, category-in-use guard, query filtering/pagination, dashboard aggregation).
  - Models define Mongoose schemas, validation rules, and database indexes.
- **Frontend (Angular 22 Standalone + Typed Reactive Forms):**
  - No `NgModule`, no third-party UI library, plain CSS with clean semantic layout.
  - Explicit `2016` file naming style (`--file-name-style-guide=2016`: `*.component.ts`, `*.service.ts`, `*.pipe.ts`) confirmed from Angular CLI generator output and used consistently.
  - Strict TypeScript with zero `any`. Do not name any TypeScript interface `Document` (to avoid shadowing the DOM `Document` global); use `DocumentItem`.
  - All `HttpClient` calls isolated in injectable services; components subscribe and manage explicit `loading`, `error`, and `empty` UI states.
  - Angular dev server proxies `/api/*` to `http://localhost:3000` via `proxy.conf.json` during development.

---

## 3. Database Schema (MongoDB / Mongoose)

> **Users Entity Skipped:** Per project decisions, there is no login or user management. `uploadedBy` is stored directly as a trimmed, required string on each document.

### `categories` Collection (`Category` model)
| Field | Type | Constraints / Notes |
|-------|------|---------------------|
| `_id` | `ObjectId` | Auto-generated primary key |
| `name` | `String` | Required, trimmed, min 1, max 60 chars |
| `normalizedName` | `String` | Required, `name.trim().toLowerCase()`, **unique index** (enforces case-insensitive uniqueness cleanly) |
| `createdAt` | `Date` | Managed by Mongoose `timestamps: true` |
| `updatedAt` | `Date` | Managed by Mongoose `timestamps: true` |

*Seeded default categories (idempotent insert-only seeding on startup / seed helper — queries existing `normalizedName` values and only creates missing categories so `updatedAt` is not mutated):*
`Contracts`, `Invoices`, `Reports`, `HR`, `Other`.

### `documents` Collection (`Document` model)
| Field | Type | Constraints / Notes |
|-------|------|---------------------|
| `_id` | `ObjectId` | Auto-generated primary key |
| `name` | `String` | Required, trimmed, min 1, max 150 chars (display title) |
| `description` | `String` | Optional, trimmed, max 1000 chars, default `""` |
| `category` | `ObjectId` | Required, `ref: 'Category'`, **indexed** |
| `uploadedBy` | `String` | Required, trimmed, min 1, max 100 chars |
| `uploadDate` | `Date` | Required, default `Date.now`, **indexed** (supports sorting and monthly dashboard count) |
| `originalName` | `String` | Required, sanitized original filename (e.g., stripped path segments/control chars) |
| `storedFilename` | `String` | Required, UUID filename on disk (e.g., `<uuid>.pdf`), **unique index** |
| `mimeType` | `String` | Required, verified MIME type from content/allowlist |
| `extension` | `String` | Required, lowercase allowlisted extension (`pdf`, `doc`, `docx`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`) |
| `size` | `Number` | Required, bytes (`1` to `10 * 1024 * 1024`) |
| `sha256` | `String` | Required, 64-char hex digest, **unique index** (enforces no duplicate file content while allowing same `name` with different content) |
| `createdAt` | `Date` | Managed by Mongoose `timestamps: true` |
| `updatedAt` | `Date` | Managed by Mongoose `timestamps: true` |

---

## 4. API List and Data Flow

All endpoints return JSON (except file download) and use `{ "error": { "code": "...", "message": "..." } }` on errors.

| Method & Path | Purpose | Request / Query / Body | Success Response | Key Error Cases |
|---------------|---------|------------------------|------------------|-----------------|
| `GET /api/health` | Health check | — | `200 { status: "ok", db: "connected" \| ... }` | `503` if DB disconnected |
| `GET /api/categories` | List all categories | — | `200 { items: Category[] }` (sorted alphabetically) | `500` |
| `POST /api/categories` | Create category | `{ name }` | `201 { item: Category }` | `400` invalid/empty name, `409` duplicate name (case-insensitive) |
| `PUT /api/categories/:id` | Rename category | `{ name }` | `200 { item: Category }` | `400` invalid id/name, `404` not found, `409` duplicate name |
| `DELETE /api/categories/:id` | Delete category | — | `200 { deleted: true, id }` | `400` invalid id, `404` not found, `409` category still has documents |
| `POST /api/documents` | Upload document | `multipart/form-data`: `file`, `name`, `categoryId`, `description`, `uploadedBy` | `201 { item: DocumentItem }` | `400` missing fields / invalid categoryId / bad extension or content mismatch, `413` file > 10 MB, `409` duplicate SHA-256 (names existing document) |
| `GET /api/documents` | List/search/filter/sort/paginate | `?search=&category=&sort=desc&page=1&limit=10` | `200 { items, total, page, limit, totalPages }` (`items` populate `category: { _id, name }`) | `400` invalid query params (`category` ObjectId, `sort`, `page`, or `limit` outside `1–50`) |
| `GET /api/documents/:id` | Get document metadata | — | `200 { item: DocumentItem }` (with populated `category: { _id, name }`) | `400` invalid id, `404` not found |
| `GET /api/documents/:id/download` | Stream file download | — | `200` binary stream with `Content-Type`, `Content-Disposition` (safe filename), `Content-Length` | `400` invalid id, `404` record or disk file missing |
| `DELETE /api/documents/:id` | Delete DB record + disk file | — | `200 { deleted: true, id }` | `400` invalid id, `404` not found |
| `GET /api/dashboard` | Summary stats & recent docs | — | `200 { totalDocuments, uploadedThisMonth, categoryCount, recentDocuments }` | `500` |

### Key Data Flows

#### Upload Flow (`POST /api/documents`)
1. Multer (`memoryStorage`, max 10 MB) parses multipart request. Over-limit files trigger `413 FILE_TOO_LARGE`.
2. Controller/service validates required text fields (`name`, `categoryId`, `uploadedBy`), optional `description`, and verifies `categoryId` exists in `categories` (`400`/`404` if invalid/missing).
3. `fileService.validateAndInspect(file)`:
   - Extracts and allowlists lowercase extension (`pdf`, `doc`, `docx`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`) from sanitized original filename.
   - Inspects buffer magic bytes using `file-type` (plus `@file-type/cfbf` / CFBF verification — tested directly against real sample `.doc`, `.xls`, `.docx`, `.xlsx`, `.pdf`, `.png`, `.jpg` files in Task 4).
   - Verifies detected file format matches the claimed extension (e.g., rejects a `.txt` renamed to `.pdf`, a `.png` renamed to `.docx`, or a `.xls` renamed to `.doc`). On our Microsoft Word/Excel fixtures, `file-type` + `@file-type/cfbf` (`detectCfbf`) distinguishes legacy `.doc` (`application/msword`) from `.xls` (`application/vnd.ms-excel`).
4. Computes `sha256` hex digest of the buffer and checks for an existing document with that hash (`409 DUPLICATE_FILE` naming the existing document's `name` and `id`).
5. Writes buffer to `backend/uploads/<uuid>.<ext>` (resolved safely inside `UPLOAD_DIR`).
6. Inserts `Document` record in MongoDB. If `Document.create` throws (including `11000` race-condition duplicate on `sha256` or any validation/DB failure), deletes the newly written disk file in `catch` before returning the error.

#### Search / Filter / Sort / Pagination Flow (`GET /api/documents`)
- `search`: trimmed string; escaped via `escapeRegex` and matched case-insensitively (`$regex` with `'i'`) across `name`, `description`, and `originalName`.
- `category`: optional Category `_id` filter.
- `sort`: `uploadDate` `asc` or `desc` (default `desc`), with `_id` as a deterministic tie-breaker (`{ uploadDate: dir, _id: dir }`) so pagination is stable when timestamps match.
- `page`: integer >= 1 (default `1`; invalid/non-positive values rejected with `400`).
- `limit`: integer `1..50` (default `10`; values outside `1–50` or non-integers rejected with `400`, no clamping).
- Populates `category` with `{ _id, name }` on every returned document.

#### Dashboard Flow (`GET /api/dashboard`)
- `totalDocuments`: `Document.countDocuments()`
- `uploadedThisMonth`: count where `uploadDate >= startOfMonth` and `uploadDate < startOfNextMonth` using **server local calendar month** (`new Date(now.getFullYear(), now.getMonth(), 1)` to `new Date(now.getFullYear(), now.getMonth() + 1, 1)`).
- `categoryCount`: `Category.countDocuments()`
- `recentDocuments`: latest 5 documents sorted by `uploadDate: -1`, populated with category name.

#### Download & Delete Flow
- `GET /api/documents/:id/download`: looks up document, resolves `path.resolve(uploadDir, doc.storedFilename)` verifying it stays inside `uploadDir`, sets `Content-Type` and RFC 5987/quoted `Content-Disposition: attachment; filename="..."`, and streams via `fs.createReadStream`.
- `DELETE /api/documents/:id`: finds document, deletes DB record, and removes file on disk (`fs.unlink`, ignoring `ENOENT` only if file was already absent, or logging cleanly).

---

## 5. UI Pages (Angular 22)

Top navigation links between: **Dashboard**, **Documents**, **Upload**, **Categories**.

1. **Dashboard (`/dashboard`)**
   - Summary cards: Total Documents, Uploaded This Month (labeled clearly as server calendar month), Categories Count.
   - Recent Uploads table/list with links to Document Details and quick action to Upload.
   - Loading, empty (no documents yet), and error + retry states.
2. **Documents List (`/documents`)**
   - Debounced search input (`300ms` debounce with RxJS `debounceTime` + `distinctUntilChanged`).
   - Category filter dropdown (loaded from `CategoryService`, includes "All categories").
   - Sort toggle/select (`Newest first` / `Oldest first`).
   - Paginated results table/cards showing name, category, original filename, size, uploadedBy, uploadDate, and actions: View Details, Download, Delete (with confirmation prompt/dialog).
   - Loading, empty (differentiating "no documents uploaded yet" vs "no matches for current search/filter"), and error states.
3. **Upload Form (`/upload`)**
   - Typed `FormGroup` with controls: `name`, `categoryId`, `uploadedBy`, `description`, and file input.
   - Client-side validation mirroring server rules: required fields, allowed extensions (`.pdf, .doc, .docx, .xls, .xlsx, .png, .jpg, .jpeg`), max 10 MB, non-empty file.
   - Displays server error messages clearly (including `409` duplicate file error naming the existing document).
   - Redirects to Document Details or Documents List on success (or shows clear success banner with link).
4. **Document Details (`/documents/:id`)**
   - Displays all stored metadata (`name`, `description`, `category`, `uploadedBy`, `uploadDate`, `originalName`, `extension`, `mimeType`, `size`, `sha256`).
   - Download button and Delete button (with confirmation, navigating back to `/documents` after delete).
   - Loading, not-found/error states.
5. **Categories Management (`/categories`)**
   - Lists all categories.
   - Inline or simple form to add a new category, edit/rename an existing category, and delete a category (with confirmation).
   - Clearly surfaces `409` errors (duplicate category name or category in use by documents).
   - Loading, empty, and error states.

---

## 6. Approach & Testing Strategy

- **Build incrementally by task (1–11)**, keeping each change small and beginner-explainable.
- **Root `npm run verify` created early (Tasks 1–2)** and expanded as backend/frontend tests are added, so every single task runs `lint + backend tests + frontend tests + both builds`.
- **Real sample test files in `backend/tests/fixtures/`:**
  - Valid real binary files for every allowed format: `.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.png`, `.jpg`.
  - Adversarial samples: a plain text file renamed to `.pdf`, a disallowed `.txt`/`.exe` file, and a >10 MB buffer/file generated during test execution.
  - Note: Verified against our real `.doc` and `.xls` fixtures: `file-type` alone returns `cfb` (`application/x-cfb`) for both, whereas `file-type` + `@file-type/cfbf` (`detectCfbf`) distinguishes `.doc` (`application/msword`) from `.xls` (`application/vnd.ms-excel`).
- **Backend Tests (Jest + Supertest + `mongodb-memory-server`):**
  - Category CRUD, case-insensitive duplicate name rejection, delete blocked with `409` when documents exist, idempotent seeding.
  - Upload valid files for all allowed formats; reject disallowed type, `.txt` renamed to `.pdf`, file > 10 MB, missing required fields; reject duplicate SHA-256 (`409` naming existing doc); allow same `name` with different content; clean up disk file if DB write fails.
  - List search (over `name`, `description`, `originalName`, plus regex special-character escaping), populated `category { _id, name }`, category filter, sort `asc`/`desc` with `_id` tie-breaker for stable pagination, pagination (`page`, `limit` rejecting values outside `1–50` with `400`).
  - Download returns identical bytes + correct `Content-Type` / `Content-Disposition` headers.
  - Delete removes both MongoDB record and file on disk.
  - Dashboard counts including exact month boundary cases (last millisecond of previous month vs first millisecond of current month).
- **Frontend Tests (Angular 22 / Vitest):**
  - Unit tests for `CategoryService`, `DocumentService`, `DashboardService` using `provideHttpClientTesting()` / `HttpTestingController`.
  - Unit tests for Upload form validation (required fields, file extension, 10 MB limit, error display) and Document List component (debounced search, category filter, sort, pagination, delete confirmation).
- **Smoke Test (`npm run smoke`):**
  - Runs against a live backend server: checks `MONGODB_URI` from `.env` (default `mongodb://127.0.0.1:27017/dms`) and uses it if reachable, otherwise falls back to a temporary `mongodb-memory-server` instance; always prints explicitly which database target was used so misconfiguration is never hidden. Executes: health check -> fetch seeded categories -> upload real file -> list/search -> download and compare SHA-256/bytes -> delete -> confirm `404` on re-fetch.

---

## 7. Assumptions & Environment Notes

1. **No Authentication:** `uploadedBy` is a user-typed required string; there is no login or `users` collection.
2. **Calendar Month Definition:** Dashboard "uploaded this month" uses the server's local timezone calendar month (`[YYYY-MM-01 00:00:00.000, next month 00:00:00.000)`).
3. **Angular Conventions (v22):** Checked via `npx @angular/cli@latest new --help`: Angular CLI `22.3.0` defaults to standalone components, strict TypeScript, `vitest` test runner, and `2025` naming. Per project preference, we explicitly pass `--file-name-style-guide=2016` (`*.component.ts`, `*.service.ts`, `*.pipe.ts`) and verify the exact generated filenames and class names during Task 1. TypeScript interfaces use `DocumentItem` instead of `Document` to avoid shadowing the global DOM `Document` type.
4. **Local MongoDB Setup:** `.env.example` defaults `MONGODB_URI=mongodb://127.0.0.1:27017/dms`, and `docker-compose.yml` is provided for Docker users. On this machine `docker` and `mongod` are not currently running; the owner will install MongoDB locally for `.env`, Jest tests use `mongodb-memory-server`, and `npm run smoke` uses `MONGODB_URI` when reachable or falls back to temporary `mongodb-memory-server` while explicitly printing which database was used.
5. **Legacy `.doc` / `.xls` Detection:** `file-type` v22.3.0 requires a third-party detector such as `@file-type/cfbf` for MS-CFB (`.doc`/`.xls`). Tested against our Microsoft Office fixtures, `file-type` + `@file-type/cfbf` distinguishes `.doc` (`application/msword`) from `.xls` (`application/vnd.ms-excel`); `.doc`/`.xls` files produced by LibreOffice or other apps remain untested.
