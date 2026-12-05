# Minh chứng bàn giao CWRM-35 / CWRM-36 — 05/12/2026

Bộ minh chứng kiểm tra tại máy Hiệp trên bản tích hợp chính thức **main `be40b92424238421f99264344dd97ab81f237b5c`**, contract **0.3.5-draft**.

Đây là nhánh tài liệu riêng để chia sẻ; không thay đổi mã ứng dụng hoặc nhánh main. Dữ liệu trong ảnh là fixture QA tổng hợp, dùng PostgreSQL QA riêng.

## Đọc theo task

- **[CWRM-35 / WP-016B: Team, Invitation, Main Role, Skills, Capacity](CWRM-35.md)** — smoke mới 8/8 nhóm PASS.
- **[CWRM-36 / WP-017A: Task CRUD và tích hợp](CWRM-36.md)** — smoke mới 7/7 nhóm PASS; biên Unicode/LF/CRLF 6/6 PASS.
- [Báo cáo kiểm tra đầy đủ](REPORT.md).

## Kiểm tra nền

| Nội dung | Kết quả | Log |
|---|---|---|
| Frontend lint, test, build | PASS, 47/47 test | [Frontend](frontend-checks.log) |
| Backend typecheck, unit, e2e, build | PASS, 79/79 unit, 4/4 e2e | [Backend](backend-verify.log) |
| PostgreSQL migration và seed QA | PASS, 3 migration | [Database](database.log) |
| Backend lint tại máy Hiệp | Chưa kiểm chứng được: Windows Application Control chặn tsgolint.exe | Giới hạn môi trường, không ghi PASS |

Ảnh desktop/mobile đã được xem. Không phát hiện lỗi chức năng mới trong phạm vi smoke. Kết quả này là bằng chứng kỹ thuật và xác nhận bàn giao; quyết định Final Acceptance/Done thuộc PM.

## QA độc lập của Ban

- [CWRM-35 #10324 — Team UI 4/4](https://ddinhbao05.atlassian.net/browse/CWRM-35?focusedCommentId=10324).
- [CWRM-36 #10325 — Task UI 7/7](https://ddinhbao05.atlassian.net/browse/CWRM-36?focusedCommentId=10325).
- [CWRM-39 #10327 — QA tổng hợp trên main](https://ddinhbao05.atlassian.net/browse/CWRM-39?focusedCommentId=10327).

Đã đọc các bình luận Jira; nội dung file Drive đính kèm của Ban chưa đọc được qua connector (404). Bộ log và ảnh ở nhánh này là kết quả kiểm tra bổ sung tại máy Hiệp, không phải bản sao file QA của Ban.

Milestone, Assignment, Open Work, Guard R và occupiedSlots thực tế giữ theo WP/dependency tương ứng, không suy diễn PASS từ bộ smoke này. Actual hồi cứu được owner xác nhận riêng trên Jira; không suy ra actual từ thời gian máy tự chạy.
