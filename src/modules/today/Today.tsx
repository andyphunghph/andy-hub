// Màn hình Hôm nay — bản web của trang chủ Obsidian "Kế hoạch tập trung" (cùng bố cục, cùng file).
// Mọi ô đọc/ghi thẳng vào 10 Lưu trữ/Kế hoạch ngày/YYYY-MM-DD.md, ghi chú vào 10 Lưu trữ/Ghi chú.md.
import React, { useEffect, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Star, Check, Plus } from "lucide-react";
import { useAsync } from "../../ui/kit";
import { useApp, useVaultVersion, AppModule } from "../../app/ctx";
import { CARE, Day, ENERGY, MAXSTAR, QUESTIONS, SLOTS, SecKey, Task, addTask, freeText, loadDay, saveFree, setField, starTask, toggleTask, dayPath } from "../../core/data/day";
import { GEvent, gcalList, gcalSet, gcalUrl, slotOf } from "../../core/data/gcal";
import { addNote, notes } from "../../core/data/notes";
import { books } from "../../core/data/books";
import { TAGS } from "../../core/data/paths";
import { addDays, ddmm, parseYmd, ymd } from "../../core/md";
import type { FmValue } from "../../core/data/fm";

const DOW = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const str = (v: FmValue | undefined) => (v === null || v === undefined ? "" : String(v));
const enter = (e: React.KeyboardEvent, f: () => void) => e.key === "Enter" && !(e.nativeEvent as any).isComposing && f();

