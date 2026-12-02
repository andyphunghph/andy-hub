// Kho trong bộ nhớ: dùng để chạy thử app khi chưa kết nối vault, và cho kiểm thử tự động.

import { ConflictError, ListItem, ReadResult, StorageAdapter } from "./types";

export class MemoryAdapter implements StorageAdapter {
  kind = "memory" as const;
  label = "Dữ liệu dùng thử";
  private files = new Map<string, { text: string; rev: number }>();
  private n = 0;

  constructor(seed: Record<string, string> = {}) {
    for (const [k, v] of Object.entries(seed)) this.files.set(k, { text: v, rev: ++this.n });
  }

  async read(path: string): Promise<ReadResult | null> {
    const f = this.files.get(path);
    return f ? { text: f.text, rev: String(f.rev) } : null;
  }

  async write(path: string, text: string, expectRev?: string) {
    const f = this.files.get(path);
    if (expectRev && f && String(f.rev) !== expectRev) throw new ConflictError(path);
    const rev = ++this.n;
    this.files.set(path, { text, rev });
    return { rev: String(rev) };
  }

  async list(dir: string): Promise<ListItem[]> {
    const pre = dir ? dir.replace(/\/$/, "") + "/" : "";
    const seen = new Map<string, boolean>();
    for (const k of this.files.keys()) {
      if (!k.startsWith(pre)) continue;
      const rest = k.slice(pre.length).split("/");
      seen.set(rest[0], rest.length > 1 || seen.get(rest[0]) === true);
    }
    return [...seen].map(([name, isDir]) => ({ name, isDir }));
  }

  dump() {
    return Object.fromEntries([...this.files].map(([k, v]) => [k, v.text]));
  }
}
