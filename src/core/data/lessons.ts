// Bài học: mỗi bài một file trong 10 Lưu trữ/Bài học/ (giống trang Bài học trong Obsidian).
import { Vault } from "../vault";
import { readFm } from "./fm";
import { ymd } from "../md";

export const LESSON_DIR = "10 Lưu trữ/Bài học";

export interface Lesson { path: string; title: string; date: string; topic: string; excerpt: string; words: number }

const safe = (s: string) => s.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 90);

export async function lessons(vault: Vault): Promise<Lesson[]> {
  const files = (await vault.list(LESSON_DIR)).filter(f => !f.isDir && f.name.endsWith(".md"));
  const out = await Promise.all(
    files.map(async f => {
      const path = `${LESSON_DIR}/${f.name}`;
      const t = await vault.read(path);
      const fm = readFm(t);
      const body = t.replace(/^---[\s\S]*?\n---\n?/, "").replace(/^# .*\n/m, "");
      const plain = body.replace(/^#+ .*$/gm, "").replace(/^\s*-\s*$/gm, "").replace(/\n{2,}/g, "\n").trim();
      return {
        path,
        title: f.name.replace(/\.md$/, "").replace(/^\d{4}-\d{2}-\d{2}\s*/, ""),
        date: String(fm.ngay || f.name.slice(0, 10)),
        topic: String(fm["chu-de"] ?? ""),
        excerpt: plain.slice(0, 200),
        words: plain.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length,
      };
    })
  );
  return out.sort((a, b) => b.date.localeCompare(a.date) || b.path.localeCompare(a.path));
}

export async function newLesson(vault: Vault, title: string, topic: string): Promise<string> {
  const d = ymd();
  let path = `${LESSON_DIR}/${d} ${safe(title)}.md`;
  for (let n = 2; await vault.exists(path); n++) path = `${LESSON_DIR}/${d} ${safe(title)} (${n}).md`;
  const body = `---\nloai: bai-hoc\nngay: ${d}\nchu-de: ${topic.trim() ? JSON.stringify(topic.trim()) : ""}\nnguon: \n---\n# ${title.trim()}\n\n## Nội dung\n\n\n## Điều tôi rút ra\n- \n\n## Áp dụng thế nào\n- \n`;
  await vault.write(path, body);
  return path;
}
