# AI Usage Notes

## AI Tools Used
| Tool | How it was used |
|---|---|
| Claude (claude.ai) | Planning, wrote the rules file (AGENTS.md) and the kickoff prompt, reviewed the coding agent's reports, explained concepts, interview preparation |
| Google Antigravity (model: [see the model selector]) | Coding agent: wrote the code, tests and docs, ran commands and the browser walkthrough |
| Context7 (MCP docs lookup) | [keep only if it was connected] Looked up current Mongoose 9 and file-type docs |

## Important Prompts and Approaches
1. **AGENTS.md, Rule 0:** the AI may not say something works unless it ran the command and showed the real output. No invented APIs, and every mistake is logged.
2. **Phased kickoff prompt:** plan first, stop for my approval, then one task at a time with tests and evidence.
3. **Evidence-based review:** I asked for raw command output, test names, real curl runs, before/after database checks, and the code behind claims.
4. **Second-AI review:** I gave the coding agent's reports to Claude to look for gaps.

## Where AI Helped
The coding agent wrote all application code, tests and documents from my plan and approvals.

## What I Did Myself
[Edit to what is true: reviewed every report, installed MongoDB, chose file naming style, tested manually, traced the upload flow in the code.]

## How Output Was Reviewed, Corrected and Tested
`npm run verify` (lint, 32 backend tests, 24 frontend tests, builds), `npm run smoke` against the real database, a fresh-folder README test, my own click-through [add date], and review of each report with a second AI.

## Issues and Incorrect Output
(Items 1 to 4 stay as they are.)

## 5. Slow test run (147 s)
- **What was wrong:** In one `npm run verify`, `health.test.js` took 146.9 s (backend total 158.7 s). Standalone it took 4.6 s.
- **Likely cause:** Each database test file started its own temporary MongoDB, and `health.test.js` also did an extra reconnect. Both were changed in the same fix, so I can't say which mattered more. I saw the slowdown once and did not reproduce it separately.
- **How it was detected:** I noticed the 146.9 s in the verify output while reviewing with Claude. The coding agent then measured the standalone run.
- **How it was fixed:** One shared temporary MongoDB per run, with a separate database name per test file. Backend tests now take about 8 to 25 s.

## 6. Seeding rewrote `updatedAt` on every start
- **What was wrong:** `seedDefaultCategories()` used `updateOne` with `upsert`. Mongoose's `timestamps: true` also updated `updatedAt` on existing categories on every start.
- **How it was detected:** While reviewing the `GET /api/categories` output with Claude, I saw `updatedAt` later than `createdAt` on freshly seeded categories. The coding agent confirmed it in `mongosh` and found the cause.
- **How it was fixed:** The seed now only creates missing categories, and a test checks `_id` and `updatedAt` stay unchanged.

## 7. Missing tests found in review
Task 2 had no test for a thrown `AppError` or for health returning 503. Claude noticed this when reviewing the output, and the agent added them. The static-file check was also weak (it requested a file that didn't exist), so it was strengthened to request a real stored file.

## 8. Race conditions were untested
Claude asked what happens with two identical uploads at once, and with two servers seeding at once. The agent showed the code, confirmed a clean 409 and no crash, and added tests. The upload test simulates the race by mocking the pre-check, so the real unique index does the rejecting.

## 9. Category IDs changed in the real database
I noticed different `_id`s between two outputs. The agent decoded the timestamps and found that deleted default categories were re-created by the seed on the next start. It confirmed no script or test drops the real `dms` database.

## 10. Documentation problems found in review
Local `file:///` links with my Windows path, stale test counts (30 vs 32), and a dashboard page that had only been checked through the API. All were fixed or checked.