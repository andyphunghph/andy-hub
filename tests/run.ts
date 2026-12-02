// Kiểm thử lớp dữ liệu v2 trên vault trong bộ nhớ (không ghi ra vault thật).
// Chạy: npx tsx tests/run.ts [thư mục vault để lấy thêm file thật, tùy chọn]
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";
import { MemoryAdapter } from "../src/core/storage/memory";
import { Vault } from "../src/core/vault";
import { ensureDay, loadDay, addTask, toggleTask, starTask, setField, dayPath } from "../src/core/data/day";
import { readFm, setFm } from "../src/core/data/fm";
import { addNote, notes, parseAmount, noteLine } from "../src/core/data/notes";
import { habits, toggleHabit } from "../src/core/data/records";
import { freeText, setFreeText, saveFree } from "../src/core/data/day";
import { lessons, newLesson } from "../src/core/data/lessons";
import { books } from "../src/core/data/books";
import { ymd, addDays } from "../src/core/md";

let fails = 0;
const ok = (c: unknown, msg: string) => {
  console.log((c ? "  ✓ " : "  ✗ ") + msg);
  if (!c) fails++;
};

const seed: Record<string, string> = {};
const ROOT = process.argv[2];
if (ROOT && existsSync(ROOT)) {
  const walk = (d: string) => {
    for (const n of readdirSync(d)) {
      const f = join(d, n);
      if (statSync(f).isDirectory()) {
        if (!n.startsWith(".") && n !== "backup") walk(f);
      } else if (n.endsWith(".md")) seed[relative(ROOT, f)] = readFileSync(f, "utf8");
    }
  };
  walk(ROOT);
}
const today = ymd();
const yest = ymd(addDays(new Date(), -1));
// Ngày hôm qua đúng như trang chủ Obsidian để lại (frontmatter do Obsidian ghi, có khối nhiều dòng)
seed[`10 Lưu trữ/Kế hoạch ngày/${yest}.md`] = `---
loai: ke-hoach-ngay
ngay: ${yest}
y-dinh: "Làm trước: nghĩ sau"
nang-luong: cao
tap-trung: 7
coach: |-
  Sáng: 25 phút báo cáo
  Chiều: gọi khách
ngay-mai-1: Gửi báo cáo khách hàng A
ngay-mai-2: Thu thập chứng từ bảo hiểm
ngay-mai-3:
nuoc: 3
gio-8: Báo cáo
da-nhan-uu-tien: true
---
## Phải làm hôm nay
- [x] Xong rồi ⭐ ✅ ${yest}
- [ ] Thu thập chứng từ bảo hiểm ⭐
- [ ] Gọi camera ➕ 2026-11-10

## Để sau / Giao việc
- [ ] Nhờ chị Hà

## Một ngày nào đó
- [ ] Học Excel
`;
seed["10 Lưu trữ/Ghi chú.md"] ??= "# Ghi chú\n\n> [!info] x\n\n## Danh sách\n- 2026-11-01 10:00 · cũ #ghichu\n- 2026-10-18 09:00 · [chi:: 100k] · [loai:: Ăn uống] · Winmart #chitieu\n";
seed["Habits/Reading.md"] ??= "---\nhabit: true\nrecords:\n  2026-11-01: 1\n---\n# Reading\n";

