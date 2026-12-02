// Khung trang web Andy Hub: thanh bên (máy tính) / thanh dưới (điện thoại), mở vault từ Dropbox.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { CalendarDays, StickyNote, Plus, Library, RefreshCw, Cloud, FolderOpen, FlaskConical, Settings as Cog, GraduationCap, Repeat } from "lucide-react";
import { AppCtx, AppModule, Ctx } from "./ctx";
import { Vault } from "../core/vault";
import { Settings, loadSettings, saveSettings as persist } from "../core/settings";
import { DropboxAdapter } from "../core/storage/dropbox";
import { LocalAdapter, folderPermission, localSupported, pickVaultFolder, savedVaultFolder } from "../core/storage/local";
import { MemoryAdapter } from "../core/storage/memory";
import { demoVault } from "../core/demo";
import { MODULES } from "../modules/registry";
import { settingsModule, DropboxConnect } from "../modules/settings/Settings";
import { CaptureSheet } from "../modules/capture/Capture";
import { Card } from "../ui/kit";
import { ensureDay } from "../core/data/day";
import { ymd } from "../core/md";

const ALL: AppModule[] = [...MODULES, settingsModule];

type Boot = { kind: "loading" } | { kind: "setup" } | { kind: "permission"; handle: FileSystemDirectoryHandle } | { kind: "ready"; vault: Vault } | { kind: "error"; msg: string };

async function openStore(s: Settings): Promise<Boot> {
  const seed = (window as any).__ANDY_SEED__;
  if (seed) return { kind: "ready", vault: new Vault(new MemoryAdapter(seed)) };
  if (s.storage === "dropbox" && s.dropbox.refreshToken) return { kind: "ready", vault: new Vault(new DropboxAdapter(s.dropbox)) };
  if (s.storage === "local" && localSupported()) {
    const h = await savedVaultFolder();
    if (!h) return { kind: "setup" };
    if ((await folderPermission(h, false)) === "granted") return { kind: "ready", vault: new Vault(new LocalAdapter(h)) };
    return { kind: "permission", handle: h };
  }
  if (s.storage === "memory") return { kind: "ready", vault: new Vault(new MemoryAdapter(demoVault())) };
  return { kind: "setup" };
}

function Setup({ settings, save }: { settings: Settings; save: (s: Settings) => Promise<void> }) {
  return (
    <div className="main">
      <div className="wrap stack" style={{ maxWidth: 600, gap: 14 }}>
        <div style={{ textAlign: "center", padding: "18px 0 4px" }}>
          <div className="fp-t1" style={{ fontSize: 34 }}>
            KẾ HOẠCH
          </div>
          <div className="fp-t2" style={{ fontSize: 22 }}>
            TẬP TRUNG
          </div>
          <div className="tiny" style={{ marginTop: 8 }}>
            Andy Hub · trang web đọc và ghi thẳng vào vault Obsidian của bạn
          </div>
        </div>
        <Card title="Kết nối vault trên Dropbox" icon={<Cloud size={16} />}>
          <div className="stack">
            <details className="small">
              <summary style={{ cursor: "pointer", fontWeight: 600 }}>Chưa có App key? Tạo một lần (3 phút)</summary>
              <ol style={{ paddingLeft: 18, margin: "8px 0", lineHeight: 1.7 }}>
                <li>
                  Mở <a href="https://www.dropbox.com/developers/apps" target="_blank" rel="noopener">dropbox.com/developers/apps</a> → <b>Create app</b> → <b>Scoped access</b> → <b>Full Dropbox</b> → đặt tên bất kỳ.
                </li>
                <li>
                  Tab <b>Permissions</b>: tick <code>files.metadata.read</code>, <code>files.content.read</code>, <code>files.content.write</code> → <b>Submit</b>.
                </li>
                <li>
                  Tab <b>Settings</b>: chép <b>App key</b> (không cần App secret).
                </li>
                <li>Trong Obsidian › Remotely Save: kiểm tra không bật mật khẩu mã hóa.</li>
              </ol>
            </details>
            <DropboxConnect settings={settings} onDone={async s => (await save(s), location.reload())} />
          </div>
        </Card>
        <div className="row wrap" style={{ justifyContent: "center" }}>
          {localSupported() && (
            <button
              className="btn sm ghost"
              onClick={async () => {
                try {
                  await pickVaultFolder();
                  await save({ ...settings, storage: "local" });
                  location.reload();
                } catch {}
              }}
            >
              <FolderOpen size={15} /> Dùng thư mục vault trên máy tính
            </button>
          )}
          <button className="btn sm ghost" onClick={async () => (await save({ ...settings, storage: "memory" }), location.reload())}>
            <FlaskConical size={15} /> Xem thử với dữ liệu mẫu
          </button>
        </div>
      </div>
    </div>
  );
}

