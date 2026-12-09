# AGENTS.md — Project rules (read at the start of every session)

## Project
Document Management System: Angular (frontend) + Node.js/Express REST API + MongoDB (Mongoose).
The owner is a beginner in Angular/TypeScript and must explain every part in an interview.
Keep code simple, small and readable. No clever abstractions.

## Rule 0 — Truthfulness (highest priority, overrides speed)
1. Never say something works, passes or is done unless you ran the command in this session
   and saw the output. Show the command and the real output.
2. Never invent APIs, packages, CLI flags, config keys or versions. If unsure: check
   `--help`, the installed package's types/docs, or official documentation. If still unsure,
   say "I am not sure" and tell me how to verify.
3. Use only current, non-deprecated, officially documented APIs for the INSTALLED versions
   (check `ng version` and package.json first).
4. When something fails: show the real error, find the root cause, fix it. Never hide failures
   with empty try/catch, skipped/deleted tests, weaker assertions, or mocking the thing under test.
5. Do not add features outside the spec. Do not leave TODOs, placeholder code or fake data
   pretending to be finished.
6. When you explain a concept, be precise. If you simplify, say "this is a simplification".
7. Every mistake you catch (yours or a tool's) goes into docs/AI_USAGE.md:
   what was wrong, how it was detected, how it was fixed.

## Definition of done (every task)
Code written + tests for it + `npm run verify` passes + manual check done +
status in docs/TASKS.md set to Completed WITH evidence (command + result).

## Correctness and security checklist (apply to every feature)
- Validate all input on the server. Never trust the frontend.
- Uploads: allowlist of extensions (pdf, doc, docx, xls, xlsx, png, jpg, jpeg); also check
  the real file content (magic bytes), not just extension or client MIME type; max 10 MB;
  random stored filename; sanitize original name; no path traversal; uploads folder is NOT
  served statically; downloads only through an API endpoint.
- Escape user input before using it in a regex (search).
- Secrets only in .env; commit .env.example; never commit .env or uploaded files.
- One error format: { "error": { "code": "...", "message": "..." } } with correct HTTP status.
- Clean up: if a DB write fails after a file is saved, delete the file.

## Code style
- Angular: latest stable, standalone components, typed reactive forms, HTTP only in services,
  no `any`. Plain CSS, no UI library unless truly needed.
- Backend: Express, JavaScript (ES modules), routes → controllers → services/models.
- Comments explain WHY, not WHAT, on non-obvious lines.

## Commands that must always work
- `npm run verify` (from repo root) = lint + backend tests + frontend tests + both builds
- `npm run smoke` = end-to-end API check against a running server