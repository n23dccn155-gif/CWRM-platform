# CWRM-70 / WP-046 — BAU Runbook và Incident/Rollback Playbook
**C70-RV12 — hồ sơ Final Closure trên RC đã chốt | 12/12/2026 | Owner thực thi: Lê Đình Bảo | WP-046 Ready/Done chờ xác nhận**

## 1. Mục đích và phạm vi
Tái lập Web–API–DB, dữ liệu demo Marketing/Ads, cấu hình AI an toàn và hướng dẫn xử lý sự cố/rollback. WBS 1.6.04, DEL06/PB22/NQ09; liên kết AC13/14. Budget gốc 4h, forecast chuyển vai trò 5h; Master G47 ghi actual lũy kế 1h (worklog #10086), actual cuối Pending. Không tính trùng 1h support WP-045 #10085. Không thay Scope/WBS/budget. WP-005 Done; WP-040B và WP-051 Done theo Jira. WP-045 đã được PM chấp thuận Ready và nghiệm thu kỹ thuật trên RC; Jira CWRM-54 ghi Done.

| Thành phần | Tham chiếu đã xác nhận | Giới hạn |
|---|---|---|
| RC đã chốt | `3377f43e0d1aff35351da5c0ff3531d7753ca2ed`; tree `61b96dddb08da28368fde2d7ecd4a9203d1736c1`; PM CWRM-46 #10797 | Dùng đúng SHA cho QA/demo; không đồng nghĩa G5/Final |
| LKG đã chốt | `450bb1fa3cdb90a5870b30023e1a9f582d490857`; sau #41, trước #40/#42/#43 | Phục hồi demo cốt lõi; không cam kết AI follow-up/citation cũ |
| #38/#39/#21 | Đã merge trước WP-046; #39/#21 nằm trong main `5ef9c37` | #38 xử lý HOURLY startup; không suy NQ05 PASS |
| WP-046 / #41 | Merge `450bb1fa3cdb90a5870b30023e1a9f582d490857`; PM #10771, Khôi #10773 | RV11 đã sửa; seed, verifier, runbook giữ nguyên nội dung nguồn |
| #40/#42 | Merge `4543bf0` / `e3a8067`; CWRM-46 #10781 | 396/396 BE + 157/157 FE trên bản ghép tương ứng; smoke với provider giả lập |
| #43 | Head `0d3fa275162aec254997073622f14a6de904fc29`; merge RC theo #10797 | Backend 405/405, Gemini live 2/2; Ban 53/53 unit + 6/6 smoke giả lập |
| Contract | OpenAPI `0.3.7-draft` tại RC; không đổi giữa RC/LKG | Giữ nguyên nhãn revision, không tự đổi thành Final contract |

Đối chiếu GitHub RC/LKG: chỉ 12 file AI Backend/Frontend và test thay đổi, không thay seed, verifier, schema, migration, contract, lockfile hay tài liệu. Giữ 13 migration của RC/LKG; kiểm ledger thực tế khi cài. Evidence lịch sử H54-01–03 #10519 và WP-046 #10738 giữ đúng baseline, không tính lại actual.

Audit theo PM-08/C54-D08–D15: bundle #10738 full 0 Critical/3 High/2 Low, omit-dev 0 Critical/3 High; frontend 0. Khôi #10788 ghi nhận omit-dev 0 Critical/3 High trên `e3a8067`; RC không đổi lockfile so với đó. Chấp nhận rủi ro tồn dư có điều kiện, không gọi là audit sạch hoặc lần audit mới trên RC. Prisma 7.10.1, pg 8.23.1. Node bàn giao 24.22.2.

Nguồn evidence: [WP-046 ZIP](https://drive.google.com/file/d/1hwbfVM4yo07rq-_KJZpu8SgLc59PEIEi/view), SHA-256 `3ac261508b72511b2e781f23dab88614d10129a8d14a1e4832c30725ccc469e9`; [Gemini live ZIP](https://drive.google.com/file/d/1VaSUrbCBxRItqV06QzxzSsOGV21HW2Df/view), SHA-256 `bc2dc709c0815eac4798e8150fe9b9c0c8f1ebf125f450125e9a078798438d63`; PM #10792/#10797 và Ban #10793/#10795/#10796. Không cộng test qua các baseline.

## 2. Điều kiện trước khi cài
- Dùng Node.js 24.22.2 và `npm ci` cho cấu hình bàn giao. Git, Docker Desktop/Compose, Node đúng `engines` backend (^22.22.3 hoặc ^24.15.0 hoặc >=26), npm; PostgreSQL 17-alpine. Node 26.13.1 đã được báo cáo chạy candidate H54; phiên bản môi trường độc lập phải ghi thực tế. Không dùng yêu cầu Node 20+ cũ trong README gốc.
- Xác nhận exact SHA duy nhất của monorepo đã tích hợp; nếu chạy thử chỉ dùng candidate đã chốt và ghi rõ giới hạn. Không tự gộp các PR hoặc coi mock là sản phẩm thật. Kiểm tra `git status`, remote, `git rev-parse HEAD`, lockfile; dùng worktree/clone riêng.
- Tạo môi trường demo/kiểm thử riêng, không sử dụng DB dev, UAT đang hoạt động, hoặc DB thật. Chọn project Docker `cwrm-wp046` và cổng còn trống, ví dụ PG 55455, BE 3001, FE 3300; ghi thực tế. Không dùng lại project `cwrm` hay `cwrm-h54`.
- Các ví dụ PowerShell sau chỉ áp dụng sau khi kiểm tra đường dẫn, project, DB, role và port. Dừng khi bất kỳ lệnh có exit khác 0. Không lưu mật khẩu/token/key/URL xác thực vào evidence. Không ghi đè `.env` hoặc `.env.local` đã có.

## 3. Cấu hình và cài Backend
Từ thư mục backend của worktree độc lập:
```powershell
$env:COMPOSE_PROJECT_NAME = 'cwrm-wp046'
if (Test-Path .env) { throw 'Use a dedicated worktree with no existing backend .env' }
# Bootstrap a new local file, then edit all demo values before running DB commands.
Copy-Item .env.example .env
node --version
npm.cmd --version
docker version
docker compose version
```
Sửa **file local chưa track** `.env` trước khi chạy lệnh database. Dừng nếu file trỏ đến `cwrm_dev`, dev/UAT hoặc cổng/project dùng chung. Project mặc định `cwrm` chỉ dành cho môi trường development tương ứng. Không chép bí mật production. Dùng secret ngẫu nhiên riêng; các placeholder dưới đây phải thay bằng giá trị thật của môi trường demo, không chạy nguyên mẫu.

| Biến | Giá trị/kiểm soát |
|---|---|
| NODE_ENV | production cho smoke release |
| PORT | 3001 (ví dụ) |
| CORS_ORIGIN | http://localhost:3300 (đúng origin FE thực tế) |
| JWT_SECRET | khóa riêng >=32 ký tự, không dùng mẫu |
| JWT_EXPIRES_IN_SECONDS | 3600 mặc định, 60–86400 |
| BCRYPT_COST | 10 mặc định, 4–15; không dùng test cost để thay baseline |
| POSTGRES_USER | cwrm (ví dụ, xác minh role thực tế) |
| POSTGRES_PASSWORD | mật khẩu ngẫu nhiên riêng |
| POSTGRES_DB | cwrm_wp046_demo |
| POSTGRES_PORT | 55455 (ví dụ) |
| DATABASE_URL | postgresql://<user>:<encoded-password>@localhost:55455/cwrm_wp046_demo?schema=public |
| TEST_DATABASE_URL | DB riêng kết thúc `_test`; chỉ dùng nếu Ban/Khôi cần integration test |
| SEED_DEMO_PASSWORD | mật khẩu riêng của tài khoản giả, không chia sẻ trong log |
| Gemini | Backend process dùng `GEMINI_API_KEY` qua secret injection, `GEMINI_MODEL` mặc định `gemini-3.1-flash-lite`. Live 2/2 trên source tree RC theo #10792/#10797; runner demo thực tế cần xác minh config |

Trong terminal riêng, đặt `COMPOSE_PROJECT_NAME=cwrm-wp046` như trên. Kiểm tra tên biến process đang đặt bằng lệnh dưới đây. Dừng nếu có biến override ngoài chủ đích, nhất là `DATABASE_URL`, `POSTGRES_*`, `COMPOSE_*` và `DOCKER_HOST`/`DOCKER_CONTEXT`. Chỉ xem cấu hình bí mật trong terminal/editor local và giữ giá trị ngoài evidence.

```powershell
Get-ChildItem Env: | Where-Object Name -match '^(DATABASE_URL|TEST_DATABASE_URL|POSTGRES_|COMPOSE_|DOCKER_|SEED_DEMO_PASSWORD|JWT_SECRET|BCRYPT_COST|PORT)' | Select-Object -ExpandProperty Name
docker context show
docker compose -p cwrm-wp046 ps -a
docker volume ls --filter label=com.docker.compose.project=cwrm-wp046
Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in 55455,3001,3300
```

Với baseline mới, dừng nếu project/volume đã tồn tại hoặc cổng đã có listener. Đối chiếu riêng host loopback, port, tên database và role của `DATABASE_URL` với bảng cấu hình trước khi chạy lệnh tiếp theo. So sánh bằng editor local, không in URL hoặc `docker compose config` vào log.

```powershell
npm.cmd ci
if ($env:COMPOSE_PROJECT_NAME -cne 'cwrm-wp046') { throw 'Expected COMPOSE_PROJECT_NAME=cwrm-wp046' }
npm.cmd run db:up
docker compose -p cwrm-wp046 port db 5432
docker inspect --format '{{range .Mounts}}{{.Name}}:{{.Destination}}{{end}}' cwrm-wp046-db-1
docker volume inspect --format '{{index .Labels "com.docker.compose.project"}}' cwrm-wp046_cwrm_postgres_data
docker compose -p cwrm-wp046 exec -T db psql -U cwrm -d cwrm_wp046_demo -v ON_ERROR_STOP=1 -c 'SELECT current_database(), current_user;'
# Chỉ tiếp tục nếu port, mount, nhãn project, database và role đều đúng.
npm.cmd run db:deploy
npm.cmd exec -- prisma migrate status
npm.cmd run db:seed
npm.cmd run build
# Khởi động API demo bằng launcher loopback ở mục 4.2.
```
Backend gọi `app.listen(config.port)`, có thể lắng nghe trên mọi địa chỉ mạng. PostgreSQL Compose chỉ publish loopback. FE production dùng `-H 127.0.0.1`. Trước demo/UAT, dùng môi trường mạng cô lập hoặc Windows Firewall chặn kết nối từ ngoài vào cổng 3001 theo cấu hình owner được phép quản lý; không mở cổng router/LAN/public. Giữ JWT TTL 3600 giây, tài khoản thử và proxy loopback. Evidence QA #10738 chỉ chứng minh loopback 3011/3310/55485, không chứng minh máy bàn giao 3001/3300.

Kiểm tra trên máy demo (read-only; không in bí mật):
```powershell
 git rev-parse HEAD
 node --version
 Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object LocalPort -in 3001,3300,55455 | Select-Object LocalAddress,LocalPort,OwningProcess
 docker compose -p cwrm-wp046 port db 5432
 Get-NetFirewallProfile | Select-Object Name,Enabled,DefaultInboundAction
```
Thay 55455 bằng cổng DB thực tế. Nếu BE bind wildcard, owner xác nhận firewall/isolated network có hiệu lực trên profile đang dùng, kiểm từ thiết bị LAN được phép rằng không kết nối được BE (và FE/DB), đồng thời loopback vẫn truy cập được. Nếu không xác minh được, giữ isolation Pending và không cho UAT/demo truy cập từ ngoài. Lưu SHA, PID/cổng, kết quả kiểm kết nối và cấu hình đã lược thông tin nhạy cảm; không tự đổi firewall. #10705 CWRM-68: login chưa rate-limit và JWT không revoke từng token; chấp nhận rủi ro demo theo điều kiện đã duyệt, không mở public.

Trên terminal khác: `curl.exe -i http://localhost:3001/api/v1/health` (expected 200 `{"status":"ok"}`). Swagger `/api/docs`, JSON `/api/docs-json`; đối chiếu revision contract thực tế. Health 200 không chứng minh API nghiệp vụ hoặc Gemini hoạt động. Nếu migration/seed/build lỗi: dừng, ghi exit code và finding; không reset/force/db push hoặc sửa migration đã áp dụng.

## 4. Cài Frontend và chạy Web–API–DB
Terminal khác, trong `frontend/` cùng exact SHA. Cổng demo 3300 và API base URL đã được PM chốt tại #10647; dùng cùng RC đã chốt, xác minh môi trường thực tế.
```powershell
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm.cmd ci
```
Cấu hình server-side `CWRM_API_BASE_URL=http://localhost:3001/api/v1` và đặt Backend `CORS_ORIGIN=http://localhost:3300`. Auth/Workspace, Task và các luồng tích hợp dùng proxy Next.js server-side. `frontend/src/lib/api/client.ts` là client minh họa cũ, không dùng cho Task/Review hiện hành theo README FE. Không dùng `NEXT_PUBLIC_TASK_API_ENABLED` làm điều kiện nghiệm thu hoặc bật mock để thay dữ liệu thực. Smoke phải truy vết Web → proxy → API → PostgreSQL; kiểm route/call site và status thật. Giữ token trong cookie HttpOnly và ngoài các biến `NEXT_PUBLIC_*`.
```powershell
npm.cmd run build
npm.cmd run start -- -H 127.0.0.1 -p 3300
```

Chạy phát triển bằng `npm run dev -- -H 127.0.0.1 -p 3300`. Dùng lệnh `start` ở trên cho production local sau build.
### Kiểm chứng Web → proxy → API → PostgreSQL

1. Trên RC đã chốt, ghi exact SHA, contract, cổng và các màn hình trong phạm vi. Khởi động Web, API và PostgreSQL demo riêng với fixture FINAL-05. Xác minh DB đích và chạy SQL chỉ đọc để lấy mốc đối chiếu.
2. Trên Web `http://localhost:3300`, đăng nhập, chọn Marketing Demo, mở luồng Task thật. Trong Network ghi path/status của request cùng origin, ví dụ `POST /api/auth/login` và `GET /api/tasks` khi UI đã xác nhận dùng route này. Đối chiếu log server Next.js và Backend cho cùng request tới `/api/v1/auth/login` hoặc `/api/v1/tasks` bằng timestamp hoặc correlation ID nếu có. Che cookie, JWT và mật khẩu.
3. Đối chiếu Task ID, Team, milestone và quyền hiển thị giữa UI, API và PostgreSQL của cùng môi trường. Kiểm tra Manager và Member/An theo Team, cùng ca outsider bị từ chối. Ghi kết quả theo từng màn hình. Nếu màn hình trả fixture, thiếu dấu vết Backend hoặc sai contract, giữ ca đó Pending hoặc ghi Fail theo kết quả.
4. Ban #10793/#10796: Chromium → API → PostgreSQL 6/6 PASS trên tree RC với HTTP Gemini mô phỏng; PM #10797 xác nhận tree sau merge khớp. Kế thừa đúng phạm vi này, không ghi nhận full browser smoke toàn suite hoặc môi trường demo cuối đã đạt. Ban xác nhận handoff RC, Hiệp kiểm các luồng demo chưa có evidence trên môi trường thực. Dữ liệu minh họa, script dùng backend giả lập và Backend health/login riêng không phải evidence của chuỗi này.


### 4.1 Kết quả kiểm chứng demo cục bộ trên exact RC

| Hạng mục | Kết quả |
|---|---|
| Web | [http://localhost:3300](http://localhost:3300), build production, listener `127.0.0.1:3300` (PID 16516 lúc đo). `/login`, trang chi tiết Student, `/manager` và `/risk` trả HTTP 200 |
| API | [Health](http://127.0.0.1:3001/api/v1/health) HTTP 200, contract `0.3.7-draft`, listener `127.0.0.1:3001` (PID 6048 lúc đo). Launcher cục bộ ngoài repo giới hạn bind của Nest vào loopback; dùng lại launcher khi khởi động phiên này. |
| PostgreSQL | 17.12, `127.0.0.1:55455` → container `cwrm-wp046-final-closure-db-1`, Compose project `cwrm-wp046-final-closure`, volume `cwrm-wp046-final-closure_cwrm_postgres_data`, DB `cwrm_wp046_demo`, role `cwrm`. Ledger 13/13 và SHA-256 từng migration khớp. |
| Firewall | Profile Public bật, `BlockInbound,AllowOutbound`; ActiveStore có rule cho phép Node inbound. Cả ba listener thực tế chỉ ở loopback. Kiểm tra từ thiết bị LAN độc lập chưa thực hiện. |
| Phiên đăng nhập | 5/5 tài khoản seed qua Web proxy trả HTTP 200. JWT `exp - iat = 3600` giây; cookie `Max-Age=3600`, `HttpOnly`, `Secure`. |
| Runtime | Node 26.13.1 / npm 11.20.0 trên máy demo cục bộ. Evidence bàn giao độc lập dùng Node 24.22.2. |

URL chỉ phục vụ trên máy đang chạy demo. Đường dẫn launcher của phiên này là `%TEMP%/cwrm-wp046-final-closure-3377f43/bind-demo-loopback.cjs`. Từ thư mục backend, chạy `node --require "$env:TEMP/cwrm-wp046-final-closure-3377f43/bind-demo-loopback.cjs" dist/main.js` khi cần khởi động lại phiên này, rồi xác minh lại listener. Log tiến trình ở cùng thư mục tạm. Giữ thông tin đăng nhập trong cấu hình local.

### 4.2 Tái lập launcher bind loopback

Từ thư mục `backend`, build trên exact RC theo mục 3 và dùng cấu hình demo riêng với `PORT=3001`. Nếu API đang chạy và listener đúng, giữ phiên hiện tại. Khi cần khởi động phiên mới, dùng `bind-demo-loopback.cjs` trong ZIP hoặc tạo lại bằng PowerShell sau.

```powershell
$launcherDir = Join-Path $env:TEMP 'cwrm-wp046-final-closure-3377f43'
New-Item -ItemType Directory -Path $launcherDir -Force | Out-Null
$launcher = Join-Path $launcherDir 'bind-demo-loopback.cjs'
@'
const { Server } = require('node:net');
const listen = Server.prototype.listen;
Server.prototype.listen = function (...args) {
  if (args[0] === 3001) args.splice(1, 0, '127.0.0.1');
  if (args[0] && typeof args[0] === 'object' && Number(args[0].port) === 3001) {
    args[0] = { ...args[0], host: '127.0.0.1' };
  }
  return listen.apply(this, args);
};
'@ | Set-Content -LiteralPath $launcher -Encoding ascii
node --check $launcher
if ($LASTEXITCODE) { throw 'Launcher syntax check failed' }
if (Get-NetTCPConnection -State Listen -LocalPort 3001 -ErrorAction SilentlyContinue) { throw 'Port 3001 already in use' }
node --require "$launcher" dist/main.js
```

Kiểm tra listener và health từ terminal khác. Dừng đúng tiến trình demo nếu listener nằm ngoài `127.0.0.1`.

```powershell
$apiListener = @(Get-NetTCPConnection -State Listen -LocalPort 3001 -ErrorAction Stop)
if ($apiListener.Count -ne 1 -or $apiListener[0].LocalAddress -ne '127.0.0.1') { throw 'Unexpected API listen address' }
$apiListener | Select-Object LocalAddress, LocalPort, OwningProcess
curl.exe --fail --silent --show-error http://127.0.0.1:3001/api/v1/health
```

Launcher chỉ được nạp vào tiến trình Node của API. Nó đặt host loopback khi `net.Server.listen` nhận cổng 3001 ở dạng đối số vị trí hoặc object options, rồi chuyển lời gọi về `listen` gốc. Kiểm tra launcher đã xác nhận hai dạng gọi cổng 3001, cổng khác giữ nguyên, và receiver, callback, giá trị trả về được bảo toàn. `node --check` đạt. `app.listen(config.port)` và logic nghiệp vụ dùng mã RC gốc; đối chiếu delta Git và evidence runtime ở mục 4.1, 5.2.

Kiểm tra từ thiết bị LAN độc lập còn Pending. Giữ demo loopback. UAT với người tham gia thật, reset fixture UAT, NQ05 theo giờ thực và G5 vẫn theo gate ở mục 8.

## 5. Nạp và cập nhật dữ liệu

Dùng `verify-seed.sql` cho DB demo thuần chứa fixture FINAL-05. Script kiểm tra số lượng tuyệt đối trong tập bản ghi và phạm vi mà từng assertion truy vấn. FAIL trên DB có thêm account, Team hoặc dữ liệu có thể đúng thiết kế khi phần bổ sung ảnh hưởng các assertion.

Seed chuyển Ads sang Team Ads và giữ Task ID. Rerun trên DB cũ có Assignment, RACI hoặc Open Work của Marketing có thể làm quan hệ lệch Team. Dùng DB demo mới hoặc restore baseline phù hợp. Dành lệnh seed cho DB demo chưa phát sinh nghiệp vụ và tránh DB nghiệp vụ hoặc UAT.

Seed WP-046 đã merge #41, FINAL-05 gồm 5 tài khoản, 2 Team và 3 Task. Manager active ở Marketing và Ads, là A của cả 3 Task. An active ở Ads, outsider ở ngoài workspace. Campaign Launch chỉ gồm Content và Poster thuộc Marketing. Ads thuộc Team Ads, milestone rỗng, nhận cạnh Finish-to-Start từ Poster. Xem [dữ liệu demo](../../backend/README.md#tài-khoản-demo). Fixture Risk/AI có evidence thực ở #10792: task tổng hợp HIGH, snapshot current, tiến độ 0% → 60%, hai lượt Gemini thật trong cùng private thread (12 → 11,73 giờ), non-R HTTP 403, citation đúng snapshot. Không coi fixture này đã tồn tại trong mọi DB seed. Student là kịch bản phụ trong Charter §9 và Master WP-046; WBS Final output Marketing/Ads. Chuẩn bị bằng workflow thật trong workspace phụ/DB clone, không sửa seed hoặc ID FINAL-05 trên RC. Fixture Student dùng dữ liệu giả, đã đối chiếu runtime ở mục 5.2. Reset fixture cho UAT cuối còn Pending.

### 5.1 Tái lập fixture bổ sung

| Fixture | Bước chuẩn bị trên DB demo riêng | Kiểm chứng / trạng thái |
|---|---|---|
| Marketing/Ads FINAL-05 | Fresh DB → 13 migration → seed 2 lượt → verifier trước nghiệp vụ; backup baseline | 5 account/2 Team/3 Task/1 milestone/1 dependency; #10738/#10761/#10788 PASS trong phạm vi đã chạy |
| Student (kịch bản phụ Charter) | Từ baseline clone, Manager tạo workspace riêng cho nhóm sinh viên, Team và task tổng hợp; mời/accept Member, gán A và Direct R, Member accept, Start/progress bằng Web/API thật. Dùng tên/ID sinh ra thực tế, không tái dùng ID Marketing. | Ghi workspace/task/assignment ID, ACL Manager/Member, kết quả API/DB, snapshot backup nếu cần. Lượt demo cục bộ đã đạt; xem mục 5.2. |
| Risk/AI | Từ baseline clone, tạo task tổng hợp deadline khoảng 12h, progress 0%, A và R Accepted; đợi snapshot thật current, ghi version/ID/evidence; gửi câu hỏi qua thread riêng, Start và cập nhật progress 60% bằng workflow thật; đợi snapshot current mới, hỏi tiếp; kiểm non-R 403, citation và lịch sử. Không ép risk bằng SQL/mock, không đòi giờ còn lại giống tuyệt đối. | #10792 live 2/2 trên tree RC đã kiểm chứng; #10793 smoke giả lập 6/6. Không rerun live chỉ để lặp evidence; nếu fixture/môi trường khác, xác minh trạng thái thực tế trước demo. |
| UAT F01–F14 | Theo [manifest Ban](https://drive.google.com/file/d/1uTY7SWTVz6VTAgsR7dTzq0jolTRvB-e3/view) và [suite v1.0](https://docs.google.com/spreadsheets/d/1nMNFypja2exlXXziSV37Pmi_u-pTjCT6/edit). P01/P02/P03 ánh xạ vai trò Manager/Content/Designer; An/Outsider hỗ trợ. Alias trong manifest là đề xuất, không đồng nhất với email seed. Ban xác nhận mapping/fixture branch bằng dữ liệu thật; F08/09/11/13 nhận điều kiện đặc thù từ WP-041. | #10769: 0/24, 24 NOT RUN, người tham gia/lịch Pending. Không coi người dùng giả là UAT thực. |

Không dùng verifier số lượng tuyệt đối trên DB đã thêm workspace/fixture; kiểm baseline trước khi tạo nhánh. Ghi actual riêng theo owner, không dùng kế hoạch fixture làm evidence chạy.

Trên DB demo fresh sau migration, chạy `npm.cmd run db:seed` hai lần trước khi thao tác nghiệp vụ; đối chiếu ID, số lượng và quan hệ trong phạm vi demo, không đòi deadline giống tuyệt đối nếu seed tính theo thời gian chạy. Không gọi seed hiện tại như reset hoàn chỉnh: code có thể reset Task/version/deadline nhưng giữ assignment/blocker/dependency/audit/capacity đã thay đổi. Không rerun seed trên UAT đang thực hiện. Dùng một DB demo mới hoặc restore baseline snapshot, giữ chứng cứ cũ.

Khi update release: lưu SHA/contract trước và sau; backup trước migration; ngừng tác vụ ghi; áp dụng migration được owner review bằng `db:deploy`; chạy seed chỉ khi target là demo mới/đã được cho phép; kiểm tra quan hệ FINAL-05; ghi kết quả. Không sửa checksum migration cũ. WP-045 chịu trách nhiệm validation migration/upgrade kỹ thuật; WP-046 dùng evidence đó để hướng dẫn.

### 5.2 Evidence fixture Student và đối chiếu Marketing/Ads, Risk, AI

- **Student.** Tạo workspace và task qua proxy Next.js. Manager mời Member giả, Member nhận lời, Manager tạo Team và thêm thành viên, đứng A, giao Direct R, Member nhận, Manager Start, Member cập nhật tiến độ 60% qua Nest API. Tạo mới trả 201, nhận lời mời/assignment và Start trả 200, ghi tiến độ trả 201.
- **Đối chiếu.** Manager và Member đọc cùng task qua Web proxy HTTP 200. Outsider nhận HTTP 404 ở Web và API. SQL chỉ đọc khớp workspace, Team, A, Direct R `ACCEPTED`, Member `ACTIVE`, trạng thái `IN_PROGRESS` và tiến độ 60%.
- **ID thực tế.** Workspace *Student Demo WP-046* `b35324d1-e1b8-4eb4-adde-f6698b09c402`, Team *Student Project* `2d2e0230-2e2c-43c7-a43b-35aecda73527`, task `8c73c780-d2aa-4c83-a55b-5036cf14dbde`, assignment `7a59585d-11c5-4e3a-8905-f614cba4642b`. [Mở task trên Web demo](http://localhost:3300/tasks/8c73c780-d2aa-4c83-a55b-5036cf14dbde) sau khi đăng nhập và chọn workspace Student.
- **Marketing/Ads FINAL-05.** Verifier SQL đạt trên baseline trước Student. Web proxy trả 3 task cho Manager và chỉ task Ads cho An, với Team và milestone khớp verifier. Outsider tra workspace nhận 404. Evidence repeat seed và restore lịch sử ở mục 8.
- **Risk/AI.** API current của task Student trả 200, snapshot `5478b972-4f05-4f51-aa0d-c06c1039c06e`, mức LOW, rule version `2.0.0`. GET private thread của R và Manager trả 200 với danh sách tin nhắn rỗng. Fixture HIGH, Gemini live 2/2, tiến độ 0% → 60%, citation và non-R 403 giữ theo phạm vi đã nghiệm thu ở [#10792](https://ddinhbao05.atlassian.net/browse/CWRM-46?focusedCommentId=10792), [#10793](https://ddinhbao05.atlassian.net/browse/CWRM-46?focusedCommentId=10793) và [#10802](https://ddinhbao05.atlassian.net/browse/CWRM-47?focusedCommentId=10802). Phiên demo cục bộ chưa cấu hình Gemini key và chỉ kiểm tra đường đọc AI.

## 6. Incident response (đề xuất thao tác, chưa phải kết quả)
| Tín hiệu | Hành động tại chỗ | Chuyển xử lý |
|---|---|---|
| Health 503/DB mất kết nối | Ngừng thao tác ghi, kiểm tra đúng Compose project và DB health, log đã che bí mật; không reset DB. Khôi kiểm tra kết nối/migration. | Khôi; nếu ảnh hưởng release báo Bảo/Ban |
| FE lỗi, sai origin/contract, UI mock | Kiểm tra base URL, cờ build, version; ngừng demo luồng lỗi; không thay mock để báo đạt. | Hiệp + Khôi |
| Gemini timeout/quota/provider lỗi | Giữ Task/Risk nguyên vẹn, lỗi/fallback đúng contract, retry theo cơ chế được duyệt; kiểm server key/config, không log prompt/key. | Ban + Bảo |
| ACL/secret leak, dữ liệu sai, migration thất bại | Dừng phát hành, giới hạn truy cập, giữ evidence đã che secret, báo PM; không sửa dữ liệu tùy tiện. | Khôi/Ban/Bảo; đánh giá Sev theo CWRM-66 |
| RC không khởi động hoặc lỗi chặn | Quyết định rollback dựa trên triage và bản LKG đã kiểm chứng; bảo toàn dữ liệu. | Bảo quyết định; Khôi/Hiệp thực thi; Ban kiểm chứng |

Ghi incident ID, giờ UTC/local, SHA, symptom, impact, owner, quyết định, hành động, evidence, trạng thái phục hồi. Không tự tuyên bố Sev1/2 hoặc Go khi chưa triage; không để AI tự can thiệp nghiệp vụ.

## 7. Rollback — kết quả độc lập và playbook

**CWRM-67 / WP-051 Done. Rollback độc lập chính thức PASS trong 24,38 giây** từ RC `3377f43e0d1aff35351da5c0ff3531d7753ca2ed` về LKG `450bb1fa3cdb90a5870b30023e1a9f582d490857`. T0–T1 là **09:26:48,629–09:27:13,011 ngày 12/12/2026 (UTC+7)**, từ lúc kích hoạt dừng RC đến khi smoke LKG đạt, sau khi chuẩn bị build và backup. Ban dùng Node 24.22.2, Chromium và PostgreSQL 17 cô lập, restore vào DB mới từ backup LKG đã duyệt. Kết quả **24/24 verifier, 13/13 migration và checksum, Prisma schema cập nhật, 5/5 login, Dashboard và Risk HTTP 200 qua Web → API → DB**, task seed đúng. Phạm vi phục hồi là demo cốt lõi. [Kết quả độc lập #10799](https://ddinhbao05.atlassian.net/browse/CWRM-67?focusedCommentId=10799) · [Bàn giao WP-046 #10803](https://ddinhbao05.atlassian.net/browse/CWRM-70?focusedCommentId=10803) · [Báo cáo #10804](https://ddinhbao05.atlassian.net/browse/CWRM-67?focusedCommentId=10804).

Báo cáo `CWRM-67_Rollback_RC-3377f43_LKG-450bb1f.json`, attachment 10063, có SHA-256 được Ban công bố là `0262acb28040a4be72920b4955bae414320f2c7a0c21c84bd88a7bb8f310ac35`. Jira xác nhận tên và ID; yêu cầu tải file để tính lại checksum trả HTTP 403 trong phiên kiểm tra này. [Attachment 10063](https://ddinhbao05.atlassian.net/rest/api/3/attachment/content/10063).
Mục tiêu rubric §4.3: rollback dưới 8–10 phút (WBS ~8–10 phút). CWRM-67 #10524 đã diễn tập restore candidate sơ bộ với 24 dòng, 9 bản ghi migration, health HTTP 200 và 3,92 giây. Chuẩn bị trước release: build/lockfile của LKG, exact SHA/contract, cấu hình tương thích, bản backup DB đã kiểm tra đọc được, dung lượng, project/cổng, tài khoản demo và marker để so sánh. LKG đã chốt `450bb1fa3cdb90a5870b30023e1a9f582d490857`; RC `3377f43e0d1aff35351da5c0ff3531d7753ca2ed`. Ban #10789 chuẩn bị backup PostgreSQL 17 custom của LKG: 119.601 byte, SHA-256 `f347d1fc79da8b1911a29cfdc88572f8844469ec29a89dd76e17a76dc845486e`, TOC đọc được, marker 24 dòng và ledger 13 dòng; backup nội bộ ngoài repo, đích restore mới chưa tồn tại theo #10794. Kiểm lại checksum trước mỗi lần phục hồi. Khôi #10791 diễn tập 12,1 giây restore DB mới và 3 giây đổi app trên backup riêng; lưu như rehearsal lịch sử. LKG phục hồi demo cốt lõi, thread riêng/ACL/history/delete/fallback; không cam kết follow-up AI, định dạng giờ và citation cũ. Lỗi riêng chat không mặc định rollback cả hệ thống. Không coi việc restart DB H54 là rollback.

### 7.1 Chuẩn bị backup nhất quán trước thay đổi
Trên môi trường demo riêng, dừng FE/BE và writer/scheduler của chính môi trường đó trước backup. Kiểm tra container, project, database và role; các ví dụ sau dùng `cwrm-wp046`, user `cwrm`, DB `cwrm_wp046_demo`; thay bằng giá trị đã xác minh. Đảm bảo thư mục backup mới bên ngoài repo, quyền truy cập hạn chế. Dùng file bên trong container để tránh PowerShell làm hỏng binary qua redirection.
```powershell
# backend directory; only if compose project and DB match the verified demo
$project = 'cwrm-wp046'
$cid = docker compose -p $project ps -q db
if (!$cid) { throw 'No verified database container' }
# Check target and role before dumping. Output contains no passwords.
docker compose -p $project exec -T db psql -U cwrm -d cwrm_wp046_demo -c 'SELECT current_database(), current_user;'
# Stop on failure after every external command.
docker compose -p $project exec -T db pg_dump -U cwrm -d cwrm_wp046_demo -Fc -f /tmp/wp046-before.dump
# Set $backupDir to an existing private directory outside the repo.
docker cp "${cid}:/tmp/wp046-before.dump" "$backupDir/wp046-before.dump"
Get-FileHash "$backupDir/wp046-before.dump" -Algorithm SHA256
docker compose -p $project exec -T db pg_restore --list /tmp/wp046-before.dump
```
Chỉ lưu hash, danh mục và log đã ẩn thông tin nhạy cảm vào evidence chung; không upload dump có secret/dữ liệu nhạy cảm. Ghi metadata SHA, database, thời điểm và marker pre-change. Backup thất bại => không thử rollback/freeze. Nếu dữ liệu thật hoặc có ghi sau backup, cần PM/owner quyết định khôi phục dữ liệu và chấp nhận mất thay đổi; không restore đè.

### 7.2 Thực thi rollback an toàn
1. Trước bài đo, chuẩn bị bản LKG đã build, backup trước thay đổi và môi trường cô lập. Ghi rõ prep không tính vào thời gian rollback, nhưng ghi riêng thời gian clean setup. Chọn sự cố/trigger có kiểm soát, không đánh hỏng môi trường chung. Bắt đầu đồng hồ khi quyết định/trigger rollback được ghi nhận; không trì hoãn bắt đầu đến sau thao tác phục hồi.
2. Ngừng traffic/BE/FE và writer của candidate lỗi. Lưu evidence, tránh tiếp tục ghi dữ liệu. Nếu app-only rollback, chỉ dùng DB hiện tại khi Khôi xác nhận schema/contract tương thích; nếu không, dùng đường restore dưới đây.
3. Restore backup vào **database mới, trống** trong project test riêng (không `--clean`/`--create` trên DB hiện tại); không drop DB lỗi. Ví dụ trong project rollback đã xác minh với PostgreSQL 17 và role `cwrm` có quyền tạo DB. Dùng tên `cwrm_wp046_restore_v02` để khớp guard của `verify-seed.sql`. Nếu tên đã tồn tại, dừng và chuẩn bị một môi trường rollback cô lập mới với cùng tên DB và role.
```powershell
# Restore environment must be isolated and use the reviewed backup file.
$project = 'cwrm-wp046-rollback'
$cid = docker compose -p $project ps -q db
if (!$cid) { throw 'No verified rollback database container' }
# Verify the rollback container labels, volume and role. Stop if the database already exists.
docker compose -p $project exec -T db createdb -U cwrm cwrm_wp046_restore_v02
# STOP on any failed command, including createdb.
docker cp "$backupDir/wp046-before.dump" "${cid}:/tmp/wp046-restore.dump"
docker compose -p $project exec -T db pg_restore -U cwrm -d cwrm_wp046_restore_v02 --exit-on-error --no-owner --no-privileges /tmp/wp046-restore.dump
# Before starting LKG, verify the restored baseline when it contains the WP-046 demo fixture.
Get-Content -LiteralPath ../docs/delivery/verify-seed.sql -Raw |
    docker compose -p $project exec -T db psql -X -U cwrm -d cwrm_wp046_restore_v02 -v ON_ERROR_STOP=1 -At
```
4. Trỏ **cấu hình local của LKG** vào DB restore và port rollback thực tế; xác minh history phù hợp LKG bằng `prisma migrate status` (không chạy migration RC mới lên bản restore), khởi động BE/FE từ artifact LKG đã chuẩn bị. Kiểm tra health 200, login, Workspace/Task/marker và quan hệ dependency; xác minh version và không leak secret. Nếu LKG có AI/Risk trong scope bài đo thì kiểm tra binding/luồng trọng yếu theo phiên bản; không bỏ tiêu chí để dừng đồng hồ sớm.
5. Dừng đồng hồ chỉ khi các ca smoke đã định trước đạt, DB/marker đúng và phiên bản LKG thực sự phục hồi. Ghi T0, T1, elapsed giây, từng bước, kết quả, lỗi, giới hạn. Đối chiếu target 8–10 phút; nếu không đạt hoặc không có LKG/backup thật thì báo FAIL/Pending/Not Run. Không tự sửa giờ hoặc tính chỉ thời gian restore SQL.
6. Giữ candidate lỗi, DB backup/restore và evidence cho Khôi phân tích; cleanup theo phê duyệt, không xóa volume chung. Ban xác nhận độc lập tại CWRM-67; PM dùng kết quả cho CWRM-66/71, không tự xác nhận G5. #10797 đã mở khóa đầu vào RC/LKG; yêu cầu WP-046 handoff Ready theo dependency, không đợi CWRM-70 Done mới bắt đầu đo.

## 8. Gate bàn giao cuối — checkpoint 12/12/2026
| Gate | Trạng thái | Evidence / bước còn lại |
|---|---|---|
| WP-005 | Done | Master WP-005/CWRM-12 |
| Seed FINAL-05, verifier và RV11 | Đã nghiệm thu/merge #41 | PM #10771, Khôi #10773; 13 migration, repeat seed, verifier đạt; seed/verifier không đổi trên RC |
| C70-RV12 / tài liệu | Đã áp dụng RV12 trên worktree Final Closure từ exact RC | Không đổi source tree runtime hay tái chọn RC chỉ vì tài liệu; giữ SHA RC đã QA |
| CWRM-46 / RC | Done | 452/452 file và Git mode khớp head PR #43; tree khớp QA/Gemini live theo [#10798](https://ddinhbao05.atlassian.net/browse/CWRM-46?focusedCommentId=10798) |
| WP-040B / CWRM-47 | Done | Ban nghiệm thu kỹ thuật tại [#10802](https://ddinhbao05.atlassian.net/browse/CWRM-47?focusedCommentId=10802); kế thừa live 2/2, 53/53 unit và 6/6 smoke mô phỏng |
| WP-045 / CWRM-54 | Done · PM chấp thuận Ready và nghiệm thu kỹ thuật | [PM #10810](https://ddinhbao05.atlassian.net/browse/CWRM-54?focusedCommentId=10810) chấp thuận [evidence #10809](https://ddinhbao05.atlassian.net/browse/CWRM-54?focusedCommentId=10809) trên exact RC. WP-040B, WP-037 và WP-036 Done; 405/405 test, lint/typecheck/build, 13 migration, repeat seed, security smoke và rollback 24,38 giây. Bảo lưu rủi ro PM-08/C54-D11. |
| Web–API–DB, Risk/AI | PASS giới hạn evidence trên tree RC | #10793 6/6 provider giả lập; #10792 live 2/2; không tự nâng thành UAT/QA toàn suite |
| Isolation máy demo và fixture Student | Đã xác minh trên máy demo cục bộ | 3 listener loopback, JWT 3600 giây, project/DB riêng, Student Web–API–DB đạt; mục 4.1 và 5.2. Kiểm tra từ LAN độc lập và reset fixture UAT cuối còn chờ. |
| RC/LKG, backup | Đã xác nhận | #10797/#10798; backup xác minh khi đo theo #10799 |
| WP-051 / CWRM-67 | Done · rollback PASS 24,38 giây | #10799/#10803/#10804, attachment 10063; 24/24 verifier, 13/13 migration, 5/5 login, Dashboard/Risk HTTP 200; xem mục 7 |
| NQ07 / CWRM-64 | PASS 30/30 | [#10807](https://ddinhbao05.atlassian.net/browse/CWRM-64?focusedCommentId=10807): 100 task, 10 account, 5 Manager đồng thời, ngưỡng 3.000 ms. Dashboard 15/15, max 1.932 ms; Tasks 15/15, max 658 ms. SHA-256 log do Ban công bố: `7f9d40916149135c3cc138155fd4eb394cc0ee3b06ca20cdec874f05e8e8e011` |
| NQ05 thực tế / CWRM-64 | Pending | Chu kỳ 60 phút theo giờ thực còn chờ; [#10806](https://ddinhbao05.atlassian.net/browse/CWRM-64?focusedCommentId=10806) ghi nhận test clock 0/60/120 |
| Actual WP-046 / DoD | 1h lũy kế, cuối Pending | Owner xác nhận tổng actual, worklog và Master; đóng CWRM-70 sau đủ AC/DoD, không tự miễn dependency |
| UAT, release/demo/G5 | Pending/HOLD | CWRM-65 #10769: 24 NOT RUN; CWRM-66 [#10805](https://ddinhbao05.atlassian.net/browse/CWRM-66?focusedCommentId=10805) HOLD. Gate sản phẩm riêng, không biến RC thành Go |

### Evidence WP-046

- Kế thừa Post-v0.2, PM-12 [#10651](https://ddinhbao05.atlassian.net/browse/CWRM-54?focusedCommentId=10651), [PR #41](https://github.com/n23dccn155-gif/CWRM-platform/pull/41) và RV07–RV12. Bản Post-v0.2 và ZIP Candidate v0.2 lưu nguyên trạng. Worktree `CWRM-70-final-closure` dùng đúng RC; delta cuối gồm Runbook, hai README và chú thích `backend/.env.example`.
- SHA-256 hai đầu vào: `CWRM-70_RV12.patch` = `17d9aa68881378783ddc64af8ceb3b1ff3f2df19160deaf642288991072fefe0`; `CWRM-70-runbook.md` = `fe10c2299a3542d36c7456d07f40ed9e2dde1c391c9d4760d7c8e266492992ee`.

- #10738: ZIP gốc, 35/35 manifest; backend 390/390, FE 154/154 trên Node 24.22.2, fresh 13, upgrade 11→13, repeat seed và restore 24 dòng/13 ledger; HTTP proxy thật, không phải full browser UI.
- #10759: ghép thử BE 391/391, FE 157/157; #10761/#10773: #41 seed và verifier đạt, merge sau RV11.
- #10788: backend main `e3a8067`, build, seed hai lần, health 200, 5 login, 3 risk current; audit omit-dev 0 Critical/3 High; Gemini thiếu key 502.
- #10792/#10793/#10797: tree RC, backend 405/405, live 2/2, độc lập 53/53 unit và 6/6 smoke mô phỏng; nguyên nhân gốc lỗi provider cũ chưa xác định.
- #10789/#10791/#10794: LKG và backup, bằng chứng chuẩn bị và rehearsal lịch sử; kết quả chính thức ở mục 7.
- [SQL chỉ đọc](verify-seed.sql): chạy `psql -X -v ON_ERROR_STOP=1 -At` đúng DB/role; không sửa guard; phân biệt stdout marker và stderr.

Không cộng số test khác baseline, không tuyên bố PASS của môi trường chưa chạy. Ghi nhận evidence owner, SHA/tree, ngày, phạm vi; tài liệu cập nhật không thay release runtime đã chốt.

## 9. Nguồn
- Jira CWRM-70 https://ddinhbao05.atlassian.net/browse/CWRM-70 ; CWRM-67 https://ddinhbao05.atlassian.net/browse/CWRM-67 ; H54 #10519 https://ddinhbao05.atlassian.net/browse/CWRM-54?focusedCommentId=10519
- Scope v0.2 Final https://docs.google.com/document/d/1jNRO13_ebPibO8oGjvkMnf_v_ZJhuKjt/edit ; Charter PB22/E2E https://docs.google.com/document/d/1cXUsW_7VobnV-kSnF_aDECa5QOETxeJW1PhAK0Xf9eM/edit ; WBS Final https://docs.google.com/spreadsheets/d/1d2PvgVH_36YPKOWeqCbr7tf7QwY4zokp/edit ; Recovery Plan https://docs.google.com/document/d/1AudN_pPcY3Jai3tJr2D_-tziHt07CrcvCWc8-kxO_ic/edit
- Repository https://github.com/n23dccn155-gif/CWRM-platform ; #29 backend/package.json, README, .env.example, docker-compose.yml, prisma/seed.ts, schema.prisma; #30 frontend/package.json, .env.example, src/lib/api/client.ts; #21 AI binding. Rubric Huong_Dan_Tieu_Luan_QLDAPM.pdf §4.3. Quyết định #10771/#10773, #10797/#10798, nguồn evidence và trạng thái trong mục 8 là mốc hiện hành; các PR cũ chỉ là nguồn lịch sử.
