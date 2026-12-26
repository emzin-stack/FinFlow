# Báo cáo Audit & Sửa lỗi UI/UX — FinFlow Web

**Ngày thực hiện:** 2026-12-26  
**Phạm vi:** Toàn bộ 8 trang HTML (`index.html`, `home.html`, `dashboard.html`, `about.html`, `contact.html`, `login.html`, `policy.html`, `upgrade.html`), 5 file CSS và 6 file JavaScript trên Desktop (`1440×900`), Tablet (`768×1024`), Mobile (`375×812`) ở cả **Dark Mode** và **Light Mode**, bao gồm 3 trạng thái: Khách chưa đăng nhập, tài khoản **Free** (`free@finflow.vn`) và tài khoản **Partner** (`partner@finflow.vn`).  
**Tiêu chuẩn áp dụng bắt buộc:**
- `frontend-design` (Anthropic) — `.agents/skills/frontend-design/SKILL.md`
- `web-design-guidelines` (Vercel) — `.agents/skills/web-design-guidelines/SKILL.md` & `references/command.md`

---

## 1. Tổng quan chất lượng UI ban đầu

FinFlow Web được xây dựng bằng HTML5, CSS3 và Vanilla JS + `localStorage` với hệ thống thiết kế **Midnight Aurora (Dark Mode)** và **Airy Sky Light (Light Mode)** bám sát bộ `references/moodboard/` và `references/screens/`. Nền tảng ban đầu đã có cấu trúc tốt:
- Hệ thống token màu ngữ nghĩa (`css/variables.css`), tách biệt 4 nhóm KPI tài chính, bố cục Bento Lounge cho `home.html` và 6 phân khu Dashboard hoàn chỉnh.
- Không có lỗi runtime JavaScript hoặc ảnh gãy (`naturalWidth === 0`) trên toàn bộ 8 trang.

Tuy nhiên, quá trình kiểm tra thực tế trên trình duyệt kết hợp đối chiếu nghiêm ngặt hai skill **`frontend-design`** và **`web-design-guidelines`** phát hiện **13 nhóm lỗi UI/UX** (gồm **3 lỗi P0 — Critical**, **6 lỗi P1 — Major**, **4 nhóm lỗi P2 — Minor**), tập trung vào:
- Lỗi chế độ Quirks Mode và ký tự thừa ở đầu `contact.html`.
- Xung đột `backdrop-filter` trên `.site-header` làm menu điều hướng mobile/tablet bị xuyên thấu và lệch vị trí.
- Màu hardcode theo Dark Mode gây mất chữ/độ tương phản kém nghiêm trọng ở Light Mode (logo hóa đơn, badge mã hóa đơn, thông báo thành công, lịch sử ticket, khung phiên đăng nhập, popover biểu đồ cột).
- Mâu thuẫn phong cách giữa biểu mẫu liên hệ màu xám bệt (`#B8BEC8`) trên nền teal đậm so với hệ thống input tối đồng nhất ở các trang còn lại (`frontend-design`).
- Thiếu hệ thống focus ring `:focus-visible`, thiếu skip link, thiếu `scroll-margin-top`, thiếu đóng modal/menu bằng phím `Escape`, nhãn `aria-pressed` bị đảo ngược trên nút đổi theme và thiếu `aria-label` trên các bộ lọc Dashboard (`web-design-guidelines`).
- Các lỗi bố cục responsive: màn hình khóa gói Free bị đẩy xuống dưới nếp gấp (above-the-fold trống), lưới 3 KPI Freelancer bị lẻ hàng trên Tablet, badge `🔒 Partner` gãy 2 dòng trong sidebar, cột ngày giao dịch bị gãy dòng, và select năm bị gãy dòng trên Mobile `375px`.

---

## 2. Danh sách lỗi đã phát hiện

### P0 — Critical

