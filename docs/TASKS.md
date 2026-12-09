# Document Management System — Task Tracker

Status values: `To Do` | `In Progress` | `Completed`

> **Rule (Definition of Done):** Code written + tests for it + `npm run verify` passes + manual check done + status set to `Completed` WITH exact command and output evidence.

---

## Task 1: Set up Angular app
- **Status:** `Completed`
- **Dependencies:** None
- **Description:** Scaffold the Angular 22 standalone application in `frontend/` using `--file-name-style-guide=2016` (explicit `*.component.ts` / `*.service.ts` suffixes; confirm generated filenames and class names from generator output), plain CSS, routing enabled, SSR disabled, strict TypeScript (no `any`, use `DocumentItem` not `Document`), dev proxy (`proxy.conf.json` for `/api`), basic app shell navigation (`Dashboard`, `Documents`, `Upload`, `Categories`), and starter unit test + ESLint/lint config. Wire frontend lint, test, and build scripts so they participate in root `npm run verify`.
- **Acceptance criteria:**
  - `frontend/` builds cleanly (`ng build`), lints cleanly, and passes initial unit tests.
  - Navigation shell renders routes for `/dashboard`, `/documents`, `/upload`, `/documents/:id`, and `/categories`.
  - Root `package.json` created with `verify` script hooks ready for Task 2 completion.
- **Evidence:**
  - Generator output (`npx ng g c pages/...`): creates `*.component.ts`, `*.component.html`, `*.component.css`, `*.component.spec.ts` with class names `App`, `Dashboard`, `DocumentList`, `DocumentUpload`, `DocumentDetail`, `Categories` (`addTypeToClassName: false` in `frontend/angular.json`).
  - `npm run verify`: `ng lint` passed; `ng test --watch=false` passed (6 test files, 7 tests); `ng build` succeeded (`Initial total 241.13 kB`).
  - Manual check (`npx ng serve --port 4200` + `curl.exe --noproxy "*" -s -i http://localhost:4200/`): returned `HTTP/1.1 200 OK` serving the Angular app shell.

---

## Task 2: Set up Node backend
- **Status:** `Completed`
- **Dependencies:** Task 1
- **Description:** Initialize `backend/` (Node.js ES Modules, Express 5, Mongoose 9, dotenv, cors, eslint, Jest + Supertest + `mongodb-memory-server`). Create `config/env.js`, `config/db.js`, `utils/AppError.js`, `middleware/errorHandler.js`, `routes/healthRoutes.js` (`GET /api/health`), `app.js`, `server.js`, `.env.example`, `.gitignore`, and `docker-compose.yml` for local MongoDB. Complete root `npm run verify` (`lint + backend tests + frontend tests + both builds`).
- **Acceptance criteria:**
  - `GET /api/health` returns `200` with JSON status and is covered by a Jest/Supertest test.
  - Unified error response `{ "error": { "code", "message" } }` works for `404` and thrown `AppError`s.
  - `npm run verify` runs from repo root and passes end-to-end.
  - `docker-compose.yml` and `.env.example` exist (`MONGODB_URI` read from `.env`).
- **Evidence:**
  - `npm run verify` (run 2 with cached MongoDB binary):
    - `eslint .` (`backend`) and `ng lint` (`frontend`) passed with 0 errors.
    - `backend` Jest (`tests/health.test.js`): `Test Suites: 1 passed, 1 total`, `Tests: 3 passed, 3 total` in `3.58 s`.
    - `frontend` Vitest (`ng test --watch=false`): `Test Files: 6 passed (6)`, `Tests: 7 passed (7)` in `6.12s`.
    - `backend` build (`node scripts/check-build.js`): `Backend syntax check passed (8 files).`
    - `frontend` build (`ng build`): succeeded (`Initial total 241.13 kB`).
  - Manual check (live Express server on port `3105` + `curl.exe --noproxy "*"`):
    - `GET http://127.0.0.1:3105/api/health` -> `HTTP/1.1 200 OK` `{"status":"ok","db":"connected"}`
    - `GET http://127.0.0.1:3105/api/missing` -> `HTTP/1.1 404 Not Found` `{"error":{"code":"NOT_FOUND","message":"Route not found: GET /api/missing"}}`

---