(async () => {
  const v = new Vault(new MemoryAdapter(seed));

  console.log("Frontmatter");
  const f0 = readFm(seed[`10 Lưu trữ/Kế hoạch ngày/${yest}.md`]);
  ok(f0["y-dinh"] === "Làm trước: nghĩ sau" && f0["coach"] === "Sáng: 25 phút báo cáo\nChiều: gọi khách" && f0["tap-trung"] === 7 && f0["da-nhan-uu-tien"] === true, "đọc chuỗi có ngoặc kép, khối |-, số, true");
  let t = setFm("---\na: 1\ncoach: |-\n  x\n  y\nb: 2\n---\nbody", "coach", "một dòng");
  ok(t === "---\na: 1\ncoach: một dòng\nb: 2\n---\nbody", "thay khối nhiều dòng bằng một dòng");
  t = setFm(t, "coach", "dòng 1\ndòng 2");
  ok(readFm(t)["coach"] === "dòng 1\ndòng 2" && readFm(t)["b"] === 2, "ghi khối nhiều dòng rồi đọc lại");
  ok(readFm(setFm(t, "y-dinh", "a: b #c"))["y-dinh"] === "a: b #c", "chuỗi có dấu : và # được bọc ngoặc kép");
  ok(readFm(setFm(t, "x", "12"))["x"] === "12", "chuỗi số giữ là chuỗi");

  console.log("Kế hoạch ngày");
  await ensureDay(v, today);
  const txt = await v.read(dayPath(today), 0);
  const d = await loadDay(v, today);
  ok(/^loai: ke-hoach-ngay/m.test(txt) && d!.fm["da-nhan-uu-tien"] === true, "tạo trang hôm nay có frontmatter + đánh dấu đã nhận ưu tiên");
  ok(d!.must[0].label === "Gửi báo cáo khách hàng A" && d!.must[0].star && d!.must[1].label === "Thu thập chứng từ bảo hiểm" && d!.must[1].star, "3 việc ngày mai → ⭐ đúng thứ tự, việc tồn trùng tên được đưa lên chứ không lặp");
  ok(d!.must.filter(x => x.label === "Thu thập chứng từ bảo hiểm").length === 1, "không trùng việc");
  ok(d!.must.some(x => x.label === "Gọi camera" && !x.star) && !d!.must.some(x => x.label === "Xong rồi"), "mang việc chưa xong (bỏ ⭐), bỏ việc đã xong");
  ok(d!.later[0]?.label === "Nhờ chị Hà" && d!.some[0]?.label === "Học Excel", "mang Để sau và Một ngày nào đó");
  await ensureDay(v, today);
  ok((await loadDay(v, today))!.must.length === d!.must.length, "chạy lại không nhân đôi");

  await addTask(v, today, "must", "Việc mới từ app");
  await addTask(v, today, "must", "Ưu tiên mới", true);
  let d2 = (await loadDay(v, today))!;
  const nv = d2.must.find(x => x.label === "Việc mới từ app")!;
  ok(nv && !nv.star && d2.must.find(x => x.label === "Ưu tiên mới")?.star, "thêm việc thường và việc ⭐");
  await toggleTask(v, today, nv, true);
  d2 = (await loadDay(v, today))!;
  const done = d2.must.find(x => x.label === "Việc mới từ app")!;
  ok(done.done && done.raw.includes(`✅ ${today}`), "tick xong ghi ✅ ngày: " + done.raw);
  await starTask(v, today, done, true);
  d2 = (await loadDay(v, today))!;
  ok(/⭐ ✅/.test(d2.must.find(x => x.label === "Việc mới từ app")!.raw), "gắn ⭐ trước ✅");
  await setField(v, today, "y-dinh", "Bình tĩnh: làm từng việc");
  await setField(v, today, "nang-luong", "cao");
  await setField(v, today, "tap-trung", 8);
  await setField(v, today, "gio-10", "Báo cáo khách hàng A");
  await setField(v, today, "coach", "Sáng: A\nChiều: B");
  await setField(v, today, "nuoc", 4);
  d2 = (await loadDay(v, today))!;
  ok(d2.fm["y-dinh"] === "Bình tĩnh: làm từng việc" && d2.fm["tap-trung"] === 8 && d2.fm["gio-10"] === "Báo cáo khách hàng A" && d2.fm["coach"] === "Sáng: A\nChiều: B" && d2.fm["nuoc"] === 4, "ghi các ô frontmatter rồi đọc lại");
  const raw = await v.read(dayPath(today), 0);
  ok(raw.includes("## Phải làm hôm nay") && raw.split("\n---\n").length >= 2, "thân trang còn nguyên");

  // File do Telegram tạo trước (thiếu frontmatter)
  const tm = ymd(addDays(new Date(), 1));
  await v.write(dayPath(tm), "## Phải làm hôm nay\n- [ ] Việc từ Telegram\n");
  await ensureDay(v, tm);
  const dt = (await loadDay(v, tm))!;
  ok(dt.fm["loai"] === "ke-hoach-ngay" && dt.must.some(x => x.label === "Việc từ Telegram") && dt.must.some(x => x.label === "Gọi camera"), "dựng lại trang thiếu frontmatter, giữ việc Telegram + mang việc tồn");

  console.log("Ghi chú");
  ok(parseAmount("45k") === 45000 && parseAmount("1tr2") === 1200000 && parseAmount("1,5tr") === 1500000 && parseAmount("45.000") === 45000 && parseAmount("45") === 45000, "đọc số tiền");
  ok(/· \[chi:: 45k\] · cà phê #chitieu$/.test(noteLine("45k cà phê", "chitieu")), "chi tiêu: " + noteLine("45k cà phê", "chitieu"));
  ok(/· cà phê \[chi:: 30k\]|· \[chi:: 30k\] · cà phê #chitieu$/.test(noteLine("cà phê 30k #chitieu", "ghichu")), "gõ #chitieu trong câu: " + noteLine("cà phê 30k #chitieu", "ghichu"));
  ok(/ý tưởng hay #ytuong$/.test(noteLine("ý tưởng hay #ytuong", "ghichu")), "tag gõ tay được giữ, không thêm tag thứ hai");
  await addNote(v, "Ghi chú từ app", "vande");
  await addNote(v, "50k gửi xe", "chitieu");
  const ns = await notes(v);
  ok(ns[0].tags.includes("chitieu") && ns[0].amount === 50000 && ns[1].text === "Ghi chú từ app", "ghi lên đầu Danh sách, đọc lại đúng thứ tự");
  const nt = await v.read("10 Lưu trữ/Ghi chú.md", 0);
  ok(nt.indexOf("## Danh sách") < nt.indexOf("Ghi chú từ app") && nt.includes("> [!info]"), "chèn dưới ## Danh sách, giữ phần đầu file");
  ok(ns.some(n => n.amount === 100000 && n.text === "Winmart"), "đọc dòng chi tiêu cũ có [loai::]");

  console.log("Thói quen");
  const hs = await habits(v);
  if (hs.length) {
    await toggleHabit(v, hs[0].path);
    ok((await habits(v))[0].doneToday !== hs[0].doneToday, "tick thói quen " + hs[0].name);
  } else ok(true, "(không có Habits)");

  console.log("Viết tự do");
  const t0 = "---\na: 1\n---\n## Phải làm hôm nay\n- [ ] x\n\n## Một ngày nào đó\n";
  const t1 = setFreeText(t0, "Dòng 1\n\nĐoạn 2");
  ok(freeText(t1) === "Dòng 1\n\nĐoạn 2" && t1.includes("## Một ngày nào đó\n\n## Viết tự do"), "thêm mục Viết tự do ở cuối, giữ dòng trống");
  const t2 = setFreeText(t1 + "## Khác\nz\n", "Mới");
  ok(freeText(t2) === "Mới" && t2.includes("## Khác\nz"), "thay nội dung, giữ mục sau");
  await saveFree(v, today, "Nhật ký thử");
  ok(freeText(await v.read(dayPath(today), 0)) === "Nhật ký thử", "lưu Viết tự do vào trang ngày");

  console.log("Bài học");
  const lp = await newLesson(v, "Thử: bài/học", "Coach");
  const ls = await lessons(v);
  ok(ls.some(l => l.path === lp && l.topic === "Coach"), "tạo bài học mới, đọc lại được chủ đề");
  ok(!/[:/]/.test(lp.split("/").pop()!.replace(/\.md$/, "")), "tên file bỏ ký tự cấm");

  console.log("Sách");
  const bs = await books(v);
  ok(Array.isArray(bs), `đọc thư mục Books (${bs.length} cuốn${bs[0] ? ", " + bs[0].name + " " + bs[0].done + "/" + bs[0].chapters.length : ""})`);

  console.log(fails ? `\n${fails} lỗi` : "\nTất cả đều qua");
  process.exit(fails ? 1 : 0);
})();
