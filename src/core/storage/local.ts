// Đọc/ghi thẳng thư mục vault trên máy tính (Chrome / Edge), ví dụ D:\Andy_Vault\Andy_Vault.
// Dùng File System Access API; quyền truy cập được nhớ lại (IndexedDB), mỗi lần mở app chỉ cần bấm "Cho phép".

import { ConflictError, ListItem, ReadResult, StorageAdapter } from "./types";

type Dir = FileSystemDirectoryHandle;
const DB = "andy-hub";
const STORE = "handles";

function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    };
  });
}

export const localSupported = () => typeof (window as any).showDirectoryPicker === "function";

export async function pickVaultFolder(): Promise<Dir> {
  const h: Dir = await (window as any).showDirectoryPicker({ id: "andy-vault", mode: "readwrite" });
  await idb("readwrite", s => s.put(h, "vault"));
  return h;
}

export async function savedVaultFolder(): Promise<Dir | null> {
  try {
    return (await idb<Dir | undefined>("readonly", s => s.get("vault"))) || null;
  } catch {
    return null;
  }
}

/** "granted" | "prompt" | "denied" */
export async function folderPermission(h: Dir, ask: boolean): Promise<string> {
  const opts = { mode: "readwrite" };
  const anyH = h as any;
  let p = await anyH.queryPermission(opts);
  if (p !== "granted" && ask) p = await anyH.requestPermission(opts);
  return p;
}

export class LocalAdapter implements StorageAdapter {
  kind = "local" as const;
  label: string;
  constructor(private root: Dir) {
    this.label = `Thư mục ${root.name}`;
  }

  private async dir(parts: string[], create: boolean): Promise<Dir | null> {
    let d: Dir = this.root;
    for (const p of parts) {
      if (!p) continue;
      try {
        d = await d.getDirectoryHandle(p, { create });
      } catch {
        return null;
      }
    }
    return d;
  }

  private split(path: string) {
    const parts = path.split("/").filter(Boolean);
    return { dirs: parts.slice(0, -1), name: parts[parts.length - 1] };
  }

  async read(path: string): Promise<ReadResult | null> {
    const { dirs, name } = this.split(path);
    const d = await this.dir(dirs, false);
    if (!d) return null;
    try {
      const f = await (await d.getFileHandle(name)).getFile();
      return { text: await f.text(), rev: String(f.lastModified) };
    } catch {
      return null;
    }
  }

  async write(path: string, text: string, expectRev?: string) {
    const { dirs, name } = this.split(path);
    const d = (await this.dir(dirs, true))!;
    const fh = await d.getFileHandle(name, { create: true });
    if (expectRev) {
      const cur = String((await fh.getFile()).lastModified);
      if (cur !== expectRev) throw new ConflictError(path);
    }
    const w = await (fh as any).createWritable();
    await w.write(text);
    await w.close();
    return { rev: String((await fh.getFile()).lastModified) };
  }

  async list(dirPath: string): Promise<ListItem[]> {
    const d = await this.dir(dirPath.split("/").filter(Boolean), false);
    if (!d) return [];
    const out: ListItem[] = [];
    for await (const [name, h] of (d as any).entries()) out.push({ name, isDir: h.kind === "directory" });
    return out;
  }
}
