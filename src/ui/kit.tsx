// Thành phần giao diện dùng chung
import React, { useEffect, useState } from "react";
import { X } from "lucide-react";

export function Card(p: { title?: React.ReactNode; color?: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`card ${p.color ? "tint" : ""} ${p.className || ""}`} style={p.color ? ({ "--c": `var(--${p.color})` } as any) : undefined}>
      {(p.title || p.action) && (
        <div className="card-h">
          <h2>
            {p.icon}
            {p.title}
          </h2>
          {p.action}
        </div>
      )}
      {p.children}
    </section>
  );
}

export function Sheet(p: { open: boolean; title?: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    if (!p.open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && p.onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [p.open]);
  if (!p.open) return null;
  return (
    <div className="scrim" onClick={p.onClose}>
      <div className="sheet" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="grab" />
        <div className="row between">
          <h3>{p.title}</h3>
          <button className="icon-btn" onClick={p.onClose} aria-label="Đóng" style={{ marginTop: -10 }}>
            <X size={18} />
          </button>
        </div>
        {p.children}
      </div>
    </div>
  );
}

/** Markdown rút gọn: **đậm**, *nghiêng*, danh sách, xuống dòng */
export function MdLite({ text, className }: { text: string; className?: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const inline = (s: string, k: number) => {
    const parts = s.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return (
      <React.Fragment key={k}>
        {parts.map((x, i) =>
          /^\*\*.*\*\*$/.test(x) ? <strong key={i}>{x.slice(2, -2)}</strong> : /^\*.*\*$/.test(x) ? <em key={i}>{x.slice(1, -1)}</em> : /^`.*`$/.test(x) ? <code key={i}>{x.slice(1, -1)}</code> : x
        )}
      </React.Fragment>
    );
  };
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length}>{list.map((l, i) => <li key={i}>{inline(l, i)}</li>)}</ul>);
    list = [];
  };
  for (const raw of text.split("\n")) {
    const l = raw.replace(/^>\s?/, "");
    const li = l.match(/^\s*(?:[-*]|\d+[.)])\s+(.*)$/);
    if (li) {
      list.push(li[1]);
      continue;
    }
    flush();
    if (l.trim()) blocks.push(<p key={blocks.length}>{inline(l, 0)}</p>);
  }
  flush();
  return <div className={`md ${className || ""}`}>{blocks}</div>;
}

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; error: string; loading: boolean; reload: () => void } {
  const [state, set] = useState<{ data: T | undefined; error: string; loading: boolean }>({ data: undefined, error: "", loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    set(s => ({ ...s, loading: true }));
    fn().then(
      data => live && set({ data, error: "", loading: false }),
      e => live && set({ data: undefined, error: e?.message || String(e), loading: false })
    );
    return () => {
      live = false;
    };
  }, [...deps, n]);
  return { ...state, reload: () => setN(x => x + 1) };
}

export function Stat(p: { label: React.ReactNode; value: React.ReactNode; sub?: React.ReactNode; color: string; pct?: number; onClick?: () => void }) {
  return (
    <button className="stat" style={{ "--sbg": `var(--${p.color}-bg)`, "--sc": `var(--${p.color})` } as any} onClick={p.onClick}>
      <div className="k">{p.label}</div>
      <div className="v">{p.value}</div>
      {p.sub && <div className="s">{p.sub}</div>}
      {p.pct !== undefined && (
        <div className="bar">
          <i style={{ width: `${Math.max(0, Math.min(100, p.pct))}%` }} />
        </div>
      )}
    </button>
  );
}

export function Bars(p: { values: { label: string; v: number; today?: boolean }[]; color: string; max?: number; goal?: number }) {
  const max = p.max || Math.max(1, p.goal || 0, ...p.values.map(x => x.v));
  return (
    <div style={{ "--sc": `var(--${p.color})` } as any}>
      <div className="chart" style={{ position: "relative" }}>
        {p.goal ? <div style={{ position: "absolute", left: 0, right: 0, bottom: `${(p.goal / max) * 100}%`, borderTop: "1px dashed var(--faint)", background: "none", height: 0, opacity: 1 }} /> : null}
        {p.values.map((x, i) => (
          <div key={i} className={x.today ? "today" : ""} style={{ height: `${(x.v / max) * 100}%` }} title={`${x.label}: ${x.v}`} />
        ))}
      </div>
      <div className="chart-l">{p.values.map((x, i) => <span key={i}>{x.label}</span>)}</div>
    </div>
  );
}
