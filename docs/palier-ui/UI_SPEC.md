# Palier – Đặc tả giao diện (cho Claude Code)

> Tài liệu này mô tả đầy đủ giao diện phần mềm luyện đề **TCF Canada** tên **Palier**, để Claude Code dựng lại thành ứng dụng web chạy được, dùng dữ liệu đề trong thư mục `D:\Francais`.
> Bản thiết kế trực quan (canvas, bấm Play để tương tác): https://claude.ai/artifact/SfZzwFMLSYSUALXfcafmZx
> Các file đi kèm trong thư mục này: `tokens.json` (màu, font, kích thước), `locales.json` (toàn bộ chữ giao diện VI/EN/FR), `logo.svg`, `logo-favicon.svg`.

---

## 0. Cách dùng tài liệu này với Claude Code

Gợi ý câu lệnh đầu tiên:

```
Đọc docs/palier-ui/UI_SPEC.md, tokens.json, locales.json. Dựng ứng dụng theo mục 1 (stack),
làm lần lượt theo "Thứ tự triển khai" ở mục 12. Sau mỗi bước chạy được thì dừng lại cho tôi xem.
```

Nguyên tắc chung:
- Giao diện **mặc định tiếng Việt**, có thể đổi sang **English / Français**. Mọi chữ giao diện lấy từ `locales.json`, **trừ nội dung đề** (đoạn văn, câu hỏi, đáp án, giải thích, đề Viết/Nói) luôn giữ nguyên tiếng Pháp.
- Không bịa số liệu: phần nào chưa có dữ liệu thật (điểm lịch sử, chuỗi ngày, giá gói…) thì để trạng thái rỗng hoặc placeholder `[…]`.

---

## 1. Stack đề xuất

| Hạng mục | Đề xuất |
|---|---|
| Framework | React 18 + TypeScript + Vite |
| Router | react-router v6 (dùng lịch sử trình duyệt – nút Back = `navigate(-1)`) |
| i18n | i18next + react-i18next, nạp từ `locales.json` |
| State | Zustand (hoặc Context) + persist vào `localStorage` |
| Style | CSS Modules hoặc Tailwind, **giá trị lấy từ `tokens.json`** |
| Icon | lucide-react (nét 2px, bo tròn) – các icon dùng: home, book-open, headphones, pencil, mic, clock, bell, globe, chevron-down, calendar, flame, trophy, sparkles, refresh-cw, user, target, bar-chart, crown, settings, help-circle, log-out |
| Audio | thẻ `<audio>` HTML5 |
| Ghi âm (EO) | MediaRecorder API |
| Dữ liệu | Script Python tạo JSON tĩnh trong `public/data/` (mục 3) |

Cấu trúc thư mục gợi ý:

```
web/
  public/data/            # JSON sinh từ D:\Francais
  public/media/co/serie-XX/{audio,images}/   # copy hoặc symlink
  src/
    app/ (router, providers)
    components/ (Nav, LangMenu, NotifMenu, UserMenu, ExamWidget, QuestionGrid, OptionList, ScoreRing, NclcScale, ...)
    pages/ (Dashboard, History, SkillList, ExamCE, ExamCO, ExamEE, ExamEO, Result, Account)
    lib/ (scoring.ts, nclc.ts, storage.ts, i18n.ts)
    styles/tokens.css
```

---

## 2. Thương hiệu

- Tên: **Palier** (tiếng Pháp: "bậc thang / nấc tiến bộ"). Không dịch tên.
- Khẩu hiệu: "Luyện thi TCF Canada". Không đưa chữ "TCF" vào tên/ logo.
- Logo: `logo.svg` – hình tròn xanh than `#14213D`, chữ P ghép từ các thanh **tách khe đều 2 đơn vị**: thân trắng, thanh trên trắng, thanh giữa `#7F96E6`, thanh dưới `#FF7A45`. Cỡ ≤ 20px dùng `logo-favicon.svg` (bản giản lược 2 khối).
- Wordmark: "Palier", font **Literata 700**, 21px trên thanh menu.

---

## 3. Dữ liệu – nguồn và định dạng

### 3.1 Thư mục nguồn (`D:\Francais`)

