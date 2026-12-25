# FinFlow Web — Quản lý, Phân tích & Dự báo Tài chính Cá nhân

Dự án web tĩnh cho nền tảng công nghệ tài chính **FinFlow**, xây dựng bằng **HTML5 & CSS3 thuần**, kết hợp **JavaScript thuần + `localStorage`** chỉ cho các phần tương tác thực sự cần thiết.

---

## 1. Cách mở và chạy trên VS Code
1. Mở VS Code, chọn **File → Open Folder...** và chọn thư mục `finflow-web/`.
2. Cài extension **Live Server** (Ritwick Dey) nếu chưa có.
3. Nhấn chuột phải vào `index.html` → chọn **Open with Live Server** (hoặc bấm **Go Live** ở thanh trạng thái phía dưới).

---

## 2. Tài khoản Demo (Luồng đăng nhập chuẩn bằng `localStorage`)

Hệ thống **không** có nút chuyển nhanh giữa các tài khoản trên giao diện. Đăng nhập tài khoản nào sẽ chỉ hiển thị và mở khóa đúng quyền lợi của tài khoản đó. Để đổi sang tài khoản khác, vui lòng bấm **Đăng xuất** rồi đăng nhập lại tại `login.html`.

| Loại tài khoản | Email đăng nhập | Mật khẩu | Hồ sơ & Trạng thái tính năng |
| :--- | :--- | :--- | :--- |
| **Tài khoản Free** (Giới hạn) | `free@finflow.vn` | `Free@2026` | **Nguyễn Minh Anh** (Thu nhập cố định). Dùng gói **Free**: thu/chi đầy đủ (thêm/sửa/xóa, lọc, tìm kiếm, lặp giao dịch định kỳ), Dashboard cơ bản (lọc thời gian, biểu đồ cột & Donut, phân tích cơ bản), giới hạn tối đa **2 ví**, **2 nguồn thu**, **2 ngân sách**. Các tính năng nâng cao (Financial Health Score, Income Stability, Dự báo 30/60/90 ngày, What-if, Freelancer Studio, Xuất CSV/PDF) bị **khóa** kèm lời mời nâng cấp. |
| **Tài khoản Premium** (FinFlow Partner) | `partner@finflow.vn` | `Partner@2026` | **Trần Đức Huy** (UI/UX Freelancer đa nguồn thu). Đã kích hoạt gói **FinFlow Partner (49.000đ/tháng)**: badge `★ FINFLOW PARTNER`, không giới hạn ví/nguồn thu/ngân sách, mở khóa **Financial Health Score (phân rã 4 tiêu chí)**, **Income Stability (sparkline 6 tháng)**, **Cash Flow Forecast (30/60/90 ngày + tùy chỉnh ngưỡng an toàn)**, **Mô phỏng What-if**, **Freelancer Studio (Khách hàng, Dự án, Invoice & Xem/In PDF hóa đơn)** và **Xuất báo cáo CSV / In PDF**. |

### Quy trình kiểm thử chuẩn
1. **Chưa đăng nhập**: mở `index.html` (trang giới thiệu công khai với nút Đăng nhập / Dùng thử). Bấm logo FinFlow từ bất kỳ trang nào đều quay về `index.html`.
2. **Đã đăng nhập tài khoản Free**: mở `login.html`, đăng nhập `free@finflow.vn` / `Free@2026` → tự động vào **Trang chủ cá nhân (`home.html`)** với lời chào theo tên, 4 thẻ chỉ số nhanh, cụm thao tác nhanh, 5 giao dịch gần nhất và thẻ giới hạn gói Free kèm banner nâng cấp. Từ đây bấm logo FinFlow ở mọi trang đều dẫn về `home.html` (không quay lại landing page marketing).
3. Kiểm thử **luồng nâng cấp 4 bước có mã QR** tại `upgrade.html`:
   - **Bước 1**: Chọn chu kỳ gói (Tháng `49.000đ` / Năm `470.000đ` — tiết kiệm 20%).
   - **Bước 2**: Chọn phương thức thanh toán (**VietQR** / **MoMo** / **ZaloPay**) & nhập thông tin xác nhận.
   - **Bước 3**: Quét mã QR SVG sắc nét, dùng nút **Sao chép** nhanh số tài khoản/số tiền/nội dung và đồng hồ đếm ngược `15:00`.
   - **Bước 4**: Nhấn **"Tôi đã thanh toán ✓"** → chờ xác minh ~2.5s → kích hoạt quyền lợi Partner cho phiên đăng nhập hiện tại.
   - **Đăng xuất & Tự động reset**: Khi bấm **Đăng xuất** ở bất kỳ trang nào, hệ thống tự động quay về `index.html`, đồng thời reset trạng thái nâng cấp tạm của `free@finflow.vn` về lại trạng thái Free ban đầu (vẫn giữ danh mục tùy chỉnh).
4. **Đã đăng nhập tài khoản Premium**: đăng nhập `partner@finflow.vn` / `Partner@2026` → vào `home.html` xem ngay các widget nâng cao đã mở khóa (Financial Health Score, Freelancer Studio) và mở sâu vào `dashboard.html`.

---

## 3. Các cải tiến & Tính năng chính

- **Giao diện bám sát bản mẫu (`references/screens/`)**:
  - **Hiệu ứng sóng Aurora SVG động**: thay thế ảnh sóng tĩnh bằng đường cong SVG vector nhiều lớp chuyển sắc `#2563EB` – `#38BDF8` – `#6366F1` phát sáng nhẹ, chuyển động trôi GPU-friendly (`@keyframes`), hòa biên êm vào nền tối `#070B1A` (tự động tắt với `prefers-reduced-motion`).
  - **Cụm 3 icon nổi (`icon1–3.png`) & 3 thẻ `01 / 02 / 03`**: giữ nguyên tỷ lệ khung hình thật của từng icon, căn thẳng hàng chuẩn desktop & mobile khớp `Screen1.png`.
