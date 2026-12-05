# CWRM-36 / WP-017A — bằng chứng bàn giao main

**Build:** `be40b92424238421f99264344dd97ab81f237b5c` · **Contract:** 0.3.5-draft · **Ngày kiểm tra:** 05/12/2026.

Trình duyệt Chrome headless → frontend production → backend build trên cùng main → PostgreSQL QA riêng. Kiểm dữ liệu, version và audit của các bước trọng điểm.

## Smoke mới: 7/7 nhóm PASS

| Ca | Phạm vi |
|---|---|
| 36-01 | List/create/detail, TO_DO và progress 0; mô tả nguyên văn; GMT+7 → UTC; audit tạo |
| 36-02 | FE36-05: title/effort → deadline → priority, ba lượt sửa liên tiếp không F5, không mất dữ liệu |
| 36-03 | Đổi FLEXIBLE → FIXED thiếu reason bị chặn; reason trim đúng và lưu audit |
| 36-04 | Đổi Required People và giữ dữ liệu sau reload |
| 36-05 | Hai tab Manager gặp version conflict, bản cũ không ghi đè |
| 36-06 | Bộ lọc hỗ trợ trả 200, bộ lọc chưa hỗ trợ trả 422; UI danh sách lọc mở được |
| 36-07 | Member cùng Team được xem; không được tạo/sửa; có ảnh mobile |

## Biên C34-08: 6/6 ca PASS

Create/edit description 10.000 Unicode có LF giữ nguyên; 10.001 bị chặn không đổi DB/audit. Reason 2.000 sau trim có LF được lưu nguyên; 2.001 bị chặn. Sửa priority giữ nguyên description CRLF đã lưu từng ký tự.

- [Kết quả Task JSON](logs/CWRM-36-results.json).
- [Kết quả Unicode/LF/CRLF JSON](logs/crlf-results.json).
- [Log Task smoke](task-smoke.log) · [Log kiểm tra biên](boundary-smoke.log).
- [Frontend lint/test 47/47/build](frontend-checks.log).
- [Báo cáo chung và giới hạn](REPORT.md).
- [QA độc lập của Ban trên cùng main, CWRM-36 #10325](https://ddinhbao05.atlassian.net/browse/CWRM-36?focusedCommentId=10325).

## Ảnh demo QA

![Dữ liệu sau ba lượt sửa](screenshots/36-three-edits.png)

![Hai tab gặp xung đột version](screenshots/36-version-conflict.png)

![Member không có quyền tạo Task](screenshots/36-member-acl.png)

![Danh sách Task trên mobile](screenshots/36-mobile-list.png)

Không phát hiện lỗi mới trong phạm vi chạy. Assignment/Open Work/Milestone và occupiedSlots thực tế nằm ngoài kết luận smoke này. Hồ sơ này không thay thế quyết định nghiệm thu Final của PM.
