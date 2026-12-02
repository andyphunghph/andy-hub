// Trình đọc/sửa một file .md trong vault: xem (định dạng) hoặc sửa (chữ gốc), lưu thẳng vào kho.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { marked } from "marked";
import { ArrowLeft, Eye, Pencil, Save } from "lucide-react";
import { useApp } from "../app/ctx";

marked.setOptions({ gfm: true, breaks: true });

/** Markdown kiểu Obsidian → HTML: bỏ frontmatter và khối dataview, đổi [[link]] và callout */
export function renderMd(raw: string): string {
  let t = raw.replace(/\r\n/g, "\n").replace(/^---\n[\s\S]*?\n---\n?/, "");
  t = t.replace(/^(`{3,})(dataviewjs|dataview|habit-metrics|button)\n[\s\S]*?^\1\s*$/gm, "> *(Phần này do script trong Obsidian vẽ — chỉ xem được trong Obsidian.)*");
  t = t.replace(/%%[\s\S]*?%%/g, "");
  t = t.replace(/!\[\[([^\]]+)\]\]/g, "*(ảnh: $1)*");
  t = t.replace(/\[\[([^\]|#]+)(?:#[^\]|]*)?\|([^\]]+)\]\]/g, "$2").replace(/\[\[([^\]|#]+)(?:#([^\]|]*))?\]\]/g, (_, a, b) => a.split("/").pop() + (b ? " › " + b : ""));
  t = t.replace(/^>\s*\[!(\w+)\][+-]?\s*(.*)$/gm, (_, _k, title) => (title ? `> **${title}**` : ">"));
  const html = marked.parse(t) as string;
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/\son\w+="[^"]*"/gi, "").replace(/\son\w+='[^']*'/gi, "");
}

export function MdView({ raw }: { raw: string }) {
  const html = useMemo(() => renderMd(raw), [raw]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function FileEditor({ path, onBack, startEdit }: { path: string; onBack: () => void; startEdit?: boolean }) {
  const { vault, toast } = useApp();
  const [orig, setOrig] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [edit, setEdit] = useState(!!startEdit);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const dirty = orig !== null && text !== orig;

  useEffect(() => {
    let live = true;
    setOrig(null);
    vault.read(path, 0).then(t => live && (setOrig(t), setText(t)), e => toast(e.message, true));
    return () => {
      live = false;
    };
  }, [path]);

  const save = async () => {
    if (!dirty || busy) return;
    setBusy(true);
    try {
      const latest = await vault.read(path, 0);
      if (latest !== orig && !confirm("File này vừa được sửa ở nơi khác (Obsidian/điện thoại). Ghi đè bằng bản bạn đang sửa?")) {
        setOrig(latest);
        setText(latest);
        toast("Đã tải bản mới nhất, bản sửa của bạn chưa được lưu", true);
        return;
      }
      await vault.write(path, text);
      setOrig(text);
      toast("Đã lưu");
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => (window.removeEventListener("keydown", onKey), window.removeEventListener("beforeunload", onLeave));
  });

  const name = path.split("/").pop()!.replace(/\.md$/, "");
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="savebar">
        <button className="btn sm" onClick={() => (!dirty || confirm("Bỏ các thay đổi chưa lưu?")) && onBack()}>
          <ArrowLeft size={16} /> Quay lại
        </button>
        <div style={{ flex: 1, minWidth: 140 }}>
          <div style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.3 }}>{name}</div>
          <div className="tiny">{path}</div>
        </div>
        <div className="seg" style={{ padding: 3 }}>
          <button className={!edit ? "on" : ""} onClick={() => setEdit(false)} style={{ minHeight: 34, padding: "0 12px" }}>
            <Eye size={15} /> Xem
          </button>
          <button className={edit ? "on" : ""} onClick={() => (setEdit(true), setTimeout(() => ref.current?.focus(), 30))} style={{ minHeight: 34, padding: "0 12px" }}>
            <Pencil size={15} /> Sửa
          </button>
        </div>
        <button className="btn sm primary" disabled={!dirty || busy} onClick={save}>
          <Save size={15} /> {busy ? "Đang lưu…" : dirty ? "Lưu" : "Đã lưu"}
        </button>
      </div>
      {orig === null ? <div className="empty">Đang mở file…</div> : edit ? <textarea ref={ref} className="editor" value={text} onChange={e => setText(e.target.value)} spellCheck={false} aria-label={`Nội dung ${name}`} /> : <MdView raw={text} />}
    </div>
  );
}
