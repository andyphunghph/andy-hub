import React from "react";
import { Repeat, Check, Flame } from "lucide-react";
import { Card, useAsync } from "../../ui/kit";
import { useApp, useVaultVersion, AppModule } from "../../app/ctx";
import { habits, toggleHabit } from "../../core/data/records";
import { addDays, ymd } from "../../core/md";

const DOW = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

function HabitList({ compact }: { compact?: boolean }) {
  const { vault, toast } = useApp();
  const ver = useVaultVersion();
  const { data, error } = useAsync(() => habits(vault), [ver]);
  const days = Array.from({ length: 7 }, (_, i) => addDays(new Date(), i - 6));
  if (error) return <div className="banner warn">{error}</div>;
  return (
    <div className="list">
      {(data || []).map(h => (
        <div className="item" key={h.path} style={{ alignItems: "center" }}>
          <button
            className={`check ${h.doneToday ? "on" : ""}`}
            style={{ "--c": "var(--sol)" } as any}
            onClick={async () => {
              try {
                await toggleHabit(vault, h.path);
              } catch (e: any) {
                toast(e.message, true);
              }
            }}
            aria-label={`Đánh dấu ${h.name}`}
          >
            {h.doneToday && <Check size={14} strokeWidth={3} />}
          </button>
          <div className="t">
            <div>{h.name}</div>
            <div className="m row" style={{ gap: 4 }}>
              <Flame size={12} /> chuỗi {h.streak} ngày
            </div>
          </div>
          {!compact && (
            <div className="row" style={{ gap: 3 }}>
              {days.map(d => {
                const on = h.records[ymd(d)] && h.records[ymd(d)] !== "0";
                return (
                  <button
                    key={ymd(d)}
                    title={ymd(d)}
                    onClick={() => toggleHabit(vault, h.path, ymd(d))}
                    style={{ width: 22, height: 22, borderRadius: 6, border: "1px solid var(--line)", background: on ? "var(--sol)" : "var(--card)", cursor: "pointer", fontSize: 9, color: on ? "#fff" : "var(--faint)", padding: 0 }}
                  >
                    {DOW[d.getDay()]}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ))}
      {data && !data.length && <div className="empty">Chưa có thói quen trong thư mục Habits/.</div>}
    </div>
  );
}

export const habitsModule: AppModule = {
  id: "habits",
  title: "Thói quen",
  icon: Repeat,
  color: "sol",
  status: "ready",
  description: "Tick kỷ luật hằng ngày — dùng chung dữ liệu với plugin Habits",
  Page: () => (
    <Card title="7 ngày gần nhất" color="sol">
      <HabitList />
      <div className="tiny" style={{ marginTop: 8 }}>Bấm ô ngày để sửa ngày cũ. Dữ liệu nằm trong thư mục Habits/ (plugin Habits đọc được ngay).</div>
    </Card>
  ),
  Widget: () => {
    const { go } = useApp();
    return (
      <Card title="Kỷ luật hôm nay" color="sol" icon={<Repeat size={18} />} action={<button className="more" onClick={() => go("habits")}>Tuần</button>}>
        <HabitList compact />
      </Card>
    );
  },
};
