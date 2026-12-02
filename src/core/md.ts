// Công cụ xử lý Markdown theo đúng quy ước trong vault (giống 90 Hệ thống/scripts/lib.js).

export const norm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

export const pad = (n: number) => String(n).padStart(2, "0");
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const hm = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
export const stamp = (d = new Date()) => `- ${ymd(d)} ${hm(d)} · `;
export const ddmm = (s: string) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : "");
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const parseYmd = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Các dòng nằm dưới "## <title>" cho tới heading cấp 1–2 kế tiếp */
export function section(raw: string, title: string): string[] {
  const out: string[] = [];
  let on = false;
  for (const l of raw.split(/\r?\n/)) {
    if (/^#{1,2}\s/.test(l)) {
      on = l.replace(/^#+\s*/, "").trim().startsWith(title);
      continue;
    }
    if (on) out.push(l);
  }
  return out;
}

export interface Entry {
  date: string;
  time: string;
  text: string;
  raw: string;
}
// Dòng ghi chép dạng:  - 2026-10-20 10:15 · nội dung
const RE_ENTRY = /^\s*-\s+(\d{4}-\d{2}-\d{2})(?:\s+(\d{1,2}:\d{2}))?\s*·\s*(.*)$/;
export function entries(raw: string, title = "Danh sách"): Entry[] {
  const out: Entry[] = [];
  for (const l of section(raw, title)) {
    const m = l.match(RE_ENTRY);
    if (m) out.push({ date: m[1], time: m[2] || "", text: m[3].trim(), raw: l });
  }
  return out.sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
}

/** Chèn dòng dưới heading. end=true: chèn cuối mục; ngược lại chèn ngay dưới heading. */
export function insertUnder(data: string, heading: string, line: string, end = false): string {
  const lines = data.split("\n");
  const i = lines.findIndex(l => l.trim() === heading);
  if (i < 0) {
    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    lines.push("", heading, line, "");
    return lines.join("\n");
  }
  if (end) {
    let j = i + 1;
    while (j < lines.length && !/^#{1,2}\s/.test(lines[j])) j++;
    while (j > i + 1 && !lines[j - 1].trim()) j--;
    lines.splice(j, 0, line);
  } else lines.splice(i + 1, 0, line);
  return lines.join("\n");
}

export const stripTags = (t: string) =>
  String(t || "")
    .replace(/(^|\s)#[\p{L}\d_/-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

// ---------- Frontmatter đơn giản (đủ cho các file trong vault) ----------
export function frontmatter(raw: string): { data: Record<string, any>; body: string; block: string } {
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  if (!m) return { data: {}, body: raw, block: "" };
  const data: Record<string, any> = {};
  let cur: string | null = null;
  for (const l of m[1].split("\n")) {
    const top = l.match(/^([\w-]+):\s*(.*)$/);
    if (top) {
      cur = top[1];
      const v = top[2].trim();
      data[cur] = v === "" ? {} : unquote(v);
      continue;
    }
    const sub = l.match(/^\s+(?:-\s+)?([^:]+?):\s*(.*)$/);
    if (sub && cur && typeof data[cur] === "object" && !Array.isArray(data[cur])) {
      data[cur][unquote(sub[1].trim())] = unquote(sub[2].trim());
      continue;
    }
    const item = l.match(/^\s+-\s+(.*)$/);
    if (item && cur) {
      if (!Array.isArray(data[cur])) data[cur] = [];
      data[cur].push(unquote(item[1].trim()));
    }
  }
  return { data, body: raw.slice(m[0].length), block: m[1] };
}
const unquote = (v: string) => v.replace(/^["']|["']$/g, "");

/** Bảng Markdown → mảng hàng (mỗi hàng là object theo tiêu đề cột đã chuẩn hóa) */
export function tables(lines: string[]): { head: string[]; rows: string[][] }[] {
  const out: { head: string[]; rows: string[][] }[] = [];
  let cur: { head: string[]; rows: string[][] } | null = null;
  for (const l of lines) {
    if (!l.trim().startsWith("|")) {
      cur = null;
      continue;
    }
    const c = l.split("|").slice(1, -1).map(x => x.trim());
    if (c.every(x => /^:?-*:?$/.test(x))) continue;
    if (!cur) {
      cur = { head: c.map(norm), rows: [] };
      out.push(cur);
    } else cur.rows.push(c);
  }
  return out;
}

export const money = (n: number) => Math.round(n).toLocaleString("vi-VN") + "đ";
export const num = (x: number, d = 0) => (Math.round(x * 10 ** d) / 10 ** d).toLocaleString("vi-VN");

/** Tiền rút gọn cho ô số liệu: 565k, 2,28tr */
export const moneyShort = (n: number) =>
  n >= 1e6 ? `${(Math.round(n / 1e4) / 100).toLocaleString("vi-VN")}tr` : n >= 1e3 ? `${Math.round(n / 1e3).toLocaleString("vi-VN")}k` : `${Math.round(n)}đ`;