| # | Trang / Component | Mô tả lỗi | Nguồn chuẩn | Mức độ |
| :--- | :--- | :--- | :--- | :--- |
| **P0-1** | `contact.html` (toàn trang) | Ký tự thừa `r` xuất hiện ngay trước `<!DOCTYPE html>`, kích hoạt **Quirks Mode** và hiển thị chữ `"r"` lạc lõng ở đầu trang trên mọi màn hình & theme. | Kiểm thử live / HTML standard | **P0** |
| **P0-2** | Header & Mobile Drawer (`.site-header`, `#navWrap`) trên các trang công khai (`<= 768px`) | Khi mở menu trên Mobile (`375px`) và Tablet (`768px`), drawer bị bán trong suốt để chữ Hero xuyên qua phía sau và bị lệch/chồng lên thanh Header; không đóng được bằng `Escape` hoặc click ngoài. | `web-design-guidelines` (Focus/Overlays) + Kiểm thử live | **P0** |
| **P0-3** | `dashboard.html` → Modal Xem/In Hóa đơn (`#invoiceModal`, Light Mode) | Logo hóa đơn hardcode `assets/icons/Logo2.png` (chữ `"Fin"` màu trắng) trên nền trắng khiến chữ `"Fin"` biến mất hoàn toàn; mã hóa đơn (`#7DD3FC`) và tổng tiền (`#38BDF8`) thiếu độ tương phản trên nền trắng; mã `INV-2026-014` bị gãy 2 dòng trên mobile. | `web-design-guidelines` (Dark Mode & Contrast) + Kiểm thử live | **P0** |

### P1 — Major

| # | Trang / Component | Mô tả lỗi | Nguồn chuẩn | Mức độ |
| :--- | :--- | :--- | :--- | :--- |
| **P1-1** | `contact.html` — Form liên hệ, nút gửi, thông báo & lịch sử ticket | Trong Dark Mode, input & topic pill dùng nền xám bệt `#B8BEC8` lạc tông với hệ thống thiết kế FinFlow; nút `.btn-teal` dùng chữ đen trên nền teal đậm (tương phản thấp ~3.7:1); thông báo lỗi mờ; trong Light Mode, `.form-feedback--success` (`#BBF7D0`) và `.ticket-item` (`#7DD3FC` / `#E2E8F0` / `#86EFAC`) mất độ tương phản. | `frontend-design` (Visual cohesion) + `web-design-guidelines` (Forms & Contrast) | **P1** |
| **P1-2** | `dashboard.html` — Paywall gói Free (`Dự báo & What-if`, `Freelancer Studio`) | Lớp phủ `.locked-overlay` căn giữa theo chiều dọc trong khung blur rất cao (~1200px), khiến 500px đầu tiên phía trên nếp gấp gần như trống trơn còn nút nâng cấp bị đẩy xuống đáy màn hình. | `frontend-design` (Hierarchy) + Kiểm thử live | **P1** |
| **P1-3** | `dashboard.html` — Responsive Sidebar, Bảng dữ liệu, Lưới KPI & Bộ lọc | (a) Badge `🔒 Partner` gãy 2 dòng trong sidebar mở rộng; (b) Lưới 3 thẻ KPI Freelancer bị override thành 2+1 thừa khoảng trắng trên Tablet; (c) Cột `NGÀY` gãy dòng `2026-12-\n23`, bảng tràn thiếu gợi ý vuốt ngang trên Mobile/Tablet; (d) `#overviewYearSelect` gãy `"Năm 2026"` thành 2 dòng ở `375px`; (e) Form tạo Invoice cắt ngắn placeholder. | `web-design-guidelines` (Content Handling, Safe Layout) + Kiểm thử live | **P1** |
| **P1-4** | Toàn site — Accessibility & Bàn phím (`:focus-visible`, `Escape`, Skip link, ARIA, Heading) | (a) Thiếu vòng focus `:focus-visible` rõ ràng và dùng `outline: none` trên input/select/chart không có thay thế đồng bộ; (b) Modal `#homeTxModal` trên `home.html` không đóng được bằng phím `Escape`; (c) Nút đổi theme `.theme-toggle-btn` đặt `aria-pressed="true"` đồng thời với `aria-label="Chuyển sang Dark Mode"` (đảo ngược ngữ nghĩa); (d) `login.html` có 2 thẻ `<h1>`; (e) Thiếu skip link & `scroll-margin-top` khiến anchor bị thanh Header cố định che mất; (f) 5 bộ lọc Transactions & select trạng thái dự án thiếu `aria-label`. | `web-design-guidelines` (Accessibility, Focus States) | **P1** |
| **P1-5** | `login.html`, `upgrade.html`, `dashboard.html` (Bar Popover) — Màu hardcode vỡ Light Mode & `<select>` trên Windows Dark Mode | (a) `login.html` hardcode nền tối `rgba(7,11,26,0.72)` cho hộp trạng thái đăng nhập và chữ `#FECACA` cho lỗi khiến Light Mode khó đọc; (b) `upgrade.html` hardcode `#7DD3FC` trong tiêu đề bảng so sánh; (c) Bar Detail Popover hardcode `#34D399` / `#FB7185` mờ trên nền trắng Light Mode; (d) `<option>` trong `.form-input-dark` và `.dash-select-sm` thiếu `background-color`/`color` tường minh cho Windows Dark Mode. | `web-design-guidelines` (Dark Mode & Theming) | **P1** |
| **P1-6** | `home.html` & `dashboard.html` — Modal Ghi giao dịch nhanh | Hai ô `<select>` cạnh nhau (`Danh mục` và `Ví / Tài khoản`) trong `.modal-form-row` thiếu `min-width: 0` và chiều cao đồng nhất; trên Mobile `375x812` khoảng cách form hơi dày. | `web-design-guidelines` (Content Handling, Flex/Grid) + Kiểm thử live | **P1** |

