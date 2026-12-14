// Andy hub · Telegram bots chạy trên Cloudflare Workers (24/7, không cần laptop).
// Bot To-do, Chi tiêu, Ghi chú → ghi thẳng vào Dropbox (cùng file với Andy hub / Obsidian) rồi mới trả lời.
//
// Biến môi trường (Settings → Variables and Secrets):
//   TG_TODO, TG_MONEY, TG_BRAIN   token của 3 bot (Secret)
//   DBX_KEY                        App key Dropbox của Andy hub (Text)
//   DBX_REFRESH                    Refresh token Dropbox (Secret) — lấy trong Andy hub: ☰ → Kết nối bot Telegram
//   DBX_ROOT                       Thư mục vault trên Dropbox, vd /Apps/remotely-save/Andy_Vault (Text)
//   CHAT_ID                        Mã chat Telegram của Andy (Text) — bot chỉ nhận tin từ đây
//   HOOK_SECRET                    Chuỗi bí mật tự đặt (Secret) — dùng để Telegram và trang /setup xác thực
// Cron trigger: "0 14 * * *" (21:00 giờ Việt Nam) → hỏi 3 việc ngày mai.

const TZ_OFFSET = 7 * 3600e3;
const TASK_DIR = "00 Andy/Việc cần làm", NOTE_DIR = "00 Andy/Kho ghi chú", STATE = "99 Lưu trữ & Hệ thống/90 Hệ thống/bot-state.json", MAX_TASKS = 3;
const BOTS = { todo: "TG_TODO", money: "TG_MONEY", brain: "TG_BRAIN" };
const MAI_Q = "🌙 3 việc phải làm ngày mai là gì?";
const CATS = ["Ăn uống", "Đi lại", "Mua sắm", "Hóa đơn", "Sức khỏe", "Giải trí", "Học tập", "Gia đình", "Khác"];
const CAT_WORDS = {
  "Ăn uống": ["ăn", "cơm", "phở", "bún", "miến", "cháo", "bánh", "cà phê", "cafe", "coffee", "trà", "trà sữa", "nước ngọt", "bia", "đồ ăn", "trưa", "sáng", "tối", "lẩu", "nướng", "siêu thị", "chợ", "trái cây", "highlands", "starbucks"],
  "Đi lại": ["grab", "be", "xanh sm", "taxi", "xăng", "gửi xe", "vé xe", "xe buýt", "bus", "vé máy bay", "tàu", "sửa xe", "rửa xe", "parking"],
  "Mua sắm": ["mua", "shopee", "lazada", "tiki", "tiktok shop", "quần", "áo", "giày", "dép", "túi", "đồ dùng"],
  "Hóa đơn": ["tiền điện", "tiền nước", "internet", "wifi", "cước", "điện thoại", "tiền nhà", "thuê nhà", "phí", "bảo hiểm"],
  "Sức khỏe": ["thuốc", "khám", "bệnh viện", "nha", "gym", "whey", "vitamin", "spa", "massage"],
  "Giải trí": ["phim", "game", "netflix", "spotify", "youtube", "du lịch", "karaoke", "nhậu", "concert"],
  "Học tập": ["sách", "khóa học", "học", "udemy", "coursera"],
  "Gia đình": ["bố", "mẹ", "ba", "má", "vợ", "con", "gia đình", "biếu", "quà", "hiếu", "hỉ", "đám"],
};

