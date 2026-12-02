// Ghi nhanh: thêm việc vào "Phải làm hôm nay" hoặc một ghi chú (kèm tag) vào Ghi chú.md.
import React, { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { Sheet } from "../../ui/kit";
import { useApp } from "../../app/ctx";
import { TAGS } from "../../core/data/paths";
import { addNote, noteLine, parseAmount } from "../../core/data/notes";
import { addTask, ensureDay } from "../../core/data/day";
import { money, ymd } from "../../core/md";

export function CaptureSheet({ open, mode: initMode, tag: initTag, onClose }: { open: boolean; mode: "task" | "note"; tag?: string; onClose: () => void }) {
  const { vault, toast } = useApp();
  const [mode, setMode] = useState(initMode);
  const [tag, setTag] = useState(initTag || "ghichu");
  const [star, setStar] = useState(false);
  const [v, setV] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setMode(initMode);
      setTag(initTag || "ghichu");
      setV("");
      setStar(false);
    }
  }, [open, initMode, initTag]);

  const preview = mode === "note" && (tag === "chitieu" || /#chitieu/.test(v)) && v.trim() ? noteLine(v, tag) : "";
  const amt = preview.match(/\[chi:: ([^\]]+)\]/);

  const save = async (again: boolean) => {
    const t = v.trim();
    if (!t) return;
    setBusy(true);
    try {
      if (mode === "task") {
        const today = ymd();
        await ensureDay(vault, today);
        for (const line of t.split(/\n+/).map(s => s.replace(/^[-•*\d.)\s]+/, "").trim()).filter(Boolean)) await addTask(vault, today, "must", line, star);
        toast(star ? "Đã thêm vào 3 ưu tiên" : "Đã thêm vào Phải làm hôm nay");
      } else {
        await addNote(vault, t, tag);
        toast("Đã lưu vào Ghi chú");
      }
      setV("");
      if (!again) onClose();
    } catch (e: any) {
      toast(e.message, true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet open={open} title="Ghi nhanh" onClose={onClose}>
      <div className="seg" style={{ margin: "12px 0" }}>
        <button className={mode === "task" ? "on" : ""} onClick={() => setMode("task")}>
          Việc hôm nay
        </button>
        <button className={mode === "note" ? "on" : ""} onClick={() => setMode("note")}>
          Ghi chú
        </button>
      </div>
      <form
        className="stack"
        style={{ gap: 12 }}
        onSubmit={e => {
          e.preventDefault();
          save(false);
        }}
      >
        {mode === "note" && (
          <div className="chips">
            {TAGS.map(t => (
              <button type="button" key={t.tag} className={`chip ${tag === t.tag ? "on" : ""}`} onClick={() => setTag(t.tag)}>
                {t.name}
              </button>
            ))}
          </div>
        )}
        <textarea
          className="input"
          autoFocus
          rows={3}
          value={v}
          onChange={e => setV(e.target.value)}
          placeholder={mode === "task" ? "Việc cần làm… (mỗi dòng một việc)" : tag === "chitieu" ? "45k cà phê" : "Gõ bất cứ điều gì…"}
        />
        {mode === "task" && (
          <label className="row" style={{ gap: 8 }}>
            <input type="checkbox" checked={star} onChange={e => setStar(e.target.checked)} style={{ width: 20, height: 20 }} />
            <Star size={15} /> Đưa lên 3 ưu tiên
          </label>
        )}
        {amt && <div className="banner" style={{ background: "var(--o1)", color: "var(--money)" }}><b>{money(parseAmount(amt[1]))}</b> · nhận ra số tiền tự động</div>}
        <div className="row">
          <button type="button" className="btn" disabled={busy} onClick={() => save(true)} style={{ flex: 1 }}>
            Lưu & ghi tiếp
          </button>
          <button type="submit" className="btn primary" disabled={busy} style={{ flex: 1 }}>
            {busy ? "Đang lưu…" : "Lưu"}
          </button>
        </div>
        <div className="tiny">Ghi vào: {mode === "task" ? `Kế hoạch ngày/${ymd()}.md › Phải làm hôm nay` : preview ? preview : "Ghi chú.md › Danh sách"}</div>
      </form>
    </Sheet>
  );
}