### P2 — Minor

| # | Trang / Component | Mô tả lỗi | Nguồn chuẩn | Mức độ |
| :--- | :--- | :--- | :--- | :--- |
| **P2-1** | `css/style.css`, `css/dashboard.css` — Hiệu năng animation | Dùng `transition: all` ở 11 selector (`.header-logout-btn`, `.topic-pill`, `.auth-tab`, `.pay-method`, `.step-circle`, `.cycle-card`, `.pay-method-card`, `.copy-btn`, `.period-tab`, `.tx-filter-pill`, `.toast`); `.qr-scan-line` và `scroll-behavior: smooth` chưa tắt khi `prefers-reduced-motion: reduce`. | `web-design-guidelines` (Animation) | **P2** |
| **P2-2** | Toàn site — Cảm ứng & cuộn (Touch & Overscroll) | Thiếu `touch-action: manipulation` và `-webkit-tap-highlight-color` có chủ đích; thiếu `overscroll-behavior: contain` trên modal, popover, sidebar và mobile nav drawer. | `web-design-guidelines` (Touch & Interaction) | **P2** |
| **P2-3** | Toàn site — Typography & Theming Metadata | Thiếu `text-wrap: balance` trên tiêu đề lớn; thiếu `font-variant-numeric: tabular-nums` trên giá gói/bảng số liệu; thiếu `color-scheme` trong `variables.css` và `<meta name="theme-color">` đồng bộ Dark/Light; thiếu `spellcheck="false"` trên ô email; dấu ba chấm `...` chưa chuẩn hóa `…`. | `web-design-guidelines` (Typography, Forms, Dark Mode) | **P2** |
| **P2-4** | `index.html` — Tải ảnh | Ảnh Hero (`image 1.png`) thiếu `width`/`height` và `fetchpriority="high"`; 3 ảnh thẻ dưới nếp gấp (`image2–4.png`) thiếu `loading="lazy"`. | `web-design-guidelines` (Images) | **P2** |

