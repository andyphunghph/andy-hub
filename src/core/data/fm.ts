// Đọc / ghi frontmatter YAML đơn giản theo cách Obsidian lưu (giá trị một dòng, chuỗi có ngoặc kép, khối nhiều dòng "|-").
// Chỉ sửa đúng một khóa, giữ nguyên phần còn lại của file.

export type FmValue = string | number | boolean | null;

const FM_RE = /^---\n([\s\S]*?)\n---(\n|$)/;

function scalar(v: string): FmValue {
  v = v.trim();
  if (v === "" || v === "null" || v === "~") return null;
  if (v === "true") return true;
  if (v === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith('"')) {
    try {
      return JSON.parse(v);
    } catch {
      return v.slice(1, -1);
    }
  }
  if (v.startsWith("'") && v.endsWith("'")) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

/** Frontmatter → object (khóa cấp 1; danh sách/khối lồng nhau được bỏ qua trừ khối chữ "|"/">") */
export function readFm(raw: string): Record<string, FmValue> {
  const m = raw.replace(/\r\n/g, "\n").match(FM_RE);
  const out: Record<string, FmValue> = {};
  if (!m) return out;
  const lines = m[1].split("\n");
  for (let i = 0; i < lines.length; i++) {
    const top = lines[i].match(/^([\w-]+):\s?(.*)$/);
    if (!top) continue;
    const [, k, v] = top;
    const block = v.trim().match(/^([|>])([+-]?)$/);
    if (block) {
      const body: string[] = [];
      while (i + 1 < lines.length && (/^\s+/.test(lines[i + 1]) || lines[i + 1] === "")) body.push(lines[++i]);
      const ind = Math.min(...body.filter(l => l.trim()).map(l => l.match(/^\s*/)![0].length), 99);
      const txt = body.map(l => l.slice(ind));
      out[k] = block[1] === ">" ? txt.join(" ").trim() : txt.join("\n").replace(/\n+$/, "");
      continue;
    }
    out[k] = scalar(v);
  }
  return out;
}

/** Giá trị → YAML (một hoặc nhiều dòng) */
function dump(k: string, v: FmValue): string[] {
  if (v === null || v === undefined || v === "") return [`${k}: `];
  if (typeof v === "boolean" || typeof v === "number") return [`${k}: ${v}`];
  const s = String(v);
  if (s.includes("\n")) return [`${k}: |-`, ...s.split("\n").map(l => "  " + l)];
  if (/^[\s"'#&*!|>%@`{}[\],?-]|: | #|^(true|false|null|~|-?\d+(\.\d+)?)$|\s$/.test(s)) return [`${k}: ${JSON.stringify(s)}`];
  return [`${k}: ${s}`];
}

/** Đặt một khóa trong frontmatter (thêm nếu chưa có, tạo frontmatter nếu file chưa có) */
export function setFm(raw: string, key: string, value: FmValue): string {
  raw = raw.replace(/\r\n/g, "\n");
  const m = raw.match(FM_RE);
  if (!m) return `---\n${dump(key, value).join("\n")}\n---\n${raw}`;
  const lines = m[1].split("\n");
  const i = lines.findIndex(l => new RegExp(`^${key.replace(/[-]/g, "\\-")}:`).test(l));
  const repl = dump(key, value);
  if (i >= 0) {
    let j = i + 1;
    while (j < lines.length && (/^\s+/.test(lines[j]) || (lines[j] === "" && j + 1 < lines.length && /^\s+/.test(lines[j + 1])))) j++;
    lines.splice(i, j - i, ...repl);
  } else lines.push(...repl);
  return raw.replace(m[0], `---\n${lines.join("\n")}\n---${m[2]}`);
}
