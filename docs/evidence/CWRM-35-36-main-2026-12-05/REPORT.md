# CWRM-35 / CWRM-36 — kiểm tra bàn giao trên main, 05/12/2026

## Bản mã và môi trường

- Repository: `CWRM-platform`, nhánh `main`, HEAD `be40b92424238421f99264344dd97ab81f237b5c`.
- Fetch `origin/main`, chuyển từ nhánh feature sang `main`, fast-forward; repository sạch trước và sau kiểm tra.
- Contract `0.3.5-draft`; thứ tự merge #11 → #15 → #13 → #14 đã được đối chiếu GitHub/Jira.
- Node v24.14.0, Windows. Node thấp hơn ngưỡng engine backend ^24.15.0: cảnh báo môi trường được ghi nhận, không đổi Node hay dependency version.
- Backend và frontend build trực tiếp từ checkout main này; production QA lần lượt ở http://localhost:3101/api/v1 và http://localhost:3100.
- PostgreSQL 17 trong container QA có sẵn `cwrm-qa-fe36-db`, cổng 5544. Tạo database riêng `cwrm_main_smoke_20261205`; đủ ba migration init/wp014b/wp015a, seed thành công.
- Không migrate/reset/seed database của `cwrm-db-1` cổng 5433; không sửa `.env`/`.env.local`.
- Các tài khoản/task/team có tên QA trong ảnh là dữ liệu tổng hợp của database QA riêng.

## Kết quả xác minh tại máy Hiệp

| Kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| Frontend lint | PASS | frontend-checks.log |
| Frontend automated tests | PASS 47/47 | frontend-checks.log |
| Frontend production build/TypeScript | PASS, generate 35/35 | frontend-checks.log |
| Backend typecheck | PASS | backend-verify.log |
| Backend unit tests | PASS 79/79 | backend-verify.log |
| Backend e2e không DB | PASS 4/4 | backend-verify.log |
| Backend build | PASS | backend-verify.log |
| Backend lint | BLOCKED bởi công cụ/môi trường | backend-checks.log; Windows Application Control chặn tsgolint.exe, kể cả chạy trực tiếp --version |
| Migration + seed QA | PASS | database.log |
| CWRM-35 browser/API/PostgreSQL smoke | PASS 8/8 nhóm | logs/CWRM-35-results.json, team-smoke.log |
| CWRM-36 browser/API/PostgreSQL smoke | PASS 7/7 nhóm | logs/CWRM-36-results.json, task-smoke.log |
| C34-08 browser/API/PostgreSQL Unicode/LF/CRLF | PASS 6/6 ca | logs/crlf-results.json, boundary-smoke.log |
| JavaScript pageerror trên hai smoke chính | 0 | logs/CWRM-35-results.json; logs/CWRM-36-results.json |
| git diff, diff --check, status | Sạch | Đối chiếu main với origin/main sau chạy |

Backend test:int 57/57 không chạy lại trong lượt này; kết quả đó là evidence của Khôi, không được trình bày là Codex vừa chạy. Smoke mới có đối chiếu PostgreSQL và audit thật. Log runtime backend có cảnh báo deprecation pg, chưa phát hiện lỗi chức năng tương ứng trong phạm vi chạy.

## Phạm vi CWRM-35 mới chạy

1. Manager gửi invitation qua UI, người nhận chấp nhận qua UI; membership ACTIVE trong PostgreSQL.
2. Người nhận từ chối invitation qua UI; trạng thái DECLINED.
3. Manager tạo Team, thêm Member và gán Main Role Designer qua UI; đối chiếu DB.
4. Member chỉ thấy Team tham gia; không có thao tác quản trị trên UI.
5. Member lưu Skill rồi bỏ chọn tất cả; DB rỗng hợp lệ, skillsVersion tăng đúng hai lượt.
6. Khai capacity 24h, Manager duyệt 20h; dữ liệu DB khớp.
7. Khai lại 0h giữ approved cũ 20h trong khi pending; Manager duyệt 0h hợp lệ.
8. Member tạo Team qua API bị 403; cập nhật Main Role stale version bị 409 và không ghi đè.

## Phạm vi CWRM-36 mới chạy

