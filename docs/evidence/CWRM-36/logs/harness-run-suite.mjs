import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const CFG = {
  base: process.env.FE_BASE,
  api: process.env.API_BASE,
  email: process.env.QA_EMAIL || "manager@example.com",
  password: process.env.QA_PASSWORD,
  dbContainer: process.env.DB_CONTAINER,
  dbUser: process.env.DB_USER,
  dbName: process.env.DB_NAME,
  evidence: process.env.EVIDENCE,
  chrome: process.env.CHROME || "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
};
const SHOTS = path.join(CFG.evidence, "screenshots");
const LOGS = path.join(CFG.evidence, "logs");
const TEAM = "55555555-5555-4555-8555-555555555555";
const MANAGER = "11111111-1111-4111-8111-111111111111";
const ROLE_CONTENT = "66666666-6666-4666-8666-666666666661";
const SKILL_COPY = "77777777-7777-4777-8777-777777777771";
const BACKEND_SHA = "571dcbd80b9a23294b8db69e30a4cfb48638a2ea";
const FRONTEND_REF = "c49f7938ac5153fca394f744010198767ffec053 (committed, PR #14)";

const results = [];
const notes = [];
function rec(id, layer, scenario, expected, actual, status, extra = {}) {
  results.push({ id, layer, scenario, expected, actual, status, backendSha: BACKEND_SHA, frontendRef: FRONTEND_REF, ...extra });
  console.log(`[${status}] ${id} (${layer}) :: ${scenario} :: actual=${String(actual).slice(0, 200)}`);
}
function md5(s) { return crypto.createHash("md5").update(Buffer.from(s, "utf8")).digest("hex"); }
function psql(sql) {
  const out = execFileSync("docker", ["exec", CFG.dbContainer, "psql", "-U", CFG.dbUser, "-d", CFG.dbName, "-t", "-A", "-F", "\t", "-v", "ON_ERROR_STOP=1", "-c", sql], { encoding: "utf8" });
  return out.replace(/\r?\n$/, "");
}
function dbVersion(id) { return Number(psql(`select version from tasks where id='${id}'::uuid`)); }
function dbDesc(id) {
  const [isnull, len, oct, hash, normHash, normLen, lead, lead3, trail] = psql(`select (description is null), coalesce(char_length(description),0), coalesce(octet_length(description),0), coalesce(md5(description),'NULL'), coalesce(md5(replace(description, chr(13), '')),'NULL'), coalesce(char_length(replace(description, chr(13), '')),0), coalesce(left(replace(description, chr(13), ''),2),''), coalesce(left(replace(description, chr(13), ''),3),''), coalesce(right(replace(description, chr(13), ''),2),'') from tasks where id='${id}'::uuid`).split("\t");
  return { isNull: isnull === "t", len: Number(len), oct: Number(oct), hash, normHash, normLen: Number(normLen), lead, lead3, trail };
}
function auditCount(id) { return Number(psql(`select count(*) from audit_logs where object_type='TASK' and object_id='${id}'::uuid`)); }
function auditLatest(id) {
  const [len, hash] = psql(`select coalesce(char_length(reason),-1), coalesce(md5(reason),'NULL') from audit_logs where object_type='TASK' and object_id='${id}'::uuid order by created_at desc, id desc limit 1`).split("\t");
  return { len: Number(len), hash };
}
function dbDeadline(id) { return psql(`select to_char(deadline_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from tasks where id='${id}'::uuid`); }
function dbField(id, col) { return psql(`select ${col}::text from tasks where id='${id}'::uuid`); }

