// Dữ liệu dùng thử (không phải dữ liệu thật) — để xem app trước khi kết nối vault.
import { addDays, ymd } from "./md";

export function demoVault(): Record<string, string> {
  const d = (n: number) => ymd(addDays(new Date(), n));
  return {
    [`10 Lưu trữ/Kế hoạch ngày/${d(-1)}.md`]: `---\nloai: ke-hoach-ngay\nngay: ${d(-1)}\ny-dinh: Làm trước, nghĩ sau\nnang-luong: vua\ntap-trung: 6\nthang-loi: Làm 25 phút trước khi mở email\ndang-gia: Hoàn thành báo cáo sớm\nsai-lam: Lướt điện thoại sau bữa trưa\nlam-lai: Để điện thoại ngoài phòng\ncoach: \nngay-mai-1: Gửi báo cáo tuần cho sếp\nngay-mai-2: Đặt lịch khám cho bố mẹ\nngay-mai-3: Đọc chương 7\nbiet-on-1: Bữa tối với gia đình\nbiet-on-2: \nbiet-on-3: \nnuoc: 6\nda-nhan-uu-tien: true\n---\n## Phải làm hôm nay\n- [x] Chuẩn bị chứng từ xuất hàng ⭐ ✅ ${d(-1)}\n- [ ] Gọi đơn vị kiểm tra camera\n- [ ] Đối chiếu file NVL\n\n## Để sau / Giao việc\n- [ ] Nhờ chị Hà đối chiếu công nợ\n\n## Một ngày nào đó\n- [ ] Học khóa Excel nâng cao\n`,
    "10 Lưu trữ/Ghi chú.md": `# Ghi chú\n\n## Danh sách\n- ${d(0)} 08:15 · [chi:: 45k] · cà phê Highlands #chitieu\n- ${d(0)} 07:50 · Đau vai khi ngồi lâu — đổi ghế? #vande\n- ${d(-1)} 21:00 · Ý tưởng: bot Telegram cho Journal #ytuong\n- ${d(-1)} 12:10 · [chi:: 55000] · cơm trưa #chitieu\n- ${d(-2)} 09:00 · Đây là dữ liệu dùng thử #ghichu\n`,
    "90 Hệ thống/Google Calendar.md": `---\nurl: \n---\n# Kết nối Google Calendar\n`,
    "Habits/Exercise.md": `---\nhabit: true\ntype: binary\nrecords:\n  ${d(-2)}: 1\n  ${d(-1)}: 1\n---\n# Exercise\n`,
    "Habits/Reading.md": `---\nhabit: true\ntype: binary\nrecords:\n  ${d(0)}: 1\n---\n# Reading\n`,
    "Habits/Meditation.md": `---\nhabit: true\ntype: binary\nrecords: {}\n---\n# Meditation\n`,
  };
}
