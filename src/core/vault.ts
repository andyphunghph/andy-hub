// Lớp trên cùng để đọc/ghi vault: có bộ nhớ đệm, ghi an toàn (đọc mới → sửa → ghi kèm phiên bản, thử lại nếu xung đột)
// và báo cho giao diện vẽ lại sau mỗi lần ghi.

import { ConflictError, StorageAdapter } from "./storage/types";

type Listener = () => void;

export class Vault {
  private cache = new Map<string, { text: string; rev?: string; at: number }>();
  private listeners = new Set<Listener>();
  version = 0;

  constructor(public store: StorageAdapter) {}

  onChange(fn: Listener) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  private emit() {
    this.lists.clear();
    this.version++;
    this.listeners.forEach(f => f());
  }

  /** Đọc file (dùng bộ nhớ đệm trong maxAge ms). Trả "" nếu không có file. */
  async read(path: string, maxAge = 30_000): Promise<string> {
    const c = this.cache.get(path);
    if (c && Date.now() - c.at < maxAge) return c.text;
    const r = await this.store.read(path);
    const text = r ? r.text.replace(/\r\n/g, "\n") : "";
    this.cache.set(path, { text, rev: r?.rev, at: Date.now() });
    return text;
  }

  async exists(path: string) {
    return (await this.store.read(path)) !== null;
  }

  /** Sửa file: fn nhận nội dung mới nhất, trả nội dung mới (trả nguyên thì không ghi). */
  async update(path: string, fn: (text: string) => string, initial = ""): Promise<string> {
    for (let attempt = 0; attempt < 4; attempt++) {
      const r = await this.store.read(path);
      const before = r ? r.text.replace(/\r\n/g, "\n") : initial;
      const after = fn(before);
      if (r && after === before) return before;
      try {
        const { rev } = await this.store.write(path, after, r?.rev);
        this.cache.set(path, { text: after, rev, at: Date.now() });
        this.emit();
        return after;
      } catch (e) {
        if (!(e instanceof ConflictError)) throw e;
        await new Promise(res => setTimeout(res, 300 * (attempt + 1)));
      }
    }
    throw new Error(`Không ghi được ${path} vì file liên tục bị sửa ở nơi khác. Thử lại sau.`);
  }

  async write(path: string, text: string) {
    const { rev } = await this.store.write(path, text);
    this.cache.set(path, { text, rev, at: Date.now() });
    this.emit();
  }

  private lists = new Map<string, { items: Awaited<ReturnType<StorageAdapter["list"]>>; at: number }>();
  /** Liệt kê thư mục (đệm 60 giây; ghi file mới sẽ xóa đệm) */
  async list(dir: string, maxAge = 60_000) {
    const c = this.lists.get(dir);
    if (c && Date.now() - c.at < maxAge) return c.items;
    const items = await this.store.list(dir);
    this.lists.set(dir, { items, at: Date.now() });
    return items;
  }

  /** Xóa bộ nhớ đệm để lần đọc sau lấy dữ liệu mới từ kho */
  refresh() {
    this.cache.clear();
    this.lists.clear();
    this.emit();
  }
}