## Task 3: Design database schema
- **Status:** `Completed`
- **Dependencies:** Task 2
- **Description:** Implement Mongoose schemas and indexes in `backend/src/models/Category.js` and `backend/src/models/Document.js`, plus idempotent category seeding (`Contracts`, `Invoices`, `Reports`, `HR`, `Other`) in `backend/src/services/categoryService.js` (invoked on startup). Add unit/integration tests verifying schema constraints, case-insensitive category uniqueness, `sha256` unique index, and idempotent seeding.
- **Acceptance criteria:**
  - `Category` enforces case-insensitive uniqueness via `normalizedName` unique index.
  - `Document` enforces required fields (`name`, `category`, `uploadedBy`, `originalName`, `storedFilename`, `mimeType`, `extension`, `size`, `sha256`, `uploadDate`) and unique index on `sha256`.
  - Seeding inserts the 5 default categories once and remains idempotent across repeated runs.
  - Tests and `npm run verify` pass.
- **Evidence:**
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest passed (`Test Suites: 2 passed, 2 total`, `Tests: 9 passed, 9 total` including `tests/schema.test.js`); `frontend` Vitest passed (`6` files, `7` tests); `node scripts/check-build.js` (`11` files) and `ng build` passed.
  - Real local MongoDB check (`mongosh mongodb://127.0.0.1:27017/dms` after `seedDefaultCategories()`): read back all 5 seeded categories (`Contracts`, `HR`, `Invoices`, `Other`, `Reports`).

---

## Task 4: Configure file upload and storage
- **Status:** `Completed`
- **Dependencies:** Task 3
- **Description:** Create real sample fixture files in `backend/tests/fixtures/` for every allowed format (`.pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.png`, `.jpg`) plus adversarial files (e.g., text file renamed to `.pdf`). Implement `uploadMiddleware.js` (Multer `memoryStorage`, 10 MB limit) and `fileService.js` (filename sanitization, extension allowlist, real content verification via `file-type` + `@file-type/cfbf` tested against the real fixtures, SHA-256 hashing, UUID disk storage in `backend/uploads/`, safe path resolution, file deletion). Ensure `backend/uploads/` is never served statically.
- **Acceptance criteria:**
  - Real `.doc`, `.xls`, `.docx`, `.xlsx`, `.pdf`, `.png`, `.jpg` sample files are verified and documented with exact `file-type` detection behavior (including documenting as a known limitation if `.doc` and `.xls` cannot be distinguished by magic bytes alone).
  - Disallowed extensions, spoofed files (text renamed to `.pdf`), and files > 10 MB are rejected with clear error codes.
  - Saved files use random UUID names in `backend/uploads/`, and cleanup helper deletes files cleanly.
  - Tests and `npm run verify` pass.
- **Evidence:**
  - Real fixtures created in `backend/tests/fixtures/`: `sample.doc`, `sample.docx`, `sample.pdf` (Microsoft Word COM export), `sample.xls`, `sample.xlsx` (Microsoft Excel COM export), `sample.png`, `sample.jpg` (.NET `System.Drawing.Bitmap`), plus `fake.pdf` and `sample.txt` (UTF-8 text).
  - Detection results verified: `file-type` alone returns `{"ext":"cfb","mime":"application/x-cfb"}` for both `.doc` and `.xls`; adding `@file-type/cfbf` (`detectCfbf`) distinguishes `.doc` (`Word.Document.8`, `application/msword`) from `.xls` (`Excel.Sheet.8`, `application/vnd.ms-excel`).
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest passed (`Test Suites: 3 passed, 3 total`, `Tests: 15 passed, 15 total` including `tests/fileValidation.test.js`); `frontend` Vitest passed (`6` files, `7` tests); `node scripts/check-build.js` (`13` files) and `ng build` passed.
  - Manual check: `GET /uploads/sample.pdf` returned `404 {"error":{"code":"NOT_FOUND","message":"Route not found: GET /uploads/sample.pdf"}}` confirming `backend/uploads/` is not statically served.

---

## Task 5: Category APIs
- **Status:** `Completed`
- **Dependencies:** Task 3
- **Description:** Implement `categoryController.js`, `categoryRoutes.js`, and complete `categoryService.js` for `GET /api/categories`, `POST /api/categories`, `PUT /api/categories/:id`, and `DELETE /api/categories/:id`. Enforce case-insensitive uniqueness (`409`), ObjectId validation (`400`), missing record (`404`), and block deletion (`409` with clear message) when any document references the category.
- **Acceptance criteria:**
  - Full CRUD works via HTTP with consistent JSON responses and error format.
  - Duplicate category names (including different casing, e.g., `"hr"`) return `409`.
  - Deleting a category with linked documents is blocked with `409`.
  - Jest + Supertest tests and `npm run verify` pass.