---

## 3. Nguyên nhân gốc rễ của từng lỗi

1. **P0-1 (`contact.html`):** Lỗi gõ nhầm ký tự `r` ở đầu file trước `<!DOCTYPE html>`, khiến HTML parser chuyển sang Quirks Mode và sinh text node `"r"` trong `<body>`.
2. **P0-2 (Mobile/Tablet Drawer):** Thuộc tính `backdrop-filter: blur(14px)` đặt trực tiếp trên `.site-header` tạo ra một **containing block** mới cho phần tử con `position: fixed` (`.nav-wrap`) trong Chromium, làm hỏng compositing của `backdrop-filter` lồng nhau và gây lệch/xuyên thấu khi mở menu.
3. **P0-3 (Invoice Light Mode):** Template HTML trong `js/dashboard.js` gắn cứng `src="assets/icons/Logo2.png"` và màu inline `#7DD3FC`/`#38BDF8` thay vì kiểm tra `data-theme` và dùng semantic token `var(--ink-cyan)`.
4. **P1-1 (`contact.html` Dark & Light):** Kế thừa style cũ dùng nền `#B8BEC8` cho input/pill trên nền teal đậm (lệch với toàn bộ form tối của FinFlow), thiếu rule `html[data-theme="light"] .form-feedback--success`, và `js/main.js` gắn cứng màu hex sáng trong `renderTickets()`.
5. **P1-2 (Paywall Free):** `.locked-overlay` dùng `justify-content: center` trên toàn chiều cao phần tử `.locked-wrapper` (bao bọc cả trang Dashboard dài phía sau) thay vì neo ở đầu khung nhìn bằng `position: sticky`.
6. **P1-3 (Dashboard Responsive):** Inline style `grid-template-columns: repeat(3, ...)` trên lưới KPI Freelancer xung đột với `!important` 2 cột trong `responsive.css`; `.dash-nav-tag` thiếu `white-space: nowrap; flex-shrink: 0`; lưới bộ lọc overview mobile để `0.9fr` quá hẹp cho chuỗi `"Năm 2026"`; bảng dữ liệu thiếu `white-space: nowrap` cho cột ngày và thiếu gợi ý vuốt ngang.
7. **P1-4 (Accessibility):** `outline: none` được đặt trực tiếp mà không kèm quy tắc `:focus-visible` toàn cục; `js/home.js` chưa lắng nghe phím `Escape`; `js/theme.js` cập nhật đồng thời cả nhãn hành động (`aria-label`) lẫn trạng thái (`aria-pressed`); `login.html` dùng `<h1>` cho cả hộp đã đăng nhập lẫn cột showcase.
8. **P1-5 (Light Mode & `<select>`):** Nhiều hộp trạng thái/lỗi và popover dùng inline `style` với màu tối cố định; native `<select>` trên Windows Dark Mode kế thừa nền trắng mặc định nếu không khai báo màu tường minh cho `option`.
9. **P1-6 (Modal `<select>`):** Grid `.modal-form-row` thiếu `min-width: 0` trên phần tử con và `select.form-input-dark` không khóa chiều cao + `white-space: nowrap`.
10. **P2-1 → P2-4:** Thói quen viết `transition: all`, chưa mở rộng block `prefers-reduced-motion`, chưa bổ sung các thuộc tính tinh chỉnh tương tác cảm ứng/typography/image priority chuẩn hóa theo `web-design-guidelines`.

---

## 4. Các file đã chỉnh sửa

