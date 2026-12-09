# REST API Documentation

Base URL: `/api` (proxied from `http://localhost:4200/api` to `http://localhost:3000/api` in development).

## Error Format

All non-2xx JSON errors follow one consistent structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation"
  }
}
```

---

## Health

### `GET /api/health`
Returns server and MongoDB connection state.
- **200 OK:** `{ "status": "ok", "db": "connected" }`
- **503 Service Unavailable:** `{ "status": "degraded", "db": "disconnected" }`

---

## Categories

Categories are seeded idempotently on startup: `Contracts`, `Invoices`, `Reports`, `HR`, `Other`.

### `GET /api/categories`
Lists all categories sorted alphabetically (`normalizedName` ascending).
- **200 OK:**
  ```json
  {
    "items": [
      { "_id": "...", "name": "Contracts", "normalizedName": "contracts", "createdAt": "...", "updatedAt": "..." }
    ]
  }
  ```

### `POST /api/categories`
Creates a new category.
- **Body (JSON):** `{ "name": "Legal" }` (required, trimmed, 1–60 chars)
- **201 Created:** `{ "item": { ... } }`
- **400 `VALIDATION_ERROR`:** Missing/blank or > 60 chars.
- **409 `DUPLICATE_CATEGORY`:** Case-insensitive duplicate name already exists.

### `PUT /api/categories/:id`
Renames an existing category.
- **Body (JSON):** `{ "name": "Compliance" }`
- **200 OK:** `{ "item": { ... } }`
- **400 `INVALID_ID` / `VALIDATION_ERROR`**
- **404 `CATEGORY_NOT_FOUND`**
- **409 `DUPLICATE_CATEGORY`**

### `DELETE /api/categories/:id`
Deletes an unused category.
- **200 OK:** `{ "deleted": true, "id": "..." }`
- **400 `INVALID_ID`**
- **404 `CATEGORY_NOT_FOUND`**
- **409 `CATEGORY_IN_USE`:** Blocked if any document references this category.

---

## Documents

### `POST /api/documents`
Uploads a document (`multipart/form-data`).
- **Form Fields:**
  - `file` (required file; max `10 MB`; allowed extensions: `pdf`, `doc`, `docx`, `xls`, `xlsx`, `png`, `jpg`, `jpeg`; real binary magic bytes verified on server)
  - `name` (required string, trimmed, 1–150 chars)
  - `categoryId` (required valid Category `_id`)
  - `uploadedBy` (required string, trimmed, 1–100 chars)
  - `description` (optional string, trimmed, max 1000 chars)
- **201 Created:** `{ "item": DocumentItem }` (with populated `category: { _id, name }`)
- **400 `VALIDATION_ERROR` / `INVALID_ID` / `FILE_REQUIRED` / `EMPTY_FILE` / `INVALID_FILE_TYPE` / `INVALID_FILE_CONTENT`**
- **404 `CATEGORY_NOT_FOUND`**
- **409 `DUPLICATE_FILE`:** SHA-256 content hash already exists; error message names the existing document. Same `name` with different file content is allowed.
- **413 `FILE_TOO_LARGE`:** File exceeds 10 MB.

### `GET /api/documents`
Lists documents with search, category filter, sorting, and pagination.
- **Query Parameters:**
  - `search` (optional): case-insensitive substring search across `name`, `description`, and `originalName` (regex special characters are escaped).
  - `category` (optional): Category `_id` filter. Invalid ObjectIds return `400 INVALID_ID`.
  - `sort` (optional): `desc` (default) or `asc`. Sorts by `uploadDate`, with `_id` as tie-breaker for stable pagination. Any other non-empty value returns `400 VALIDATION_ERROR`.
  - `page` (optional): positive integer >= 1 (default `1`). Non-integers or values < 1 return `400 VALIDATION_ERROR`.
  - `limit` (optional): integer `1–50` (default `10`). Values outside `1–50` or non-integers return `400 VALIDATION_ERROR` (no clamping).
- **400 `INVALID_ID` / `VALIDATION_ERROR`:** Returned when `category` is not a valid ObjectId (`INVALID_ID`), or when `sort`, `page`, or `limit` is invalid (`VALIDATION_ERROR`).
- **200 OK:**
  ```json
  {
    "items": [
      {
        "_id": "...",
        "name": "Q4 Contract",
        "description": "...",
        "category": { "_id": "...", "name": "Contracts" },
        "uploadedBy": "Alice Johnson",
        "uploadDate": "2026-12-08T12:00:00.000Z",
        "originalName": "contract.pdf",
        "storedFilename": "<uuid>.pdf",
        "mimeType": "application/pdf",
        "extension": "pdf",
        "size": 15742,
        "sha256": "..."
      }
    ],
    "total": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
  ```

### `GET /api/documents/:id`
Returns metadata for a single document (with populated `category: { _id, name }`).
- **200 OK:** `{ "item": DocumentItem }`
- **400 `INVALID_ID`**, **404 `DOCUMENT_NOT_FOUND`**

### `GET /api/documents/:id/download`
Streams the original file bytes from disk (`backend/uploads/` is never served statically).
- **200 OK:** Binary stream with `Content-Type`, `Content-Disposition: attachment; filename="..."`, and `Content-Length`.
- **400 `INVALID_ID`**, **404 `DOCUMENT_NOT_FOUND` / `FILE_NOT_FOUND`**

### `DELETE /api/documents/:id`
Deletes the MongoDB document record and its file on disk.
- **200 OK:** `{ "deleted": true, "id": "..." }`
- **400 `INVALID_ID`**, **404 `DOCUMENT_NOT_FOUND`**

---

## Dashboard

### `GET /api/dashboard`
Returns dashboard summary metrics and the 5 most recently uploaded documents.
- **Calendar month definition:** `uploadedThisMonth` counts documents whose `uploadDate` falls within the **server's local calendar month** (`[1st of current month 00:00:00.000, 1st of next month 00:00:00.000)`).
- **200 OK:**
  ```json
  {
    "totalDocuments": 12,
    "uploadedThisMonth": 4,
    "categoryCount": 5,
    "recentDocuments": [ ... ]
  }
  ```
