// Tệp — duyệt mọi file .md trong vault, mở để đọc hoặc sửa chữ gốc (giống mở file trong Obsidian).
import React, { useState } from "react";
import { FolderOpen, FileText, Folder, Plus } from "lucide-react";
import { useAsync } from "../../ui/kit";
import { FileEditor } from "../../ui/editor";
import { useApp, useVaultVersion, AppModule } from "../../app/ctx";

const HIDE = /^(\.|_)|^backup$/;

function FilesPage() {
  const { vault, file, openFile, toast } = useApp();
  const ver = useVaultVersion();
  const [dir, setDir] = useState(() => sessionStorage.getItem("files-dir") || "");
  const cd = (d: string) => (setDir(d), sessionStorage.setItem("files-dir", d));
  const { data, error } = useAsync(() => vault.list(dir), [dir, ver]);
  if (file) return <FileEditor path={file} onBack={() => openFile("")} />;
  const parts = dir ? dir.split("/") : [];
  const items = (data || []).filter(i => !HIDE.test(i.name) && (i.isDir || /\.(md|txt)$/i.test(i.name))).sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name, "vi"));
  const create = async () => {
    const n = prompt("Tên file mới (không cần .md):");
    if (!n?.trim()) return;
    const path = (dir ? dir + "/" : "") + n.trim().replace(/[\\/:*?"<>|]/g, " ") + ".md";
    if (await vault.exists(path)) return toast("Đã có file trùng tên", true);
    await vault.write(path, `# ${n.trim()}\n\n`);
    openFile(path);
  };
  return (
    <div className="stack">
      <div className="row between wrap">
        <div className="crumbs">
          <button onClick={() => cd("")}>Vault</button>
          {parts.map((p, i) => (
            <React.Fragment key={i}>
              <span>/</span>
              <button onClick={() => cd(parts.slice(0, i + 1).join("/"))}>{p}</button>
            </React.Fragment>
          ))}
        </div>
        <button className="btn sm" onClick={create}>
          <Plus size={15} /> File mới
        </button>
      </div>
      {error && <div className="banner warn">{error}</div>}
      <div className="card">
        {!data && <div className="empty" style={{ padding: 14 }}>Đang đọc thư mục…</div>}
        {data && !items.length && <div className="empty" style={{ padding: 14 }}>Thư mục trống.</div>}
        {items.map(i => (
          <button key={i.name} className="file" onClick={() => (i.isDir ? cd((dir ? dir + "/" : "") + i.name) : openFile((dir ? dir + "/" : "") + i.name))}>
            {i.isDir ? <Folder size={18} /> : <FileText size={18} />}
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{i.isDir ? i.name : i.name.replace(/\.md$/, "")}</span>
          </button>
        ))}
      </div>
      <div className="tiny">Sửa ở đây là sửa thẳng file .md trong vault; Obsidian thấy thay đổi sau lần đồng bộ tiếp theo của Remotely Save.</div>
    </div>
  );
}

export const filesModule: AppModule = {
  id: "files",
  title: "Tệp",
  icon: FolderOpen,
  color: "note",
  status: "ready",
  description: "Mọi file .md trong vault — đọc và sửa",
  Page: FilesPage,
};
