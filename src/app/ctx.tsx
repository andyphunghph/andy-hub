import React, { createContext, useContext, useEffect, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { Vault } from "../core/vault";
import type { Settings } from "../core/settings";

export interface Ctx {
  vault: Vault;
  settings: Settings;
  saveSettings: (s: Settings) => Promise<void>;
  go: (id: string) => void;
  /** Mở bảng ghi nhanh: "task" = thêm việc vào Phải làm hôm nay, "note" = Ghi chú.md (kèm tag) */
  capture: (mode?: "task" | "note", tag?: string) => void;
  /** Ngày đang xem ở màn hình Hôm nay (YYYY-MM-DD) */
  date: string;
  openDay: (date: string) => void;
  toast: (msg: string, err?: boolean) => void;
  /** File .md đang mở trong trình soạn thảo ("" = không) */
  file: string;
  /** Mở một file .md để đọc/sửa; "" = đóng và quay lại màn hình trước */
  openFile: (path: string) => void;
}

export const AppCtx = createContext<Ctx>(null as any);
export const useApp = () => useContext(AppCtx);

/** Số phiên bản tăng mỗi khi vault được ghi → dùng làm dependency để vẽ lại */
export function useVaultVersion() {
  const { vault } = useApp();
  const [v, set] = useState(vault.version);
  useEffect(() => vault.onChange(() => set(vault.version)), [vault]);
  return v;
}

// ---------- Module ----------
// Mỗi chức năng là một module độc lập. Thêm module mới: tạo thư mục trong src/modules,
// khai báo một AppModule rồi thêm vào src/modules/registry.ts.
export interface AppModule {
  id: string;
  title: string;
  icon: LucideIcon;
  color: string; // tên biến màu trong styles.css: todo, money, food, idea, prob, sol, note, book, health, tuvi, ai
  status: "ready";
  description: string;
  Page?: React.FC;
  /** Thẻ nhỏ hiện trên Trang chủ (không bắt buộc) */
  Widget?: React.FC;
}
