# archiGram

**archiGram** — Nền tảng web phân tích đồ án kiến trúc, lấy dữ liệu hiện trạng khu đất, mô phỏng vi khí hậu và xuất **81 Diagram 2D/3D** chuyên sâu.

- **Trang web trực tuyến:** https://archigram.pages.dev/

## Tính năng chính
- **Nạp khu đất & Vẽ ranh đồ án:** Tìm địa điểm tại 63 tỉnh thành Việt Nam & quốc tế (`OSM`, `Overture Maps`, `Google Open Buildings`, `GEDTM30`), vẽ ranh Tròn / Vuông / Đa Giác, nhập file khảo sát `DXF/GeoJSON`, thử khối tích `BCR / FAR`.
- **81 Diagram Phân Tích (61 Diagram + 20 Bộ):** Cơ bản CAD, Đặc – Rỗng (Figure-Ground), Chiều cao, Số tầng, Công năng, Giao thông, Space Syntax, SWOT khu đất, Đánh giá từng cạnh, Trục nhìn cảnh quan, Phân vùng Công cộng – Riêng tư, PCCC, Vườn mưa, Đảo nhiệt UHI, Tiềm năng điện mặt trời mái...
- **106 Phong Cách & 39 Texture Kiến Trúc:** Gồm 10 bộ Style Đồ Án Tốt Nghiệp (`PTS · ...`) với hiệu ứng gradient & bóng đổ và 39 Pattern kiến trúc (`NBN ARCHI PATTERN`) tùy chỉnh Scale `20%–400%`.
- **Vi khí hậu & Thủy văn:** Hoa gió TMYx, Biểu đồ Psychrometric HD, Đường đi mặt trời (Sun-Path 2D), Bóng đổ, UTCI, SVF, Isovist 360°, Ngập RP100 & Triều cường động.
- **Bóc tách lớp 3D & Xuất đa định dạng:** Xuất PNG 2K/4K/8K (kèm Đế Đất 3D), SVG Vector, DXF CAD, STL in 3D, OBJ, GLB, DAE SketchUp, 3DM Rhino, PPTX & Báo cáo đồ án.

## Chạy cục bộ
```bash
npm install
npm run dev
```
