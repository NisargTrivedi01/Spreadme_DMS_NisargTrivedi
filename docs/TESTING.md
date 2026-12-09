# Testing Report

All results below are from commands executed directly in this project.

---

## 1. Automated Test Suite Summary (`npm run verify`)

`npm run verify` runs:
1. `eslint .` (`backend`)
2. `ng lint` (`frontend`)
3. Backend Jest + Supertest + `mongodb-memory-server` (`6` suites, `32` tests)
4. Frontend Vitest (`9` test files, `24` tests)
5. `node scripts/check-build.js` (`backend`, `22` files)
6. `ng build` (`frontend`, `368.97 kB` initial total)

Latest observed `npm run verify` run:

```text
> dms-monorepo@1.0.0 verify
> npm run lint && npm run test && npm run build


> dms-monorepo@1.0.0 lint
> npm run lint:backend && npm run lint:frontend


> dms-monorepo@1.0.0 lint:backend
> npm --prefix backend run lint


> dms-backend@1.0.0 lint
> eslint .


> dms-monorepo@1.0.0 lint:frontend
> npm --prefix frontend run lint


> frontend@0.0.0 lint
> ng lint


Linting "frontend"...

All files pass linting.


> dms-monorepo@1.0.0 test
> npm run test:backend && npm run test:frontend


> dms-monorepo@1.0.0 test:backend
> npm --prefix backend test


> dms-backend@1.0.0 test
> node --experimental-vm-modules ./node_modules/jest/bin/jest.js --runInBand

(node:28792) ExperimentalWarning: VM Modules is an experimental feature and might change at any time
(Use `node --trace-warnings ...` to show where the warning was created)
PASS tests/documents.test.js (7.645 s)
  ● Console

    console.error
      Error: Simulated DB failure
          at Object.<anonymous> (<repo>\backend\tests\documents.test.js:198:63)
          ... (expected errorHandler stack trace from simulated DB failure test) ...

PASS tests/categories.test.js
PASS tests/dashboard.test.js
PASS tests/health.test.js
PASS tests/schema.test.js
PASS tests/fileValidation.test.js

Test Suites: 6 passed, 6 total
Tests:       32 passed, 32 total
Snapshots:   0 total
Time:        22.624 s, estimated 25 s
Ran all test suites.

> dms-monorepo@1.0.0 test:frontend
> npm --prefix frontend test


> frontend@0.0.0 test
> ng test --watch=false

> Building...
√ Building...
Application bundle generation complete. [5.474 seconds] - 2026-12-09T08:36:22.881Z


 RUN  v5.1.2 <repo>/frontend

 ✓  frontend  src/app/services/dashboard.service.spec.ts (1 test) 121ms
 ✓  frontend  src/app/services/category.service.spec.ts (2 tests) 174ms
 ✓  frontend  src/app/services/document.service.spec.ts (3 tests) 250ms
 ✓  frontend  src/app/pages/categories/categories.component.spec.ts (3 tests) 533ms
   ✓ Categories (3)
     ✓ loads and renders categories 353ms
 ✓  frontend  src/app/pages/dashboard/dashboard.component.spec.ts (3 tests) 442ms
   ✓ Dashboard (3)
     ✓ renders total documents, uploaded this month, category count, and recent documents 337ms
 ✓  frontend  src/app/pages/document-detail/document-detail.component.spec.ts (3 tests) 449ms
   ✓ DocumentDetail (3)
     ✓ loads and displays document metadata 310ms
 ✓  frontend  src/app/app.component.spec.ts (2 tests) 366ms
 ✓  frontend  src/app/pages/document-upload/document-upload.component.spec.ts (3 tests) 492ms
   ✓ DocumentUpload (3)
     ✓ rejects disallowed extensions, empty files, and >10 MB files in validateSelectedFile 369ms
 ✓  frontend  src/app/pages/document-list/document-list.component.spec.ts (4 tests) 644ms
   ✓ DocumentList (4)
     ✓ renders loaded documents with category badge and metadata 464ms

 Test Files  9 passed (9)
      Tests  24 passed (24)
   Start at  14:06:23
   Duration  9.67s (environment 62%, setup 23%, transform 5%, import 5%, tests 5%, worker 1%)


> dms-monorepo@1.0.0 build
> npm run build:backend && npm run build:frontend


> dms-monorepo@1.0.0 build:backend
> npm --prefix backend run build


> dms-backend@1.0.0 build
> node scripts/check-build.js

Backend syntax check passed (22 files).

> dms-monorepo@1.0.0 build:frontend
> npm --prefix frontend run build


> frontend@0.0.0 build
> ng build

> Building...
√ Building...
Initial chunk files | Names         |  Raw size | Estimated transfer size
main-JMUENP65.js    | main          | 366.66 kB |                93.41 kB
styles-GGB3Z7BY.css | styles        |   2.31 kB |               718 bytes

                    | Initial total | 368.97 kB |                94.13 kB

Application bundle generation complete. [11.349 seconds] - 2026-12-09T08:36:53.281Z
```

---

## 2. Real Fixture Files & Content Detection Verification

