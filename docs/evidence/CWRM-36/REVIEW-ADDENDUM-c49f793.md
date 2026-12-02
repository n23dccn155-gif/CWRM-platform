# Addendum — commit c49f793 (sau REVIEW.md)

`REVIEW.md` trong thư mục này được viết **trước khi commit**, nên ghi frontend là `cdb31a2 + uncommitted working tree` và "no commit/push". Addendum này cập nhật trạng thái sau khi commit.

## Commit

- Commit: `c49f7938ac5153fca394f744010198767ffec053` — `fix(frontend): polish CWRM-35/CWRM-36 UI and task form payload handling`
- Đã push: `cdb31a2..c49f793` lên `origin/feature/CWRM-35-36-frontend-integration` (PR #14).
- Working tree sạch sau commit (`git status --porcelain` rỗng), nhánh đồng bộ `0/0` với origin.
- Nội dung các file đã kiểm trong `REVIEW.md` chính là nội dung được commit ở `c49f793`.

## Kiểm lại trên đúng commit c49f793

- `npm run lint`: PASS
- `npm test`: PASS 47/47 (gồm 6 ca multipart CRLF)
- `npm run build`: PASS (production, `CWRM_API_BASE_URL` trỏ backend QA 3101; `.env.local` không đổi)
- E2E UI–API–DB trên backend `571dcbd80b9a23294b8db69e30a4cfb48638a2ea`: **33/33 PASS** (gồm FE36-05 và xung đột hai tab)
- Kết quả lần chạy trên `c49f793`: `../logs/suite-results.json` (frontendRef = `c49f793...`).

## Hash frontend tại c49f793 (SHA-256)

| File | SHA-256 |
|---|---|
| `frontend/package.json` | `9dc3f85bf68c7ec5d294b079e29c7bf8cf32a113ce76934227199f79cb690b22` |
| `frontend/src/components/task/actions.ts` | `e0843374290d06b40064c4b2ee1135833c5f9c018a82305a5263ec20a251b03b` |
| `frontend/src/components/task/task-form.tsx` | `9ba304d9d9ce5c1202f7d7d1499a89692a190cd822cad05cbeb09210a1811279` |
| `frontend/src/components/task/task-action-payload.ts` | `25930fc8dafca37a012356c195a0b75eb5e96be81b577a15c50349ea343e757d` |
| `frontend/src/components/task/task-action-payload.test.ts` | `85d147e21a9e9e349783041a723677d6dad2a6b2b53a6593796b8a3ce70db9e5` |

## Artifact

- `logs/crlf-results.json` — 6/6 ca CRLF (Codex).
- `logs/suite-results.json` — 33/33 ca hồi quy (Codex).
- `../logs/suite-results.json` — 33/33 chạy lại trên `c49f793`.
- `../logs/frontend-commit-c49f793.patch` — toàn bộ diff của commit.
