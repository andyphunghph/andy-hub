// Ghi chú — đọc 10 Lưu trữ/Ghi chú.md, lọc theo tag và chữ; lọc #chitieu thì có tổng hôm nay / tháng.
import React, { useMemo, useState } from "react";
import { StickyNote, Search, Trash2 } from "lucide-react";
import { Card, useAsync } from "../../ui/kit";
import { useApp, useVaultVersion, AppModule } from "../../app/ctx";
import { notes, removeNote } from "../../core/data/notes";
import { TAG_NAME } from "../../core/data/paths";
import { money, norm, parseYmd, ymd } from "../../core/md";

const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function NotesPage() {
  const { vault, toast } = useApp();
  const ver = useVaultVersion();
  const { data, error } = useAsync(() => notes(vault), [ver]);
  const [tag, setTag] = useState(() => sessionStorage.getItem("notes-tag") || "");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(80);
  const all = data || [];
  const count = useMemo(() => {
    const c: Record<string, number> = {};
    all.forEach(n => n.tags.forEach(t => (c[t] = (c[t] || 0) + 1)));
    return c;
  }, [all]);
  const tags = Object.keys(count).sort((a, b) => count[b] - count[a]);
  const nq = norm(q);
  const list = all.filter(n => (!tag || n.tags.includes(tag)) && (!nq || norm(n.text).includes(nq)));
  const pick = (t: string) => (setTag(t), sessionStorage.setItem("notes-tag", t), setLimit(80));
  const month = ymd().slice(0, 7);
  const sum = (a: typeof list) => a.reduce((s, n) => s + n.amount, 0);
  let last = "";
  if (error) return <div className="banner warn">{error}</div>;
  return (
    <div className="stack" style={{ gap: 14 }}>
      <Card>
        <div className="stack" style={{ gap: 10 }}>
          <div className="chips scroll-x">
            <button className={`chip ${!tag ? "on" : ""}`} onClick={() => pick("")}>
              Tất cả · {all.length}
            </button>
            {tags.map(t => (
              <button key={t} className={`chip ${tag === t ? "on" : ""}`} onClick={() => pick(t)}>
                #{TAG_NAME[t] || t} · {count[t]}
              </button>
            ))}
          </div>
          <label className="row input" style={{ padding: "0 12px" }}>
            <Search size={16} className="muted" />
            <input style={{ border: 0, outline: 0, flex: 1, background: "none", minHeight: 44 }} value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm trong ghi chú…" />
          </label>
          {tag === "chitieu" && (
            <div className="row" style={{ gap: 18 }}>
              <span>
                Hôm nay <b>{money(sum(list.filter(n => n.date === ymd())))}</b>
              </span>
              <span>
                Tháng này <b>{money(sum(list.filter(n => n.date.startsWith(month))))}</b>
              </span>
            </div>
          )}
        </div>
      </Card>
      <Card>
        {!list.length && <div className="empty">{data ? "Không có ghi chú nào khớp." : "Đang đọc…"}</div>}
        <div className="list">
          {list.slice(0, limit).map(n => {
            const head = n.date !== last ? ((last = n.date), true) : false;
            const d = parseYmd(n.date);
            return (
              <React.Fragment key={n.raw}>
                {head && <div className="nt-day">{`${DOW[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`}</div>}
                <div className="item">
                  <span className="tiny" style={{ width: 38, flexShrink: 0, marginTop: 2 }}>
                    {n.time}
                  </span>
                  <div className="t">
                    <div>
                      {n.amount ? <b style={{ color: "var(--money)" }}>{money(n.amount)} · </b> : null}
                      {n.text}
                    </div>
                    <div className="m">
                      {n.tags.map(t => (
                        <button key={t} className="nt-tag" onClick={() => pick(t)}>
                          #{t}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    className="icon-btn sm"
                    aria-label="Xóa ghi chú"
                    onClick={async () => {
                      if (!confirm(`Xóa ghi chú này khỏi Ghi chú.md?\n\n${n.text}`)) return;
                      try {
                        await removeNote(vault, n.raw);
                        toast("Đã xóa");
                      } catch (e: any) {
                        toast(e.message, true);
                      }
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </React.Fragment>
            );
          })}
        </div>
        {list.length > limit && (
          <button className="btn block ghost" style={{ marginTop: 10 }} onClick={() => setLimit(limit + 120)}>
            Xem thêm ({list.length - limit})
          </button>
        )}
      </Card>
    </div>
  );
}

export const notesModule: AppModule = {
  id: "notes",
  title: "Ghi chú",
  icon: StickyNote,
  color: "note",
  status: "ready",
  description: "Mọi ghi chú trong một file, lọc theo tag",
  Page: NotesPage,
};