| Kỹ năng | Đường dẫn | Nội dung |
|---|---|---|
| CE – Compréhension écrite | `CE/serie-01 … serie-34/` | `data.txt`, `documents.md`, `explanations.txt`, `images/qNN.webp`, `serie-NN.md` |
| CO – Compréhension orale | `CO/serie-01 … serie-32/` | `answers.md`, `audio/qNN.mp3`, `images/q01.webp`, `images/q02.webp` (một số série) |
| EE – Expression écrite | `EE/session-2026-0M-<mois>.md` | 7 session (01–07/2026), mỗi session 6 *Combinaison* × 3 *Tâche* |
| EO – Expression orale | `EO/session-2026-0M-<mois>.md` | như EE |

Định dạng chi tiết:

- **CE `data.txt`** – mỗi dòng 1 câu: `n|question|đáp_án||optA ~ optB ~ optC ~ optD`
- **CE `documents.md`** – đoạn văn từng câu, ngăn cách bằng `<!-- qNN -->`; có thể chứa `<p align="center">`, `<strong>`, `<br>`, `**…**`. Giữ xuống dòng; khối `align="center"` hiển thị căn giữa.
- **CE `explanations.txt`** – `n|giải thích` (không phải câu nào cũng có → hiển thị "Câu này chưa có giải thích").
- **CO `answers.md`** – bảng đáp án nhanh `| n | **X** |`; từ câu 9 có mục `### Câu n — Đáp án: X` kèm 4 dòng `- A. …`. **Câu 1–8 không có chữ lựa chọn** → hiển thị "Réponse A/B/C/D"; câu có ảnh dùng `images/qNN.webp`.
- **EE/EO md** – `## Combinaison k` → `### Tâche t (min - max Mots | N Secondes)` → đề bài; EE Tâche 3 có tiêu đề + `**Document 1 :**`, `**Document 1 :**` (lỗi nguồn: đoạn thứ hai phải là *Document 2*).

### 3.2 Script chuyển đổi (`tools/build_web_data.py`)

Sinh ra:

```jsonc
// public/data/ce/serie-01.json
{ "skill": "CE", "serie": 1, "questions": [
  { "n": 1, "question": "Que demande Agnès à Anna ?", "answer": "B",
    "options": ["D'aller au supermarché", "De garder son fils", "De préparer un dessert", "De rester dormir"],
    "document": [["Nouveau message", true], ["Bonjour Anna", false], ...],   // [text, centered]
    "explanation": "" } ] }

// public/data/co/serie-01.json
{ "skill": "CO", "serie": 1, "questions": [
  { "n": 1, "answer": "B", "options": ["Réponse A","Réponse B","Réponse C","Réponse D"],
    "audio": "media/co/serie-01/audio/q01.mp3", "image": "media/co/serie-01/images/q01.webp",
    "transcript": null } ] }      // transcript lấy từ CO/serie-NN/serie-NN-transcript.md nếu có (tools/transcribe_co.py)

// public/data/ee/2026-01.json  (EO tương tự, thay min/max bằng seconds)
{ "session": "2026-01", "month": 1, "combinaisons": [
  { "k": 1, "tasks": [ { "t": 1, "min": 60, "max": 120, "suggested": "8-10", "prompt": "…", "title": null, "documents": [] }, ... ] } ] }

// public/data/index.json – danh sách série/session có sẵn cho trang kỹ năng
```

Đã có mẫu trích xuất série 01 tại `D:\Francais\data\serie01_extract.json` (định dạng gọn: `n,q,a,o,d,e`) – có thể dùng làm test.