| File | Nhóm thay đổi chính |
| :--- | :--- |
| `contact.html` | Xóa ký tự `r` đầu file (P0-1), thêm `theme-color`, skip link, `#main-content`, `autocomplete`, `spellcheck="false"`, `role="alert"`, `var(--ink-cyan)`, chuẩn hóa `…`. |
| `login.html` | Đổi `<h1>` trùng thành `<h2>`, thay inline style cứng bằng `.auth-session-card`, `.btn-danger-outline`, `.auth-alert-error`, thêm `role="alert"`, `spellcheck="false"`, skip link, `theme-color`. |
| `upgrade.html` | Thay `#7DD3FC` cứng thành `var(--ink-cyan)`, thêm `.table-scroll-hint` cho bảng so sánh, skip link, `theme-color`. |
| `index.html` | Thêm skip link, `theme-color`, `width`/`height` + `fetchpriority="high"` cho ảnh Hero, `loading="lazy"` cho ảnh thẻ dưới nếp gấp. |
| `about.html`, `policy.html` | Thêm `theme-color`, skip link và `id="main-content"`. |
| `home.html`, `dashboard.html` | Thêm `theme-color`, skip link, `id="main-content"`, `role="alert" aria-live="polite"` cho lỗi danh mục tùy chỉnh, `autocomplete="off"`, chuẩn hóa `…`. |
| `css/variables.css` | Thêm `color-scheme: dark` và `color-scheme: light`. |
| `css/style.css` | Tách `backdrop-filter` sang `.site-header::before` (P0-2), bổ sung `:focus-visible`, `.skip-link`, `scroll-margin-top`, `touch-action`, `text-wrap: balance`, `tabular-nums`, đồng bộ Contact Form Dark Mode & tương phản `.btn-teal`/`.form-error`, thêm `.auth-session-card`/`.auth-alert-error`/`.table-scroll-hint`, chuẩn hóa `select.form-input-dark` & `option`, thay toàn bộ `transition: all`, mở rộng `prefers-reduced-motion`. |
| `css/dashboard.css` | Sửa `.dash-nav-tag` chống gãy dòng, nâng cấp `.locked-overlay` + `.locked-card` sticky, thêm `.dash-kpi-grid--3`, `.dash-cell-date`, `.dash-cell-amount`, `.invoice-id`, `.invoice-total`, sửa lưới bộ lọc overview mobile `auto minmax(0, 1fr) auto`, thêm `option` dark mode cho `.dash-select-sm`, tăng `minmax(185px, 1fr)` cho `.inline-form-grid`, thêm `overscroll-behavior: contain`, thay `transition: all`. |
| `css/responsive.css` | Cố định `.nav-wrap` nền đặc `#070B1A`, `visibility`, `overscroll-behavior: contain` (P0-2), cân bằng `.dash-kpi-grid--3` trên Tablet, hiện `.table-scroll-hint` trên `<= 1024px`, tinh gọn modal trên `<= 480px`. |
| `css/light-mode.css` | Chuyển frosted header sang `.site-header::before` và mobile drawer nền đặc `#FFFFFF`, thêm override Light Mode cho `.form-feedback--success`, `.form-error`, `.auth-alert-error`, `.auth-session-card`, `.custom-cat-error`, `.invoice-paper`, `.locked-card` và `option` cho `<select>`. |
| `js/theme.js` | Đồng bộ `<meta name="theme-color">` theo theme; gỡ `aria-pressed` mâu thuẫn trên `.theme-toggle-btn`. |
| `js/main.js` | Bổ sung đóng mobile nav bằng `Escape` & click ngoài, tự focus trường lỗi đầu tiên khi submit Contact form, thay màu hex cứng trong `renderTickets()` bằng CSS tokens. |
| `js/home.js` | Bổ sung phím `Escape` đóng `#homeTxModal` và trả focus về `#homeAddTxBtn`. |
| `js/checkout.js` | Bổ sung `autocomplete`, `spellcheck="false"`, `role="alert" aria-live="polite"`, `role="status"` và chuẩn hóa `…`. |
| `js/dashboard.js` | Chuyển logo Invoice sang `Logo2-light.png` ở Light Mode + class `.invoice-id`/`.invoice-total` (P0-3), bọc `.locked-card` trong `lockedOverlayHTML`, dùng `.dash-kpi-grid--3`, thêm `.dash-cell-date`/`.dash-cell-amount`/`.table-scroll-hint`, bổ sung `aria-label` cho toàn bộ bộ lọc, thay màu hex cứng trong Bar Popover bằng CSS tokens. |