const TABS = [
  { id: "today", icon: CalendarDays, label: "Hôm nay" },
  { id: "notes", icon: StickyNote, label: "Ghi chú" },
  { id: "lessons", icon: GraduationCap, label: "Bài học" },
  { id: "library", icon: Library, label: "Thư viện" },
  { id: "more", icon: Cog, label: "Thêm" },
];

export default function App() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [boot, setBoot] = useState<Boot>({ kind: "loading" });
  const [page, setPage] = useState<string>(() => sessionStorage.getItem("page") || "today");
  const [cap, setCap] = useState<{ mode: "task" | "note"; tag?: string } | null>(null);
  const [date, setDate] = useState(ymd());
  const [file, setFile] = useState("");
  const fileFrom = useRef("files");
  const [toastMsg, setToast] = useState<{ msg: string; err?: boolean } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [more, setMore] = useState(false);
  const toastTimer = useRef<number>();

  useEffect(() => {
    loadSettings().then(async s => {
      setSettings(s);
      try {
        setBoot(await openStore(s));
      } catch (e: any) {
        setBoot({ kind: "error", msg: e.message });
      }
    });
  }, []);

  const toast = useCallback((msg: string, err?: boolean) => {
    setToast({ msg, err });
    clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), err ? 5000 : 2600);
  }, []);

  const go = useCallback((id: string) => {
    setPage(id);
    setMore(false);
    sessionStorage.setItem("page", id);
    window.scrollTo({ top: 0 });
  }, []);

  const save = useCallback(async (s: Settings) => {
    await persist(s);
    setSettings(s);
  }, []);

  const vault = boot.kind === "ready" ? boot.vault : null;

  // Mở trang: tạo trang hôm nay (mang việc tồn, 3 việc ngày mai → ưu tiên) giống Obsidian
  useEffect(() => {
    if (!vault) return;
    ensureDay(vault, ymd()).catch(e => console.warn(e));
  }, [vault]);

  // Quay lại tab sau một lúc: lấy dữ liệu mới từ Dropbox, sang ngày mới thì chuyển sang hôm nay
  useEffect(() => {
    if (!vault) return;
    let hidden = 0;
    const onVis = () => {
      if (document.hidden) hidden = Date.now();
      else if (hidden && Date.now() - hidden > 60_000) {
        vault.refresh();
        if (date < ymd()) setDate(ymd());
        ensureDay(vault, ymd()).catch(() => 0);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [vault, date]);

  if (!settings || boot.kind === "loading") return <div className="main empty">Đang mở vault…</div>;
  if (boot.kind === "setup") return <Setup settings={settings} save={save} />;
  if (boot.kind === "error")
    return (
      <div className="main">
        <div className="wrap banner warn">{boot.msg}</div>
        <Setup settings={settings} save={save} />
      </div>
    );
  if (boot.kind === "permission")
    return (
      <div className="main">
        <div className="wrap" style={{ maxWidth: 520 }}>
          <Card title="Cho phép mở thư mục vault">
            <div className="stack">
              <p className="muted" style={{ margin: 0 }}>
                Trình duyệt cần bạn xác nhận lại quyền đọc/ghi thư mục “{boot.handle.name}”.
              </p>
              <button
                className="btn primary block"
                onClick={async () => {
                  if ((await folderPermission(boot.handle, true)) === "granted") setBoot({ kind: "ready", vault: new Vault(new LocalAdapter(boot.handle)) });
                }}
              >
                <FolderOpen size={18} /> Cho phép
              </button>
              <button className="btn ghost block" onClick={async () => (await save({ ...settings, storage: "" }), location.reload())}>
                Chọn nguồn khác
              </button>
            </div>
          </Card>
        </div>
      </div>
    );

  const v = boot.vault;
  const openDay = (d: string) => (setDate(d), go("today"));
  const openFile = (p: string) => {
    if (p) {
      if (page !== "files") fileFrom.current = page;
      setFile(p);
      go("files");
    } else {
      setFile("");
      go(fileFrom.current || "files");
      fileFrom.current = "files";
    }
  };
  const ctx: Ctx = { vault: v, settings, saveSettings: save, go, capture: (mode = "task", tag) => setCap({ mode, tag }), toast, date, openDay, file, openFile };
  const mod = ALL.find(m => m.id === page) || ALL[0];
  const refresh = async () => {
    setSyncing(true);
    v.refresh();
    setTimeout(() => setSyncing(false), 600);
  };
  const where = settings.storage === "dropbox" ? settings.dropbox.root : v.store.label;

  return (
    <AppCtx.Provider value={ctx}>
      <div className="shell">
        <aside className="side" aria-label="Điều hướng">
          <div className="brand">
            <span className="logo">A</span>
            <span>
              <b>Andy Hub</b>
              <small>vault Obsidian</small>
            </span>
          </div>
          {ALL.map(m => (
            <button key={m.id} className={`nav ${(file && page === "files" ? (fileFrom.current === "files" ? "files" : fileFrom.current) : page) === m.id ? "on" : ""}`} onClick={() => (m.id === "today" ? openDay(ymd()) : m.id === "files" ? (setFile(""), go("files")) : go(m.id))}>
              <m.icon size={17} /> {m.title}
            </button>
          ))}
          <button className="new" onClick={() => setCap({ mode: page === "notes" ? "note" : "task" })}>
            <Plus size={16} /> Ghi nhanh
          </button>
          <div className="sync">
            <div>
              <i />
              {v.store.label}
              <button className="icon-btn sm" onClick={refresh} aria-label="Lấy dữ liệu mới" title="Lấy dữ liệu mới từ Dropbox" style={{ display: "inline-grid", verticalAlign: "middle" }}>
                <RefreshCw size={14} className={syncing ? "spin" : ""} />
              </button>
            </div>
            <div>{where}</div>
          </div>
        </aside>

        <main className="main">
          <div className="wrap">
            {page !== "today" && !(page === "files" && file) && (
              <div className="topbar">
                <div>
                  <h1>{mod.title}</h1>
                  <div className="sub">{mod.description}</div>
                </div>
                <button className="icon-btn" onClick={refresh} aria-label="Lấy dữ liệu mới">
                  <RefreshCw size={18} className={syncing ? "spin" : ""} />
                </button>
              </div>
            )}
            {mod.Page && <mod.Page />}
          </div>
        </main>

        {more && (
          <div className="scrim" onClick={() => setMore(false)}>
            <div className="sheet" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Thêm">
              <div className="grab" />
              <div className="list">
                {[
                  { id: "habits", icon: Repeat, label: "Thói quen" },
                  { id: "files", icon: FolderOpen, label: "Tệp (mọi file .md)" },
                  { id: "settings", icon: Cog, label: "Cài đặt" },
                ].map(b => (
                  <button key={b.id} className="file" onClick={() => (b.id === "files" && setFile(""), go(b.id))}>
                    <b.icon size={18} /> {b.label}
                  </button>
                ))}
                <button className="file" onClick={() => (refresh(), setMore(false), toast("Đã lấy dữ liệu mới từ Dropbox"))}>
                  <RefreshCw size={18} /> Lấy dữ liệu mới
                </button>
              </div>
            </div>
          </div>
        )}

        <button className="fab" onClick={() => setCap({ mode: page === "notes" ? "note" : "task" })} aria-label="Ghi nhanh">
          <Plus size={28} />
        </button>
        <nav className="bottom-nav" aria-label="Thanh điều hướng">
          {TABS.map(b => {
            const on = b.id === "more" ? ["habits", "files", "settings"].includes(page) : page === b.id;
            return (
              <button key={b.id} className={on ? "on" : ""} onClick={() => (b.id === "more" ? setMore(true) : b.id === "today" ? openDay(ymd()) : go(b.id))}>
                <b.icon size={22} />
                {b.label}
              </button>
            );
          })}
        </nav>
      </div>
      <CaptureSheet open={cap !== null} mode={cap?.mode || "task"} tag={cap?.tag} onClose={() => setCap(null)} />
      {toastMsg && (
        <div className={`toast ${toastMsg.err ? "err" : ""}`} role="status">
          {toastMsg.msg}
        </div>
      )}
    </AppCtx.Provider>
  );
}