### 3.3 Lỗi dữ liệu đã biết (cần xử lý trong script)
1. EE: đoạn văn thứ hai của Tâche 3 bị ghi "Document 1" → đổi thành "Document 2".
2. EE session janvier, Combinaison 1, Tâche 3: đề bài ("Décrivez les films projetés…") không khớp với 2 document (stages d'été) → đánh dấu `needsReview: true`, hiển thị bình thường.
3. CO: chưa có file transcript → `transcript: null`, giao diện hiện placeholder.

---

## 4. Quy tắc nghiệp vụ

### 4.1 Thời gian (đếm ngược thật, không có chế độ luyện tập)
| Phần | Thời gian | Ghi chú |
|---|---|---|
| CE | 60:00 | 39 câu |
| CO | 35:00 | 39 câu, **mỗi audio phát 1 lần, không tua** |
| EE | 60:00 | 3 tâche, khuyến nghị 8–10 / 15–20 / 25–30 phút |
| EO | 12:00 | Tâche 1: 2:00 · Tâche 2: 3:30 · Tâche 3: 4:30 (theo dữ liệu) |

Hết giờ → tự động nộp bài. Đồng hồ chuyển đỏ khi còn < 5 phút.

### 4.2 Điểm CE/CO (thang 699)
Trọng số theo vị trí câu:

| Câu | Cấp | Điểm/câu |
|---|---|---|
| 1–4 | A1 | 3 |
| 5–10 | A2 | 9 |
| 11–19 | B1 | 15 |
| 20–29 | B2 | 21 |
| 30–35 | C1 | 26 |
| 36–39 | C2 | 33 |

Tổng = 699. Câu bỏ trống = 0.

### 4.3 Quy đổi NCLC (ngưỡng điểm tối thiểu)
| NCLC | CE | CO |
|---|---|---|
| 10+ | 549 | 549 |
| 9 | 524 | 523 |
| 8 | 499 | 503 |
| 7 | 453 | 458 |
| 6 | 406 | 398 |
| 5 | 375 | 369 |
| 4 | 342 | 331 |
| < 4 | dưới 342 | dưới 331 |

### 4.4 EE – đếm từ
`words = text.trim().split(/\s+/).filter(Boolean).length`. Trạng thái: thiếu (cam) / trong khoảng (xanh) / vượt (đỏ). Thanh hiển thị vùng hợp lệ min–max.

### 4.5 EE/EO – chấm AI
Sau khi nộp: trạng thái "Đang chấm…  – / 20" cho từng tâche; khi có kết quả gửi thông báo (mục 6.4). Tiêu chí: hoàn thành yêu cầu, mạch lạc, từ vựng, ngữ pháp (EO thêm độ trôi chảy; ghi âm → Whisper → chấm).

### 4.6 Lưu trữ cục bộ (localStorage)
| Key | Nội dung |
|---|---|
| `palier.lang` | `vi` \| `en` \| `fr` (dùng chung toàn app) |
| `palier.exam` | `{ date: "YYYY-MM-DD" \| "", target: string, setAt: "YYYY-MM-DD", type, skills:{CE,CO,EE,EO}, mins }` |
| `palier.examWidget` | `open` \| `closed` |
| `palier.accountTab` | tab đang mở ở trang Tài khoản |
| `palier.settings` | `{ grade, daily, count, newt, weekly, autoNext, timer, size }` |
| `palier.attempts` | mảng lịch sử làm đề `{ id, skill, serie|session+combo, answers, score, nclc, usedSec, date }` |
| `palier.drafts.<skill>.<id>` | bài làm dở (tự lưu) |

Bản phát hành thật: chuyển sang lưu theo tài khoản (backend).

---

## 5. Hệ thống thiết kế

Xem `tokens.json`. Tóm tắt:
- Nền trang `#F6F7FA`, thẻ trắng viền `#E3E6ED`, bo 16px. Chữ chính `#14213D`, phụ `#3B4458`, mờ `#5B6478` (đều đạt tương phản ≥ 4.5:1).
- Màu nhấn chính `#2346D3`; cam `#FF7A45` cho đếm ngược / CTA nâng cấp.
- Mỗi kỹ năng một màu: **CE xanh dương, CO xanh ngọc, EE cam, EO tím** (`tokens.color.skill`).
- Font: **Inter** cho giao diện; **Literata** cho đoạn văn tiếng Pháp, câu hỏi, đề bài và wordmark.
- Vùng bấm tối thiểu 44px; mọi nút là `<button>`/`<a>` thật; icon-only có `aria-label`.

### 5.1 Bố cục & responsive
- Nội dung: `max-width: 1360px`, căn giữa, padding ngang 32px. **Không kéo giãn theo % màn hình**.
- Thanh menu **không bao giờ xuống dòng** (`flex-wrap: nowrap`). Khi hẹp (< 1200px) ẩn chữ của 4 tab kỹ năng, chỉ còn icon (giữ `aria-label`/tooltip). < 768px: chuyển menu kỹ năng thành thanh tab dưới đáy màn hình.
- Bố cục 2 cột (nội dung + cột phụ) dùng `flex-wrap` để xếp chồng trên màn nhỏ.

### 5.2 Hiệu ứng (hover/focus) – tôn trọng `prefers-reduced-motion`
- Thẻ bấm được (thẻ kỹ năng, thẻ đề, ô bộ đề): `translateY(-3px)` + bóng `card` + viền `#C9CFDB`.
- Dòng danh sách (lịch sử, đề gần đây, review): nền `#F8F9FC`.
- Nút đặc: `filter: brightness(1.1)` (nút tối: 1.35) + bóng; nút trắng: nền `#F6F7FA`.
- Đáp án chưa chọn: viền `#9AA6C4`, nền `#FAFBFD`.
- Ô số trong bảng câu hỏi: nhấc `-2px`.
- Nhấn (`:active`): `scale(.98)`. Focus bàn phím: outline 2px `#2346D3`, offset 2px.
- **Logo**: hover → nền `#2346D3` **trượt từ trái sang phải** (background-size 0→100%, 380ms), vòng tròn logo chuyển trắng, thân P + thanh trên chuyển `#14213D`, chữ "Palier" chuyển trắng.
- **Tab menu chưa chọn**: hover → chữ chuyển `#2346D3`, nền `#EEF1FB` (transition 200ms).

---

## 6. Thành phần dùng chung

### 6.1 Thanh menu `<Nav active=…>` (cao ~66px, nền trắng, viền dưới)
Thứ tự trái → phải:
1. Logo + "Palier" (link Tổng quan) · vạch ngăn
2. **Tổng quan** (icon home) · vạch ngăn
3. Khung xám `#F1F3F8` bo 12px chứa 4 tab kỹ năng: **Đọc** (book, CE), **Nghe** (headphones, CO), **Viết** (pencil, EE), **Nói** (mic, EO) – icon mang màu kỹ năng. Tab đang mở: nền trắng, bóng nhẹ, chữ màu đậm của kỹ năng. · vạch ngăn
4. **Lịch sử** (clock)
5. (đẩy sang phải) Chip chuỗi ngày `🔥 5` (nền `#FFF3E8`, chữ `#C2410C`)
6. **Ngôn ngữ**: nút `🌐 VI ▾` → dropdown 3 dòng `VI Tiếng Việt / EN English / FR Français`, dòng đang chọn nền `#EEF1FB`.
7. **Chuông** (6.4) · 8. **Ảnh đại diện** (6.5)

Tab đang mở dùng `aria-current="page"`. Các dropdown loại trừ nhau (mở cái này đóng cái kia), đóng khi bấm ra ngoài hoặc Esc.
**Không có** đếm ngược trên menu, **không có** nút "Làm đề nhanh".

### 6.2 Bong bóng đếm ngược ngày thi `<ExamWidget>` (fixed)
- Vị trí: `position: fixed; bottom: 32px; right: max(24px, calc((100vw - 1360px)/2 - 88px))` → bám mép phải khung nội dung trên màn to, về góc màn hình trên màn nhỏ.
- **Thu gọn**: vòng tròn trắng 64px, bóng `fab`; bên trong vòng tiến độ 56px (nét 5px) + số ngày (800, 18px) + chữ "ngày" (9px).
  - Tiến độ = phần thời gian đã trôi từ `setAt` đến ngày thi (tối thiểu 3%).
  - Màu: cam `#FF7A45` / nền vòng `#FFE7D9`; **≤ 14 ngày → đỏ** `#DC2626` / `#FDE2E2`.
  - Chưa đặt ngày / đã qua ngày: icon lịch xanh + huy hiệu "+".
- **Mở rộng** (thẻ 300px): tiêu đề "KỲ THI CỦA TÔI" + nút "–" thu gọn; vòng 76px + ngày thi (định dạng theo ngôn ngữ) + "Mục tiêu <target>" + "🔥 5 ngày liên tiếp"; link "Sửa ngày thi".
- **Chế độ sửa** (trong cùng thẻ): input date (min = hôm nay), input **mục tiêu tự điền** (≤ 24 ký tự, placeholder "VD: NCLC 7, B2, C1…") + gợi ý bấm nhanh `NCLC 7 · NCLC 9 · B1 · B2 · C1`, dòng xem trước, nút **Chưa có lịch** / **Lưu**.
- Trạng thái mở/thu gọn được nhớ. **Ẩn trên màn làm đề**.

### 6.3 Dropdown ngôn ngữ – xem 6.1. Đổi ngôn ngữ áp dụng ngay cho toàn app và lưu `palier.lang`.

### 6.4 Thông báo `<NotifMenu>`
- Chuông có **huy hiệu đỏ đếm số chưa đọc** (ẩn khi = 0).
- Bảng 400px: tiêu đề "Thông báo" + "Đánh dấu đã đọc"; tab **Tất cả / Chưa đọc (n)**; danh sách (cuộn, tối đa 420px); chân: "Xem tất cả" · "Cài đặt › Thông báo".
- Mỗi mục: ô icon 38px màu theo loại + tiêu đề (đậm nếu chưa đọc) + thời gian; chưa đọc có nền `#F7F9FF` + chấm xanh. Bấm → đánh dấu đã đọc + điều hướng.
- Loại thông báo: `grade` (bài Viết/Nói đã chấm → trang kết quả), `milestone` (đạt NCLC mới), `reminder` (chưa luyện hôm nay / giữ chuỗi), `countdown` (30/14/7 ngày), `content` (đề mới), `review` (câu sai lặp lại → review).
- Rỗng: "Bạn đã xem hết thông báo 🎉".

### 6.5 Menu tài khoản `<UserMenu>`
- Bảng 300px: đầu (nền `#F8F9FC`) gồm avatar 48px, tên, email; ô "Gói hiện tại: Miễn phí" + nút cam **Nâng cấp**.
- Mục (icon + nhãn + meta phải): Thông tin cá nhân · Mục tiêu & ngày thi (meta = mục tiêu) · Tiến độ học tập · Gói dịch vụ & thanh toán (meta = tên gói) · Cài đặt · Trợ giúp & góp ý · **Đăng xuất** (đỏ, tách bằng vạch).
- Mỗi mục mở `/account/<tab>`. Đăng xuất → hộp xác nhận "Đăng xuất khỏi Palier?" (Huỷ / Đăng xuất đỏ).

### 6.6 Nút Back trên màn làm đề / kết quả
Quay về **màn đã mở ngay trước đó** (`navigate(-1)`); nếu không có lịch sử → về trang kỹ năng của đề. Đang làm bài mà bấm Back → hỏi xác nhận rời bài (bài dở được lưu).

---

## 7. Các màn hình

> Route gợi ý: `/` · `/history` · `/ce` `/co` `/ee` `/eo` · `/ce/:serie` · `/co/:serie` · `/ee/:session/:combo` · `/eo/:session/:combo` · `/result/:attemptId` · `/account/:tab`

### 7.1 Tổng quan `/` (dashboard)
- Tiêu đề "Tổng quan" + mô tả.
- 4 thẻ kỹ năng (lưới auto-fit ≥ 260px): nhãn mã (CE/CO/EE/EO màu kỹ năng) + tên; "Điểm gần nhất" **503 / 699** + chip NCLC (CE/CO) hoặc "Bài đã nộp" + chip "Chờ AI chấm" (EE/EO); thanh tiến độ "3 / 34 đề" / "1 / 42 bộ đề". Bấm → trang kỹ năng.
- Biểu đồ đường **Xu hướng điểm CE & CO** theo lần làm, đường kẻ ngang ngưỡng mục tiêu.
- **Tỉ lệ đúng theo cấp độ** A1→C2 (thanh ngang; ≥80% xanh, ≥60% xanh nhạt, <60% cam).
- **Đề làm gần đây** (4 dòng): nhãn kỹ năng 36×26 · tên đề + ngày · thời gian làm · điểm · NCLC; "Xem tất cả" → Lịch sử.

### 7.2 Trang kỹ năng `/ce`, `/co`
- Nhãn mã + tiêu đề kỹ năng.
- 4 ô thống kê: Đã làm x/34 · Điểm cao nhất · Điểm trung bình · Trình độ hiện tại.
- Lưới thẻ đề (≥ 200px): "Đề 01" + chấm trạng thái; "39 câu · 60 phút"; "Điểm cao nhất: 503 · 1 lần làm" (xanh) hoặc "Chưa làm"; nút **Làm đề** (đặc) / **Làm lại** (viền) + **Kết quả** nếu đã làm.

### 7.3 Trang kỹ năng `/ee`, `/eo`
- 4 ô thống kê: Đã làm x/42 · Chờ AI chấm · Số phần mỗi bộ đề: 3 · Thời gian 60/12 phút.
- Mỗi session một hàng: "Tháng 1 2026" + "6 bộ đề · 3 phần" + 6 ô Combinaison (trạng thái "Làm đề" / "Chờ AI chấm").

### 7.4 Làm đề CE `/ce/:serie`
Thanh trên riêng (không dùng Nav): nút Back · "ĐỌC HIỂU / Đề 01" · đồng hồ "Thời gian còn lại 47:12" · nút **Nộp bài** · chọn ngôn ngữ. Dưới thanh: thanh tiến độ thời gian 4px màu kỹ năng.
Bố cục 2 cột:
- **Trái** (rộng):
  - Dòng "**Câu 1 / 39**" (đậm 15px, *không* có chữ "Tài liệu") + chip "A1 · 3 điểm" bên phải.
  - Thẻ đoạn văn (Literata 17px, line-height 1.75, giữ căn giữa theo dữ liệu).
  - **Bên dưới đoạn văn**: thẻ câu hỏi (Literata 20px đậm) + 4 đáp án dạng lưới 2 cột (ô chữ A–D + nội dung, cao ≥ 56px; đã chọn = viền & nền màu kỹ năng, `role="radio"`).
- **Phải** (≈320px), từ trên xuống:
  - **Bảng câu hỏi ở góc trên**: "Bảng câu hỏi · x/39 đã trả lời", lưới 8 cột ô số 34px (đang làm = nền `#14213D`; đã trả lời = nền tint; đánh dấu = viền cam 2px), chú thích.
  - Nút ← Câu trước / Câu sau → ; nút Đánh dấu / Bỏ đánh dấu.
  - Thẻ nộp bài: "n câu chưa trả lời" (cam) / "Đã trả lời hết các câu" (xanh) + nút **Nộp bài** lớn.
- Không hiển thị đúng/sai trong lúc làm.

### 7.5 Làm đề CO `/co/:serie`
Như CE, khác: khối trái gồm "Câu n / 39" + chip cấp độ → **trình phát audio** (nền `#0F2B2B`, nút play 68px, sóng âm, "audio/q01.mp3", "Chỉ phát 1 lần · không tua (như thi thật)") → thẻ câu: ảnh (câu 1–2 có ảnh) + "Câu hỏi được đọc trong audio. Chọn đáp án đúng:" + 4 đáp án lưới 2 cột. **Không hiển thị transcript khi đang làm.**

### 7.6 Kết quả & review `/result/:attemptId` (CE/CO)
Hiện ngay sau khi nộp (cùng route hoặc chuyển trang). Thanh trên: Back · tên đề · ngôn ngữ (không có đồng hồ/nộp bài).
- **Khối điểm – nền sáng** (thẻ trắng):
  - Dòng trên: "KẾT QUẢ · ĐỀ 01" (màu kỹ năng) | chip "⏱ Thời gian làm 52:18".
  - **Vòng tròn điểm** 168px (nét 14px, nền vòng = tint kỹ năng, cung = màu kỹ năng, tỉ lệ score/699), giữa: **503** (46px, 700) + "/ 699".
  - Bên cạnh: "Trình độ" **NCLC 8** (30px, màu kỹ năng); "câu đúng" **31 / 39 · 79%**.
  - **Thang NCLC 4 → 10+**: 7 ô ngang; mức hiện tại cao 12px màu kỹ năng + nhãn đậm; mức đã vượt tô nhạt; còn lại xám. Dòng "Còn 21 điểm nữa để lên NCLC 9".
  - Nút **Làm lại** (đặc màu kỹ năng) + **Về trang tổng quan** (viền).
- **Theo cấp độ**: 6 dòng A1…C2 – nhãn (không xuống dòng) "Câu 20–29 · 21 điểm", dãy ô đúng (màu kỹ năng)/sai (`#F4C7C3`), "147 / 210".
- **Xem lại đáp án**: bộ lọc **Câu sai (8) / Tất cả (39)**; bảng: Câu · Trình độ · Điểm (+21 hoặc 0 / 21 đỏ) · Bạn chọn · Đáp án · "Xem". Mở dòng:
  - CE: đoạn văn (cuộn tối đa 320px) | câu hỏi + 4 đáp án (đáp án đúng viền xanh "✓ Đáp án", đáp án sai của bạn viền đỏ "✗ Bạn chọn") + khung **Giải thích**.
  - CO: nút "Nghe lại · audio/qNN.mp3" + ảnh (nếu có) + 4 đáp án | khung **Transcript** (chỉ có ở màn kết quả).

### 7.7 Viết EE `/ee/:session/:combo`
Thanh trên như CE (đồng hồ 60:00, Nộp bài).
- 3 tab **Phần 1/2/3**: "60–120 từ · 8–10 phút" + trạng thái (Chưa viết / "46 từ" cam / "75 từ · đạt" xanh).
- Trái: "ĐỀ BÀI" + đề (Literata 19px) + các Document (viền, nhãn cam).
- Phải: "BÀI VIẾT CỦA BẠN" + "Đã lưu nháp tự động"; textarea Literata 17px (≥ 460px); "**75** từ" + "Còn thiếu 45 từ" / "Trong khoảng yêu cầu" / "Vượt 12 từ"; thanh đếm từ có vùng min–max xanh nhạt.
- Sau khi nộp: khối sáng "KẾT QUẢ · …" + "Đã nộp bài" + mô tả tiêu chí AI + nút Làm lại / Về trang tổng quan; 3 thẻ tâche: "Đang chấm… – / 20", số từ & trạng thái, nội dung bài.

### 7.8 Nói EO `/eo/:session/:combo`
Thanh trên như EE (12:00).
- 3 tab: "Phần 1 · Phỏng vấn có hướng dẫn · 2:00", "Phần 2 · Hội thoại đóng vai · 3:30", "Phần 3 · Trình bày quan điểm · 4:30" + số bản ghi.
- Trái: "ĐỀ BÀI" + đề (Literata 21px) + khung "Gợi ý" (theo ngôn ngữ giao diện).
- Phải (nền `#1E1636`): trạng thái "Sẵn sàng/Đang ghi âm", vòng đếm ngược 190px (cung `#B79CFF`), nút **Bắt đầu ghi âm** / **Dừng & lưu**, danh sách "Bản ghi của phần này" (nút nghe + "Lần 1 · 1:52").
- Sau khi nộp: như EE, mỗi tâche liệt kê số bản ghi.

### 7.9 Lịch sử `/history`
- Tiêu đề + mô tả "Bấm vào một dòng để mở kết quả".
- Bộ lọc chip: Tất cả · CE · CO · EE · EO.
- Bảng (cuộn ngang khi hẹp): Ngày · Kỹ năng (nhãn + tên) · Đề · Điểm ("503 / 699" hoặc "Chờ AI chấm" cam) · Trình độ · Thời gian · "Mở →". Cả dòng là link tới kết quả của lần làm đó.

### 7.10 Tài khoản `/account/:tab`
Tiêu đề "Tài khoản" + mô tả. Cột trái: danh sách tab (icon + nhãn, tab chọn nền `#EEF1FB`). Cột phải: nội dung.
1. **Thông tin cá nhân** – ảnh đại diện (Đổi ảnh / Xoá); họ tên, email (chỉ đọc, "✓ Đã xác minh"), điện thoại, nơi sống, tiếng mẹ đẻ; Lưu → "Đã lưu ✓". **Bảo mật**: mật khẩu (nút mở 3 ô), Google "Đã liên kết". **Vùng nguy hiểm** (viền đỏ nhạt): Xoá tài khoản.
2. **Mục tiêu & ngày thi** – chọn kỳ thi (TCF Canada / Québec / Tout public); ngày thi; mục tiêu chung (tự điền); mục tiêu theo CE/CO/EE/EO; thời gian luyện/ngày (30/60/90/120 phút); chip "Còn 42 ngày · NCLC 7"; Lưu (đồng bộ với ExamWidget). Thẻ **Gợi ý lịch luyện**: "Với {d} ngày và {m} phút/ngày, bạn nên làm khoảng {s} đề Đọc/Nghe và {w} bài Viết/Nói mỗi tuần" (`s = max(2, round(m/30)+1)`, `w = max(1, round(m/45))`).
3. **Tiến độ học tập** – 4 ô (Đề đã làm, Giờ luyện, Chuỗi hiện tại, Chuỗi dài nhất); thanh theo kỹ năng; **lịch hoạt động 12 tuần** (12 cột × 7 ô, 4 mức màu `#EEF0F4 #C9D3F5 #7F96E6 #2346D3`); link Lịch sử.
4. **Gói dịch vụ & thanh toán** – 3 thẻ: Miễn phí (Đang dùng) · **Pro 1 tháng** (nổi bật, nhãn "Phổ biến") · Pro 6 tháng; giá `[GIÁ]`; danh sách tính năng ✓; lịch sử thanh toán (rỗng).
5. **Cài đặt** – ngôn ngữ giao diện; 5 công tắc thông báo (kết quả chấm, nhắc hằng ngày + giờ nhắc, mốc đếm ngược, đề mới, email tuần); khi làm bài: tự sang câu sau, luôn hiện đồng hồ, cỡ chữ đoạn văn Nhỏ/Vừa/Lớn (15/17/20px) có câu mẫu xem trước.
6. **Trợ giúp & góp ý** – FAQ dạng accordion (4 câu); form góp ý: loại (Báo lỗi / Đề sai / Ý tưởng), nội dung, Gửi → "Cảm ơn bạn!…"; dòng liên hệ `[EMAIL HỖ TRỢ]`.

---

## 8. i18n
- File `locales.json` gồm 3 nhóm cho mỗi ngôn ngữ: `common` (trang & màn làm đề), `nav` (menu, thông báo, tài khoản, đếm ngược), `account` (trang Tài khoản).
- Biến nội suy dạng `{n}`, `{l}`, `{d}`, `{m}`, `{s}`, `{w}` → chuyển sang cú pháp i18next `{{n}}` khi nạp.
- Định dạng ngày theo `vi-VN` / `en-GB` / `fr-FR`.
- Tên tháng của session: `m1…m7`; "Đề / Set / Série"; "Bộ đề / Combination / Combinaison"; "Phần / Task / Tâche".

## 9. Khả năng truy cập
- Tương phản chữ ≥ 4.5:1; màu không phải tín hiệu duy nhất (đúng/sai có thêm ✓/✗ và chữ).
- Đáp án: `role="radiogroup"` + `role="radio"` + `aria-checked`; bảng câu hỏi trong `<nav>` có `aria-label`; dropdown có `aria-expanded`, `aria-haspopup`; tab dùng `role="tab"`/`aria-selected`.
- Điều khiển bằng bàn phím: ← → chuyển câu, phím 1–4 / A–D chọn đáp án, F đánh dấu (chỉ khi focus không nằm trong ô nhập).

## 10. Placeholder cần chủ sản phẩm điền
`[GIÁ]` các gói Pro · `[EMAIL HỖ TRỢ]` · `[Nguồn đề]` (FAQ) · tên/ email người dùng mẫu · nội dung thông báo mẫu. Quyền sử dụng dữ liệu đề lấy từ tcfmentor cần được xác minh trước khi thương mại hoá.

## 11. Tiêu chí nghiệm thu
- [ ] Làm trọn 1 đề CE série 01: đồng hồ chạy, nộp bài ra đúng 0–699 điểm, NCLC đúng bảng 4.3, review mở được giải thích.
- [ ] CO: audio phát được, chỉ 1 lần; ảnh câu 1–2 hiện; transcript chỉ xuất hiện ở kết quả.
- [ ] EE đếm từ đúng, lưu nháp khi tải lại trang; EO ghi âm và nghe lại được.
- [ ] Đổi VI/EN/FR: mọi chữ giao diện đổi, nội dung đề giữ tiếng Pháp; menu không xuống dòng ở cả 3 ngôn ngữ (≥ 1280px).
- [ ] ExamWidget: đặt/sửa/xoá ngày thi, đổi màu khi ≤ 14 ngày, nhớ trạng thái; ẩn trên màn làm đề.
- [ ] Thông báo: huy hiệu đếm đúng, đánh dấu đã đọc, lọc Chưa đọc.
- [ ] Back quay về đúng màn trước.
- [ ] Lighthouse Accessibility ≥ 90.

## 12. Thứ tự triển khai
1. Khởi tạo dự án, nạp `tokens.json` thành CSS variables, font, i18n.
2. Script `tools/build_web_data.py` → JSON cho CE/CO/EE/EO + `index.json`.
3. `Nav` + dropdown ngôn ngữ + layout trang.
4. Trang kỹ năng CE/CO → Làm đề CE → Kết quả CE.
5. Làm đề CO + Kết quả CO.
6. EE, EO (+ lưu nháp, ghi âm).
7. Lịch sử + Tổng quan (dùng `palier.attempts`).
8. ExamWidget, Thông báo, Menu tài khoản, trang Tài khoản.
9. Hiệu ứng hover/logo, responsive, kiểm tra truy cập.
