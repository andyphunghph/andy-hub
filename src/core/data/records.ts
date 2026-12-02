// Thói quen — dùng chung dữ liệu với plugin Habits (thư mục Habits/, records trong frontmatter)
import { Vault } from "../vault";
import { frontmatter, ymd } from "../md";
import { P } from "./paths";

export interface Habit {
  path: string;
  name: string;
  group: string;
  records: Record<string, string>;
  streak: number;
  doneToday: boolean;
}

export async function habits(vault: Vault): Promise<Habit[]> {
  const files = (await vault.list(P.HABITS)).filter(f => !f.isDir && f.name.endsWith(".md"));
  const out: Habit[] = [];
  const today = ymd();
  for (const f of files) {
    const path = `${P.HABITS}/${f.name}`;
    const fm = frontmatter(await vault.read(path)).data;
    if (String(fm.habit) !== "true") continue;
    const records: Record<string, string> = typeof fm.records === "object" && fm.records ? fm.records : {};
    let streak = 0;
    const d = new Date();
    if (!records[today]) d.setDate(d.getDate() - 1);
    while (records[ymd(d)] && records[ymd(d)] !== "0") {
      streak++;
      d.setDate(d.getDate() - 1);
    }
    out.push({ path, name: f.name.replace(/\.md$/, ""), group: fm.group || "", records, streak, doneToday: !!records[today] && records[today] !== "0" });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

export async function toggleHabit(vault: Vault, path: string, date = ymd()) {
  await vault.update(path, data => {
    const m = data.match(/^---\n([\s\S]*?)\n---/);
    if (!m) return data;
    const lines = m[1].split("\n");
    let r = lines.findIndex(l => /^records:/.test(l));
    if (r < 0) {
      lines.push("records:");
      r = lines.length - 1;
    } else if (/^records:\s*\{\s*\}\s*$/.test(lines[r])) lines[r] = "records:";
    let end = r + 1;
    while (end < lines.length && /^\s+/.test(lines[end])) end++;
    const idx = lines.slice(r + 1, end).findIndex(l => l.trim().startsWith(date + ":"));
    if (idx >= 0) lines.splice(r + 1 + idx, 1);
    else {
      const rec = lines.slice(r + 1, end);
      rec.push(`  ${date}: 1`);
      rec.sort();
      lines.splice(r + 1, end - r - 1, ...rec);
    }
    return data.replace(m[0], `---\n${lines.join("\n")}\n---`);
  });
}

