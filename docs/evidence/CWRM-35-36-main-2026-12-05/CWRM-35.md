# CWRM-35 / WP-016B — bằng chứng bàn giao main

**Build:** `be40b92424238421f99264344dd97ab81f237b5c` · **Contract:** 0.3.5-draft · **Ngày kiểm tra:** 05/12/2026.

Trình duyệt Chrome headless → frontend production → backend build trên cùng main → PostgreSQL QA riêng. Có đối chiếu DB tại các bước ghi và các điểm version/ACL. Không sử dụng mock store để kết luận smoke.

## Kết quả smoke mới: 8/8 nhóm PASS

| Ca | Phạm vi |
|---|---|
| 35-01 | Manager gửi lời mời qua UI, Member chấp nhận; membership ACTIVE trong DB |
| 35-02 | Member từ chối lời mời; invitation DECLINED |
| 35-03 | Manager tạo Team, thêm Member và gán Main Role; DB lưu Designer |
| 35-04 | Member chỉ thấy Team mình tham gia, không có nút quản trị |
| 35-05 | Lưu My Skills rồi bỏ chọn toàn bộ; tập rỗng hợp lệ, version tăng đúng |
| 35-06 | Member khai 24h, Manager duyệt 20h; dữ liệu DB khớp |
| 35-07 | Khai lại 0h giữ approved cũ khi pending; duyệt 0h hợp lệ |
| 35-08 | API chặn Member tạo Team bằng 403; Main Role stale version trả 409, không ghi đè |

- [Kết quả máy đọc JSON](logs/CWRM-35-results.json).
- [Log smoke](team-smoke.log).
- [Frontend lint/test 47/47/build](frontend-checks.log).
- [Báo cáo chung và giới hạn](REPORT.md).
- [QA độc lập của Ban trên cùng main, CWRM-35 #10324](https://ddinhbao05.atlassian.net/browse/CWRM-35?focusedCommentId=10324).

## Ảnh demo QA

![Chấp nhận lời mời](screenshots/35-invitation-accepted.png)

![Member chỉ đọc Team của mình](screenshots/35-member-team-readonly.png)

![My Skills tập rỗng](screenshots/35-skills-empty.png)

![Định mức 0 giờ đã duyệt](screenshots/35-capacity-zero.png)

![Team trên mobile](screenshots/35-mobile-team.png)

Không phát hiện lỗi mới trong phạm vi chạy. Các ca phụ thuộc Assignment/Guard R thực tế giữ theo dependency. Hồ sơ này không thay thế quyết định nghiệm thu Final của PM.
