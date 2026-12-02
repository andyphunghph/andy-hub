// Cài đặt lưu trong trình duyệt (localStorage) của từng máy: kết nối Dropbox. Không lưu lên vault.

export interface Settings {
  storage: "dropbox" | "local" | "memory" | "";
  dropbox: { appKey: string; refreshToken: string; root: string };
}

export const DEFAULTS: Settings = {
  storage: "",
  dropbox: { appKey: "", refreshToken: "", root: "/Apps/remotely-save/Andy_Vault" },
};

const KEY = "andy-hub-settings";

export async function loadSettings(): Promise<Settings> {
  let s: any = {};
  try {
    s = JSON.parse(localStorage.getItem(KEY) || "{}");
  } catch {
    s = {};
  }
  return { storage: s.storage ?? DEFAULTS.storage, dropbox: { ...DEFAULTS.dropbox, ...(s.dropbox || {}) } };
}

export async function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* chế độ ẩn danh: bỏ qua */
  }
}
