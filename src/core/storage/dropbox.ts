// Đọc/ghi vault trực tiếp trên Dropbox — nơi Remotely Save đồng bộ vault của Obsidian.
// Đăng nhập bằng OAuth PKCE "không chuyển hướng": Dropbox hiện một mã, người dùng dán mã vào app.
// Không cần máy chủ, không cần App secret; chỉ cần App key của một Dropbox app (quyền Full Dropbox).

import { AuthError, ConflictError, ListItem, ReadResult, StorageAdapter, joinPath } from "./types";

export interface DropboxConfig {
  appKey: string;
  refreshToken: string;
  /** Thư mục vault trên Dropbox, ví dụ "/Apps/remotely-save/Andy_Vault" */
  root: string;
}

const API = "https://api.dropboxapi.com";
const CONTENT = "https://content.dropboxapi.com";

// Header Dropbox-API-Arg chỉ nhận ASCII: chữ có dấu phải viết dạng \uXXXX
const asciiJson = (o: unknown) => JSON.stringify(o).replace(/[\u007f-￿]/g, c => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf as ArrayBuffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

export async function startDropboxLogin(appKey: string) {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
  const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  const url =
    "https://www.dropbox.com/oauth2/authorize?" +
    new URLSearchParams({
      client_id: appKey.trim(),
      response_type: "code",
      code_challenge: challenge,
      code_challenge_method: "S256",
      token_access_type: "offline",
    }).toString();
  return { url, verifier };
}

export async function finishDropboxLogin(appKey: string, code: string, verifier: string): Promise<string> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code: code.trim(),
      grant_type: "authorization_code",
      code_verifier: verifier,
      client_id: appKey.trim(),
    }).toString(),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok || !j.refresh_token) throw new AuthError(j.error_description || j.error || `Dropbox từ chối mã (${res.status})`);
  return j.refresh_token as string;
}

export class DropboxAdapter implements StorageAdapter {
  kind = "dropbox" as const;
  label = "Dropbox";
  private token = "";
  private expires = 0;

  constructor(private cfg: DropboxConfig) {}

  private async accessToken() {
    if (this.token && Date.now() < this.expires - 60_000) return this.token;
    const res = await fetch(`${API}/oauth2/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: this.cfg.refreshToken, client_id: this.cfg.appKey }).toString(),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.access_token) throw new AuthError("Phiên đăng nhập Dropbox đã hết hạn, hãy kết nối lại trong Cài đặt");
    this.token = j.access_token;
    this.expires = Date.now() + (j.expires_in || 14400) * 1000;
    return this.token;
  }

  private full(path: string) {
    return "/" + joinPath(this.cfg.root, path);
  }

  async read(path: string): Promise<ReadResult | null> {
    const res = await fetch(`${CONTENT}/2/files/download`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await this.accessToken()}`, "Dropbox-API-Arg": asciiJson({ path: this.full(path) }) },
    });
    if (res.status === 409) return null; // không có file
    if (res.status === 401) throw new AuthError("Dropbox từ chối truy cập");
    if (!res.ok) throw new Error(`Dropbox lỗi ${res.status} khi đọc ${path}`);
    let rev: string | undefined;
    try {
      rev = JSON.parse(res.headers.get("dropbox-api-result") || "{}").rev;
    } catch {
      /* bỏ qua */
    }
    return { text: await res.text(), rev };
  }

  async write(path: string, text: string, expectRev?: string) {
    const mode = expectRev ? { ".tag": "update", update: expectRev } : { ".tag": "overwrite" };
    const res = await fetch(`${CONTENT}/2/files/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        "Content-Type": "application/octet-stream",
        "Dropbox-API-Arg": asciiJson({ path: this.full(path), mode, autorename: false, mute: true }),
      },
      body: text,
    });
    if (res.status === 409) {
      const body = await res.text();
      if (/conflict/.test(body)) throw new ConflictError(path);
      throw new Error(`Dropbox không ghi được ${path}: ${body.slice(0, 200)}`);
    }
    if (!res.ok) throw new Error(`Dropbox lỗi ${res.status} khi ghi ${path}`);
    const j = await res.json().catch(() => ({}));
    return { rev: j.rev as string | undefined };
  }

  async list(dir: string): Promise<ListItem[]> {
    const out: ListItem[] = [];
    let res = await this.rpc("/2/files/list_folder", { path: this.full(dir) === "/" ? "" : this.full(dir), limit: 2000 });
    for (;;) {
      for (const e of res.entries || []) out.push({ name: e.name, isDir: e[".tag"] === "folder" });
      if (!res.has_more) break;
      res = await this.rpc("/2/files/list_folder/continue", { cursor: res.cursor });
    }
    return out;
  }

  private async rpc(endpoint: string, body: unknown) {
    const res = await fetch(`${API}${endpoint}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${await this.accessToken()}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.status === 409) return { entries: [], has_more: false };
    if (!res.ok) throw new Error(`Dropbox lỗi ${res.status}`);
    return res.json();
  }
}
