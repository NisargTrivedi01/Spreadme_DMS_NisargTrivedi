# Document Management System (DMS)

Full-stack Document Management System built with **Angular 22** (standalone components, typed reactive forms, plain CSS), **Node.js / Express 5** (ES modules), and **MongoDB / Mongoose 9**.

Users can upload documents (`PDF`, `DOC/DOCX`, `XLS/XLSX`, `PNG/JPG`), organize them into categories, search/filter/sort/paginate, view metadata, download original files, delete documents, and view dashboard metrics.

> **Authentication note:** Per project scope, there is no login or `users` collection. `uploadedBy` is stored as a required text field on each document.

---

## Prerequisites

- **Node.js** (tested with Node 24 / npm 11)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/dms`) **or** Docker (`docker compose up -d` using [docker-compose.yml](docker-compose.yml))

---

## Setup

1. **Create `.env` from `.env.example`:**
   - PowerShell:
     ```powershell
     Copy-Item .env.example .env
     ```
   - Bash / macOS / Linux:
     ```bash
     cp .env.example .env
     ```
   Default values in `.env.example`:
   - `PORT=3000` (must match `frontend/proxy.conf.json`)
   - `MONGODB_URI=mongodb://127.0.0.1:27017/dms`
   - `UPLOAD_DIR=backend/uploads`
   - `CORS_ORIGIN=http://localhost:4200`

2. **Point the app at MongoDB:**
   - **Local MongoDB:** Ensure your local `mongod` service is running on port `27017` and `.env` has `MONGODB_URI=mongodb://127.0.0.1:27017/dms` (already the default in `.env.example`).
   - **Docker alternative:** If you do not have MongoDB installed locally, start it with:
     ```bash
     docker compose up -d
     ```

3. **Install dependencies:**
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```

---

## Run the Application

Start both the Express backend (`http://localhost:3000`) and Angular dev server (`http://localhost:4200`) from the repository root:

```bash
npm run dev
```

Open `http://localhost:4200` in your browser. Angular forwards `/api/*` requests to `http://localhost:3000` via `frontend/proxy.conf.json`.

On startup, the backend idempotently seeds 5 default categories: `Contracts`, `Invoices`, `Reports`, `HR`, and `Other`.

---

## Verify & Test

- **Full verification (`lint` + `backend tests` + `frontend tests` + `both builds`):**
  ```bash
  npm run verify
  ```
  > **First-run note:** Backend unit/integration tests use `mongodb-memory-server`. The **very first** time you run `npm run verify` (or `npm --prefix backend test`), it downloads the MongoDB test binary (~490 MB) and caches it locally, so an internet connection is required on the first run. Subsequent runs use the cached binary offline.
- **End-to-end smoke test (`upload -> list -> download byte check -> delete`):**
  ```bash
  npm run smoke
  ```
  `smoke` connects to `MONGODB_URI` when reachable, or falls back to a temporary `mongodb-memory-server` instance, and prints which database it used.

---

## Project Structure

```text
DMS/
├── AGENTS.md                 # Project rules & quality checklist
├── package.json              # Root scripts (dev, verify, smoke, lint, test, build)
├── docker-compose.yml        # Local MongoDB container
├── .env.example              # Environment template
├── scripts/dev.js            # Runs backend and frontend dev servers together
├── backend/
│   ├── src/
│   │   ├── app.js            # Express app & route mounting
│   │   ├── server.js         # DB connect, category seeding, HTTP listen
│   │   ├── config/           # env.js, db.js
│   │   ├── models/           # Category.js, Document.js
│   │   ├── services/         # categoryService, fileService, documentService, dashboardService
│   │   ├── controllers/      # health, category, document, dashboard controllers
│   │   ├── routes/           # health, category, document, dashboard routes
│   │   ├── middleware/       # uploadMiddleware.js (Multer), errorHandler.js
│   │   └── utils/            # AppError.js, regex.js
│   ├── scripts/              # check-build.js, smoke.js
│   ├── tests/                # Jest + Supertest + mongodb-memory-server + real fixtures
│   └── uploads/              # UUID-named files on disk (never served statically)
├── frontend/
│   ├── proxy.conf.json       # Proxies /api -> http://localhost:3000
│   └── src/app/
│       ├── models/           # TypeScript interfaces (DocumentItem, Category, DashboardSummary)
│       ├── services/         # CategoryService, DocumentService, DashboardService
│       ├── pages/            # Dashboard, DocumentList, DocumentUpload, DocumentDetail, Categories
│       └── shared/           # FileSizePipe, triggerBlobDownload helper
└── docs/
    ├── PLAN.md               # Architecture & implementation plan
    ├── TASKS.md              # 11-task tracker with verification evidence
    ├── API.md                # REST API specification
    ├── TESTING.md            # Test inventory & real test outputs
    ├── LEARNING_NOTES.md     # Angular/TypeScript concepts, upload walkthrough, trade-offs
    └── AI_USAGE.md           # AI tools used, review workflow & mistakes caught
```

---

## AI-assisted development

This project was built with AI coding assistance alongside manual review and verification. See [docs/AI_USAGE.md](docs/AI_USAGE.md) for the tools used, prompting and review approach, manual work, and issues caught and fixed during development.
