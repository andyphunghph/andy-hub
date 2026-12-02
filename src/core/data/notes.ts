// Ghi chú.md — một file cho mọi ghi chú, dòng mới nhất ở trên, phân loại bằng tag.
// Dòng:  - YYYY-MM-DD HH:mm · nội dung #tag      (chi tiêu: - … · [chi:: 45k] · cà phê #chitieu)

import { Vault } from "../vault";
import { P } from "./paths";
import { hm, ymd } from "../md";

export interface Note {
  date: string;
  time: string;
  text: string; // phần hiển thị (đã bỏ tag, [chi::], [loai::])
  tags: string[];
  amount: number; // chi tiêu (đồng), 0 nếu không có
  raw: string;
}

const RE = /^- (\d{4}-\d{2}-\d{2})(?: (\d{1,2}:\d{2}))? · (.*)$/;
const TAG_RE = /#[\p{L}\d_-]+/gu;

/** "45k" "45.000" "1tr2" "1,5tr" "2m" "45" (=45k) → đồng */
export function parseAmount(tok: string): number {
  const s = String(tok).toLowerCase().replace(/\s|đ|vnd|vnđ/g, "");
  let m = s.match(/^(\d+)tr(\d+)$/);
  if (m) return +m[1] * 1e6 + +m[2] * 10 ** (6 - m[2].length);
  m = s.match(/^(\d+(?:[.,]\d+)?)(k|tr|m|triệu|nghìn|ngàn)$/);
  if (m) return parseFloat(m[1].replace(",", ".")) * (["k", "nghìn", "ngàn"].includes(m[2]) ? 1e3 : 1e6);
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return +s.replace(/[.,]/g, "");
  if (/^\d+$/.test(s)) return +s < 1000 ? +s * 1000 : +s;
  return 0;
}

export function parseNotes(raw: string): Note[] {
  const out: Note[] = [];
  let on = false;
  for (const l of raw.split(/\r?\n/)) {
    if (/^##\s/.test(l)) {
      on = l.trim() === "## Danh sách";
      continue;
    }
    const m = on && l.match(RE);
    if (!m) continue;
    const body = m[3];
    const chi = body.match(/\[chi::\s*([^\]]+)\]/);
    out.push({
      date: m[1],
      time: m[2] || "",
      tags: (body.match(TAG_RE) || []).map(t => t.slice(1)),
      amount: chi ? parseAmount(chi[1]) : 0,
      text: body
        .replace(/\[chi::\s*([^\]]+)\]\s*·?\s*/, "")
        .replace(/\[loai::\s*([^\]]+)\]\s*·?\s*/, "")
        .replace(TAG_RE, "")
        .replace(/\s*·\s*$/, "")
        .replace(/\s+/g, " ")
        .trim(),
      raw: l,
    });
  }
  return out.sort((a, b) => (b.date + b.time.padStart(5, "0")).localeCompare(a.date + a.time.padStart(5, "0")));
}

export async function notes(vault: Vault) {
  return parseNotes(await vault.read(P.NOTES));
}

/** Dòng sẽ ghi (chưa ghi) — tách để kiểm thử */
export function noteLine(text: string, tag: string, now = new Date()) {
  let v = text.replace(/\r?\n+/g, " · ").replace(/\s+/g, " ").trim();
  let t = tag;
  if (/#chitieu\b/.test(v)) {
    t = "chitieu";
    v = v.replace(/\s*#chitieu\b/, "").trim();
  }
  if (t === "chitieu" && !/\[chi::/.test(v)) {
    const m = v.match(/(^|\s)(\d[\d.,]*\s?(k|tr|m|đ)?\d*)(?=\s|$)/i);
    if (m && parseAmount(m[2])) v = `[chi:: ${m[2].replace(/\s/g, "")}] · ${v.replace(m[0], " ").replace(/\s+/g, " ").trim()}`;
  }
  const has = new RegExp(`#${t}(\\s|$)`).test(v) || (t !== "chitieu" && /(^|\s)#(ghichu|ytuong|vande|giaiphap|congviec|chitieu|suckhoe)(\s|$)/.test(v));
  return `- ${ymd(now)} ${hm(now)} · ${v}${has ? "" : " #" + t}`;
}

export async function addNote(vault: Vault, text: string, tag = "ghichu") {
  const line = noteLine(text, tag);
  await vault.update(
    P.NOTES,
    t => {
      const ls = t.split("\n");
      const i = ls.findIndex(x => x.trim() === "## Danh sách");
      if (i < 0) {
        while (ls.length && !ls[ls.length - 1].trim()) ls.pop();
        ls.push("", "## Danh sách", line);
      } else ls.splice(i + 1, 0, line);
      return ls.join("\n");
    },
    "# Ghi chú\n\n## Danh sách\n"
  );
  return line;
}

export async function removeNote(vault: Vault, raw: string) {
  await vault.update(P.NOTES, t => {
    const ls = t.split("\n");
    const i = ls.indexOf(raw);
    if (i >= 0) ls.splice(i, 1);
    return ls.join("\n");
  });
}