---

## 5. Những thay đổi nổi bật đã thực hiện

- **Sửa triệt để nguyên nhân gốc thay vì vá CSS:** Di chuyển `backdrop-filter` sang pseudo-element `.site-header::before` giúp mọi menu fixed hoạt động chuẩn xác trên cả Chromium/Safari; chuyển toàn bộ màu động còn hardcode trong JS/HTML sang semantic tokens (`--ink-cyan`, `--ink-green`, `--ink-rose`, `--ink-body`, `--surface-inset`).
- **Giữ nguyên 100% logic nghiệp vụ và bản sắc FinFlow:** Không thay đổi cấu trúc dữ liệu `localStorage`, luồng đăng nhập/đăng xuất, tính toán KPI/Forecast/What-if/Freelancer hay các chỉnh sửa có sẵn của dự án.
- **Nâng cấp đồng bộ theo hai skill:** Mọi nút/link/input đều có `:focus-visible`, các luồng modal/drawer đóng bằng `Escape` và chặn scroll xuyên (`overscroll-behavior: contain`), bảng biểu sử dụng `tabular-nums`, và giao diện Contact Dark Mode trở nên nhất quán với toàn bộ hệ sinh thái FinFlow.

---

## 6. Kết quả kiểm tra sau khi sửa

Đã kiểm thử lại trực tiếp trên máy chủ cục bộ (`http://127.0.0.1:8765`, hard reload bỏ cache) với kết quả **PASS toàn bộ 8/8 hạng mục**:

| Hạng mục kiểm tra | Viewport & Theme | Kết quả | Bằng chứng xác minh |
| :--- | :--- | :---: | :--- |
| **Syntax JS (`node --check`)** trên cả 6 file JS | CLI | **PASS** | `EXIT:0`, không lỗi cú pháp. |
| **`contact.html` Quirks Mode, form Dark/Light, `#contactSuccess` & ticket** | Desktop `1440×900`, Mobile `375×812` (Dark & Light) | **PASS** | `compatMode === 'CSS1Compat'`, không còn chữ `r`; Dark Mode đồng nhất; Light Mode `#contactSuccess` đạt `color: #065F46` trên `#ECFDF5`. |
| **Mobile/Tablet Navigation Drawer (`index.html`)** | Tablet `768×1024`, Mobile `375×812` (Dark & Light) | **PASS** | Nền đặc `#070B1A` / `#FFFFFF`, nằm gọn dưới header, không xuyên chữ Hero, đóng được bằng `Escape`. |
| **`login.html` Heading & Light Mode Error** | Desktop `1440×900` (Light) | **PASS** | Chỉ có 1 `<h1>`; `#loginError` hiển thị chữ đỏ đậm sắc nét trên nền hồng nhạt. |
| **`home.html` Quick Add Modal (`free@finflow.vn`)** | Desktop `1440×900`, Mobile `375×812` (Dark & Light) | **PASS** | 2 `<select>` bằng chiều cao (`46px`) thẳng hàng; đóng được bằng `Escape`. |
| **Dashboard Free (`dashboard.html`)** | Desktop, Tablet, Mobile (Dark & Light) | **PASS** | Badge `🔒 Partner` 1 dòng (`18.7px`); `.locked-card` hiện ngay trên nếp gấp (`y: 188.5px` / `242.5px`); nút đổi theme không còn `aria-pressed` mâu thuẫn; `#overviewYearSelect` 1 dòng ở `375px`. |
| **Dashboard Partner (`dashboard.html`)** | Desktop, Tablet, Mobile (Dark & Light) | **PASS** | Cột `NGÀY` 1 dòng; 5 bộ lọc có `aria-label`; `.dash-kpi-grid--3` cân đối trên Desktop & Tablet; Invoice Light Mode dùng `Logo2-light.png` hiện đủ `"FinFlow"`, `INV-2026-014` 1 dòng tương phản cao. |
| **`upgrade.html` Mobile & Global Health** | Toàn bộ 8 trang | **PASS** | Hiện `.table-scroll-hint` trên mobile; **0 lỗi console**, **0 uncaught error**, **0 ảnh gãy**, **0 tràn ngang cấp trang (`scrollWidth <= innerWidth`)**. |