/** Ô chữ tự lưu khi rời ô (hoặc Enter với ô một dòng) */
function Field(p: { date: string; k: string; value: FmValue | undefined; ph?: string; multi?: boolean; rows?: number; onSaved?: (v: string) => void; className?: string; label?: string }) {
  const { vault, toast } = useApp();
  const [v, setV] = useState(str(p.value));
  const last = useRef(str(p.value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) {
      setV(str(p.value));
      last.current = str(p.value);
    }
  }, [p.value, p.date]);
  const save = async () => {
    focused.current = false;
    const nv = p.multi ? v.replace(/\s+$/, "") : v.replace(/\s+/g, " ").trim();
    if (nv === last.current) return;
    last.current = nv;
    try {
      await setField(vault, p.date, p.k, nv);
      p.onSaved?.(nv);
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const common = { value: v, placeholder: p.ph, "aria-label": p.label || p.ph, onFocus: () => (focused.current = true), onChange: (e: any) => setV(e.target.value), onBlur: save };
  return p.multi ? <textarea className={`ta ${p.className || ""}`} {...common} rows={p.rows || 3} /> : <input className={`ln ${p.className || ""}`} {...common} enterKeyHint="done" onKeyDown={e => enter(e, () => (e.target as HTMLInputElement).blur())} />;
}

function AddRow({ ph, onAdd, num }: { ph: string; onAdd: (v: string) => Promise<unknown>; num?: number }) {
  const [v, setV] = useState("");
  const submit = async () => {
    const t = v.trim();
    if (!t) return;
    setV("");
    await onAdd(t);
  };
  return (
    <div className="add">
      {num ? <span className="num empty">{num}</span> : <Plus size={16} />}
      <input className="ln bare" value={v} placeholder={ph} aria-label={ph} enterKeyHint="done" onChange={e => setV(e.target.value)} onKeyDown={e => enter(e, submit)} onBlur={submit} />
    </div>
  );
}

function Card(p: { cls?: string; title: React.ReactNode; sub?: React.ReactNode; end?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className={`fp-card ${p.cls || ""}`}>
      <div className="fp-h">
        {p.title}
        {p.sub && <small>{p.sub}</small>}
        {p.end && <span className="end">{p.end}</span>}
      </div>
      <div className="fp-b">{p.children}</div>
    </section>
  );
}

function useRun() {
  const { toast } = useApp();
  return (f: Promise<unknown>) => f.catch((e: any) => toast(e.message, true));
}

function TaskRow({ t, date, starable, canStar }: { t: Task; date: string; starable?: boolean; canStar?: boolean }) {
  const { vault } = useApp();
  const run = useRun();
  return (
    <div className={`task ${t.done ? "done" : ""}`}>
      <button className={`check ${t.done ? "on" : ""}`} onClick={() => run(toggleTask(vault, date, t, !t.done))} aria-label={t.done ? "Bỏ đánh dấu xong" : "Đánh dấu xong"}>
        {t.done && <Check size={14} strokeWidth={3} />}
      </button>
      <span className="t">{t.label}</span>
      {starable && (t.star || canStar) && (
        <button className={`star ${t.star ? "on" : ""}`} onClick={() => run(starTask(vault, date, t, !t.star))} aria-label={t.star ? "Bỏ khỏi 3 ưu tiên" : "Đưa lên 3 ưu tiên"} title={t.star ? "Bỏ khỏi 3 ưu tiên" : "Đưa lên 3 ưu tiên"}>
          <Star size={17} fill={t.star ? "currentColor" : "none"} />
        </button>
      )}
    </div>
  );
}

function TaskList({ day, k }: { day: Day; k: SecKey }) {
  const { vault } = useApp();
  const run = useRun();
  const canStar = day.must.filter(t => t.star).length < MAXSTAR;
  return (
    <>
      {day[k].map(t => (
        <TaskRow key={t.raw} t={t} date={day.date} starable={k === "must"} canStar={canStar} />
      ))}
      <AddRow ph="+ thêm việc…" onAdd={v => run(addTask(vault, day.date, k, v))} />
    </>
  );
}

function Priorities({ day }: { day: Day }) {
  const { vault } = useApp();
  const run = useRun();
  const st = day.must.filter(t => t.star).slice(0, MAXSTAR);
  return (
    <>
      {st.map((t, i) => (
        <div className={`task ${t.done ? "done" : ""}`} key={t.raw}>
          <button className={`num ${t.done ? "on" : ""}`} onClick={() => run(toggleTask(vault, day.date, t, !t.done))} aria-label={`Ưu tiên ${i + 1}: đánh dấu xong`}>
            {t.done ? <Check size={13} strokeWidth={3} /> : i + 1}
          </button>
          <span className="t">{t.label}</span>
        </div>
      ))}
      {st.length < MAXSTAR && <AddRow num={st.length + 1} ph={st.length ? "+ thêm ưu tiên" : "việc quan trọng nhất — làm trước khi mở email"} onAdd={v => run(addTask(vault, day.date, "must", v, true))} />}
    </>
  );
}

/** Ba danh sách: máy tính hiện 3 ô cạnh nhau, điện thoại gộp thành 3 tab */
function Lists({ day }: { day: Day }) {
  const [tab, setTab] = useState<SecKey>("must");
  const meta: [SecKey, string, string, string][] = [
    ["must", "✓ PHẢI LÀM HÔM NAY", "Phải làm", "c-green"],
    ["later", "◷ ĐỂ SAU / GIAO VIỆC", "Để sau", "c-orange"],
    ["some", "☁ MỘT NGÀY NÀO ĐÓ", "Một ngày", "c-pink"],
  ];
  return (
    <>
      {meta.map(([k, title, , cls]) => (
        <div className="s4 lists3" key={k} style={{ display: "contents" }}>
          <Card cls={`s4 ${cls}`} title={title}>
            <TaskList day={day} k={k} />
          </Card>
        </div>
      ))}
      <section className="fp-card s12 tabs3" style={{ flexDirection: "column" }}>
        <div className="seg" style={{ margin: "10px 12px 0" }}>
          {meta.map(([k, , short]) => (
            <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
              {short} · {day[k].filter(t => !t.done).length}
            </button>
          ))}
        </div>
        <div className="fp-b">
          <TaskList day={day} k={tab} />
        </div>
      </section>
    </>
  );
}

function Dump() {
  const { vault, toast } = useApp();
  const ver = useVaultVersion();
  const [v, setV] = useState("");
  const [tag, setTag] = useState("ghichu");
  const { data } = useAsync(() => notes(vault), [ver]);
  const save = async () => {
    const t = v.trim();
    if (!t) return;
    setV("");
    try {
      await addNote(vault, t, tag);
      toast("Đã lưu vào Ghi chú");
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  return (
    <Card cls="s8" title="ĐỔ HẾT RA ĐẦU" sub="Enter để lưu vào Ghi chú (chọn tag)">
      <input className="ln" value={v} onChange={e => setV(e.target.value)} onKeyDown={e => enter(e, save)} placeholder={tag === "chitieu" ? "45k cà phê" : "Viết ra điều đang lởn vởn trong đầu…"} aria-label="Ghi chú nhanh" enterKeyHint="send" />
      <div className="chips" style={{ marginTop: 6 }}>
        {TAGS.map(t => (
          <button key={t.tag} className={`chip ${tag === t.tag ? "on" : ""}`} onClick={() => setTag(t.tag)}>
            {t.name}
          </button>
        ))}
      </div>
      <div style={{ marginTop: 6, display: "flex", flexDirection: "column", gap: 2 }}>
        {(data || []).slice(0, 3).map(n => (
          <div key={n.raw} className="tiny">
            <span style={{ color: "var(--ink)" }}>{n.amount ? `${Math.round(n.amount / 1000)}k · ` : ""}{n.text}</span> · {ddmm(n.date)} {n.time} <span style={{ color: "var(--sage-ink)" }}>#{n.tags[0]}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Energy({ day }: { day: Day }) {
  const { vault } = useApp();
  const [e, setE] = useState(str(day.fm["nang-luong"]));
  useEffect(() => setE(str(day.fm["nang-luong"])), [day]);
  return (
    <Card title="NĂNG LƯỢNG">
      <div className="pills">
        {ENERGY.map(x => (
          <button key={x.k} className={e === x.k ? "on" : ""} onClick={() => (setE(x.k), setField(vault, day.date, "nang-luong", x.k))}>
            {x.label}
          </button>
        ))}
      </div>
    </Card>
  );
}

function Focus({ day }: { day: Day }) {
  const { vault } = useApp();
  const [f, setF] = useState(Number(day.fm["tap-trung"]) || 0);
  useEffect(() => setF(Number(day.fm["tap-trung"]) || 0), [day]);
  return (
    <Card title="◎ ĐIỂM TẬP TRUNG (1–10)">
      <div className="dots">
        {Array.from({ length: 10 }, (_, i) => i + 1).map(n => (
          <button key={n} className={f === n ? "on" : ""} onClick={() => (setF(n), setField(vault, day.date, "tap-trung", n))} aria-label={`Tập trung ${n}`}>
            {n}
          </button>
        ))}
      </div>
    </Card>
  );
}

function Book() {
  const { vault, openFile } = useApp();
  const { data } = useAsync(() => books(vault), []);
  const b = data?.[0];
  return (
    <Card cls="c-book" title="SÁCH ĐANG ĐỌC">
      {!data && <div className="tiny">Đang đọc thư mục Books…</div>}
      {data && !b && <div className="tiny">Chưa có sách trong thư mục Books/.</div>}
      {b && (
        <>
          <div style={{ fontWeight: 600 }}>{b.name}</div>
          <div className="tiny">
            {b.done}/{b.chapters.length} chương
          </div>
          <div className="bar">
            <i style={{ width: `${b.chapters.length ? (b.done / b.chapters.length) * 100 : 0}%` }} />
          </div>
          {b.next && (
            <a href="#" style={{ fontSize: 13.5, padding: "6px 0" }} onClick={e => (e.preventDefault(), openFile(b.next!.path))}>
              Đọc tiếp: {b.next.title} →
            </a>
          )}
        </>
      )}
    </Card>
  );
}

function Slots({ day }: { day: Day }) {
  const { vault, toast } = useApp();
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<GEvent[]>([]);
  const [status, setStatus] = useState("");
  const [doneMap, setDone] = useState<Record<string, boolean>>({});
  useEffect(() => setDone(Object.fromEntries(SLOTS.map(s => [s.k, day.fm[`gio-${s.k}-xong`] === true]))), [day]);
  useEffect(() => {
    let live = true;
    (async () => {
      const u = await gcalUrl(vault).catch(() => "");
      if (!live) return;
      setUrl(u);
      if (!u) return setStatus("");
      setStatus("đang đọc Google Calendar…");
      try {
        const ev = await gcalList(u, day.date);
        if (!live) return;
        setEvents(ev);
        setStatus(`Google Calendar · ${ev.length} sự kiện`);
        for (const e of ev) if (e.slot && str(day.fm[`gio-${e.slot}`]).trim() !== e.title.trim()) await setField(vault, day.date, `gio-${e.slot}`, e.title);
      } catch (e: any) {
        if (live) setStatus("Không đọc được Google Calendar: " + e.message);
      }
    })();
    return () => {
      live = false;
    };
  }, [day.date, vault]);
  const now = new Date();
  const isToday = day.date === ymd();
  return (
    <Card cls="s5" title="◷ CHIA KHUNG GIỜ" sub={status || "2 giờ một khung"}>
      {SLOTS.map(s => {
        const ext = events.filter(e => !e.slot && slotOf(e.start) === s.k);
        const cur = isToday && now.getHours() >= s.h && now.getHours() < s.h + 2;
        return (
          <div className={`slot ${cur ? "now" : ""}`} key={s.k}>
            <span className="h">{s.label}</span>
            <div style={{ minWidth: 0 }}>
              <Field
                date={day.date}
                k={`gio-${s.k}`}
                value={day.fm[`gio-${s.k}`]}
                ph="—"
                label={`Việc trong khung ${s.label}`}
                onSaved={v => url && gcalSet(url, day.date, s.k, v).then(() => setStatus("đã lưu lên Google Calendar"), (e: any) => setStatus("Không ghi được Google Calendar: " + e.message))}
              />
              {ext.map(e => (
                <span className="gchip" key={e.id}>
                  {e.start}–{e.end} {e.title}
                </span>
              ))}
            </div>
            <button
              className={`circle ${doneMap[s.k] ? "on" : ""}`}
              aria-label={`Xong khung ${s.label}`}
              onClick={() => {
                const v = !doneMap[s.k];
                setDone({ ...doneMap, [s.k]: v });
                setField(vault, day.date, `gio-${s.k}-xong`, v).catch((e: any) => toast(e.message, true));
              }}
            />
          </div>
        );
      })}
    </Card>
  );
}

function Care({ day }: { day: Day }) {
  const { vault } = useApp();
  const [st, setSt] = useState<Record<string, FmValue>>({});
  useEffect(() => setSt(Object.fromEntries(CARE.map(c => [c.k, day.fm[c.k] ?? null]))), [day]);
  const set = (k: string, v: FmValue) => (setSt({ ...st, [k]: v }), setField(vault, day.date, k, v));
  return (
    <Card cls="c-lav" title="♡ NHẮC TỰ CHĂM SÓC" sub="tâm trí và cơ thể">
      {CARE.map(c => {
        const cur = Number(st[c.k]) || 0;
        return (
          <div className="care" key={c.k}>
            <span>{c.max ? `${c.label} · ${cur}/${c.max}` : c.label}</span>
            {c.max ? (
              <span className="cups">
                {Array.from({ length: c.max }, (_, i) => i + 1).map(n => (
                  <button key={n} className={n <= cur ? "on" : ""} onClick={() => set(c.k, cur === n ? n - 1 : n)} aria-label={`${n} cốc nước`} />
                ))}
              </span>
            ) : (
              <button className={`circle ${st[c.k] === true ? "on" : ""}`} onClick={() => set(c.k, st[c.k] !== true)} aria-label={c.label} />
            )}
          </div>
        );
      })}
    </Card>
  );
}

function Free({ day, raw }: { day: Day; raw: string }) {
  const { vault, toast } = useApp();
  const [v, setV] = useState(freeText(raw));
  const last = useRef(freeText(raw));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) {
      setV(freeText(raw));
      last.current = freeText(raw);
    }
  }, [raw]);
  const save = async () => {
    focused.current = false;
    const nv = v.replace(/\s+$/, "");
    if (nv === last.current) return;
    last.current = nv;
    try {
      await saveFree(vault, day.date, nv);
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  const words = v.trim() ? v.trim().split(/\s+/).length : 0;
  return (
    <Card cls="s6 c-free" title="✍ VIẾT TỰ DO" sub="nhật ký hôm nay · Enter để xuống dòng · tự lưu khi rời ô">
      <textarea className="ta big" value={v} placeholder="Hôm nay thế nào? Viết bất cứ điều gì…" aria-label="Viết tự do" rows={8} onFocus={() => (focused.current = true)} onChange={e => setV(e.target.value)} onBlur={save} />
      <div className="tiny">
        {words} chữ · lưu trong {day.date}.md › ## Viết tự do
      </div>
    </Card>
  );
}

function TodayPage() {
  const { vault, date, openDay } = useApp();
  const ver = useVaultVersion();
  const { data, error, loading } = useAsync(async () => {
    const day = await loadDay(vault, date);
    return day ? { day, raw: await vault.read(dayPath(date)) } : null;
  }, [date, ver]);
  const d = parseYmd(date);
  const isToday = date === ymd();
  const dow = (d.getDay() + 6) % 7;
  const header = (
    <>
      <header className="fp-top">
        <div className="fp-logo">
          <svg width="56" height="56" viewBox="0 0 56 56" aria-hidden="true">
            <circle cx="28" cy="28" r="26" fill="#eef1e8" />
            <path d="M20 34c-4 0-6-3-6-6s2-5 5-5c0-4 3-7 7-7 3 0 5 1 6 3 1-1 3-2 5-2 4 0 6 3 6 6 3 1 4 3 4 6 0 3-3 5-6 5" fill="none" stroke="#5f7a5a" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M28 18v22M22 28h12" fill="none" stroke="#5f7a5a" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </div>
        <div className="fp-title">
          <div className="fp-t1">KẾ HOẠCH</div>
          <div className="fp-t2">TẬP TRUNG</div>
          <div className="fp-tag">
            <span className="r">Làm việc </span>
            <i>cùng</i> bộ não, <span className="r">không </span>
            <i className="r">chống lại</i> nó.
          </div>
        </div>
        <div className="fp-side">
          <div className="fp-who">Andy</div>
          <div className="fp-motto">TIẾN BỘ MỖI NGÀY 1%</div>
          <div className="fp-nav">
            <button className="icon-btn sm" onClick={() => openDay(ymd(addDays(d, -1)))} aria-label="Ngày trước">
              <ChevronLeft size={18} />
            </button>
            {isToday ? <span className="tiny">hôm nay</span> : <button className="today" onClick={() => openDay(ymd())}>về hôm nay</button>}
            <button className="icon-btn sm" onClick={() => openDay(ymd(addDays(d, 1)))} aria-label="Ngày sau">
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </header>
      <div className="fp-meta">
        <div className="fp-m">
          <b>NGÀY:</b>
          <span style={{ letterSpacing: 1 }}>{`${String(d.getDate()).padStart(2, "0")} / ${String(d.getMonth() + 1).padStart(2, "0")} / ${d.getFullYear()}`}</span>
        </div>
        <div className="fp-m days">
          <b>THỨ:</b>
          {DOW.map((t, i) => (
            <span key={t} className={`fp-dot ${i === dow ? "on" : ""}`}>
              {t}
            </span>
          ))}
        </div>
        <label className="fp-m">
          <b>Ý ĐỊNH HÔM NAY:</b>
          {data?.day ? <Field date={date} k="y-dinh" value={data.day.fm["y-dinh"]} ph="hôm nay tôi muốn là người…" /> : <span className="tiny">—</span>}
        </label>
      </div>
    </>
  );
  if (error) return <div className="banner warn">{error}</div>;
  if (!data)
    return (
      <div className="fp">
        {header}
        <div className="empty">{loading ? "Đang mở trang ngày…" : "Ngày này chưa có trang kế hoạch."}</div>
      </div>
    );
  const { day, raw } = data;
  return (
    <div className="fp">
      {header}
      <div className="fp-grid">
        <Card cls="s4 c-green" title="★ 3 VIỆC ƯU TIÊN HÔM NAY" sub="bấm ☆ ở “Phải làm”">
          <Priorities day={day} />
        </Card>
        <Dump />
        <Lists day={day} />
        <div className="fp-col s3">
          <Energy day={day} />
          <Focus day={day} />
          <Card title="THẮNG LỢI HÔM NAY">
            <Field date={date} k="thang-loi" value={day.fm["thang-loi"]} ph="một điều làm được, dù nhỏ…" />
          </Card>
          <Book />
        </div>
        <Slots day={day} />
        <div className="fp-col s4">
          <Care day={day} />
          <Card cls="c-grat" title="♡ HÔM NAY TÔI BIẾT ƠN…">
            {[1, 2, 3].map(n => (
              <Field key={n} date={date} k={`biet-on-${n}`} value={day.fm[`biet-on-${n}`]} ph={`${n}.`} label={`Biết ơn ${n}`} />
            ))}
          </Card>
        </div>
        {QUESTIONS.map((q, i) => (
          <Card key={q.k} cls="s4 c-q" title={(i === 0 ? "★ " : i === 1 ? "⚠ " : "↺ ") + q.label.toUpperCase()}>
            <Field date={date} k={q.k} value={day.fm[q.k]} multi rows={3} label={q.label} />
          </Card>
        ))}
        <Free day={day} raw={raw} />
        <Card cls="s6 c-coach" title="🧭 KẾ HOẠCH TỪ PERSONAL COACH">
          <Field date={date} k="coach" value={day.fm["coach"]} multi rows={5} ph="Bài tập, nhiệm vụ coach giao…" label="Kế hoạch từ coach" />
          <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: 0.5, marginTop: 8 }}>3 VIỆC QUAN TRỌNG NGÀY MAI</div>
          {[1, 2, 3].map(n => (
            <Field key={n} date={date} k={`ngay-mai-${n}`} value={day.fm[`ngay-mai-${n}`]} ph={`${n}.`} label={`Việc ngày mai ${n}`} />
          ))}
          <div className="note-hint">Sáng mai 3 việc này tự thành ★ ưu tiên (cả trong Obsidian). Có thể nhắn bot Telegram “mai: …” thay vì gõ ở đây.</div>
        </Card>
      </div>
    </div>
  );
}

export const todayModule: AppModule = {
  id: "today",
  title: "Hôm nay",
  icon: CalendarDays,
  color: "plan",
  status: "ready",
  description: "Kế hoạch tập trung — giống trang chủ Obsidian",
  Page: TodayPage,
};