/* ---------- tiện ích ---------- */
const vn = (d = new Date()) => new Date(d.getTime() + TZ_OFFSET);   // đọc bằng getUTC* = giờ Việt Nam
const pad = n => String(n).padStart(2, "0");
const ymd = (d = new Date()) => { const x = vn(d); return `${x.getUTCFullYear()}-${pad(x.getUTCMonth() + 1)}-${pad(x.getUTCDate())}`; };
const hm = (d = new Date()) => { const x = vn(d); return `${pad(x.getUTCHours())}:${pad(x.getUTCMinutes())}`; };
const addDays = (s, n) => { const d = new Date(s + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const ddmm = s => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
const norm = s => String(s || "").normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim();
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const money = n => Math.round(n).toLocaleString("vi-VN") + "đ";
const yq = v => typeof v === "boolean" || typeof v === "number" ? String(v) : JSON.stringify(String(v ?? ""));

function parseAmount(tok) {
  const s = norm(tok).replace(/đ|vnd|vnđ/g, "");
  let m = s.match(/^(\d+)tr(\d+)$/); if (m) return +m[1] * 1e6 + +m[2] * Math.pow(10, 6 - m[2].length);
  m = s.match(/^(\d+(?:[.,]\d+)?)(k|tr|m|triệu|nghìn|ngàn)$/);
  if (m) return parseFloat(m[1].replace(",", ".")) * (["k", "nghìn", "ngàn"].includes(m[2]) ? 1e3 : 1e6);
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return +s.replace(/[.,]/g, "");
  if (/^\d+$/.test(s)) { const n = +s; return n < 1000 ? n * 1000 : n; }
  return 0;
}
function guessCat(text) {
  const t = " " + norm(text) + " ";
  for (const c of CATS) if (t.includes(" " + norm(c) + " ")) return c;
  for (const [c, ws] of Object.entries(CAT_WORDS)) if (ws.some(w => t.includes(" " + w + " "))) return c;
  return "Khác";
}
function splitItems(text) {   // "Việc 1: A Việc 2: B", "1. A 2. B", nhiều dòng, dấu ;
  return text.split(/\r?\n|;|(?=\bvi[eệ]c\s*\d+\s*[:.)\-])|(?=(?:^|\s)\d+[.)]\s)/i)
    .map(s => s.replace(/^\s*(?:[-•*]\s+|\d+[.)]\s+|vi[eệ]c\s*\d+\s*[:.)\-]\s*)/i, "").replace(/^⭐\s*/, "").trim()).filter(Boolean);
}
const TASK_RE = /^\s*[-*]\s+\[( |x|X)\]\s+(.*)$/;
const taskLines = t => String(t || "").split(/^## /m)[0].split(/\r?\n/).filter(l => TASK_RE.test(l));
const label = l => l.replace(/^\s*[-*]\s+\[[ xX]\]\s+/, "").trim();

/* ---------- Dropbox ---------- */
const hdr = o => JSON.stringify(o).replace(/[\u007f-\uffff]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
class Dbx {
  constructor(env) { this.env = env; this.root = String(env.DBX_ROOT || "").replace(/\/+$/, ""); this.at = null; }
  p(rel) { return this.root + "/" + rel; }
  async token() {
    if (this.at) return this.at;
    const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST", body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: this.env.DBX_REFRESH, client_id: this.env.DBX_KEY }) });
    const j = await r.json(); if (!r.ok) throw new Error("Dropbox: không lấy được quyền (" + (j.error_description || j.error || r.status) + ")");
    return (this.at = j.access_token);
  }
  async rpc(ep, body) {
    const r = await fetch("https://api.dropboxapi.com/2/" + ep, { method: "POST", headers: { Authorization: "Bearer " + await this.token(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const t = await r.text(); let j = {}; try { j = JSON.parse(t); } catch {}
    if (!r.ok) { const e = new Error(j.error_summary || t || "Dropbox " + r.status); e.status = r.status; throw e; }
    return j;
  }
  async read(rel) {   // → {text, rev} hoặc null nếu chưa có
    const r = await fetch("https://content.dropboxapi.com/2/files/download", { method: "POST", headers: { Authorization: "Bearer " + await this.token(), "Dropbox-API-Arg": hdr({ path: this.p(rel) }) } });
    if (r.status === 409) return null;
    if (!r.ok) throw new Error("Dropbox download " + r.status);
    const meta = JSON.parse(r.headers.get("Dropbox-API-Result") || "{}");
    return { text: await r.text(), rev: meta.rev };
  }
  async write(rel, text, rev) {   // rev: cập nhật đúng bản đã đọc (chống ghi đè); không có rev: tạo mới
    const mode = rev ? { ".tag": "update", update: rev } : { ".tag": "add" };
    const r = await fetch("https://content.dropboxapi.com/2/files/upload", { method: "POST", headers: { Authorization: "Bearer " + await this.token(), "Content-Type": "application/octet-stream", "Dropbox-API-Arg": hdr({ path: this.p(rel), mode, autorename: false, mute: true }) }, body: new TextEncoder().encode(text) });
    const j = await r.json().catch(() => ({})); if (!r.ok) { const e = new Error(j.error_summary || "Dropbox upload " + r.status); e.status = r.status; throw e; }
    return j;
  }
  async modify(rel, fn, init = "") {   // đọc → sửa → ghi, thử lại 1 lần nếu file vừa bị sửa ở nơi khác
    for (let i = 0; i < 2; i++) {
      const cur = await this.read(rel), next = fn(cur ? cur.text : init, !!cur);
      if (next == null) return cur ? cur.text : init;
      try { await this.write(rel, next, cur && cur.rev); return next; } catch (e) { if (e.status !== 409 || i) throw e; }
    }
  }
  async list(rel) {
    try { let j = await this.rpc("files/list_folder", { path: this.p(rel) }), out = j.entries; while (j.has_more) { j = await this.rpc("files/list_folder/continue", { cursor: j.cursor }); out = out.concat(j.entries); } return out; }
    catch (e) { if (e.status === 409) return []; throw e; }
  }
  del(rel) { return this.rpc("files/delete_v2", { path: this.p(rel) }); }
}

/* ---------- Telegram ---------- */
async function tg(token, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.json();
}
const send = (token, chat, text, extra = {}) => tg(token, "sendMessage", { chat_id: chat, text, parse_mode: "HTML", disable_web_page_preview: true, ...extra });

/* ---------- trạng thái nhỏ (để "xóa" được dòng vừa ghi) ---------- */
async function getState(d) { const f = await d.read(STATE).catch(() => null); try { return f ? JSON.parse(f.text) : {}; } catch { return {}; } }
async function setState(d, fn) { await d.modify(STATE, t => { let s = {}; try { s = t ? JSON.parse(t) : {}; } catch {} fn(s); return JSON.stringify(s, null, 1); }, "{}"); }

/* ---------- Việc cần làm ---------- */
const taskRel = day => `${TASK_DIR}/${day}.md`;
const newTaskFile = day => `---\nloai: viec-can-lam\nngay: ${day}\n---\n`;
async function addTasks(d, day, items) {
  let added = [], skipped = [], all = [];
  await d.modify(taskRel(day), (t, exists) => {
    const text = exists ? t : newTaskFile(day), have = taskLines(text), seen = new Set(have.map(l => norm(label(l))));
    const fresh = items.filter(v => !seen.has(norm(v))), room = Math.max(0, MAX_TASKS - have.length);
    added = fresh.slice(0, room); skipped = fresh.slice(room);
    all = have.map(l => (/\[[xX]\]/.test(l) ? "✅ " : "") + label(l)).concat(added);
    if (!added.length) return exists ? null : text;
    const add = added.map(v => `- [ ] ${v}`).join("\n");
    const i = text.search(/^## /m);   // chèn trước "## Lý do…"/"## Bình luận" nếu có
    return i < 0 ? text.replace(/\s*$/, "\n") + add + "\n" : text.slice(0, i).replace(/\s*$/, "\n") + add + "\n\n" + text.slice(i);
  }, newTaskFile(day));
  return { added, skipped, all };
}
async function todo(env, d, chat, text, msg) {
  const T = env.TG_TODO, c = norm(text), td = ymd();
  const isMai = /^\/?(mai|ngày mai|ngay mai)\b/i.test(text.trim()) || (msg.reply_to_message && /ngày mai/i.test(msg.reply_to_message.text || ""));
  if (isMai) {
    const day = vn().getUTCHours() < 4 ? td : addDays(td, 1), body = text.replace(/^\s*\/?(mai|ngày mai|ngay mai)\b\s*[:：-]?\s*/i, "");
    if (/^(xóa|xoá|xoa|hủy|huỷ)$/i.test(body.trim())) {
      await d.modify(taskRel(day), t => t ? t.split(/\r?\n/).filter(l => !/^\s*-\s\[ \]\s+/.test(l)).join("\n") : null);
      return `🗑 Đã xóa các việc chưa làm của ${ddmm(day)}.`;
    }
    const items = splitItems(body); if (!items.length) return "Nhắn kiểu:\n<code>mai: Gửi báo cáo\nGọi khách\nĐọc chương 7</code>";
    const r = await addTasks(d, day, items);
    await setState(d, s => { s.todo = { rel: taskRel(day), lines: r.added.map(v => `- [ ] ${v}`) }; });
    return `🌙 3 việc phải làm ngày ${ddmm(day)}:\n` + r.all.map((x, i) => `${i + 1}. ${esc(x)}`).join("\n") + (r.skipped.length ? `\n(Đã đủ 3 việc, chưa thêm: ${esc(r.skipped.join(", "))})` : "");
  }
  if (["ds", "/list", "danh sách", "danh sach"].includes(c)) {
    const f = await d.read(taskRel(td)), ls = f ? taskLines(f.text) : [];
    return ls.length ? "<b>Hôm nay</b>\n" + ls.map((l, i) => `${i + 1}. ${/\[[xX]\]/.test(l) ? "✅ " : ""}${esc(label(l))}`).join("\n") : "Hôm nay chưa có việc nào. Thêm việc cần làm - đừng biến hôm nay thành ngày thất bại.";
  }
  const m = c.match(/^\/?xong\s+(\d+)$/);
  if (m) {
    let name = null;
    await d.modify(taskRel(td), t => { if (!t) return null; let n = 0; return t.split(/\r?\n/).map(l => { if (!TASK_RE.test(l) || /^## /.test(l)) return l; n++; if (n === +m[1]) { name = label(l); return l.replace(/\[ \]/, "[x]"); } return l; }).join("\n"); });
    return name ? "✅ Xong: " + esc(name) : `Không có việc số ${m[1]}. Nhắn <code>ds</code> để xem.`;
  }
  const items = splitItems(text); if (!items.length) return "Nhắn việc cần làm, mỗi dòng một việc.";
  const r = await addTasks(d, td, items);
  await setState(d, s => { s.todo = { rel: taskRel(td), lines: r.added.map(v => `- [ ] ${v}`) }; });
  return (r.added.length ? `📝 Đã thêm ${r.added.length} việc.` : "Không thêm việc nào.") + (r.skipped.length ? ` Đã đủ 3 việc hôm nay, chưa thêm: ${esc(r.skipped.join(", "))}. Làm xong 3 việc này trước.` : "") + "\n<b>Hôm nay</b>\n" + r.all.map((x, i) => `${i + 1}. ${esc(x)}`).join("\n");
}

/* ---------- Kho ghi chú ---------- */
async function notePost(d, body, nhom, extra = {}) {
  const now = new Date(), stampName = `${ymd(now)} ${hm(now).replace(":", "")}`, safe = String(nhom || "Andy").replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
  const fm = { loai: "ghi-chu", "nguoi-gui": "Andy", nhom: nhom || "", "thoi-gian": `${ymd(now)} ${hm(now)}`, tim: false, ...extra };
  const text = `---\n${Object.entries(fm).map(([k, v]) => `${k}: ${yq(v)}`).join("\n")}\n---\n${body}\n\n## Bình luận\n`;
  for (let n = 1; n < 20; n++) {
    const rel = `${NOTE_DIR}/${stampName} ${safe}${n > 1 ? ` (${n})` : ""}.md`;
    try { await d.write(rel, text); return rel; } catch (e) { if (e.status !== 409) throw e; }
  }
  throw new Error("Không tạo được file ghi chú");
}
async function todaySpent(d) {
  const td = ymd(), files = (await d.list(NOTE_DIR)).filter(e => e[".tag"] === "file" && e.name.startsWith(td) && /Chi tiêu/.test(e.name));
  let sum = 0; for (const f of files) { const x = await d.read(`${NOTE_DIR}/${f.name}`); const m = x && x.text.match(/^chi:\s*([\d.]+)/m); if (m) sum += +m[1]; }
  return sum;
}
async function moneyBot(env, d, chat, text) {
  if (["hôm nay", "/today", "tổng"].includes(norm(text))) return "Hôm nay đã chi: <b>" + money(await todaySpent(d)) + "</b>";
  const done = [], bad = [], files = [];
  for (const row of text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)) {
    const toks = row.split(/\s+/); let amt = 0, idx = -1;
    toks.forEach((t, i) => { if (!amt) { const v = parseAmount(t); if (v) { amt = v; idx = i; } } });
    if (!amt) { bad.push(row); continue; }
    const note = toks.filter((_, i) => i !== idx).join(" ").trim(), cat = guessCat(note), cl = note.replace(new RegExp("\\b" + cat + "\\b", "i"), "").trim() || note;
    files.push(await notePost(d, `${money(amt)} · ${cat}${cl ? " · " + cl : ""}`, "Chi tiêu", { chi: amt, "loai-chi": cat }));
    done.push(`${money(amt)} · ${cat}${cl ? " · " + esc(cl) : ""}`);
  }
  if (files.length) await setState(d, s => { s.money = { files }; });
  let r = done.length ? "💸 Đã ghi:\n" + done.join("\n") + "\nHôm nay: <b>" + money(await todaySpent(d)) + "</b>" : "";
  if (bad.length) r += (r ? "\n\n" : "") + "Không thấy số tiền ở: " + bad.map(esc).join(" | ") + "\nVí dụ: <code>45k cà phê</code>";
  return r;
}
async function brainBot(env, d, chat, text) {
  if (["gần đây", "/recent", "ds"].includes(norm(text))) {
    const files = (await d.list(NOTE_DIR)).filter(e => e[".tag"] === "file" && e.name.endsWith(".md")).sort((a, b) => b.name.localeCompare(a.name)).slice(0, 5), out = [];
    for (const f of files) { const x = await d.read(`${NOTE_DIR}/${f.name}`); if (!x) continue; const nh = (x.text.match(/^nhom:\s*"?([^"\n]*)"?/m) || [])[1] || ""; const body = x.text.replace(/^---[\s\S]*?\n---\n?/, "").split(/^## Bình luận/m)[0].trim().replace(/\s+/g, " ").slice(0, 120); out.push(`• ${f.name.slice(8, 10)}/${f.name.slice(5, 7)} ${f.name.slice(11, 13)}:${f.name.slice(13, 15)} · ${nh ? "Andy &gt; " + esc(nh) + " · " : ""}${esc(body)}`); }
    return out.length ? "<b>Ghi chú gần đây</b>\n" + out.join("\n") : "Chưa có ghi chú nào.";
  }
  if (/(api|token|key|secret|mật khẩu|password|pass)\b[^\n]{0,12}[:=]?\s*[A-Za-z0-9_\-]{20,}/i.test(text)) return "🔒 Tin này trông như mật khẩu/khóa API — không lưu.";
  const KIND = { "ý tưởng": "Ý tưởng", "y tuong": "Ý tưởng", "vấn đề": "Vấn đề", "van de": "Vấn đề", "giải pháp": "Giải pháp", "giai phap": "Giải pháp", "ghi chú": "" };
  const TAGN = { ytuong: "Ý tưởng", vande: "Vấn đề", giaiphap: "Giải pháp", congviec: "Công việc", suckhoe: "Sức khỏe", phattrien: "Phát triển", tamlinh: "Tâm linh", chitieu: "Chi tiêu" };
  let body = text.trim(), nhom = "";
  const m = body.match(/^(ý tưởng|y tuong|vấn đề|van de|giải pháp|giai phap|ghi chú)\s*[:\-–]\s*([\s\S]+)$/i); if (m) { nhom = KIND[norm(m[1])] || ""; body = m[2].trim(); }
  const tag = (norm(body).match(/(?:^|\s)#(ytuong|vande|giaiphap|congviec|suckhoe|phattrien|tamlinh)(?=\s|$)/) || [])[1]; if (tag && !nhom) nhom = TAGN[tag];
  const g = body.replace(/^andy\s*>\s*/i, "").match(/^([^>:\n]{1,30}?)\s*>\s*([\s\S]+)$/); if (g) { nhom = g[1].trim(); body = g[2].trim(); }
  body = body.replace(/(^|\s)#(ytuong|vande|giaiphap|ghichu)(?=\s|$)/gi, "$1").trim();
  const rel = await notePost(d, body, nhom);
  await setState(d, s => { s.brain = { files: [rel] }; });
  return `🗂 Đã lưu vào Kho ghi chú · Andy${nhom ? " &gt; " + esc(nhom) : ""}`;
}
async function undo(d, key) {
  const st = await getState(d), L = st[key];
  if (L && L.files && L.files.length) { let n = 0; for (const f of L.files) { try { await d.del(f); n++; } catch {} } await setState(d, s => { delete s[key]; }); return n ? `🗑 Đã xóa ${n} ghi chú vừa ghi.` : "Không tìm thấy ghi chú đó nữa."; }
  if (!L || !L.lines || !L.lines.length) return "Không có dòng nào vừa ghi để xóa.";
  let n = 0; await d.modify(L.rel, t => { if (!t) return null; const ls = t.split(/\r?\n/); for (const x of L.lines) { const i = ls.indexOf(x); if (i >= 0) { ls.splice(i, 1); n++; } } return ls.join("\n"); });
  await setState(d, s => { delete s[key]; });
  return n ? `🗑 Đã xóa ${n} dòng vừa ghi.` : "Không tìm thấy dòng đó nữa (có thể đã sửa).";
}
const HELP = {
  todo: "<b>Việc cần làm</b> → mục Việc cần làm (Andy hub)\n• Nhắn việc → thêm vào 3 việc hôm nay (mỗi dòng một việc, hoặc <code>Việc 1: … Việc 2: …</code>)\n• <code>ds</code> → danh sách hôm nay · <code>xong 2</code> → tích việc số 2\n• <code>mai: việc 1</code> + xuống dòng … → 3 việc ngày mai (hoặc trả lời tin bot hỏi lúc 21h) · <code>mai xóa</code>\n• <code>xóa</code> → xóa dòng vừa ghi",
  money: "<b>Chi tiêu</b>\n• <code>45k cà phê</code>, <code>grab 32k</code>, <code>1tr2 tiền nhà</code> (mỗi dòng một khoản)\n• Loại tự đoán; muốn chắc thì ghi tên loại: " + CATS.join(", ") + "\n• <code>hôm nay</code> → tổng hôm nay · <code>xóa</code> → xóa khoản vừa ghi",
  brain: "<b>Ghi chú</b> → Kho ghi chú (Andy hub)\n• Nhắn gì cũng được, mỗi tin là một bài <b>Andy</b>\n• Chia nhóm: <code>Phát triển &gt; nội dung</code> → <b>Andy &gt; Phát triển</b>\n• <code>gần đây</code> → 5 ghi chú mới nhất · <code>xóa</code> → xóa ghi chú vừa ghi",
};

async function handle(env, key, update) {
  const msg = update.message; if (!msg || !msg.text) return;
  const token = env[BOTS[key]], chat = msg.chat.id, text = msg.text.trim();
  if (String(chat) !== String(env.CHAT_ID)) return send(token, chat, "Bot riêng tư.");
  const c = norm(text);
  if (["/start", "/help", "?"].includes(c)) return send(token, chat, HELP[key]);
  await tg(token, "sendChatAction", { chat_id: chat, action: "typing" });
  const d = new Dbx(env);
  try {
    const reply = ["/undo", "xoá", "xóa", "hủy", "huỷ"].includes(c) ? await undo(d, key)
      : key === "todo" ? await todo(env, d, chat, text, msg) : key === "money" ? await moneyBot(env, d, chat, text) : await brainBot(env, d, chat, text);
    const wrote = !/^(<b>Hôm nay<\/b>|Hôm nay chưa|Hôm nay đã chi|<b>Ghi chú gần đây|Chưa có ghi chú|Nhắn |Không có|Không thêm việc|Không thấy số|Không tìm thấy|🔒)/.test(reply);
    return send(token, chat, reply + (wrote ? `\n\n✅ Đã cập nhật lên Andy hub · ${hm()}` : ""));
  } catch (e) {
    return send(token, chat, "⚠️ Chưa lưu được: " + esc(e.message || e) + "\nNhắn lại sau ít phút.");
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), key = url.pathname.replace(/^\/+/, "");
    if (key === "setup") {   // mở 1 lần: https://<worker>/setup?key=HOOK_SECRET → nối 3 bot vào Worker
      if (url.searchParams.get("key") !== env.HOOK_SECRET) return new Response("Sai khóa", { status: 403 });
      const out = {};
      for (const [k, v] of Object.entries(BOTS)) if (env[v]) out[k] = await tg(env[v], "setWebhook", { url: `${url.origin}/${k}`, secret_token: env.HOOK_SECRET, allowed_updates: ["message"], drop_pending_updates: false });
      try { await new Dbx(env).token(); out.dropbox = "ok"; } catch (e) { out.dropbox = e.message; }
      return new Response(JSON.stringify(out, null, 2), { headers: { "content-type": "application/json; charset=utf-8" } });
    }
    if (req.method === "POST" && BOTS[key]) {
      if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.HOOK_SECRET) return new Response("forbidden", { status: 403 });
      const update = await req.json().catch(() => null);
      if (update) ctx.waitUntil(handle(env, key, update).catch(e => console.error(e)));
      return new Response("ok");
    }
    return new Response("Andy hub bot đang chạy.");
  },
  async scheduled(event, env, ctx) {   // 21:00 giờ VN: hỏi 3 việc ngày mai (nếu chưa có)
    const d = new Dbx(env), day = addDays(ymd(), 1), f = await d.read(taskRel(day)).catch(() => null);
    if (f && taskLines(f.text).length) return;
    await send(env.TG_TODO, env.CHAT_ID, MAI_Q + "\nTrả lời tin này, mỗi dòng một việc (việc quan trọng nhất ở dòng đầu).", { reply_markup: { force_reply: true, input_field_placeholder: "Việc 1\nViệc 2\nViệc 3" } });
  },
};
