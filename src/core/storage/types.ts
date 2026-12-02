// Một "kho" là nơi chứa vault Obsidian: Dropbox (qua Remotely Save), thư mục trên máy tính, hoặc bộ nhớ (dùng thử).
// Mọi đường dẫn là đường dẫn tương đối trong vault, ví dụ "10 Lưu trữ/To-do.md".

export interface ReadResult {
  text: string;
  rev?: string; // phiên bản file, dùng để tránh ghi đè khi file vừa bị sửa ở nơi khác
}

export interface ListItem {
  name: string;
  isDir: boolean;
}

export interface StorageAdapter {
  kind: "dropbox" | "local" | "memory";
  label: string;
  /** null nếu file không tồn tại */
  read(path: string): Promise<ReadResult | null>;
  /** expectRev: nếu có, chỉ ghi khi file trên kho vẫn đúng phiên bản này (nếu không thì ném ConflictError) */
  write(path: string, text: string, expectRev?: string): Promise<{ rev?: string }>;
  list(dir: string): Promise<ListItem[]>;
}

export class ConflictError extends Error {
  constructor(path: string) {
    super(`File vừa được sửa ở nơi khác: ${path}`);
    this.name = "ConflictError";
  }
}

export class AuthError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = "AuthError";
  }
}

export const joinPath = (...parts: string[]) =>
  parts
    .filter(Boolean)
    .join("/")
    .replace(/\/{2,}/g, "/")
    .replace(/^\/+|\/+$/g, "");