- **Evidence:**
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest passed (`tests/categories.test.js` + full suite: `5` suites, `27` tests); `frontend` Vitest (`6` files, `7` tests) and both builds passed.
  - Real local MongoDB `curl.exe` check: `POST /api/categories` (`ManualTestCat`) returned `201` and `DELETE /api/categories/:id` returned `200`.

---

## Task 6: Document APIs
- **Status:** `Completed`
- **Dependencies:** Task 4, Task 5
- **Description:** Implement `documentService.js`, `documentController.js`, `documentRoutes.js`, and `utils/regex.js` for `POST /api/documents`, `GET /api/documents` (`search`, `category`, `sort`, `page`, `limit` default 10, reject outside 1–50 with `400`, populate `category { _id, name }`, sort by `uploadDate` then `_id` tie-breaker), `GET /api/documents/:id`, `GET /api/documents/:id/download`, and `DELETE /api/documents/:id`. Enforce duplicate SHA-256 rejection (`409` naming existing document), same-name-different-content allowance, DB-failure disk cleanup, regex escaping, and exact-byte download streaming.
- **Acceptance criteria:**
  - All 5 document endpoints work per spec and handle validation/error states cleanly.
  - Duplicate content returns `409` and names the existing document; different content with the same `name` succeeds.
  - DB failure after disk write removes the saved file.
  - Download streams identical bytes with `Content-Type` and `Content-Disposition` headers.
  - Delete removes both MongoDB record and disk file.
  - Jest + Supertest tests and `npm run verify` pass.
- **Evidence:**
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest passed (`Test Suites: 5 passed, 5 total`, `Tests: 27 passed, 27 total` including `tests/documents.test.js`); `frontend` Vitest (`6` files, `7` tests), `node scripts/check-build.js` (`19` files), and `ng build` passed.
  - Real local MongoDB (`mongodb://127.0.0.1:27017/dms`) `curl.exe` walkthrough: uploaded `sample.pdf` (`201`, UUID stored in `backend/uploads/`), listed (`200`, `total: 1`, populated `category`), searched (`200`), downloaded (`200`, `15742` bytes identical to `sample.pdf`), re-uploaded duplicate (`409 DUPLICATE_FILE`), deleted (`200`), and confirmed file removed from `backend/uploads/`.

---

## Task 7: Upload UI
- **Status:** `Completed`
- **Dependencies:** Task 5, Task 6
- **Description:** Implement frontend TypeScript models, `CategoryService`, `DocumentService`, and the `DocumentUpload` page using a typed reactive form (`name`, `categoryId`, `uploadedBy`, `description`, `file`). Mirror server validation on the client (required fields, allowed extensions, 10 MB max size) and display loading, validation, and server error states (including `409` duplicate messages).
- **Acceptance criteria:**
  - `frontend/` uses `DocumentItem` interface (never `Document`), loads categories, validates inputs client-side, uploads multipart form data, and shows loading/error/success feedback.
  - Vitest unit tests cover `DocumentService`, `CategoryService`, and Upload form validation.
  - `npm run verify` passes.
- **Evidence:**
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest (`5` suites, `27` tests); `frontend` Vitest (`8` files, `21` tests including `category.service.spec.ts`, `document.service.spec.ts`, and `document-upload.component.spec.ts`); both builds passed (`frontend` `365.39 kB`).
  - Browser walkthrough (`http://localhost:4200/upload` against real local MongoDB): verified required-field client validation, spoofed `fake.pdf` rejection (`400`), valid `sample.pdf` / `sample.png` uploads (`201`), and duplicate `sample.pdf` `409` error banner naming `"Browser Sample PDF"`.

---

## Task 8: Listing and search/filter UI
- **Status:** `Completed`
- **Dependencies:** Task 5, Task 6, Task 7
- **Description:** Implement the `DocumentList` page and `Categories` management page. Document list includes debounced search, category dropdown filter, uploadDate sort toggle (`asc`/`desc`), pagination controls, and loading/empty/error states. Categories page supports listing, adding, editing, and deleting categories with `409` error feedback and loading/empty/error states.
- **Acceptance criteria:**
  - Search is debounced and filters by name/description/filename via backend API.
  - Category filter, sort order, and pagination update query params and rendered list.
  - Categories CRUD works in UI with clear error messages when duplicate or in-use.
  - Vitest unit tests cover the list component and category service/interactions.
  - `npm run verify` passes.
