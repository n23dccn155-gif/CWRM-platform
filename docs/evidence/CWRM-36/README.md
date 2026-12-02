# CWRM-36 / C34-08 — Evidence bundle

- Frontend commit: `c49f7938ac5153fca394f744010198767ffec053` (PR #14)
- Backend: `571dcbd80b9a23294b8db69e30a4cfb48638a2ea` (PR #13)
- Contract reference: `2e72344df621810ec0a3803a1581832ee565b7e0` (PR #15)
- Result: lint PASS, build PASS, test 47/47; E2E UI–API–DB 33/33 + CRLF E2E 6/6 PASS

## Đọc gì trước

1. `REVIEW.md` — giải thích bản sửa CRLF/multipart (Codex viết trước commit).
2. `REVIEW-ADDENDUM-c49f793.md` — xác nhận đã commit/push `c49f793` và chạy lại 33/33 trên đúng commit.
3. `logs/crlf-results.json` — 6/6 ca CRLF (E2E).
4. `logs/suite-results-c49f793.json` — 33/33 ca hồi quy chạy lại trên `c49f793`.
5. `logs/suite-results-codex.json` — 33/33 ca hồi quy trên working tree trước commit (lịch sử).

## Nội dung

- `UI-REVIEW.md` — ghi chú các lỗi UI đã chỉnh (Codex).
- `logs/frontend-commit-c49f793.patch` / `-stat.txt` — toàn bộ diff commit.
- `logs/frontend-hashes.json`, `logs/frontend-ui-hashes.json` — manifest hash file.
- `logs/harness-run-suite.mjs` — harness Playwright đã dùng để tái lập.
- `screenshots/` — ảnh D01, D04, D05, R01, R04, FE36-05, conflict hai tab, CRLF fixed, smoke.

## Ghi chú

- `REVIEW.md` và `suite-results-codex.json` được tạo **trước** khi commit, nên ghi frontend là `cdb31a2 + working tree`. Nội dung đó chính là nội dung được commit ở `c49f793`.
- Kết quả mới nhất (đúng commit) nằm ở `REVIEW-ADDENDUM-c49f793.md` và `logs/suite-results-c49f793.json`.
- Môi trường QA cô lập: Postgres `cwrm-qa-fe36-db` @ 5544, backend 3101, frontend 3100. Không đụng dịch vụ 3000/3001/5433.
- Không chứa secret; không sửa backend/contract/migration.

## Tái lập nhanh

1. Backend worktree `571dcbd`: build + chạy `:3101` với env QA.
2. Frontend `c49f793`: build với `CWRM_API_BASE_URL=http://localhost:3101/api/v1`, chạy `:3100`.
3. Chạy `logs/harness-run-suite.mjs` với `FE_BASE`, `API_BASE`, `QA_PASSWORD`, `DB_*`, `EVIDENCE`, `CHROME`.
4. Kỳ vọng `logs/suite-results-c49f793.json`: total 33, pass 33, fail 0.
