import React, { useState } from "react";
import { Settings as Cog, Cloud, FolderOpen, FlaskConical, CalendarDays, LogOut } from "lucide-react";
import { Card } from "../../ui/kit";
import { useApp, AppModule } from "../../app/ctx";
import { DropboxAdapter, finishDropboxLogin, startDropboxLogin } from "../../core/storage/dropbox";
import { localSupported, pickVaultFolder } from "../../core/storage/local";
import type { Settings } from "../../core/settings";
import { useAsync } from "../../ui/kit";
import { gcalUrl } from "../../core/data/gcal";

export async function openExternal(url: string) {
  window.open(url, "_blank", "noopener");
}

/** Kết nối Dropbox: dùng ở màn hình thiết lập và trong Cài đặt */
export function DropboxConnect({ settings, onDone }: { settings: Settings; onDone: (s: Settings) => Promise<void> }) {
  const [appKey, setAppKey] = useState(settings.dropbox.appKey);
  const [root, setRoot] = useState(settings.dropbox.root);
  const [verifier, setVerifier] = useState("");
  const [code, setCode] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const start = async () => {
    if (!appKey.trim()) return setMsg("Nhập App key trước.");
    const r = await startDropboxLogin(appKey);
    setVerifier(r.verifier);
    setMsg("Đăng nhập Dropbox, bấm Allow, rồi sao chép mã và dán vào ô bên dưới.");
    await openExternal(r.url);
  };
  const finish = async () => {
    setBusy(true);
    try {
      const refreshToken = await finishDropboxLogin(appKey, code, verifier);
      const d = new DropboxAdapter({ appKey: appKey.trim(), refreshToken, root: root.trim() });
      const items = await d.list("");
      const names = items.map(i => i.name);
      if (!names.includes("10 Lưu trữ"))
        setMsg(
          names.length
            ? `Đã kết nối, nhưng thư mục "${root}" không giống vault (thấy: ${names.slice(0, 6).join(", ")}). Kiểm tra lại đường dẫn hoặc Remotely Save có bật mã hóa không.`
            : `Đã kết nối, nhưng không thấy thư mục "${root}". Mở Dropbox để xem Remotely Save lưu vault ở đâu.`
        );
      await onDone({ ...settings, storage: "dropbox", dropbox: { appKey: appKey.trim(), refreshToken, root: root.trim() } });
    } catch (e: any) {
      setMsg(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="field">
        <label>1 · App key của Dropbox app</label>
        <input className="input" value={appKey} onChange={e => setAppKey(e.target.value)} placeholder="vd: a1b2c3d4e5f6g7h" autoCapitalize="off" />
      </div>
      <div className="field">
        <label>2 · Thư mục vault trên Dropbox</label>
        <input className="input" value={root} onChange={e => setRoot(e.target.value)} autoCapitalize="off" />
        <div className="tiny">Remotely Save mặc định lưu ở /Apps/remotely-save/&lt;tên vault&gt;</div>
      </div>
      <button className="btn" onClick={start}>
        <Cloud size={16} /> 3 · Mở Dropbox để lấy mã
      </button>
      {verifier && (
        <>
          <div className="field">
            <label>4 · Dán mã Dropbox vừa hiện</label>
            <input className="input" value={code} onChange={e => setCode(e.target.value)} autoCapitalize="off" />
          </div>
          <button className="btn primary" disabled={!code.trim() || busy} onClick={finish}>
            {busy ? "Đang kết nối…" : "Kết nối"}
          </button>
        </>
      )}
      {msg && <div className="banner">{msg}</div>}
    </div>
  );
}

function SettingsPage() {
  const { settings, saveSettings, toast, vault } = useApp();
  const [showDbx, setShowDbx] = useState(false);
  const { data: gurl } = useAsync(() => gcalUrl(vault), [vault]);
  return (
    <div className="stack" style={{ gap: 12, maxWidth: 680 }}>
      <Card title="Nguồn dữ liệu" icon={<Cloud size={16} />}>
        <div className="stack">
          <div className="small">
            Đang dùng: <b>{vault.store.label}</b>
            {settings.storage === "dropbox" ? ` · ${settings.dropbox.root}` : ""}
          </div>
          <div className="row wrap">
            <button className="btn sm" onClick={() => setShowDbx(!showDbx)}>
              <Cloud size={15} /> Kết nối lại Dropbox
            </button>
            {localSupported() && (
              <button
                className="btn sm"
                onClick={async () => {
                  try {
                    await pickVaultFolder();
                    await saveSettings({ ...settings, storage: "local" });
                    location.reload();
                  } catch (e: any) {
                    if (e?.name !== "AbortError") toast(e.message, true);
                  }
                }}
              >
                <FolderOpen size={15} /> Thư mục trên máy tính
              </button>
            )}
            <button className="btn sm ghost" onClick={async () => (await saveSettings({ ...settings, storage: "memory" }), location.reload())}>
              <FlaskConical size={15} /> Dữ liệu dùng thử
            </button>
            <button
              className="btn sm ghost"
              onClick={async () => {
                if (!confirm("Đăng xuất Dropbox trên trình duyệt này? Dữ liệu trong vault không bị ảnh hưởng.")) return;
                await saveSettings({ storage: "", dropbox: { ...settings.dropbox, refreshToken: "" } });
                location.reload();
              }}
            >
              <LogOut size={15} /> Đăng xuất
            </button>
          </div>
          {showDbx && <DropboxConnect settings={settings} onDone={async s => (await saveSettings(s), toast("Đã kết nối Dropbox"), location.reload())} />}
          <div className="tiny">Kết nối chỉ lưu trong trình duyệt này. Mỗi máy (điện thoại, máy tính) kết nối một lần.</div>
        </div>
      </Card>

      <Card title="Google Calendar" icon={<CalendarDays size={16} />}>
        <div className="small">
          {gurl ? "Đã kết nối — ô Chia khung giờ đồng bộ hai chiều với Google Calendar (dùng chung link với Obsidian)." : "Chưa kết nối. Mở file 90 Hệ thống/Google Calendar.md (màn hình Tệp) và dán link Ứng dụng web Apps Script vào dòng url: ở đầu file."}
        </div>
      </Card>

      <Card title="Đồng bộ với Obsidian">
        <div className="small stack" style={{ gap: 6 }}>
          <div>Trang web ghi thẳng vào vault trong Dropbox. Obsidian (điện thoại, máy tính) thấy thay đổi sau lần đồng bộ kế tiếp của Remotely Save.</div>
          <div>Tránh sửa cùng một ô ở hai nơi trong cùng một phút. Bấm nút làm mới (↻) để lấy dữ liệu mới nhất từ Dropbox.</div>
        </div>
      </Card>
      <div className="tiny">Andy Hub 3.0 (web) · dữ liệu nằm trong vault Obsidian của bạn.</div>
    </div>
  );
}

export const settingsModule: AppModule = {
  id: "settings",
  title: "Cài đặt",
  icon: Cog,
  color: "note",
  status: "ready",
  description: "Kết nối Dropbox, Google Calendar",
  Page: SettingsPage,
};