- **Evidence:**
  - `npm run verify`: `frontend` Vitest (`document-list.component.spec.ts` `4` tests, `categories.component.spec.ts` `3` tests) and full suite (`21` frontend tests, `27` backend tests) passed.
  - Browser walkthrough (`/documents` and `/categories` against real local MongoDB): verified debounced search, category filter, sort `asc`/`desc`, pagination (`Page 1 of 2` <-> `Page 2 of 2`), category add/edit/delete, `409` duplicate category error, and `409` category-in-use error.

---

## Task 9: Download/delete
- **Status:** `Completed`
- **Dependencies:** Task 8
- **Description:** Implement the `DocumentDetail` page (`/documents/:id`) and wire download + delete (with explicit user confirmation) on both `DocumentList` and `DocumentDetail`. Ensure deleted documents disappear immediately from UI state and downloads trigger clean file saving with original filename.
- **Acceptance criteria:**
  - Document details page displays full metadata plus loading/error/not-found states.
  - Download works from both list and details views.
  - Delete asks for confirmation before calling `DELETE /api/documents/:id` and updates/navigates cleanly.
  - Unit tests and `npm run verify` pass.
- **Evidence:**
  - `npm run verify`: `frontend` Vitest (`document-detail.component.spec.ts` `3` tests, `document-list.component.spec.ts` delete confirmation test) and full suite passed.
  - Browser walkthrough (`/documents` and `/documents/:id` against real local MongoDB): verified full metadata display, file download from both list and details, and delete with confirmation removing records and redirecting cleanly.

---

## Task 10: Dashboard
- **Status:** `Completed`
- **Dependencies:** Task 6, Task 9
- **Description:** Implement backend `dashboardService.js`, `dashboardController.js`, `dashboardRoutes.js` (`GET /api/dashboard`), and frontend `DashboardService` + `Dashboard` page showing total documents, documents uploaded this calendar month (server time), category count, and recently uploaded documents with loading, empty, and error states.
- **Acceptance criteria:**
  - Backend `GET /api/dashboard` tested including calendar month boundary tests.
  - Frontend dashboard renders all 4 metrics/sections with loading, empty, and error states.
  - Unit tests for `DashboardService` and Dashboard component pass, and `npm run verify` passes.
- **Evidence:**
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest passed (`Test Suites: 6 passed, 6 total`, `Tests: 30 passed, 30 total` including `tests/dashboard.test.js` calendar-month boundary tests); `frontend` Vitest passed (`Test Files: 9 passed (9)`, `Tests: 24 passed (24)` including `dashboard.service.spec.ts` and `dashboard.component.spec.ts`); `node scripts/check-build.js` (`22` files) and `ng build` (`368.97 kB`) passed.
  - Manual check (`GET /api/dashboard` against real local MongoDB `mongodb://127.0.0.1:27017/dms`): returned `200` with `totalDocuments`, `uploadedThisMonth`, `categoryCount`, and `recentDocuments`.

---

## Task 11: Validation, testing, bug fixing
- **Status:** `Completed`
- **Dependencies:** Task 10
- **Description:** Build `npm run smoke` (`backend/scripts/smoke.js`) testing live server flow (`upload -> list -> download & compare bytes -> delete`) using `MONGODB_URI` when reachable or falling back to temporary `mongodb-memory-server` (always printing which DB was used), audit every validation rule and edge case end-to-end across backend and frontend, fix any uncovered bugs, verify full manual walkthrough, and run `npm run verify` + `npm run smoke`.
- **Acceptance criteria:**
  - Every required backend, frontend, and smoke test passes without skipped or weakened assertions.
  - Manual checks of all 5 UI pages and API endpoints pass and are documented.
  - `npm run verify` and `npm run smoke` both pass cleanly.
- **Evidence:**
  - `npm run smoke` (`backend/scripts/smoke.js`): connected to `real MongoDB (mongodb://127.0.0.1:27017/dms)` -> `1. Health OK` -> `2. Category selected: Contracts` -> `3. Uploaded document` -> `4. Listed & searched` -> `5. Downloaded & verified bytes: 15742 bytes identical` -> `6. Deleted document & verified DB 404 + disk cleanup` -> `SMOKE TEST PASSED`.
  - `npm run verify`: `eslint .` + `ng lint` passed; `backend` Jest (`6` suites, `32` tests passed in `22.624 s`); `frontend` Vitest (`9` files, `24` tests passed in `9.67s`); `node scripts/check-build.js` (`22` files) and `ng build` (`368.97 kB` initial total, `94.13 kB` estimated transfer) passed.
  - Cleaned leftover manual document (`NEw`, `Screenshot (23).png`), leaving `5` seeded categories, `0` documents, and only `.gitkeep` in `backend/uploads/`.