1. List/create/detail; Task TO_DO, progress 0; mô tả tiếng Việt/emoji/khoảng trắng/LF bảo toàn; 18:00 GMT+7 = 11:00Z; audit tạo đúng một dòng.
2. FE36-05 ba lượt title/effort → deadline FLEXIBLE → priority, mở Edit bằng link ngay sau lưu không F5; dữ liệu khác giữ nguyên.
3. FLEXIBLE → FIXED thiếu reason bị UI chặn, DB version không đổi; reason có khoảng trắng được trim và audit đúng.
4. Required People đổi thành 3, giữ sau reload.
5. Hai tab Manager: bản cũ gặp conflict, không ghi đè title mới.
6. Filter hỗ trợ trả 200; riskLevel chưa hỗ trợ trả 422; UI danh sách lọc mở được.
7. Member cùng Team xem chi tiết; không có sửa; URL tạo bị chặn.

Sáu ca biên bổ sung: create/edit description đúng 10000 Unicode có LF; 10001 bị chặn không đổi DB/audit; reason 2000 sau trim có LF được lưu đúng, 2001 bị chặn; sửa priority giữ nguyên description CRLF cũ từng ký tự.

Ảnh desktop và mobile 390×844 của Team/Task đã xem; không phát hiện lỗi hiển thị chặn trong ảnh. Đây không phải chứng nhận đầy đủ mọi browser/viewport.

## Đối chiếu công việc Ban

- Jira CWRM-35 #10324: Ban báo Team UI 4/4 trên cùng be40b92, có đối chiếu DB/version/audit.
- Jira CWRM-36 #10325: Ban báo Task UI 7/7 trên cùng be40b92; frontend test 47/47 và build đạt.
- Jira CWRM-39 #10327: Ban báo API độc lập 27/27 nhóm, Milestone AC3 còn BLOCKED.
- Đã đọc bình luận Jira nguyên văn. Ba file log Drive liên kết tại #10324/#10325 trả 404 với tài khoản connector hiện tại; chưa đọc được nội dung file gốc, không kết luận file mất hoặc QA của Ban không hợp lệ.
- Kết quả smoke mới ở máy Hiệp độc lập với các tuyên bố QA của Ban và phù hợp các luồng đã đối chiếu.

## Harness và lần chạy ban đầu

Không sửa mã ứng dụng. Harness ở ngoài repository. Hai assertion ban đầu sai: dùng câu success Required People khác câu UI thực tế; giả định skillsVersion bắt đầu 0 thay vì 1. Đã chỉnh assertion theo contract/runtime, chạy lại toàn bộ hai smoke chính, kết quả cuối 8/8 và 7/7. Ảnh lỗi harness được lưu ở máy kiểm thử để truy vết và không đưa vào bộ ảnh bàn giao này. Kết quả cuối lấy các JSON hiện tại trong logs/.

## Kết luận bàn giao

Không phát hiện lỗi chức năng mới cần sửa trong phạm vi smoke. Đủ căn cứ kỹ thuật để Hiệp gửi xác nhận bàn giao và đề nghị PM nghiệm thu riêng WP-016B/WP-017A. Không diễn giải thành PM Final Acceptance hoặc tự chuyển Done.

Còn cần Hiệp xác nhận actual riêng từng WP (không tính trùng giờ chung), cung cấp đường dẫn evidence dùng chung, và Bảo xác nhận Final Acceptance theo năm AC của từng task. Assignment, Open Work, Milestone, Guard R và occupiedSlots thực tế giữ theo dependency/WP liên quan; không được ghi PASS từ lượt này.

## Dịch vụ QA sau chạy

Tại thời điểm kiểm thử, frontend http://localhost:3100 và backend http://localhost:3101/api/v1 dùng DB QA riêng nêu trên. Localhost là địa chỉ trên máy kiểm thử, không phải link công khai. Bộ chia sẻ không chứa mật khẩu, file môi trường hoặc PID runtime. Lượt kiểm thử không sửa mã ứng dụng hoặc ghi Jira; bộ minh chứng được đưa lên nhánh tài liệu riêng sau khi người dùng yêu cầu link chia sẻ.