let token = null;
async function api(p, { method = "GET", body } = {}) {
  const res = await fetch(CFG.api + p, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch {}
  return { status: res.status, json, text };
}
async function apiTask(id) { const r = await api(`/tasks/${id}`); return r.json; }

function attachNet(pg) {
  pg._actions = 0;
  pg.on("request", (r) => { if (r.method() === "POST" && r.headers()["next-action"]) pg._actions++; });
}
async function shot(pg, name) { await pg.screenshot({ path: path.join(SHOTS, name + ".png"), fullPage: true }).catch(() => {}); }

async function loginUI(pg) {
  await pg.goto(`${CFG.base}/login`, { waitUntil: "networkidle" });
  await pg.fill("#email", CFG.email);
  await pg.fill("#password", CFG.password);
  await pg.click('button[type="submit"]');
  await pg.waitForURL("**/workspaces", { timeout: 20000 });
  await pg.waitForSelector("text=Marketing Demo", { timeout: 20000 });
  await pg.click("button:has-text('Marketing Demo')");
  await pg.waitForURL("**/workspace", { timeout: 20000 });
}

async function createViaUI(pg, opts) {
  await pg.goto(`${CFG.base}/tasks/new`, { waitUntil: "domcontentloaded" });
  await pg.waitForSelector('form.task-form input[name="title"]:visible');
  const teamVal = await pg.inputValue('select[name="teamId"]:visible');
  if (teamVal !== TEAM) { await pg.selectOption('select[name="teamId"]:visible', TEAM); await pg.waitForTimeout(150); }
  const accVal = await pg.inputValue('select[name="accountableUserId"]:visible');
  if (accVal !== MANAGER) { await pg.selectOption('select[name="accountableUserId"]:visible', MANAGER); }
  await pg.fill('input[name="title"]:visible', opts.title);
  await pg.locator('form.task-form input[type="datetime-local"]:visible').fill(opts.deadlineLocal);
  if (opts.deadlineType) await pg.selectOption('select[name="deadlineType"]:visible', opts.deadlineType);
  if (opts.priority) await pg.selectOption('select[name="priority"]:visible', opts.priority);
  if (opts.effort !== undefined) await pg.fill('input[name="effortEstimateHours"]:visible', String(opts.effort));
  if (opts.description !== undefined) await pg.fill('textarea[name="description"]:visible', opts.description);
  const hidden = await pg.inputValue('input[name="deadlineAt"]');
  const before = pg._actions;
  await pg.click('form.task-form button[type="submit"]:visible');
  await pg.waitForURL((u) => /\/tasks\/[0-9a-f-]{36}$/.test(u.pathname), { timeout: 60000 });
  const id = new URL(pg.url()).pathname.split("/").pop();
  return { id, hidden, actionDelta: pg._actions - before };
}

async function waitEditReady(pg) {
  await pg.waitForSelector('form.task-form textarea[name="description"]:visible', { timeout: 20000 });
  await pg.waitForFunction(() => [...document.querySelectorAll('form.task-form input')].filter((el) => el.type === "datetime-local" && el.getClientRects().length > 0).length === 1, null, { timeout: 20000 }).catch(() => {});
  await pg.waitForTimeout(150);
}
async function openEdit(pg, id) {
  await pg.goto(`${CFG.base}/tasks/${id}/edit`, { waitUntil: "domcontentloaded" });
  await waitEditReady(pg);
}
async function saveSuccess(pg) {
  await pg.click('form.task-form button[type="submit"]:visible');
  await pg.waitForURL((u) => /\/tasks\/[0-9a-f-]{36}$/.test(u.pathname), { timeout: 60000 });
}
async function saveBlocked(pg, expectText) {
  const before = pg._actions;
  await pg.click('form.task-form button[type="submit"]:visible');
  await pg.waitForTimeout(1000);
  const stillEdit = /\/edit$/.test(new URL(pg.url()).pathname);
  let textOk = true;
  if (expectText) textOk = await pg.getByText(expectText, { exact: false }).first().isVisible().catch(() => false);
  return { noRequest: pg._actions === before, stillEdit, textOk };
}
async function saveConflict(pg) {
  await pg.click('form.task-form button[type="submit"]:visible');
  const alert = pg.locator('form.task-form:visible [role="alert"]').first();
  await alert.waitFor({ state: "visible", timeout: 20000 });
  return (await alert.innerText()).trim();
}

const browser = await chromium.launch({ executablePath: CFG.chrome, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
attachNet(page);
const consoleErrors = [];
page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
page.on("pageerror", (e) => consoleErrors.push("pageerror:" + e.message));

try {
  await loginUI(page);
  const lr = await api("/auth/login", { method: "POST", body: { email: CFG.email, password: CFG.password } });
  token = lr.json?.accessToken;
  if (!token) throw new Error("No API token: " + lr.text);
  notes.push(`Backend login OK; tokenType=${lr.json.tokenType}; account=${lr.json.account?.email}`);

  // ================= D01 =================
  const D01_CONTENT = "  Dòng đầu tiên  \n    Dòng hai có thụt lề\t\n  Dòng cuối  ";
  const d01 = await createViaUI(page, { title: "QA36 D01 preserve", description: D01_CONTENT, deadlineLocal: "2027-03-01T18:00" });
  const d01db = dbDesc(d01.id), d01api = await apiTask(d01.id);
  const d01ok = !d01db.isNull && d01db.normHash === md5(D01_CONTENT) && d01db.normLen === Array.from(D01_CONTENT).length && d01db.lead === "  " && d01db.trail === "  ";
  rec("D01", "UI+DB", "Tạo task description có khoảng trắng đầu/cuối + nhiều dòng, mở chi tiết rồi Edit", "Lưu nguyên văn, không trim", `dbLen=${d01db.len} normLen=${d01db.normLen} contentEqCRLF-normalized=${d01db.normHash === md5(D01_CONTENT)} leadSignificant=${d01db.lead === "  "} trailSignificant=${d01db.trail === "  "}`, d01ok ? "PASS" : "FAIL", { taskId: d01.id, version: d01api.version, note: "stored newlines are CRLF via standard browser textarea->FormData normalization; leading/trailing spaces preserved, content not trimmed" });
  await shot(page, "D01-created-detail");
  await openEdit(page, d01.id);
  const d01edit = await page.inputValue('textarea[name="description"]:visible');
  rec("D01b", "UI", "Mở lại Edit, textarea giữ nguyên văn", "textarea == input", `eq=${d01edit === D01_CONTENT}`, d01edit === D01_CONTENT ? "PASS" : "FAIL", { taskId: d01.id });
  await shot(page, "D01-edit-preserved");

  // ================= D02 =================
  const WS_ONLY = "   \n\t  \n ";
  const d02 = await createViaUI(page, { title: "QA36 D02 whitespace-only", description: WS_ONLY, deadlineLocal: "2027-03-05T09:15" });
  const d02db = dbDesc(d02.id);
  const d02ok = !d02db.isNull && d02db.normHash === md5(WS_ONLY) && d02db.normLen === Array.from(WS_ONLY).length && d02db.lead3 === "   ";
  rec("D02", "UI+DB", "Create description chỉ khoảng trắng/tab/xuống dòng", "Không thành null, không bị trim", `isNull=${d02db.isNull} normLen=${d02db.normLen} contentEqCRLF-normalized=${d02db.normHash === md5(WS_ONLY)} lead3Spaces=${d02db.lead3 === "   "}`, d02ok ? "PASS" : "FAIL", { taskId: d02.id, note: "not null; whitespace-only preserved (CRLF newline normalization only)" });

  // ================= D03 =================
  const D03 = "a".repeat(10000);
  const d03 = await createViaUI(page, { title: "QA36 D03 10000 ascii", description: D03, deadlineLocal: "2027-03-06T10:00" });
  const d03db = dbDesc(d03.id);
  rec("D03", "UI+DB", "Description đúng 10.000 ký tự ASCII", "Lưu được, đủ 10.000", `len=${d03db.len} hashMatch=${d03db.hash === md5(D03)}`, d03db.len === 10000 && d03db.hash === md5(D03) ? "PASS" : "FAIL", { taskId: d03.id });

  // ================= D04 =================
  const EMOJI = "😀";
  const D04 = EMOJI.repeat(10000);
  await page.goto(`${CFG.base}/tasks/new`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('form.task-form input[name="title"]:visible');
  await page.fill('input[name="title"]:visible', "QA36 D04 10000 emoji");
  await page.locator('form.task-form input[type="datetime-local"]:visible').fill("2027-03-07T10:00");
  await page.fill('textarea[name="description"]:visible', D04);
  const d04cp = await page.$eval('textarea[name="description"]:visible', (el) => Array.from(el.value).length);
  const beforeD04 = page._actions;
  await page.click('form.task-form button[type="submit"]:visible');
  await page.waitForURL((u) => /\/tasks\/[0-9a-f-]{36}$/.test(u.pathname), { timeout: 90000 });
  const d04id = new URL(page.url()).pathname.split("/").pop();
  const d04db = dbDesc(d04id), d04api = await apiTask(d04id);
  const d04read = Array.from(d04api.description || "");
  const d04ok = d04cp === 10000 && d04db.len === 10000 && d04db.oct === 40000 && d04read.length === 10000 && d04read.every((c) => c === EMOJI) && page._actions > beforeD04;
  rec("D04", "UI+DB", "Dán đúng 10.000 emoji 😀, lưu, đọc lại", "Ô nhập đủ 10.000 code points; lưu; đọc lại 10.000", `textareaCP=${d04cp} dbCharLen=${d04db.len} dbOctet=${d04db.oct} apiCP=${d04read.length} allEmoji=${d04read.every((c) => c === EMOJI)}`, d04ok ? "PASS" : "FAIL", { taskId: d04id });
  await shot(page, "D04-10000-emoji-detail");

  // ================= D05 =================
  const d05 = await createViaUI(page, { title: "QA36 D05 over-limit", description: "mô tả gốc", deadlineLocal: "2027-03-08T10:00" });
  await openEdit(page, d05.id);
  const v05before = dbVersion(d05.id), a05before = auditCount(d05.id);
  const OVER = "😀".repeat(5000) + "a".repeat(5001);
  await page.fill('textarea[name="description"]:visible', OVER);
  const overCPlen = await page.$eval('textarea[name="description"]:visible', (el) => Array.from(el.value).length);
  const blk05 = await saveBlocked(page, "Mô tả không được vượt quá 10.000 ký tự");
  const v05after = dbVersion(d05.id), a05after = auditCount(d05.id);
  const inputKept = (await page.inputValue('textarea[name="description"]:visible')) === OVER;
  await shot(page, "D05-over-limit-blocked");
  const d05ok = overCPlen === 10001 && blk05.noRequest && blk05.stillEdit && blk05.textOk && inputKept && v05before === v05after && a05before === a05after;
  rec("D05", "UI", "Dán 10.001 code points (có emoji) rồi Lưu", "UI báo lỗi, giữ nguyên nhập, không gửi request ghi; version/audit không đổi", `cp=${overCPlen} noRequest=${blk05.noRequest} stillEdit=${blk05.stillEdit} errText=${blk05.textOk} inputKept=${inputKept} v ${v05before}->${v05after} audit ${a05before}->${a05after}`, d05ok ? "PASS" : "FAIL", { taskId: d05.id });
  const api05 = await api(`/tasks/${d05.id}`, { method: "PATCH", body: { expectedVersion: v05after, description: "b".repeat(10001) } });
  const v05api = dbVersion(d05.id), a05api = auditCount(d05.id);
  const d05apiok = api05.status === 400 && api05.json?.error?.code === "VALIDATION_ERROR" && !!api05.json?.error?.details?.fields?.description && v05api === v05after && a05api === a05after;
  rec("D05-API", "API+DB", "PATCH description 10.001 trực tiếp backend", "400 VALIDATION_ERROR field description; version/audit không đổi", `status=${api05.status} code=${api05.json?.error?.code} v=${v05api} audit=${a05api}`, d05apiok ? "PASS" : "FAIL", { taskId: d05.id, http: api05.status });

  // ================= D06 =================
  const D06_CONTENT = "  giữ nguyên mô tả  \n  dòng 2  ";
  const d06 = await createViaUI(page, { title: "QA36 D06 change-other", description: D06_CONTENT, deadlineLocal: "2027-03-09T10:00", priority: "LOW" });
  await openEdit(page, d06.id);
  await page.selectOption('select[name="priority"]:visible', "HIGH");
  await saveSuccess(page);
  await openEdit(page, d06.id);
  const d06desc = await page.inputValue('textarea[name="description"]:visible');
  const d06prio = await page.inputValue('select[name="priority"]:visible');
  const d06db = dbDesc(d06.id);
  const d06ok = d06desc === D06_CONTENT && d06db.normHash === md5(D06_CONTENT) && d06prio === "HIGH";
  rec("D06", "UI+DB", "Chỉ đổi priority, description có khoảng trắng đầu/cuối", "description nguyên vẹn sau lưu + mở lại", `priority=${d06prio} textareaEq=${d06desc === D06_CONTENT} contentEqCRLF-normalized=${d06db.normHash === md5(D06_CONTENT)} leadSignificant=${d06db.lead === "  "} trailSignificant=${d06db.trail === "  "}`, d06ok ? "PASS" : "FAIL", { taskId: d06.id, note: "CRLF newline normalization only; spaces preserved" });

  // ================= D07 =================
  const d07 = await createViaUI(page, { title: "QA36 D07 clear", description: "  mô tả sẽ bị xóa  ", deadlineLocal: "2027-03-10T10:00" });
  await openEdit(page, d07.id);
  await page.fill('textarea[name="description"]:visible', "");
  await saveSuccess(page);
  const d07db = dbDesc(d07.id);
  await openEdit(page, d07.id);
  const d07desc = await page.inputValue('textarea[name="description"]:visible');
  rec("D07", "UI+DB", "Xóa hết description trong Edit rồi lưu", "payload null; DB null; reload không khôi phục", `dbIsNull=${d07db.isNull} textareaEmpty=${d07desc === ""}`, d07db.isNull && d07desc === "" ? "PASS" : "FAIL", { taskId: d07.id });

  // ================= R01/R02/R03 UI on FLEXIBLE task =================
  const r1 = await createViaUI(page, { title: "QA36 R01 flex->fixed", deadlineLocal: "2027-04-01T18:00", deadlineType: "FLEXIBLE" });
  await openEdit(page, r1.id);
  const r01vB = dbVersion(r1.id), r01aB = auditCount(r1.id);
  await page.selectOption('select[name="deadlineType"]:visible', "FIXED");
  const r01blk = await saveBlocked(page, "Nhập lý do khi đổi loại hạn");
  const r01vA = dbVersion(r1.id), r01aA = auditCount(r1.id);
  await shot(page, "R01-flex-to-fixed-blocked");
  rec("R01-UI", "UI", "FLEXIBLE→FIXED để reason trống", "UI báo lỗi, không gửi request ghi", `noRequest=${r01blk.noRequest} stillEdit=${r01blk.stillEdit} err=${r01blk.textOk} v ${r01vB}->${r01vA} audit ${r01aB}->${r01aA}`, r01blk.noRequest && r01blk.stillEdit && r01blk.textOk && r01vA === r01vB && r01aA === r01aB ? "PASS" : "FAIL", { taskId: r1.id });
  await page.selectOption('select[name="deadlineType"]:visible', "FIXED");
  await page.fill('textarea[name="reason"]:visible', "    \t  \n ");
  const r02blk = await saveBlocked(page, "Nhập lý do khi đổi loại hạn");
  const r02v = dbVersion(r1.id), r02a = auditCount(r1.id);
  rec("R02-UI", "UI", "Đổi loại hạn với reason chỉ khoảng trắng", "UI chặn, không ghi", `noRequest=${r02blk.noRequest} stillEdit=${r02blk.stillEdit} err=${r02blk.textOk} v=${r02v} audit=${r02a}`, r02blk.noRequest && r02blk.stillEdit && r02blk.textOk && r02v === r01vB && r02a === r01aB ? "PASS" : "FAIL", { taskId: r1.id });
  const REASON = "🎯".repeat(2000);
  await page.selectOption('select[name="deadlineType"]:visible', "FIXED");
  await page.fill('textarea[name="reason"]:visible', `   ${REASON}   `);
  await saveSuccess(page);
  const r03v = dbVersion(r1.id), r03audit = auditLatest(r1.id), r03type = dbField(r1.id, "deadline_type");
  const r03ok = r03v === r01vB + 1 && r03type === "FIXED" && r03audit.len === 2000 && r03audit.hash === md5(REASON);
  rec("R03-UI", "UI+DB(API)", "Đổi loại hạn với reason 2.000 emoji + khoảng trắng hai đầu", "Lưu được; audit lưu bản trim đúng 2.000 code points", `version=${r03v} (expected ${r01vB + 1}) type=${r03type} auditLen=${r03audit.len} auditHashMatch=${r03audit.hash === md5(REASON)}`, r03ok ? "PASS" : "FAIL", { taskId: r1.id, versionBefore: r01vB, versionAfter: r03v, auditBefore: r01aB, auditAfter: auditCount(r1.id) });

  // ================= R04 UI on FIXED task =================
  const r4 = await createViaUI(page, { title: "QA36 R04 over reason", deadlineLocal: "2027-04-02T18:00", deadlineType: "FIXED" });
  await openEdit(page, r4.id);
  const r04vB = dbVersion(r4.id), r04aB = auditCount(r4.id);
  await page.locator('form.task-form input[type="datetime-local"]:visible').fill("2027-04-03T18:00");
  await page.fill('textarea[name="reason"]:visible', `  ${"x".repeat(2001)}  `);
  const r04blk = await saveBlocked(page, "Lý do không được vượt quá 2.000 ký tự");
  const r04vA = dbVersion(r4.id), r04aA = auditCount(r4.id);
  await shot(page, "R04-reason-over-limit-blocked");
  rec("R04-UI", "UI", "Reason sau trim 2.001 ký tự khi đổi hạn FIXED", "UI lỗi đúng trường, giữ nhập, không ghi; version/audit không đổi", `noRequest=${r04blk.noRequest} err=${r04blk.textOk} v ${r04vB}->${r04vA} audit ${r04aB}->${r04aA}`, r04blk.noRequest && r04blk.stillEdit && r04blk.textOk && r04vA === r04vB && r04aA === r04aB ? "PASS" : "FAIL", { taskId: r4.id });

  // ================= R05 UI on the FIXED task =================
  await page.selectOption('select[name="deadlineType"]:visible', "FLEXIBLE");
  await page.fill('textarea[name="reason"]:visible', "");
  const r05a = await saveBlocked(page, "Nhập lý do khi đổi loại hạn");
  const r05v1 = dbVersion(r4.id);
  rec("R05-UI-a", "UI", "FIXED→FLEXIBLE thiếu reason", "Chặn, không ghi", `noRequest=${r05a.noRequest} err=${r05a.textOk} v=${r05v1}`, r05a.noRequest && r05a.stillEdit && r05a.textOk && r05v1 === r04vB ? "PASS" : "FAIL", { taskId: r4.id });
  await page.selectOption('select[name="deadlineType"]:visible', "FIXED");
  await page.fill('textarea[name="reason"]:visible', "");
  await page.locator('form.task-form input[type="datetime-local"]:visible').fill("2027-04-04T18:00");
  const r05b = await saveBlocked(page, "Nhập lý do khi đổi loại hạn");
  const r05v2 = dbVersion(r4.id);
  rec("R05-UI-b", "UI", "Đổi thời điểm hạn FIXED thiếu reason", "Chặn, không ghi", `noRequest=${r05b.noRequest} err=${r05b.textOk} v=${r05v2}`, r05b.noRequest && r05b.stillEdit && r05b.textOk && r05v2 === r04vB ? "PASS" : "FAIL", { taskId: r4.id });
  const R05_REASON = "Điều chỉnh hạn cố định có lý do";
  await page.fill('textarea[name="reason"]:visible', R05_REASON);
  await saveSuccess(page);
  const r05v3 = dbVersion(r4.id), r05audit = auditLatest(r4.id);
  rec("R05-UI-c", "UI+DB", "Đổi hạn FIXED có reason hợp lệ", "Lưu được, version tăng, audit có reason", `version=${r05v3} (expected ${r04vB + 1}) auditReasonLen=${r05audit.len}`, r05v3 === r04vB + 1 && r05audit.len === Array.from(R05_REASON).length ? "PASS" : "FAIL", { taskId: r4.id });

  // ================= R06 UI on FLEXIBLE task =================
  const r6 = await createViaUI(page, { title: "QA36 R06 flexible", deadlineLocal: "2027-04-05T18:00", deadlineType: "FLEXIBLE" });
  await openEdit(page, r6.id);
  const r06vB = dbVersion(r6.id), r06aB = auditCount(r6.id);
  await page.locator('form.task-form input[type="datetime-local"]:visible').fill("2027-04-06T18:00");
  await saveSuccess(page);
  const r06v1 = dbVersion(r6.id), r06dl1 = dbDeadline(r6.id);
  rec("R06-UI-a", "UI+DB", "Đổi giờ FLEXIBLE, giữ loại, không reason", "Lưu được; deadline UTC đúng; version +1", `version=${r06v1} (expected ${r06vB + 1}) deadlineUTC=${r06dl1}`, r06v1 === r06vB + 1 && r06dl1.startsWith("2027-04-06T11:00:00") ? "PASS" : "FAIL", { taskId: r6.id });
  await openEdit(page, r6.id);
  await page.fill('input[name="title"]:visible', "QA36 R06 flexible title-only");
  await saveSuccess(page);
  const r06v2 = dbVersion(r6.id), r06t2 = dbField(r6.id, "title");
  rec("R06-UI-b", "UI+DB", "Chỉ sửa title, không reason", "Không đòi reason; lưu được", `version=${r06v2} (expected ${r06v1 + 1}) title=${r06t2}`, r06v2 === r06v1 + 1 && r06t2 === "QA36 R06 flexible title-only" ? "PASS" : "FAIL", { taskId: r6.id });
  await openEdit(page, r6.id);
  const r06v3 = dbVersion(r6.id), r06a3 = auditCount(r6.id);
  const sameLocal = await page.inputValue('form.task-form input[type="datetime-local"]:visible');
  await page.locator('form.task-form input[type="datetime-local"]:visible').fill(sameLocal);
  await saveSuccess(page);
  const r06v4 = dbVersion(r6.id), r06a4 = auditCount(r6.id);
  rec("R06-UI-c", "UI+DB", "Không đổi hạn thực tế (nhập lại cùng giá trị)", "Không đòi reason; no-op không tăng version/audit", `version ${r06v3}->${r06v4} audit ${r06a3}->${r06a4}`, r06v4 === r06v3 && r06a4 === r06a3 ? "PASS" : "FAIL", { taskId: r6.id });

  // ================= API-level reason tests =================
  async function apiCreate({ title, deadlineAt, deadlineType }) {
    const body = { teamId: TEAM, title, accountableUserId: MANAGER, priority: "MEDIUM", deadlineAt, deadlineType, requiredPeople: 1, assignmentMode: "DIRECT" };
    const r = await api("/tasks", { method: "POST", body });
    if (r.status !== 201 && r.status !== 200) throw new Error("apiCreate failed " + r.status + " " + r.text);
    return r.json;
  }
  const tAPI = await apiCreate({ title: "QA36 R-API flexible", deadlineAt: "2027-05-01T11:00:00.000Z", deadlineType: "FLEXIBLE" });
  {
    const v0 = dbVersion(tAPI.id), a0 = auditCount(tAPI.id);
    const s1 = await api(`/tasks/${tAPI.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineType: "FIXED" } });
    const ok1 = s1.status === 400 && s1.json?.error?.code === "VALIDATION_ERROR" && !!s1.json?.error?.details?.fields?.reason && dbVersion(tAPI.id) === v0 && auditCount(tAPI.id) === a0;
    rec("R01-API", "API+DB", "FLEXIBLE→FIXED, bỏ reason, expectedVersion hiện tại", "400 VALIDATION_ERROR theo reason; task/version/audit không đổi", `status=${s1.status} code=${s1.json?.error?.code} fields=${JSON.stringify(s1.json?.error?.details?.fields)} v=${dbVersion(tAPI.id)} audit=${auditCount(tAPI.id)}`, ok1 ? "PASS" : "FAIL", { taskId: tAPI.id, http: s1.status, versionBefore: v0, versionAfter: dbVersion(tAPI.id), auditBefore: a0, auditAfter: auditCount(tAPI.id) });

    const s2 = await api(`/tasks/${tAPI.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineType: "FIXED", reason: "    \t  " } });
    const ok2 = s2.status === 400 && s2.json?.error?.code === "VALIDATION_ERROR" && !!s2.json?.error?.details?.fields?.reason && dbVersion(tAPI.id) === v0 && auditCount(tAPI.id) === a0;
    rec("R02-API", "API+DB", "Reason chỉ khoảng trắng (PATCH trực tiếp)", "400; version/audit không đổi", `status=${s2.status} code=${s2.json?.error?.code} v=${dbVersion(tAPI.id)} audit=${auditCount(tAPI.id)}`, ok2 ? "PASS" : "FAIL", { taskId: tAPI.id, http: s2.status });

    const s3 = await api(`/tasks/${tAPI.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineType: "FIXED", reason: "x".repeat(2001) } });
    const ok3 = s3.status === 400 && s3.json?.error?.code === "VALIDATION_ERROR" && !!s3.json?.error?.details?.fields?.reason && dbVersion(tAPI.id) === v0 && auditCount(tAPI.id) === a0;
    rec("R04-API", "API+DB", "Reason sau trim 2.001 (PATCH trực tiếp)", "400; version/audit không đổi", `status=${s3.status} code=${s3.json?.error?.code} v=${dbVersion(tAPI.id)} audit=${auditCount(tAPI.id)}`, ok3 ? "PASS" : "FAIL", { taskId: tAPI.id, http: s3.status });

    const s4 = await api(`/tasks/${tAPI.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineAt: "2027-05-02T11:00:00.000Z" } });
    const s4ok = s4.status === 200 && dbVersion(tAPI.id) === v0 + 1 && dbDeadline(tAPI.id).startsWith("2027-05-02T11:00:00");
    rec("R06-API-a", "API+DB", "Đổi deadlineAt FLEXIBLE, không reason", "200; version +1; UTC đúng", `status=${s4.status} v=${dbVersion(tAPI.id)} deadline=${dbDeadline(tAPI.id)}`, s4ok ? "PASS" : "FAIL", { taskId: tAPI.id, http: s4.status });

    const vNow = dbVersion(tAPI.id), aNow = auditCount(tAPI.id);
    const s5 = await api(`/tasks/${tAPI.id}`, { method: "PATCH", body: { expectedVersion: vNow, deadlineAt: "2027-05-02T11:00:00.000Z" } });
    const s5ok = s5.status === 200 && dbVersion(tAPI.id) === vNow && auditCount(tAPI.id) === aNow;
    rec("R06-API-c", "API+DB", "Không đổi hạn thực tế (gửi lại cùng deadline)", "200 no-op; version/audit không đổi", `status=${s5.status} v ${vNow}->${dbVersion(tAPI.id)} audit ${aNow}->${auditCount(tAPI.id)}`, s5ok ? "PASS" : "FAIL", { taskId: tAPI.id, http: s5.status });
  }

  const tAPI2 = await apiCreate({ title: "QA36 R-API fixed", deadlineAt: "2027-06-01T11:00:00.000Z", deadlineType: "FIXED" });
  {
    const v0 = dbVersion(tAPI2.id), a0 = auditCount(tAPI2.id);
    const s1 = await api(`/tasks/${tAPI2.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineType: "FLEXIBLE" } });
    const ok1 = s1.status === 400 && s1.json?.error?.code === "VALIDATION_ERROR" && !!s1.json?.error?.details?.fields?.reason && dbVersion(tAPI2.id) === v0 && auditCount(tAPI2.id) === a0;
    rec("R05-API-a", "API+DB", "FIXED→FLEXIBLE thiếu reason (PATCH trực tiếp)", "400 VALIDATION_ERROR; không đổi", `status=${s1.status} code=${s1.json?.error?.code} v=${dbVersion(tAPI2.id)} audit=${auditCount(tAPI2.id)}`, ok1 ? "PASS" : "FAIL", { taskId: tAPI2.id, http: s1.status });

    const s2 = await api(`/tasks/${tAPI2.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineAt: "2027-06-02T11:00:00.000Z" } });
    const ok2 = s2.status === 400 && s2.json?.error?.code === "VALIDATION_ERROR" && !!s2.json?.error?.details?.fields?.reason && dbVersion(tAPI2.id) === v0 && auditCount(tAPI2.id) === a0;
    rec("R05-API-b", "API+DB", "Đổi thời điểm FIXED thiếu reason (PATCH trực tiếp)", "400; không đổi", `status=${s2.status} code=${s2.json?.error?.code} v=${dbVersion(tAPI2.id)} audit=${auditCount(tAPI2.id)}`, ok2 ? "PASS" : "FAIL", { taskId: tAPI2.id, http: s2.status });

    const REASON2 = "Lý do hợp lệ đổi hạn cố định";
    const s3 = await api(`/tasks/${tAPI2.id}`, { method: "PATCH", body: { expectedVersion: v0, deadlineAt: "2027-06-02T11:00:00.000Z", reason: `   ${REASON2}   ` } });
    const audit3 = auditLatest(tAPI2.id);
    const ok3 = s3.status === 200 && dbVersion(tAPI2.id) === v0 + 1 && audit3.hash === md5(REASON2) && dbDeadline(tAPI2.id).startsWith("2027-06-02T11:00:00");
    rec("R05-API-c", "API+DB", "Đổi thời điểm FIXED có reason hợp lệ", "200; version +1; audit lưu reason đã trim", `status=${s3.status} v=${dbVersion(tAPI2.id)} auditHashMatch=${audit3.hash === md5(REASON2)}`, ok3 ? "PASS" : "FAIL", { taskId: tAPI2.id, http: s3.status });
  }

  // ================= FE36-05 regression =================
  const FE_DESC = "  FE36-05 mô tả giữ nguyên  \n  dòng hai  ";
  const tH = await createViaUI(page, { title: "QA36 FE36-05 base", description: FE_DESC, deadlineLocal: "2027-03-01T18:00", deadlineType: "FLEXIBLE", effort: 3 });
  {
    const createApi = await apiTask(tH.id);
    const tzOk = createApi.deadlineAt === "2027-03-01T11:00:00.000Z";
    rec("TZ", "UI+DB", "18:00 GMT+7 nhập ở form tạo task", "Backend lưu 11:00 UTC", `apiDeadlineAt=${createApi.deadlineAt} db=${dbDeadline(tH.id)}`, tzOk ? "PASS" : "FAIL", { taskId: tH.id });
    const vCreate = dbVersion(tH.id);
    await page.waitForSelector('a[href$="/edit"]');
    await page.click('a[href$="/edit"]');
    await page.waitForURL((u) => u.pathname.endsWith("/edit"), { timeout: 20000 });
    await waitEditReady(page);
    await page.fill('input[name="title"]:visible', "QA36 FE36-05 step1 title");
    await page.fill('input[name="effortEstimateHours"]:visible', "5");
    await saveSuccess(page);
    const v1 = dbVersion(tH.id);
    await page.click('a[href$="/edit"]');
    await page.waitForURL((u) => u.pathname.endsWith("/edit"), { timeout: 20000 });
    await waitEditReady(page);
    const t1 = await page.inputValue('input[name="title"]:visible');
    const e1 = await page.inputValue('input[name="effortEstimateHours"]:visible');
    const step1ok = t1 === "QA36 FE36-05 step1 title" && e1 === "5" && v1 === vCreate + 1;
    rec("FE36-05-step1", "UI+DB", "Sửa title/effort → lưu → mở Edit lại", "Mở lại dùng dữ liệu vừa lưu; version +1", `title="${t1}" effort=${e1} v ${vCreate}->${v1}`, step1ok ? "PASS" : "FAIL", { taskId: tH.id, versionBefore: vCreate, versionAfter: v1 });
    await page.locator('form.task-form input[type="datetime-local"]:visible').fill("2027-03-02T18:00");
    await saveSuccess(page);
    const v2 = dbVersion(tH.id);
    await page.click('a[href$="/edit"]');
    await page.waitForURL((u) => u.pathname.endsWith("/edit"), { timeout: 20000 });
    await waitEditReady(page);
    const dl2 = await page.inputValue('form.task-form input[type="datetime-local"]:visible');
    const desc2 = await page.inputValue('textarea[name="description"]:visible');
    const api2 = await apiTask(tH.id);
    const step2ok = dl2 === "2027-03-02T18:00" && api2.deadlineAt === "2027-03-02T11:00:00.000Z" && desc2 === FE_DESC && v2 === v1 + 1;
    rec("FE36-05-step2", "UI+DB", "Đổi riêng deadline FLEXIBLE → lưu → mở Edit lại", "Deadline mới hiển thị GMT+7, UTC 11:00; description giữ nguyên; version +1", `local=${dl2} utc=${api2.deadlineAt} descEq=${desc2 === FE_DESC} v ${v1}->${v2}`, step2ok ? "PASS" : "FAIL", { taskId: tH.id, versionBefore: v1, versionAfter: v2 });
    await page.selectOption('select[name="priority"]:visible', "HIGH");
    await page.check(`input[name="requiredRoleIds"][value="${ROLE_CONTENT}"]:visible`);
    await page.check(`input[name="requiredSkillIds"][value="${SKILL_COPY}"]:visible`);
    await saveSuccess(page);
    const v3 = dbVersion(tH.id);
    await page.click('a[href$="/edit"]');
    await page.waitForURL((u) => u.pathname.endsWith("/edit"), { timeout: 20000 });
    await waitEditReady(page);
    const t3 = await page.inputValue('input[name="title"]:visible');
    const p3 = await page.inputValue('select[name="priority"]:visible');
    const role3 = await page.isChecked(`input[name="requiredRoleIds"][value="${ROLE_CONTENT}"]:visible`);
    const skill3 = await page.isChecked(`input[name="requiredSkillIds"][value="${SKILL_COPY}"]:visible`);
    const desc3 = await page.inputValue('textarea[name="description"]:visible');
    const dl3 = await page.inputValue('form.task-form input[type="datetime-local"]:visible');
    const e3 = await page.inputValue('input[name="effortEstimateHours"]:visible');
    const step3ok = t3 === "QA36 FE36-05 step1 title" && p3 === "HIGH" && role3 && skill3 && desc3 === FE_DESC && dl3 === "2027-03-02T18:00" && e3 === "5" && v3 === v2 + 1;
    rec("FE36-05-step3", "UI+DB", "Sửa priority/Role/Skill → lưu → mở Edit lại", "Tất cả trường cũ giữ nguyên; description có khoảng trắng giữ nguyên; version +1", `title="${t3}" priority=${p3} role=${role3} skill=${skill3} descEq=${desc3 === FE_DESC} deadline=${dl3} effort=${e3} v ${v2}->${v3}`, step3ok ? "PASS" : "FAIL", { taskId: tH.id, versionBefore: v2, versionAfter: v3 });
    await shot(page, "FE36-05-after-sequential-edits");
    const pageA = await context.newPage(); attachNet(pageA);
    const pageB = await context.newPage(); attachNet(pageB);
    await pageA.goto(`${CFG.base}/tasks/${tH.id}/edit`, { waitUntil: "domcontentloaded" });
    await pageB.goto(`${CFG.base}/tasks/${tH.id}/edit`, { waitUntil: "domcontentloaded" });
    await pageA.waitForSelector('form.task-form input[name="title"]:visible');
    await pageB.waitForSelector('form.task-form input[name="title"]:visible');
    const verA = await pageA.inputValue('form.task-form:visible input[name="expectedVersion"]');
    const verB = await pageB.inputValue('form.task-form:visible input[name="expectedVersion"]');
    await pageA.fill('input[name="title"]:visible', "QA36 FE36-05 tabA wins");
    await saveSuccess(pageA);
    const aAfterA = auditCount(tH.id);
    await pageB.fill('input[name="title"]:visible', "QA36 FE36-05 tabB stale");
    const alertB = await saveConflict(pageB).catch((e) => "NO_ALERT:" + e.message);
    await shot(pageB, "FE36-05-two-tab-conflict");
    await pageA.close(); await pageB.close();
    const titleDb = dbField(tH.id, "title");
    const vFinal = dbVersion(tH.id), aFinal = auditCount(tH.id);
    const conflictOk = verA === String(v3) && verB === String(v3) && /Dữ liệu đã thay đổi/.test(alertB) && titleDb === "QA36 FE36-05 tabA wins" && vFinal === v3 + 1 && aFinal === aAfterA;
    rec("FE36-05-conflict", "UI+DB", "Hai tab mở cùng version; tab A lưu trước, tab B lưu version cũ", "Tab B hiển thị 409/conflict; không ghi đè tab A", `verA=${verA} verB=${verB} alert="${alertB.replace(/\s+/g, " ").slice(0, 120)}" dbTitle="${titleDb}" v=${vFinal} audit=${aFinal}`, conflictOk ? "PASS" : "FAIL", { taskId: tH.id, versionBefore: v3, versionAfter: vFinal });
    const direct = await api(`/tasks/${tH.id}`, { method: "PATCH", body: { expectedVersion: v3, title: "QA36 direct stale" } });
    const vAfterDirect = dbVersion(tH.id);
    rec("FE36-05-409-API", "API+DB", "PATCH trực tiếp với expectedVersion cũ", "409 VERSION_CONFLICT; không đổi dữ liệu", `status=${direct.status} code=${direct.json?.error?.code} v=${vAfterDirect}`, direct.status === 409 && direct.json?.error?.code === "VERSION_CONFLICT" && vAfterDirect === vFinal ? "PASS" : "FAIL", { taskId: tH.id, http: direct.status });
  }

  notes.push("consoleErrors=" + JSON.stringify(consoleErrors));
} catch (e) {
  rec("SUITE", "harness", "Chạy bộ kiểm thử", "Không exception", String((e && e.stack) || e), "FAIL");
  await shot(page, "suite-fatal");
} finally {
  await browser.close();
}

const report = {
  generatedAt: new Date().toISOString(),
  environment: {
    frontendBase: CFG.base,
    apiBase: CFG.api,
    backendSha: BACKEND_SHA,
    frontendRef: FRONTEND_REF,
    qaDatabase: `${CFG.dbName} @ localhost:5544 (container ${CFG.dbContainer})`,
    node: process.version,
  },
  notes,
  summary: {
    total: results.length,
    pass: results.filter((r) => r.status === "PASS").length,
    fail: results.filter((r) => r.status === "FAIL").length,
  },
  results,
};
fs.mkdirSync(LOGS, { recursive: true });
fs.writeFileSync(path.join(LOGS, "suite-results.json"), JSON.stringify(report, null, 2), "utf8");
console.log("\n===== SUMMARY =====");
console.log(JSON.stringify(report.summary));
for (const r of results) if (r.status !== "PASS") console.log(`FAIL ${r.id}: ${r.actual}`);