- **Dashboard Fintech đầy đủ (20 chức năng theo PRD trong `docs/`)**:
  - **Tổng quan**: Bộ lọc thời gian (`Tháng 12/2026`, `3 tháng`, `6 tháng`, `Cả năm 2026`), biểu đồ cột có trục Y & lưới ngang, biểu đồ Donut SVG phân bổ chi tiêu, thẻ phân tích cơ bản, Financial Health Score 0–100 kèm 4 thanh điểm thành phần (Partner), nút In/Xuất PDF báo cáo (`@media print`).
  - **Giao dịch thu/chi**: Thêm / Sửa / Xóa, nhân bản nhanh giao dịch định kỳ (`+ Ghi nhận`), lọc theo loại/tháng/danh mục/ví, sắp xếp, tìm kiếm, xuất CSV/PDF (Partner). Hỗ trợ **tự đặt tên danh mục tùy chỉnh** khi chọn `"Khác"` / `"Thu nhập khác"` (kiểm tra rỗng & trùng không phân biệt hoa/thường, lưu riêng theo từng tài khoản trong `localStorage`, tái sử dụng ngay ở các lần mở tiếp theo và có nút `×` xóa nhanh).
  - **Ví & Nguồn thu**: Thêm/Xóa ví (hỗ trợ loại ví tùy chỉnh khi chọn `"Khác"`), chuyển tiền giữa các ví, đổi nhãn Ổn định/Biến động cho nguồn thu, biểu đồ mini 6 tháng (sparkline) đo độ ổn định thu nhập (Partner).
  - **Ngân sách & Mục tiêu**: Thêm/Sửa hạn mức/Xóa ngân sách (hỗ trợ danh mục tùy chỉnh khi chọn `"Khác"`), thêm mục tiêu mới, nạp tiền nhanh (`+500k / +1tr / +2tr`) hoặc tùy chỉnh số tiền, dự báo tháng/năm đạt mục tiêu (Partner).
  - **Dự báo dòng tiền & What-if (Partner)**: Tùy chọn kỳ `30 / 60 / 90 ngày`, chỉnh sửa **Mức số dư an toàn** lưu vào `localStorage`, bảng cơ sở giao dịch định kỳ, 3 thanh trượt + 4 kịch bản mẫu, tính tác động trực tiếp tới mục tiêu tiết kiệm.
  - **Freelancer Studio (Partner)**: Quản lý Khách hàng, Dự án (tự tính lợi nhuận ròng & đổi trạng thái), tạo Invoice mới, **Xem / In hóa đơn PDF**, gửi nhắc nợ (lưu ngày nhắc) và ghi nhận **Đã thu** tự động cộng vào ví.
- **Hỗ trợ & Liên hệ (`contact.html`)**: Tìm kiếm câu hỏi FAQ trực tiếp, nút Thu gọn / Mở rộng tất cả, validate form, lưu lịch sử yêu cầu hỗ trợ (`#FF-xxxx`) trong `localStorage`.

---

## 4. Cấu trúc thư mục

```text
finflow-web/
├── docs/                   # Tài liệu yêu cầu & phân tích nghiệp vụ (PRD)
├── references/
│   ├── moodboard/          # Moodboard & bảng màu FinFlow
│   └── screens/            # 4 màn hình thiết kế mẫu + tham chiếu nút & gradient text
├── assets/
│   ├── images/             # Ảnh Hero, minh họa, giao diện, đội ngũ, sóng gradient
│   └── icons/              # Logo1, Logo2, icon 3D Hero, giá trị cốt lõi, watermark, social
├── css/
│   ├── variables.css       # Biến màu thương hiệu FinFlow, font Inter, spacing, gradients
│   ├── style.css           # Style trang công khai, sóng đa lớp, FAQ, Auth & Upgrade
│   ├── dashboard.css       # Style ứng dụng Dashboard, biểu đồ Donut/Bar, print PDF
│   └── responsive.css      # Media queries cho Tablet (<=1024px) & Mobile (<=768px)
├── js/
│   ├── main.js             # Menu mobile, điều hướng logo/navbar theo trạng thái đăng nhập, FAQ & ticket
│   ├── auth.js             # Xác thực chuẩn (login/register/logout), tự reset Free & danh mục tùy chỉnh
│   ├── home.js             # Logic Trang chủ cá nhân sau đăng nhập (KPI, Quick Actions, widget Free/Premium)
│   ├── checkout.js         # Luồng nâng cấp 4 bước có QR SVG, sao chép nhanh, đếm ngược & xác minh 2.5s
│   └── dashboard.js        # Logic tương tác đầy đủ cho 6 phân khu Dashboard
├── index.html              # Trang giới thiệu công khai (chưa đăng nhập — bám sát Screen1.png)
├── home.html               # Trang chủ cá nhân dành riêng cho người dùng đã đăng nhập
├── about.html              # Về chúng tôi (bám sát Screen2.png)
├── contact.html            # Hỗ trợ & Liên hệ + FAQ tương tác (bám sát Screen3.png)
├── policy.html             # Chính sách bảo mật & Điều khoản sử dụng (bám sát Screen4.png)
├── login.html              # Đăng nhập / Đăng ký (không có nút chuyển nhanh demo)
├── upgrade.html            # Bảng so sánh Free vs Partner & nâng cấp gói
├── dashboard.html          # Ứng dụng quản lý tài chính FinFlow
└── README.md               # Tài liệu hướng dẫn này
```
