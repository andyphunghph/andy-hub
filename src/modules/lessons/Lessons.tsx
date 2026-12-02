// Bài học — ghi chép dài, mỗi bài một file trong 10 Lưu trữ/Bài học/ (giống trang Bài học trong Obsidian).
import React, { useState } from "react";
import { GraduationCap, Search } from "lucide-react";
import { useAsync } from "../../ui/kit";
import { useApp, useVaultVersion, AppModule } from "../../app/ctx";
import { lessons, newLesson } from "../../core/data/lessons";
import { norm, parseYmd } from "../../core/md";

function LessonsPage() {
  const { vault, openFile, toast } = useApp();
  const ver = useVaultVersion();
  const { data, error } = useAsync(() => lessons(vault), [ver]);
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [pick, setPick] = useState("");
  const [q, setQ] = useState("");
  const all = data || [];
  const topics = [...new Set(all.map(l => l.topic).filter(Boolean))].sort();
  const nq = norm(q);
  const list = all.filter(l => (!pick || l.topic === pick) && (!nq || norm(l.title + " " + l.excerpt).includes(nq)));
  const create = async () => {
    if (!title.trim()) return toast("Nhập tên bài học", true);
    try {
      const p = await newLesson(vault, title, topic);
      setTitle("");
      openFile(p);
    } catch (e: any) {
      toast(e.message, true);
    }
  };
  return (
    <div className="stack" style={{ gap: 12 }}>
      <section className="card pad stack">
        <div style={{ fontWeight: 600 }}>✍ Bài học mới</div>
        <input className="input" value={title} onChange={e => setTitle(e.target.value)} onKeyDown={e => e.key === "Enter" && create()} placeholder="Tên bài học (vd: Mental Coach – buổi 3)" aria-label="Tên bài học" />
        <div className="row wrap">
          <input className="input" style={{ flex: "1 1 200px" }} value={topic} onChange={e => setTopic(e.target.value)} placeholder="Chủ đề (vd: Mental Coach, sách, công việc)" aria-label="Chủ đề" list="lesson-topics" />
          <datalist id="lesson-topics">{topics.map(t => <option key={t} value={t} />)}</datalist>
          <button className="btn primary" onClick={create}>Tạo & viết</button>
        </div>
      </section>
      <div className="stack" style={{ gap: 8 }}>
        <label className="row input" style={{ padding: "0 12px" }}>
          <Search size={16} className="muted" />
          <input style={{ border: 0, outline: 0, flex: 1, background: "none", minHeight: 42 }} value={q} onChange={e => setQ(e.target.value)} placeholder="Tìm trong bài học…" aria-label="Tìm bài học" />
        </label>
        {topics.length > 0 && (
          <div className="chips scroll-x">
            <button className={`chip ${!pick ? "on" : ""}`} onClick={() => setPick("")}>Tất cả · {all.length}</button>
            {topics.map(t => (
              <button key={t} className={`chip ${pick === t ? "on" : ""}`} onClick={() => setPick(t)}>
                {t} · {all.filter(l => l.topic === t).length}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <div className="banner warn">{error}</div>}
      {!data && <div className="empty">Đang đọc…</div>}
      {data && !list.length && <div className="empty">{all.length ? "Không có bài học nào khớp." : "Chưa có bài học nào."}</div>}
      {list.map(l => {
        const d = parseYmd(l.date);
        return (
          <button key={l.path} className="lesson" onClick={() => openFile(l.path)}>
            <div className="row between" style={{ alignItems: "baseline" }}>
              <b>{l.title}</b>
              <span className="tiny" style={{ whiteSpace: "nowrap" }}>{`${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`}</span>
            </div>
            {l.topic && <span className="tiny" style={{ color: "var(--sage-ink)" }}>{l.topic}</span>}
            <div className="ex">{l.excerpt}</div>
            <span className="tiny">{l.words} chữ</span>
          </button>
        );
      })}
    </div>
  );
}

export const lessonsModule: AppModule = {
  id: "lessons",
  title: "Bài học",
  icon: GraduationCap,
  color: "book",
  status: "ready",
  description: "Ghi chép dài — mỗi bài một file trong 10 Lưu trữ/Bài học",
  Page: LessonsPage,
};
