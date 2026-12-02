// Trang kế hoạch ngày — cùng định dạng với trang chủ Obsidian (90 Hệ thống/scripts/planner.js).
// File: 10 Lưu trữ/Kế hoạch ngày/YYYY-MM-DD.md
//   • frontmatter: ý định, năng lượng, tập trung, thắng lợi, 3 câu cuối ngày, coach, 3 việc ngày mai, biết ơn, khung giờ gio-6…gio-20, tự chăm sóc
//   • thân: ## Phải làm hôm nay (⭐ = 3 ưu tiên) · ## Để sau / Giao việc · ## Một ngày nào đó

import { Vault } from "../vault";
import { P } from "./paths";
import { FmValue, readFm, setFm } from "./fm";
import { ymd } from "../md";

export const SEC = { must: "## Phải làm hôm nay", later: "## Để sau / Giao việc", some: "## Một ngày nào đó" } as const;
export type SecKey = keyof typeof SEC;
export const STAR = "⭐";
export const MAXSTAR = 3;
export const SLOTS = [6, 8, 10, 12, 14, 16, 18, 20].map(h => ({ k: String(h), label: `${h}h–${h + 2}h`, h }));
export const CARE = [
  { k: "nuoc", label: "Uống nước", max: 8 },
  { k: "van-dong", label: "Vận động" },
  { k: "chanh-niem", label: "Khoảnh khắc chánh niệm" },
  { k: "ngu-ngon", label: "Ngủ ngon" },
];
export const QUESTIONS = [
  { k: "dang-gia", label: "Điều gì hôm nay là đáng giá nhất?" },
  { k: "sai-lam", label: "Sai lầm lớn nhất của hôm nay là gì?" },
  { k: "lam-lai", label: "Nếu được làm lại, tôi sẽ thay đổi điều gì?" },
];
export const ENERGY = [
  { k: "thap", label: "Thấp", color: "#f4a7a7" },
  { k: "vua", label: "Vừa", color: "#f6d58e" },
  { k: "cao", label: "Cao", color: "#5f7a5a" },
];

export const dayPath = (date: string) => `${P.DAY_DIR}/${date}.md`;

export interface Task {
  raw: string;
  done: boolean;
  star: boolean;
  label: string;
}
export interface Day {
  date: string;
  path: string;
  fm: Record<string, FmValue>;
  must: Task[];
  later: Task[];
  some: Task[];
}

/** Các dòng (đã trim, bỏ dòng trống) dưới đúng heading */
export function sectionLines(text: string, head: string): string[] {
  const out: string[] = [];
  let on = false;
  for (const l of text.split(/\r?\n/)) {
    if (/^##\s/.test(l)) {
      on = l.trim() === head;
      continue;
    }
    if (on && l.trim()) out.push(l.trim());
  }
  return out;
}

export const cleanLabel = (s: string) =>
  s
    .replace(/\s*✅.*$/, "")
    .replace(/\s*⭐/g, "")
    .replace(/\s*➕\s*\d{4}-\d{2}-\d{2}/, "")
    .trim();

export function tasksOf(text: string, key: SecKey): Task[] {
  return sectionLines(text, SEC[key])
    .map(l => {
      const m = l.match(/^- \[( |x|X)\] (.*)$/);
      if (!m) return null;
      return { raw: l, done: m[1] !== " ", star: m[2].includes(STAR), label: cleanLabel(m[2]) };
    })
    .filter(Boolean) as Task[];
}

export function parseDay(date: string, text: string): Day {
  return { date, path: dayPath(date), fm: readFm(text), must: tasksOf(text, "must"), later: tasksOf(text, "later"), some: tasksOf(text, "some") };
}

const TEMPLATE_KEYS = ["y-dinh", "nang-luong", "tap-trung", "thang-loi", "dang-gia", "sai-lam", "lam-lai", "coach", "ngay-mai-1", "ngay-mai-2", "ngay-mai-3", "biet-on-1", "biet-on-2", "biet-on-3"];

function template(date: string, carry: Record<SecKey, string[]>) {
  return (
    `---\nloai: ke-hoach-ngay\nngay: ${date}\n${TEMPLATE_KEYS.map(k => `${k}: `).join("\n")}\nnuoc: 0\n---\n` +
    `${SEC.must}\n${carry.must.join("\n")}\n\n${SEC.later}\n${carry.later.join("\n")}\n\n${SEC.some}\n${carry.some.join("\n")}\n`
  );
}

/** Ngày gần nhất trước `date` có trang kế hoạch */
export async function previousDay(vault: Vault, date: string): Promise<string | null> {
  const names = (await vault.list(P.DAY_DIR))
    .filter(f => !f.isDir && /^\d{4}-\d{2}-\d{2}\.md$/.test(f.name))
    .map(f => f.name.slice(0, 10))
    .filter(n => n < date)
    .sort();
  return names.length ? names[names.length - 1] : null;
}

export async function listDays(vault: Vault): Promise<string[]> {
  return (await vault.list(P.DAY_DIR))
    .filter(f => !f.isDir && /^\d{4}-\d{2}-\d{2}\.md$/.test(f.name))
    .map(f => f.name.slice(0, 10))
    .sort()
    .reverse();
}

/**
 * Bảo đảm trang của ngày tồn tại (chỉ tạo cho hôm nay hoặc ngày tới):
 * 1. Chưa có → tạo từ mẫu, mang theo việc chưa xong của ngày gần nhất (bỏ ⭐).
 * 2. Có file nhưng thiếu frontmatter (do Telegram/QuickAdd tạo trước) → dựng lại cho đủ, giữ việc đã có.
 * 3. "3 việc quan trọng ngày mai" của ngày trước → thành 3 ưu tiên ⭐ (một lần, đánh dấu da-nhan-uu-tien).
 */
