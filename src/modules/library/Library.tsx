// Thư viện các ngày — mọi trang Kế hoạch ngày, mới nhất ở trên; bấm để mở lại (sửa được).
import React from "react";
import { Library as LibIcon } from "lucide-react";
import { useAsync } from "../../ui/kit";
import { useApp, useVaultVersion, AppModule } from "../../app/ctx";
import { ENERGY, dayPath, freeText, listDays, parseDay } from "../../core/data/day";
import { parseYmd } from "../../core/md";

const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function LibraryPage() {
  const { vault, openDay } = useApp();
  const ver = useVaultVersion();
  const { data, error } = useAsync(async () => {
    const names = (await listDays(vault)).slice(0, 90);
    return Promise.all(
      names.map(async n => {
        const raw = await vault.read(dayPath(n));
        return { day: parseDay(n, raw), free: freeText(raw) };
      })
    );
  }, [ver]);
  if (error) return <div className="banner warn">{error}</div>;
  const days = data || [];
  const focus = days.map(d => Number(d.day.fm["tap-trung"])).filter(x => x > 0);
  const avg = focus.length ? (focus.reduce((a, b) => a + b, 0) / focus.length).toFixed(1) : "–";
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="small muted">
        {days.length} ngày · điểm tập trung trung bình <b>{avg}</b>/10
      </div>
      {!data && <div className="empty">Đang đọc…</div>}
      {days.map(({ day: d, free }) => {
        const dt = parseYmd(d.date);
        const en = ENERGY.find(e => e.k === d.fm["nang-luong"]);
        const done = d.must.filter(t => t.done).length;
        const pri = d.must.filter(t => t.star);
        const show = (pri.length ? pri : d.must).slice(0, 3).map(t => (t.done ? "✓ " : "") + t.label).join(" · ");
        const best = String(d.fm["dang-gia"] || d.fm["thang-loi"] || "");
        return (
          <button key={d.date} className="lib-day" onClick={() => openDay(d.date)}>
            <div className="row wrap" style={{ gap: 8 }}>
              <b style={{ fontSize: 15 }}>
                {DOW[dt.getDay()]} {dt.getDate()}/{dt.getMonth() + 1}
              </b>
              {en && <span className={`pill e-${en.k}`}>{en.label}</span>}
              {d.fm["tap-trung"] ? <span className="pill">Tập trung {String(d.fm["tap-trung"])}</span> : null}
              <span className="tiny" style={{ marginLeft: "auto" }}>
                {done}/{d.must.length} việc
              </span>
            </div>
            {d.fm["y-dinh"] ? <div className="q">“{String(d.fm["y-dinh"])}”</div> : null}
            {show && <div className="x">{show}</div>}
            {best && <div className="tiny">★ {best}</div>}
            {free && <div className="x">✍ {free.replace(/\s+/g, " ")}</div>}
          </button>
        );
      })}
    </div>
  );
}

export const libraryModule: AppModule = {
  id: "library",
  title: "Thư viện",
  icon: LibIcon,
  color: "book",
  status: "ready",
  description: "Các trang kế hoạch ngày đã qua",
  Page: LibraryPage,
};
