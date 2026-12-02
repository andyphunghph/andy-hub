// Sách trong thư mục Books/<tên sách>/: mỗi chương một file "NN · Tên chương.md".
// Chương "xong" khi có ô "- [x] Đọc xong" (đúng quy ước trang chủ Obsidian).
import { Vault } from "../vault";

export interface Chapter { path: string; title: string; done: boolean }
export interface Book { name: string; chapters: Chapter[]; done: number; next?: Chapter }

const DIR = "Books";

export async function books(vault: Vault): Promise<Book[]> {
  const dirs = (await vault.list(DIR)).filter(f => f.isDir);
  const out: Book[] = [];
  for (const d of dirs) {
    const files = (await vault.list(`${DIR}/${d.name}`)).filter(f => !f.isDir && f.name.endsWith(".md") && !f.name.startsWith("_")).map(f => f.name).sort();
    const chapters = await Promise.all(
      files.map(async n => {
        const path = `${DIR}/${d.name}/${n}`;
        const t = await vault.read(path, 10 * 60_000);
        return { path, title: n.replace(/\.md$/, "").replace(/^\d+\s*·\s*/, ""), done: /^\s*>?\s*- \[[xX]\].*Đọc xong/m.test(t) };
      })
    );
    const done = chapters.filter(c => c.done).length;
    const last = chapters.map(c => c.done).lastIndexOf(true);
    out.push({ name: d.name, chapters, done, next: chapters.slice(last + 1).find(c => !c.done) || chapters.find(c => !c.done) });
  }
  // Sách đang đọc dở lên trước
  return out.sort((a, b) => Number(b.done > 0 && b.done < b.chapters.length) - Number(a.done > 0 && a.done < a.chapters.length));
}