| Fixture (`backend/tests/fixtures/`) | How Created | `file-type` Alone | `file-type` + `@file-type/cfbf` |
|---|---|---|---|
| `sample.pdf` (15,742 B) | Microsoft Word COM export (`SaveAs2`, format `17`) | `pdf` (`application/pdf`) | `pdf` (`application/pdf`) |
| `sample.doc` (25,088 B) | Microsoft Word COM export (`SaveAs2`, format `0`) | `cfb` (`application/x-cfb`) | `doc` (`application/msword`, `Word.Document.8`) |
| `sample.docx` (13,430 B) | Microsoft Word COM export (`SaveAs2`, format `16`) | `docx` | `docx` |
| `sample.xls` (25,600 B) | Microsoft Excel COM export (`SaveAs`, format `56`) | `cfb` (`application/x-cfb`) | `xls` (`application/vnd.ms-excel`, `Excel.Sheet.8`) |
| `sample.xlsx` (8,780 B) | Microsoft Excel COM export (`SaveAs`, format `51`) | `xlsx` | `xlsx` |
| `sample.png` (158 B) | `.NET System.Drawing.Bitmap` (`ImageFormat.Png`) | `png` (`image/png`) | `png` (`image/png`) |
| `sample.jpg` (645 B) | `.NET System.Drawing.Bitmap` (`ImageFormat.Jpeg`) | `jpg` (`image/jpeg`) | `jpg` (`image/jpeg`) |
| `fake.pdf` (47 B) | Plain UTF-8 text file renamed to `.pdf` | `undefined` | `undefined` (rejected `400`) |
| `sample.txt` (33 B) | Plain UTF-8 text file | `undefined` | `undefined` (rejected `400`) |

---

## 3. End-to-End Smoke Test (`npm run smoke`)

Real observed output against local MongoDB (`mongodb://127.0.0.1:27017/dms`):

```text
> dms-monorepo@1.0.0 smoke
> npm --prefix backend run smoke

> dms-backend@1.0.0 smoke
> node scripts/smoke.js

Smoke DB: real MongoDB (mongodb://127.0.0.1:27017/dms)
1. Health OK: {"status":"ok","db":"connected"}
2. Category selected: Contracts (6b1807ef1c56a33fa4fc1467)
3. Uploaded document: 6b1808a63871e6bf8b5b3f17 -> d3ee73aa-5932-43b0-836c-81f02766cf88.pdf
4. Listed & searched documents: found 1 matching record(s)
5. Downloaded & verified bytes: 15742 bytes identical
6. Deleted document & verified DB 404 + disk cleanup
SMOKE TEST PASSED
```

---

## 4. Manual Browser & `curl` Verification Summary

- **Browser walkthrough (`http://localhost:4200` via Angular proxy against real local MongoDB, executed by the agent's browser tool):**
  - Categories: verified 5 seeded categories, add (`Legal`), edit (`Compliance`), duplicate `409` banner (`Category "Contracts" already exists.`), and in-use `409` banner (`Cannot delete category "Reports" because it is assigned to one or more documents.`).
  - Upload: verified empty-submit validation, spoofed `fake.pdf` rejection (`File content does not match the .pdf extension.`), valid `sample.pdf` and `sample.png` uploads, and duplicate `409` banner naming `"Browser Sample PDF"`.
  - Documents list: verified pagination (`Showing page 1 of 2 (6 total)` ↔ `Showing page 2 of 2 (6 total)`), sorting (`Oldest first` / `Newest first`), category filter, debounced search, download, and delete confirmation.
  - Details: verified all metadata fields, download, and delete confirmation redirecting back to `/documents`.
- **Dashboard API check:** `GET /api/dashboard` verified against real local MongoDB returning HTTP `200` with `totalDocuments`, `uploadedThisMonth`, `categoryCount`, and `recentDocuments`.

---

## 5. Known Limitations / Not Tested

- **No automated browser E2E tests:** Frontend automated tests run with Vitest (`TestBed` + `HttpTestingController` in JSDOM); there is no Playwright/Cypress browser E2E suite. Browser UI flows were verified manually via the agent's browser tool walkthrough above.
- **`.doc` / `.xls` from LibreOffice or other apps untested:** `@file-type/cfbf` accurately distinguishes our Microsoft Word COM (`Word.Document.8`) `.doc` and Microsoft Excel COM (`Excel.Sheet.8`) `.xls` fixtures, but `.doc`/`.xls` files created by LibreOffice, Google Docs exports, or other tools/versions were not tested and may have different internal CFBF structures.
- **`docker-compose.yml` never run:** `docker-compose.yml` was created for Docker users, but `docker compose` was not executed or verified on this machine (local MongoDB and `mongodb-memory-server` were used instead).
- **Concurrency tests prove no crash, cannot force the race:** The concurrent `seedDefaultCategories()` test in `backend/tests/schema.test.js` runs two calls with `Promise.all(...)` and the `E11000` duplicate-upload test in `backend/tests/documents.test.js` mocks `DocumentModel.findOne` to exercise the fallback cleanup path, proving there is no crash and cleanup runs on `E11000`, but automated tests cannot force exact OS/DB interleaving at the race window.
