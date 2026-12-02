// Google Calendar qua Apps Script (cùng cầu nối với trang chủ Obsidian).
// Link Ứng dụng web nằm ở thuộc tính "url" của 90 Hệ thống/Google Calendar.md.
// Gọi thẳng từ trình duyệt (Apps Script trả CORS cho GET).

import { Vault } from "../vault";
import { P } from "./paths";
import { readFm } from "./fm";

export interface GEvent {
  id: string;
  title: string;
  start: string; // HH:mm
  end: string;
  slot: string; // "" nếu không do Obsidian/app tạo
}

export async function gcalUrl(vault: Vault): Promise<string> {
  return String(readFm(await vault.read(P.GCAL))["url"] ?? "").trim();
}

async function call(url: string, params: Record<string, string>) {
  const u = url + (url.includes("?") ? "&" : "?") + new URLSearchParams(params).toString();
  const r = await fetch(u, { redirect: "follow" });
  const j = await r.json();
  if (!j || j.error) throw new Error(j?.error || "Không đọc được Google Calendar");
  return j;
}

export async function gcalList(url: string, date: string): Promise<GEvent[]> {
  return (await call(url, { action: "list", date })).events || [];
}

export async function gcalSet(url: string, date: string, slot: string, title: string) {
  return call(url, { action: "set", date, slot, title });
}

/** Khung giờ (6, 8, … 20) chứa giờ bắt đầu */
export const slotOf = (hhmm: string) => {
  const h = +hhmm.slice(0, 2);
  return String(h < 6 ? 6 : h >= 22 ? 20 : h - (h % 2));
};
