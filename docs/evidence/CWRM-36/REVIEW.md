# CWRM-36 / C34-08 — CRLF correction, 02/12/2026

Frontend: feature/CWRM-35-36-frontend-integration, cdb31a2 + uncommitted working tree. Backend: 571dcbd80b9a23294b8db69e30a4cfb48638a2ea; backend working tree unchanged. Contract reference: 2e72344.

## Change

HTML multipart converts textarea LF to CRLF, which made values accepted at the UI limit fail in the Server Action. The form now includes JSON-encoded description/reason strings from React state. The action payload helper decodes the string, validates its type and Unicode length, then forwards the original content. This preserves both newly entered LF and existing CRLF when another field changes; description is never trimmed. Reason is trimmed after decoding as required. Malformed JSON/non-string values return a field error. These fields are internal to the form/action transport and are not added to the backend API.

Files edited in this correction: task-form.tsx, task-action-payload.ts, task-action-payload.test.ts. Earlier uncommitted changes were preserved; no commit/push or backend/contract changes.

## Verification

- npm run test: 47/47 PASS, including 6 new multipart serialization regression tests.
- npm run lint: PASS.
- npm run build: PASS (production build with QA API URL override; .env.local unchanged).
- git diff --check: PASS (Git reports existing LF/CRLF conversion warnings only).
- Chromium + real API + PostgreSQL QA: CRLF-specific 6/6 PASS. See logs/crlf-results.json.
- Existing browser/API/DB suite rerun: 33/33 PASS. See logs/suite-results.json. Includes FE36-05 sequential navigation without F5, timezone and two-tab conflict.

CRLF cases: create/edit 10000 Unicode characters with LF; 10001 blocked without writes; reason exactly 2000 after trim with LF stored exactly in audit; 2001 blocked; existing CRLF description remains byte-for-byte equal after priority change.

## Evidence and environment

Updated five-file SHA-256 manifest: logs/frontend-hashes.json. The previous evidence report and original 33-case results remain historical evidence and do not identify this updated code.

QA-only stack: frontend production 3100, backend 3101, PostgreSQL container cwrm-qa-fe36-db at 5544. Existing backend and DB were reused. Old QA frontend was restarted to load the corrected build; new QA frontend PID recorded in ../logs/codex-frontend.pid. No changes to application services at 3000/3001 or cwrm-db-1.

The hidden duplicate form noted in the prior report is outside this correction; tests target the visible form. Final official-main integration/PM acceptance remains separate from these local QA results.