---

## 7. Lỗi chưa thể xử lý và lý do

1. **Bảng dữ liệu nhiều cột trên Mobile (`375px`) vẫn dùng cuộn ngang thay vì chuyển sang dạng thẻ (stacked card list):**
   - *Lý do:* Các bảng Giao dịch, Dự án và Hóa đơn trong `js/dashboard.js` có 6–7 cột dữ liệu kèm nhiều nút thao tác CRUD (`Sửa`, `Xóa`, `+ Ghi nhận`, `Xem / In`, `Đã thu`). Việc viết lại toàn bộ cấu trúc HTML sang layout thẻ riêng cho mobile sẽ đòi hỏi tái cấu trúc lớn template JS vượt quá phạm vi sửa lỗi an toàn tối thiểu. Đã khắc phục mức P1 bằng chống gãy dòng cột ngày/số tiền, thu gọn padding và bổ sung chỉ dẫn vuốt ngang (`.table-scroll-hint`) rõ ràng trên Mobile & Tablet.
2. **Hiển thị chuỗi dài bên trong native `<select>` trên Desktop (`#homeTxWallet`):**
   - *Lý do:* Trên Chromium, phần tử `<select>` gốc của hệ điều hành có thể xử lý text-overflow khác nhau tùy nền tảng dù đã đặt `height: 46px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`. Hai ô `<select>` hiện đã bằng chiều cao và căn thẳng hàng hoàn toàn.
3. **Đồng bộ tab/bộ lọc Dashboard lên URL query params (`web-design-guidelines` — Navigation & State):**
   - *Lý do:* Giữ nguyên cơ chế điều hướng state hiện tại của `js/dashboard.js` để tránh làm thay đổi hành vi lịch sử trình duyệt (`history.pushState`) ngoài phạm vi sửa lỗi UI.

---

## 8. Đề xuất cải thiện tiếp theo

1. **Chuyển đổi bảng Giao dịch & Hóa đơn sang Responsive Card View ở `<= 640px`:** Dùng thuộc tính `data-label` trên từng `<td>` để hiển thị dạng cặp nhãn–giá trị dọc trên điện thoại, loại bỏ hoàn toàn nhu cầu vuốt ngang.
2. **Rút gọn nhãn `<option>` của Ví trong Modal:** Hiển thị `Vietcombank · 14,5tr` thay vì `Vietcombank (14.500.000đ)` trong `<select>` để chuỗi luôn nằm gọn trong 1 dòng ở mọi kích thước cột.
3. **Bổ sung focus trap đầy đủ cho Modal (`#txModal`, `#homeTxModal`, `#crudModal`, `#invoiceModal`):** Giữ phím `Tab` xoay vòng bên trong modal khi đang mở và tự trả focus về nút kích hoạt khi đóng.
4. **Chuẩn hóa trạng thái bộ lọc lên URL (`?tab=transactions&filter=expense`):** Giúp người dùng chia sẻ hoặc tải lại trang mà không mất trạng thái tab/bộ lọc đang xem.
5. **Tối ưu dung lượng hình ảnh:** Nén các ảnh PNG lớn trong `assets/images/` (`feature-01–04.png` ~500–700KB, `wave image3.png` ~771KB) sang WebP kèm fallback để tăng tốc độ tải trang (LCP) đáng kể.