export async function ensureDay(vault: Vault, date: string): Promise<void> {
  const path = dayPath(date);
  const cur = await vault.read(path, 0);
  const prev = await previousDay(vault, date);
  const prevText = prev ? await vault.read(dayPath(prev), 0) : "";
  if (!/^loai:\s*ke-hoach-ngay/m.test(cur)) {
    const carry: Record<SecKey, string[]> = { must: [], later: [], some: [] };
    for (const k of Object.keys(SEC) as SecKey[]) {
      carry[k] = sectionLines(prevText, SEC[k])
        .filter(l => /^- \[ \]/.test(l))
        .map(l => l.replace(/\s*⭐/g, ""));
      if (cur) carry[k].push(...sectionLines(cur, SEC[k]).filter(l => /^- \[/.test(l)));
    }
    await vault.update(path, t => (/^loai:\s*ke-hoach-ngay/m.test(t) ? t : template(date, carry)));
  }
  const fm = readFm(await vault.read(path, 0));
  if (fm["da-nhan-uu-tien"]) return;
  const pf = readFm(prevText);
  const want = [1, 2, 3].map(n => String(pf[`ngay-mai-${n}`] ?? "").trim()).filter(Boolean);
  await vault.update(path, t => {
    if (readFm(t)["da-nhan-uu-tien"]) return t;
    if (want.length) {
      const ls = t.split("\n");
      let i = ls.findIndex(x => x.trim() === SEC.must);
      if (i < 0) {
        ls.push("", SEC.must);
        i = ls.length - 1;
      }
      const add: string[] = [];
      for (const w of want) {
        const j = ls.findIndex((x, k) => k > i && /^- \[ \] /.test(x.trim()) && cleanLabel(x.trim().slice(6)).toLowerCase() === w.toLowerCase());
        if (j >= 0) {
          const [x] = ls.splice(j, 1);
          add.push(x.trim().includes(STAR) ? x.trim() : `${x.trim()} ${STAR}`);
        } else add.push(`- [ ] ${w} ${STAR}`);
      }
      ls.splice(i + 1, 0, ...add);
      t = ls.join("\n");
    }
    return setFm(t, "da-nhan-uu-tien", true);
  });
}

export async function loadDay(vault: Vault, date: string, create = true): Promise<Day | null> {
  if (create && date === ymd()) await ensureDay(vault, date); // chỉ tạo trang hôm nay (tạo trước ngày mai sẽ mang theo việc chưa kịp tick)
  const text = await vault.read(dayPath(date));
  if (!text) return null;
  return parseDay(date, text);
}

// ---------- Ghi ----------
export const setField = (vault: Vault, date: string, key: string, value: FmValue) => vault.update(dayPath(date), t => setFm(t, key, value));

const replaceLine = (t: string, raw: string, next: string | null) => {
  const ls = t.split("\n");
  const i = ls.findIndex(l => l.trim() === raw);
  if (i < 0) return t;
  if (next === null) ls.splice(i, 1);
  else ls[i] = next;
  return ls.join("\n");
};

export function toggleTask(vault: Vault, date: string, task: Task, done: boolean) {
  const body = task.raw.slice(6).replace(/\s*✅.*$/, "");
  return vault.update(dayPath(date), t => replaceLine(t, task.raw, done ? `- [x] ${body} ✅ ${ymd()}` : `- [ ] ${body}`));
}

export function starTask(vault: Vault, date: string, task: Task, on: boolean) {
  const next = on ? task.raw.replace(/(\s*✅.*)?$/, m => ` ${STAR}` + m) : task.raw.replace(/\s*⭐/g, "");
  return vault.update(dayPath(date), t => replaceLine(t, task.raw, next));
}

export function removeTask(vault: Vault, date: string, task: Task) {
  return vault.update(dayPath(date), t => replaceLine(t, task.raw, null));
}

export function addTask(vault: Vault, date: string, key: SecKey, text: string, star = false) {
  const line = `- [ ] ${text.replace(/\s+/g, " ").trim()}${star ? " " + STAR : ""}`;
  return vault.update(dayPath(date), t => {
    const ls = t.split("\n");
    let i = ls.findIndex(x => x.trim() === SEC[key]);
    if (i < 0) {
      while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
      ls.push("", SEC[key]);
      i = ls.length - 1;
    }
    let j = i + 1;
    while (j < ls.length && !/^##\s/.test(ls[j]) && ls[j].trim()) j++;
    ls.splice(j, 0, line);
    return ls.join("\n");
  });
}

// ---------- Viết tự do: thân trang, mục "## Viết tự do" (giống trang chủ Obsidian) ----------
export const FREE = "## Viết tự do";

/** Nội dung dưới "## Viết tự do" (giữ dòng trống), tới heading ## kế tiếp */
export function freeText(text: string): string {
  const ls = text.split(/\r?\n/);
  const i = ls.findIndex(l => l.trim() === FREE);
  if (i < 0) return "";
  let j = i + 1;
  while (j < ls.length && !/^##\s/.test(ls[j])) j++;
  return ls.slice(i + 1, j).join("\n").trim();
}

export function setFreeText(text: string, v: string): string {
  const ls = text.split("\n");
  const i = ls.findIndex(l => l.trim() === FREE);
  if (i < 0) {
    while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
    ls.push("", FREE, v, "");
    return ls.join("\n");
  }
  let j = i + 1;
  while (j < ls.length && !/^##\s/.test(ls[j])) j++;
  ls.splice(i + 1, j - i - 1, v, ...(j < ls.length ? [""] : []));
  return ls.join("\n");
}

export const saveFree = (vault: Vault, date: string, v: string) => vault.update(dayPath(date), t => setFreeText(t, v.replace(/\s+$/, "")));
