// Đường dẫn trong vault — khớp với trang chủ Obsidian (90 Hệ thống/scripts/planner.js)

export const P = {
  HOME: "00 Home/Home.md",
  NOTES: "10 Lưu trữ/Ghi chú.md", // MỌI ghi chú, phân loại bằng tag
  DAY_DIR: "10 Lưu trữ/Kế hoạch ngày", // mỗi ngày một trang YYYY-MM-DD.md
  LIB: "10 Lưu trữ/Thư viện kế hoạch.md",
  HABITS: "Habits",
  GCAL: "90 Hệ thống/Google Calendar.md", // thuộc tính url = link Ứng dụng web Apps Script
};

/** Tag dùng trong Ghi chú.md (giống ô "Đổ hết ra đầu" trên trang chủ) */
export const TAGS: { tag: string; name: string; color: string }[] = [
  { tag: "ghichu", name: "Ghi chú", color: "note" },
  { tag: "ytuong", name: "Ý tưởng", color: "idea" },
  { tag: "vande", name: "Vấn đề", color: "prob" },
  { tag: "giaiphap", name: "Giải pháp", color: "sol" },
  { tag: "congviec", name: "Công việc", color: "todo" },
  { tag: "chitieu", name: "Chi tiêu", color: "money" },
  { tag: "suckhoe", name: "Sức khỏe", color: "health" },
];
export const TAG_NAME: Record<string, string> = {
  ...Object.fromEntries(TAGS.map(t => [t.tag, t.name])),
  dinhduong: "Dinh dưỡng",
  phattrien: "Phát triển",
  tamlinh: "Tâm linh",
  daxong: "Việc đã xong",
  app: "Góp ý app",
};
