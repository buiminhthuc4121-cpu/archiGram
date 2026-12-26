// FormAtlas Catalog, Exact Web v2 .gatlas/OSM Classifier, Park Tree Synthesizer & Union BCR/FAR Metrics

import polygonClipping from 'polygon-clipping';
import { PMTiles } from 'pmtiles';
import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';

export const SUGGESTED_CITIES = [
  { id: 'hoankiem', vi: 'Hồ Hoàn Kiếm, Hà Nội', lat: 21.0288, lon: 105.8525, sample: 'hoankiem' },
  { id: 'benthanh', vi: 'Chợ Bến Thành, TP.HCM', lat: 10.7724, lon: 106.6980, sample: 'benthanh-osm' },
  { id: 'caurong', vi: 'Cầu Rồng, Đà Nẵng', lat: 16.0611, lon: 108.2270, sample: 'caurong-osm' },
  { id: 'halong', vi: 'Vịnh Hạ Long, Quảng Ninh', lat: 20.9517, lon: 107.0748 },
  { id: 'haiphong', vi: 'Nhà Hát Lớn, Hải Phòng', lat: 20.8561, lon: 106.6822 },
  { id: 'hue', vi: 'Kinh Thành Huế, Thừa Thiên Huế', lat: 16.4698, lon: 107.5786 },
  { id: 'hoian', vi: 'Phố Cổ Hội An, Quảng Nam', lat: 15.8770, lon: 108.3280 },
  { id: 'nhatrang', vi: 'Tháp Trầm Hương, Nha Trang', lat: 12.2388, lon: 109.1967 },
  { id: 'dalat', vi: 'Hồ Xuân Hương, Đà Lạt', lat: 11.9404, lon: 108.4453 },
  { id: 'vungtau', vi: 'Bãi Sau, Vũng Tàu', lat: 10.3364, lon: 107.0928 },
  { id: 'cantho', vi: 'Bến Ninh Kiều, Cần Thơ', lat: 10.0342, lon: 105.7875 },
  { id: 'phuquoc', vi: 'Dương Đông, Phú Quốc', lat: 10.2140, lon: 103.9630 },
  { id: 'saigon-thuthiem', vi: 'Thủ Thiêm, TP. Thủ Đức', lat: 10.7745, lon: 106.7215 },
  { id: 'hanoi-tayho', vi: 'Phủ Tây Hồ, Hà Nội', lat: 21.0598, lon: 105.8235 },
  { id: 'hanoi-phoco', vi: 'Phố Cổ 36 Phố Phường, Hà Nội', lat: 21.0348, lon: 105.8516 },
  { id: 'hanoi-badinh', vi: 'Quảng Trường Ba Đình, Hà Nội', lat: 21.0369, lon: 105.8347 },
  { id: 'bacninh', vi: 'Trung Tâm Bắc Ninh', lat: 21.1861, lon: 106.0763 },
  { id: 'ninhbinh', vi: 'Tràng An, Ninh Bình', lat: 20.2506, lon: 105.9745 },
  { id: 'sapa', vi: 'Thị Xã Sa Pa, Lào Cai', lat: 22.3364, lon: 103.8438 },
  { id: 'vinh', vi: 'Quảng Trường Hồ Chí Minh, Vinh', lat: 18.6733, lon: 105.6922 },
  { id: 'quynhon', vi: 'Quảng Trường Quy Nhơn, Bình Định', lat: 13.7765, lon: 109.2237 },
  { id: 'buonmathuot', vi: 'Ngã Sáu Buôn Ma Thuột, Đắk Lắk', lat: 12.6797, lon: 108.0447 },
  { id: 'phanrang', vi: 'Phan Rang - Tháp Chàm, Ninh Thuận', lat: 11.5643, lon: 108.9886 },
  { id: 'phanthiet', vi: 'Trung Tâm Phan Thiết, Bình Thuận', lat: 10.9289, lon: 108.1021 },
  { id: 'bienhoa', vi: 'Biên Hòa, Đồng Nai', lat: 10.9574, lon: 106.8427 },
  { id: 'thudaumot', vi: 'Thủ Dầu Một, Bình Dương', lat: 10.9804, lon: 106.6519 },
  { id: 'mytho', vi: 'Mỹ Tho, Tiền Giang', lat: 10.3600, lon: 106.3600 },
  { id: 'rachgia', vi: 'Khu Đô Thị Lấn Biển Rạch Giá', lat: 10.0125, lon: 105.0809 },
  { id: 'camau', vi: 'Trung Tâm Cà Mau', lat: 9.1768, lon: 105.1524 },
  { id: 'thainguyen', vi: 'Trung Tâm Thái Nguyên', lat: 21.5942, lon: 105.8482 },
  { id: 'namdinh', vi: 'Trung Tâm Nam Định', lat: 20.4388, lon: 106.1621 },
  { id: 'thanhhoa', vi: 'Trung Tâm Thanh Hóa', lat: 19.8067, lon: 105.7852 },
  { id: 'donghoi', vi: 'Đồng Hới, Quảng Bình', lat: 17.4689, lon: 106.6223 },
  { id: 'dongha', vi: 'Đông Hà, Quảng Trị', lat: 16.8163, lon: 107.1003 },
  { id: 'tamky', vi: 'Tam Kỳ, Quảng Nam', lat: 15.5736, lon: 108.4740 },
  { id: 'quangngai', vi: 'Trung Tâm Quảng Ngãi', lat: 15.1205, lon: 108.7923 },
  { id: 'tuyhoa', vi: 'Tuy Hòa, Phú Yên', lat: 13.0955, lon: 109.2974 },
  { id: 'pleiku', vi: 'Pleiku, Gia Lai', lat: 13.9833, lon: 108.0000 },
  { id: 'kontum', vi: 'Kon Tum, Kon Tum', lat: 14.3545, lon: 108.0076 },
  { id: 'gianghia', vi: 'Gia Nghĩa, Đắk Nông', lat: 12.0042, lon: 107.6907 },
  { id: 'tayninh', vi: 'Trung Tâm Tây Ninh', lat: 11.3100, lon: 106.0983 },
  { id: 'tanan', vi: 'Tân An, Long An', lat: 10.5333, lon: 106.4167 },
  { id: 'bentre', vi: 'Trung Tâm Bến Tre', lat: 10.2434, lon: 106.3756 },
  { id: 'travinh', vi: 'Trung Tâm Trà Vinh', lat: 9.9347, lon: 106.3453 },
  { id: 'vinhlong', vi: 'Trung Tâm Vĩnh Long', lat: 10.2537, lon: 105.9722 },
  { id: 'caolanh', vi: 'Cao Lãnh, Đồng Tháp', lat: 10.4602, lon: 105.6329 },
  { id: 'longxuyen', vi: 'Long Xuyên, An Giang', lat: 10.3864, lon: 105.4352 },
  { id: 'soctrang', vi: 'Trung Tâm Sóc Trăng', lat: 9.6038, lon: 105.9800 },
  { id: 'baclieu', vi: 'Trung Tâm Bạc Liêu', lat: 9.2941, lon: 105.7278 },
  { id: 'vinhphuc', vi: 'Vĩnh Yên, Vĩnh Phúc', lat: 21.3089, lon: 105.6049 },
  { id: 'bacgiang', vi: 'Trung Tâm Bắc Giang', lat: 21.2731, lon: 106.1946 },
  { id: 'langson', vi: 'Trung Tâm Lạng Sơn', lat: 21.8478, lon: 106.7577 },
  { id: 'caobang', vi: 'Trung Tâm Cao Bằng', lat: 22.6657, lon: 106.2579 },
  { id: 'hagiang', vi: 'Trung Tâm Hà Giang', lat: 22.8233, lon: 104.9836 },
  { id: 'dienbien', vi: 'Điện Biên Phủ, Điện Biên', lat: 21.3860, lon: 103.0230 },
  { id: 'sonla', vi: 'Trung Tâm Sơn La', lat: 21.3256, lon: 103.9188 },
  { id: 'hoabinh', vi: 'Trung Tâm Hòa Bình', lat: 20.8172, lon: 105.3376 },
  { id: 'hatinh', vi: 'Trung Tâm Hà Tĩnh', lat: 18.3428, lon: 105.9057 },
];

export const ROAD_WIDTH_METERS = {
  motorway: 18,
  motorway_link: 9,
  trunk: 16,
  trunk_link: 8,
  primary: 14,
  primary_link: 7,
  secondary: 11,
  secondary_link: 6,
  tertiary: 9,
  tertiary_link: 5,
  busway: 7,
  residential: 6,
  unclassified: 6,
  road: 6,
  living_street: 5,
  service: 4,
  track: 3,
  footway: 1.4,
  pedestrian: 1.6,
  path: 1.4,
  steps: 1.4,
  cycleway: 1.4,
};

export const TREE_CANOPY_COLORS = ['#7da86e', '#6f9c60', '#8bb47c'];

export const LAYER_GROUPS = [
  {
    id: 'labels',
    vi: 'Văn Bản & Nhãn',
    layers: [{ id: 'labels', vi: 'Tên Đường & Địa Danh', color: '#475569', visible: true, opacity: 0.9 }],
  },
  {
    id: 'boundaries',
    vi: 'Ranh Giới',
    layers: [
      { id: 'parcels', vi: 'Ranh Thửa Đất', color: '#94a3b8', visible: true, opacity: 0.72 },
      { id: 'admin-boundary', vi: 'Ranh Hành Chính', color: '#64748b', visible: true, opacity: 0.6 },
      { id: 'planning', vi: 'Quy Hoạch 2045', color: '#8b5cf6', visible: false, opacity: 0.65 },
    ],
  },
  {
    id: 'buildings-grp',
    vi: 'Công Trình',
    layers: [
      { id: 'buildings', vi: 'Công Trình', color: '#dcdde0', visible: true, opacity: 1.0 },
      { id: 'amenity-bldg', vi: 'Công Trình Công Cộng', color: '#e87454', visible: true, opacity: 1.0 },
      { id: 'heritage', vi: 'Di Sản & Kiến Trúc', color: '#b19168', visible: true, opacity: 1.0 },
    ],
  },
  {
    id: 'bldg-info',
    vi: 'Thông Tin Công Trình',
    layers: [
      { id: 'info-use', vi: 'Công Năng Công Trình', color: '#9ecfb3', visible: false, opacity: 1.0 },
      { id: 'info-height', vi: 'Chiều Cao Công Trình', color: '#dd3497', visible: false, opacity: 1.0 },
      { id: 'info-floors', vi: 'Số Tầng Công Trình', color: '#4292c6', visible: false, opacity: 1.0 },
      { id: 'info-year', vi: 'Niên Đại Xây Dựng', color: '#7c3aed', visible: false, opacity: 1.0 },
      { id: 'info-gfa', vi: 'Diện Tích Sàn Đế', color: '#f59e0b', visible: false, opacity: 1.0 },
    ],
  },
  {
    id: 'mobility',
    vi: 'Giao Thông',
    layers: [
      { id: 'roads', vi: 'Đường Giao Thông', color: '#ffffff', visible: true, opacity: 1.0 },
      { id: 'roads-primary', vi: 'Đường Trục Chính', color: '#ffffff', visible: true, opacity: 1.0 },
      { id: 'walk', vi: 'Đường Đi Bộ', color: '#e6e7ea', visible: true, opacity: 0.95 },
      { id: 'cycle', vi: 'Đường Xe Đạp', color: '#9db89d', visible: true, opacity: 0.9 },
      { id: 'transit', vi: 'Trạm & Nhà Ga', color: '#8ecae6', visible: true, opacity: 0.9 },
    ],
  },
  {
    id: 'water-grp',
    vi: 'Mặt Nước',
    layers: [
      { id: 'water', vi: 'Mặt Nước', color: '#d9e8f5', visible: true, opacity: 1.0 },
      { id: 'piers', vi: 'Cầu Tàu & Bến Bờ', color: '#dcdde0', visible: true, opacity: 0.92 },
    ],
  },
  {
    id: 'green-grp',
    vi: 'Cây Xanh & Cảnh Quan',
    layers: [
      { id: 'green', vi: 'Mảng Xanh & Công Viên', color: '#dce5d5', visible: true, opacity: 1.0 },
      { id: 'trees', vi: 'Cây Xanh Đô Thị', color: '#7da86e', visible: true, opacity: 0.78 },
    ],
  },
  {
    id: 'terrain-grp',
    vi: 'Đồng Mức',
    layers: [{ id: 'contours', vi: 'Đường Đồng Mức', color: '#b0a494', visible: false, opacity: 0.7 }],
  },
  {
    id: 'business-grp',
    vi: 'Kinh Doanh',
    layers: [
      { id: 'business', vi: 'Thương Mại & Dịch Vụ', color: '#ea580c', visible: false, opacity: 0.9 },
      { id: 'food', vi: 'Ẩm Thực & Lưu Trú', color: '#f97316', visible: false, opacity: 0.88 },
    ],
  },
  {
    id: 'facility-grp',
    vi: 'Tiện Ích & Cơ Sở',
    layers: [
      { id: 'facility', vi: 'Y Tế & Giáo Dục', color: '#2563eb', visible: false, opacity: 0.9 },
      { id: 'civic', vi: 'Hành Chính & Văn Hóa', color: '#1d4ed8', visible: false, opacity: 0.9 },
    ],
  },
  {
    id: 'infra-grp',
    vi: 'Hạ tầng Kỹ Thuật',
    layers: [{ id: 'infra', vi: 'Điện, Nước & Viễn Thông', color: '#64748b', visible: false, opacity: 0.8 }],
  },
  {
    id: 'env-grp',
    vi: 'Môi Trường & Phân Tích',
    layers: [
      { id: 'env-wind', vi: 'Trường Gió 2D', color: '#19666b', visible: false, opacity: 0.88 },
      { id: 'env-sun', vi: 'Bức Xạ & Đường Mặt Trời', color: '#d97706', visible: false, opacity: 0.85 },
      { id: 'env-shadow', vi: 'Bóng Đổ Công Trình', color: '#2a2e35', visible: true, opacity: 0.28 },
      { id: 'env-utci', vi: 'Nhiệt & Vi Khí Hậu UTCI', color: '#e06666', visible: false, opacity: 0.86 },
      { id: 'env-flood', vi: 'Nguy Cơ Ngập RP100', color: '#4292c6', visible: false, opacity: 0.8 },
    ],
  },
];

export const DIAGRAMS = [
  { id: 'composite', vi: 'Cơ Bản (CAD)', category: 'architecture', dot: '#ef4444', kind: 'vector', desc: 'Bản Vẽ Tổng Hợp Công Trình, Đường Phố, Mặt Nước & Cây Xanh Theo Chuẩn CAD.' },
  { id: 'footprint', vi: 'Khối Công Trình', category: 'architecture', dot: '#ef4444', kind: 'vector', desc: 'Hình Thái Đế Công Trình Với Nét Viền Đậm Trên Nền Đường Phố & Mặt Nước.' },
  { id: 'figure', vi: 'Đặc – Rỗng (Figure-Ground)', category: 'architecture', dot: '#111827', kind: 'vector', desc: 'Tương Quan Nolli Đặc – Rỗng Giữa Khối Xây Dựng Và Không Gian Mở Đô Thị.' },
  { id: 'city-block', vi: 'Ô Phố Đô Thị', category: 'planning', dot: '#ef4444', kind: 'vector', desc: 'Cấu Trúc Ô Bàn Cờ, Lõi Đô Thị & Phân Chia Lô Phố.' },
  { id: 'use', vi: 'Công Năng Công Trình', category: 'architecture', dot: '#ef4444', kind: 'vector', desc: 'Phân Loại Công Năng Nhà Ở, Thương Mại, Công Cộng, Di Sản & Hạ Tầng.' },
  { id: 'height', vi: 'Chiều Cao Công Trình', category: 'architecture', dot: '#dd3497', kind: 'vector', desc: 'Phân Tầng Cao Độ 5 Bậc Web v2 (#FDE0DD → #7A0177).' },
  { id: 'floors', vi: 'Số Tầng Công Trình', category: 'architecture', dot: '#0284c7', kind: 'vector', desc: 'Thang Phân Cấp Số Tầng Xây Dựng (1F, 2F, 3–4F, 5–9F, ≥10F).' },
  { id: 'floor-area', vi: 'Diện Tích Đế Công Trình', category: 'architecture', dot: '#f59e0b', kind: 'vector', desc: 'Phân Cấp Quy Mô Diện Tích Mặt Bằng Chiếm Đất Từng Khối.' },
  { id: 'parcels', vi: 'Ranh Thửa & Phân Lô', category: 'planning', dot: '#64748b', kind: 'vector', desc: 'Ranh Giới Ô Đất, Thửa Đất Và Hình Học Chia Lô Hiện Trạng.' },
  { id: 'green', vi: 'Mảng Xanh & Không Gian Mở', category: 'planning', dot: '#16a34a', kind: 'vector', desc: 'Hệ Thống Công Viên, Thảm Cỏ & Hành Lang Cây Xanh.' },
  { id: 'roads', vi: 'Mạng Giao Thông', category: 'planning', dot: '#ef4444', kind: 'vector', desc: 'Phân Cấp Đường Chính, Đường Nhánh, Phố Đi Bộ & Giao Thông Công Cộng.' },
  { id: 'terrain', vi: 'Đồng Mức & Cao Độ', category: 'planning', dot: '#a16207', kind: 'raster', desc: 'Địa Hình GEDTM30 & Đường Đồng Mức Cao Độ Tự Nhiên.' },
  { id: 'business', vi: 'Kinh Doanh & Thương Mại', category: 'planning', dot: '#ea580c', kind: 'vector', desc: 'Mật Độ Điểm Thương Mại, Cửa Hàng, Dịch Vụ & Tuyến Phố Kinh Doanh.' },
  { id: 'facility', vi: 'Tiện Ích Công Cộng', category: 'planning', dot: '#2563eb', kind: 'vector', desc: 'Mạng Lưới Trường Học, Y Tế, Văn Hóa, Hành Chính & Công Trình Công Cộng.' },

  { id: 'flow-2d', vi: 'Trường Luồng Gió 2D', category: 'environment', dot: '#0d9488', kind: 'sim', desc: 'Mô Phỏng Dòng Chảy Gió Phẳng Bị Lệch Hướng Quanh Khối Công Trình Theo Mùa.' },
  { id: 'wind', vi: 'Hoa Gió Khí Hậu (TMY)', category: 'environment', dot: '#0284c7', kind: 'sim', desc: 'Biểu Đồ Hoa Gió 16 Hướng Từ Trạm Khí Tượng TMYx Gần Nhất.' },
  { id: 'sunpath-2d', vi: 'Đường Đi Mặt Trời (2D)', category: 'environment', dot: '#d97706', kind: 'sim', desc: 'Quỹ Đạo Mặt Trời Hạ Chí, Đông Chí, Xuân/Thu Phân & Tia Nắng Theo Giờ.' },
  { id: 'shadow-2d', vi: 'Bóng Đổ Theo Giờ (2D)', category: 'environment', dot: '#475569', kind: 'sim', desc: 'Hình Chiếu Bóng Đổ Công Trình Theo Độ Cao & Phương Vị Mặt Trời Thực Tế.' },
  { id: 'view-2d', vi: 'Trường Nhìn 360° (Isovist)', category: 'environment', dot: '#10b981', kind: 'sim', desc: 'Đa Giác Tầm Nhìn 360° Từ Tâm Khu Đất (Emerald #6EE7B7 / #059669).' },
  { id: 'sunlight-2d', vi: 'Giờ Nắng Trực Tiếp', category: 'environment', dot: '#f59e0b', kind: 'sim', desc: 'Tích Phân Số Giờ Nắng Trực Tiếp 06:00–18:00 Có Tính Che Bóng Công Trình.' },
  { id: 'radiation-2d', vi: 'Bức Xạ Mặt Trời (kWh/m²)', category: 'environment', dot: '#ea580c', kind: 'sim', desc: 'Trường Bức Xạ Mặt Trời Tổng Cộng Hàng Ngày / Năm Trên Mặt Bằng.' },
  { id: 'thermal-2d', vi: 'Tiện Nghi Nhiệt UTCI (°C)', category: 'environment', dot: '#dc2626', kind: 'sim', desc: 'Chỉ Số Cảm Nhận Nhiệt Ngoài Trời UTCI Theo Nhiệt Độ, Độ Ẩm, Gió & Bóng Mát.' },
  { id: 'skyview-2d', vi: 'Hệ Số Nhìn Trời (SVF)', category: 'environment', dot: '#1e3a8a', kind: 'sim', desc: 'Tỷ Lệ Bầu Trời Mở (Sky View Factor 0–1) Dựa Trên H/W Hẻm Phố.' },

  { id: 'noise-2d', vi: 'Tiếng Ồn Giao Thông dB(A)', category: 'environment', dot: '#be123c', kind: 'sim', desc: 'Mô Hình Lan Truyền Tiếng Ồn Theo Cấp Đường & Lưu Lượng Kịch Bản (0–500%).' },
  { id: 'congestion-2d', vi: 'Áp Lực & Ùn Tắc Giao Thông', category: 'planning', dot: '#dc2626', kind: 'sim', desc: 'Cường Độ Giao Thông Nút Giao & Tuyến Trục Theo Kịch Bản Tải.' },
  { id: 'flood', vi: 'Nguy Cơ Ngập (RP100)', category: 'environment', dot: '#2563eb', kind: 'raster', desc: 'Độ Sâu Ngập Chu Kỳ 100 Năm (#DEEBF7 → #08519C).' },
  { id: 'walkshed-2d', vi: 'Tiếp Cận Đi Bộ (5–10–15p)', category: 'planning', dot: '#10b981', kind: 'sim', desc: 'Vòng Đẳng Thời Đi Bộ 400m (5p), 800m (10p) & 1200m (15p).' },
  { id: 'landsat', vi: 'Nhiệt Độ Bề Mặt (LST)', category: 'environment', dot: '#dc2626', kind: 'raster', desc: 'Nhiệt Độ Bề Mặt Landsat (°C).' },
  { id: 'sentinel', vi: 'Thực Vật NDVI', category: 'environment', dot: '#15803d', kind: 'raster', desc: 'Chỉ Số Thực Vật Sentinel-2 NDVI (#FFFFFF → #006837).' },
  { id: 'population', vi: 'Mật Độ Dân Số', category: 'planning', dot: '#be185d', kind: 'raster', desc: 'Phân Bố Mật Độ Dân Cư WorldPop (Người/Ô).' },
  { id: 'slope-2d', vi: 'Độ Dốc Địa Hình (%)', category: 'environment', dot: '#b45309', kind: 'raster', desc: 'Phân Tích Độ Dốc Tự Nhiên Từ Dữ Liệu Cao Độ GEDTM30.' },
  { id: 'street-hw', vi: 'Tỷ Lệ Không Gian Phố (H/W)', category: 'architecture', dot: '#0ea5e9', kind: 'sim', desc: 'Tỷ Số Chiều Cao Công Trình / Bề Rộng Đường (H/W) Đánh Giá Độ Thoáng Tuyến Phố.' },
  { id: 'facade-orient', vi: 'Hướng Mặt Đứng Chính', category: 'architecture', dot: '#ef4444', kind: 'sim', desc: 'Phân Tích Hướng Quay Mặt Chính Công Trình (Đông/Nam Mát – Tây Nắng Gắt).' },
  { id: 'intersections', vi: 'Nút Giao & Đường Cụt', category: 'planning', dot: '#f59e0b', kind: 'sim', desc: 'Nhận Diện Ngã Ba, Ngã Tư Xung Đột Giao Thông & Đầu Đường Cụt PCCC.' },
  { id: 'transit-catchment', vi: 'Tiếp Cận Giao Thông Công Cộng', category: 'planning', dot: '#7c3aed', kind: 'sim', desc: 'Bán Kính Phục Vụ 200m – 400m – 600m Quanh Trạm Xe Buýt & Nhà Ga (TOD).' },
  { id: 'runoff-2d', vi: 'Hướng Thoát Nước & Tụ Thủy', category: 'environment', dot: '#0284c7', kind: 'sim', desc: 'Véc-tơ Hướng Dòng Chảy Bề Mặt Từ Địa Hình DEM Về Sông Hồ & Vùng Trũng.' },
  { id: 'green-corridor', vi: 'Hành Lang Sinh Thái Xanh', category: 'planning', dot: '#16a34a', kind: 'sim', desc: 'Mạng Lưới Kết Nối Mảng Xanh, Hàng Cây Đường Phố & Hành Lang Ven Sông.' },
  { id: 'tide-surge', vi: 'Ngập Triều Cường Động', category: 'environment', dot: '#0369a1', kind: 'sim', desc: 'Kéo Mực Triều (+0,5m → +2,5m) Xem Nước Sông Lan Theo Địa Hình & Đường Phố.' },
  { id: 'impervious', vi: 'Độ Thấm & Dòng Chảy (C)', category: 'environment', dot: '#0d9488', kind: 'sim', desc: 'Phân Tách Mặt Thấm / Bán Thấm / Bê Tông Hóa & Hệ Số Dòng Chảy C (Sponge City).' },
  { id: 'ponding', vi: 'Điểm Trũng Đọng Nước', category: 'environment', dot: '#1d4ed8', kind: 'sim', desc: 'Khoanh Vùng Điểm Trũng Tụ Nước Từ Nhiều Hướng Dễ Ngập Cục Bộ Khi Mưa Lớn.' },
  { id: 'riparian', vi: 'Hành Lang Bảo Vệ Bờ Sông', category: 'planning', dot: '#0284c7', kind: 'sim', desc: 'Dải Đệm Cách Ly Thủy Văn 20m – 50m – 100m & Cảnh Báo Công Trình Lấn Bờ.' },
  { id: 'cooling-plume', vi: 'Gió Làm Mát Ven Sông', category: 'environment', dot: '#06b6d4', kind: 'sim', desc: 'Dải Hạ Nhiệt Tự Nhiên Thổi Từ Mặt Sông Vào Phố Theo Hoa Gió TMYx.' },
  { id: 'wind-comfort', vi: 'Tiện Nghi Gió Đi Bộ (Venturi)', category: 'environment', dot: '#7c3aed', kind: 'sim', desc: 'Đánh Giá Gió Giật Khe Hẹp Cao Tầng & Vùng Lặng Khí Theo Chuẩn Người Đi Bộ.' },
  { id: 'shadow-persist', vi: 'Bóng Đổ Cộng Dồn Cả Ngày', category: 'environment', dot: '#334155', kind: 'sim', desc: 'Tích Lũy Số Giờ Râm Mát 06:00–18:00 Để Chọn Vị Trí Quảng Trường & Sân Chơi.' },
  { id: 'network-iso', vi: 'Đẳng Thời Bám Mạng Đường', category: 'planning', dot: '#10b981', kind: 'sim', desc: 'Vùng Tiếp Cận 5–10–15 Phút Đi Theo Mạng Đường & Cầu Thực Tế (Không Xuyên Sông).' },
  { id: 'swot-site', vi: 'Tổng Hợp Chiến Lược SWOT', category: 'architecture', dot: '#e11d48', kind: 'sim', desc: 'Bản Vẽ Tổng Hợp Gió Mát, Nắng Tây, Tiếng Ồn, Tầm Nhìn & Tiếp Cận Quanh Khu Đất.' },
  { id: 'site-edge', vi: 'Đánh Giá Cạnh Khu Đất', category: 'architecture', dot: '#f97316', kind: 'sim', desc: 'Phân Tích Từng Cạnh Ranh Khu Đất: Ồn Đường Lớn, Nắng Tây, Hướng Nhìn Mặt Nước.' },
  { id: 'space-syntax', vi: 'Space Syntax (Tích Hợp Đường)', category: 'planning', dot: '#dc2626', kind: 'sim', desc: 'Đo Mức Độ Kết Nối & Trung Tâm Mạng Đường Để Xác Định Trục Phố Sầm Uất Nhất.' },
  { id: 'cut-fill', vi: 'Đào Đắp San Nền (Cut & Fill)', category: 'environment', dot: '#0284c7', kind: 'sim', desc: 'So Sánh Địa Hình Với Cốt San Nền Mục Tiêu Để Tính Vùng Đào (Đỏ) & Đắp (Xanh).' },
  { id: 'height-confidence', vi: 'Độ Tin Cậy Chiều Cao (Khảo Sát)', category: 'architecture', dot: '#2563eb', kind: 'sim', desc: 'Phân Biệt Công Trình Có Chiều Cao Thật (OSM), Suy Từ Tầng Hay Cần Khảo Sát Thêm.' },
  { id: 'barrier-free', vi: 'Tiếp Cận Không Rào Cản (<5%)', category: 'planning', dot: '#10b981', kind: 'sim', desc: 'Đánh Giá Độ Dốc Mạng Đường Đi Bộ Cho Xe Lăn & Người Khuyết Tật Theo Tiêu Chuẩn.' },
  { id: 'view-corridor', vi: 'Trục Nhìn & Điểm Nhấn Cảnh Quan', category: 'architecture', dot: '#059669', kind: 'sim', desc: 'Hành Lang Tầm Nhìn Định Hướng Tới Sông Hồ, Công Viên & Đánh Dấu Công Trình Chắn Tầm Nhìn.' },
  { id: 'public-private', vi: 'Phân Vùng Công Cộng – Riêng Tư', category: 'architecture', dot: '#2563eb', kind: 'vector', desc: 'Chuỗi Chuyển Tiếp Không Gian Nolli: Công Cộng → Bán Công Cộng → Bán Riêng Tư → Riêng Tư.' },
  { id: 'street-rhythm', vi: 'Nhịp Mặt Đứng & Góc Phố', category: 'architecture', dot: '#e11d48', kind: 'sim', desc: 'Phân Tích Nhịp Đặc–Rỗng Mặt Tiền Dọc Trục Đường & Điểm Nhấn Góc Phố (Corner Landmarks).' },
  { id: 'social-nodes', vi: 'Không Gian Tụ Tập Cộng Đồng', category: 'planning', dot: '#f97316', kind: 'sim', desc: 'Khoanh Vùng Quảng Trường, Công Viên, Sân Chơi & Hạt Nhân Sinh Hoạt Cộng Đồng.' },
  { id: 'pedestrian-conflict', vi: 'Xung Đột Cơ Giới – Đi Bộ', category: 'planning', dot: '#dc2626', kind: 'sim', desc: 'Nhận Diện Điểm Giao Cắt Nguy Hiểm Giữa Trục Xe Lớn Và Luồng Người Đi Bộ / Trường Học.' },
  { id: 'fire-access', vi: 'Hành Lang Tiếp Cận PCCC', category: 'planning', dot: '#ef4444', kind: 'sim', desc: 'Phân Loại Đường Đạt Chuẩn Xe Thang PCCC (≥ 6m), Hạn Chế (4–6m) & Hẻm Hẹp (< 4m).' },
  { id: 'parking-service', vi: 'Lối Vào Hầm Xe & Hậu Cần', category: 'planning', dot: '#6366f1', kind: 'sim', desc: 'Đề Xuất Cổng Hầm Xe & Hậu Cần Theo Đường Phụ, Tránh Xung Đột Mặt Tiền Trục Chính.' },
  { id: 'uhi-albedo', vi: 'Đảo Nhiệt Đô Thị & Albedo', category: 'environment', dot: '#ea580c', kind: 'raster', desc: 'Chỉ Số Đảo Nhiệt Bề Mặt (UHI) & Đề Xuất Mái Xanh / Vật Liệu Phản Xạ Hạ Nhiệt.' },
  { id: 'rain-garden', vi: 'Vườn Mưa & Hồ Điều Hòa', category: 'environment', dot: '#0ea5e9', kind: 'sim', desc: 'Đề Xuất Vị Trí Vườn Mưa (Rain Garden / Bioswale) & Hồ Điều Hòa Theo Dòng Chảy.' },
  { id: 'solar-rooftop', vi: 'Tiềm Năng Điện Mặt Trời Mái', category: 'environment', dot: '#eab308', kind: 'sim', desc: 'Đánh Giá Diện Tích Mái Đón Nắng Ít Che Bóng Để Lắp Đặt Pin Mặt Trời (kWp).' },
];

export const PALETTES_HEIGHT_WEB = [
  { max: 6, label: '<6 m', color: '#fde0dd' },
  { max: 12, label: '6–12 m', color: '#fa9fb5' },
  { max: 24, label: '12–24 m', color: '#dd3497' },
  { max: 45, label: '24–45 m', color: '#ae017e' },
  { max: Infinity, label: '≥45 m', color: '#7a0177' },
];

// Exact Web v2 `use` palette
export const PALETTES_USE = {
  residential: '#9ecfb3',
  mixed: '#edd082',
  commercial: '#f09d7d',
  office: '#8bb8e8',
  industrial: '#b69ccf',
  public: '#9dbce8',
  infrastructure: '#7fbcb3',
  transport: '#b8bcc2',
  parking: '#d5cbc0',
  other: '#dcdde0',
};

export const PALETTES_FLOORS_WEB = [
  { max: 2, label: '1F', color: '#eff3ff' },
  { max: 3, label: '2F', color: '#9ecae1' },
  { max: 5, label: '3–4F', color: '#4292c6' },
  { max: 10, label: '5–9F', color: '#2171b5' },
  { max: Infinity, label: '≥10F', color: '#08519c' },
];

export function titleCaseVi(str) {
  if (!str) return '';
  return String(str).replace(/(^|[\s/(\-·])([a-zàáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ])/g, (m, p1, p2) => p1 + p2.toUpperCase());
}

function fnvHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function loadPresentationsData() {
  try {
    const r = await fetch('./data/presentations.json');
    if (r.ok) return await r.json();
  } catch {}
  return { styles: [], diagrams: [], layers: [] };
}

export async function loadEnvironmentBundle(lat, lon) {
  const sites = [
    { id: 'hoankiem', lat: 21.0288, lon: 105.8525 },
    { id: 'halong', lat: 20.9517, lon: 107.0748 },
  ];
  for (const s of sites) {
    const distKm = Math.hypot(lat - s.lat, (lon - s.lon) * 0.93) * 111.32;
    if (distKm <= 18) {
      const files = ['landsat', 'sentinel', 'flood', 'canopy', 'gedtm30', 'population'];
      const out = {};
      await Promise.all(
        files.map(async (f) => {
          try {
            const resp = await fetch(`./data/environment/${s.id}/${f}.json`);
            if (resp.ok) out[f] = await resp.json();
          } catch {}
        })
      );
      return out;
    }
  }
  return {};
}

export function toCssHex(hex, fallback = '#dcdde0') {
  if (!hex || typeof hex !== 'string') return fallback;
  const clean = hex.trim();
  if (/^#[0-9a-fA-F]{8}$/.test(clean)) return `#${clean.slice(3)}`; // strip Qt #AA prefix from #AARRGGBB
  if (/^#[0-9a-fA-F]{6}$/.test(clean) || /^#[0-9a-fA-F]{3}$/.test(clean)) return clean;
  return fallback;
}

const BUSINESS_AMENITIES = new Set([
  'restaurant', 'cafe', 'bar', 'pub', 'fast_food', 'food_court', 'bank', 'atm', 'marketplace',
  'hotel', 'hostel', 'guest_house', 'resort', 'fashion_and_apparel_store', 'shopping',
  'casual_eatery', 'travel_service', 'personal_or_beauty_service', 'real_estate_service',
  'professional_service', 'wellness_service', 'home_service', 'flowers_and_gifts_store',
  'convenience', 'supermarket', 'pharmacy', 'electronics_store', 'automotive', 'retail',
]);

const HERITAGE_AMENITIES = new Set([
  'historic_site', 'buddhist_place_of_worship', 'christian_place_of_worship',
  'place_of_worship', 'monument', 'museum', 'cathedral', 'pagoda', 'temple',
]);

const FACILITY_AMENITIES = new Set([
  'school', 'university', 'college', 'kindergarten', 'hospital', 'clinic', 'doctors',
  'townhall', 'courthouse', 'police', 'fire_station', 'post_office', 'library',
  'theatre', 'cinema', 'arts_centre', 'community_centre', 'social_facility', 'public_building', 'civic',
]);

function isGenuineHeritageFeature(tags = {}, props = {}) {
  const b = String(tags.building || props.building || '').toLowerCase();
  const am = String(tags.amenity || props.amenity || '').toLowerCase();
  const lu = String(tags.landuse || props.landuse || '').toLowerCase();
  const name = String(tags.name || props.name || '');
  if (tags.historic || props.historic || tags.heritage || props.heritage) return true;
  if (['temple', 'church', 'pagoda', 'cathedral', 'chapel', 'shrine', 'monument', 'religious'].includes(b)) return true;
  if (HERITAGE_AMENITIES.has(am) || lu === 'religious') return true;
  if (/hotel|business|centre|restaurant|cafe|boutique|store|alley|inn|hostel/i.test(name)) return false;
  return /^(đền |chùa |đình |miếu |nhà thờ|tháp rùa|tháp bút|tháp hòa phong|nhà hát lớn|bảo tàng|hoàng thành|cột cờ|văn miếu|hội thánh|đài cảm tử|bưu điện hà nội|ngoc son|st joseph|martyrs)/i.test(name.trim());
}

function classifyOsmElement(tags = {}, props = {}) {
  const b = tags.building || props.building;
  const hw = tags.highway || props.highway;
  const nat = tags.natural || props.natural;
  const ww = tags.waterway || props.waterway;
  const lu = tags.landuse || props.landuse;
  const leis = tags.leisure || props.leisure;
  const am = String(tags.amenity || props.amenity || '').toLowerCase();
  const shop = tags.shop || props.shop;
  const tour = String(tags.tourism || props.tourism || '').toLowerCase();
  const pt = tags.public_transport || tags.railway || props.railway;

  if (b) {
    if (isGenuineHeritageFeature(tags, props)) return 'heritage';
    if (FACILITY_AMENITIES.has(am) || FACILITY_AMENITIES.has(String(b).toLowerCase())) return 'amenity-bldg';
    return 'buildings';
  }
  if (isGenuineHeritageFeature(tags, props) || tour === 'monument' || tour === 'museum') return 'heritage';
  if (nat === 'water' || tags.water || ww || lu === 'reservoir' || lu === 'basin') return 'water';
  if (tags.man_made === 'pier' || tags.man_made === 'embankment') return 'piers';
  if (lu === 'park' || lu === 'grass' || lu === 'forest' || lu === 'meadow' || lu === 'flowerbed' || leis === 'park' || leis === 'garden' || nat === 'wood' || nat === 'grassland') return 'green';
  if (nat === 'tree' || nat === 'tree_row') return 'trees';
  if (pt || hw === 'bus_stop' || am === 'bus_station' || am === 'ferry_terminal') return 'transit';
  if (hw) {
    if (['footway', 'pedestrian', 'path', 'steps'].includes(hw)) return 'walk';
    if (hw === 'cycleway') return 'cycle';
    if (['motorway', 'trunk', 'primary', 'secondary'].includes(hw)) return 'roads-primary';
    return 'roads';
  }
  if (lu) return 'landuse';
  if (shop || BUSINESS_AMENITIES.has(am) || tour === 'hotel' || tour === 'guest_house') return 'business';
  if (FACILITY_AMENITIES.has(am)) return 'facility';
  if (tags.boundary) return 'parcels';
  return 'misc';
}

function inferHeightAndFloors(tags = {}, props = {}) {
  const fl = Number(props.floors ?? tags['building:levels']);
  const ht = Number(props.height ?? String(tags.height || '').replace(/[^\d.]/g, ''));
  const hasExplicit = (Number.isFinite(ht) && ht > 0) || (Number.isFinite(fl) && fl > 0);
  const floors = Number.isFinite(fl) && fl > 0 ? fl : (Number.isFinite(ht) && ht > 0 ? Math.max(1, Math.round(ht / 3.2)) : 0);
  const height = Number.isFinite(ht) && ht > 0 ? ht : (floors > 0 ? floors * 3.2 : 0);
  return { height: Number(height.toFixed(1)), floors, hasExplicit };
}

function estimateAiBuildingHeight(f) {
  if (f.height > 0) return f.height;
  const h = fnvHash(String(f.id || `${Math.round(f.center?.[0] || 0)},${Math.round(f.center?.[1] || 0)}`));
  const area = Math.max(8, Number(f.area) || 60);
  const distC = Math.hypot(f.center?.[0] || 0, f.center?.[1] || 0);
  const urbanBoost = distC < 320 ? 1.15 : 1.0;
  let base;
  if (f.layer === 'heritage') base = 9.5 + (h % 5) * 1.4;
  else if (f.layer === 'amenity-bldg' || f.use === 'public') base = 11.5 + (h % 6) * 2.2;
  else if (area < 32) base = 4.5 + (h % 3) * 1.2;
  else if (area < 110) base = 8.8 + (h % 5) * 1.6;
  else if (area < 360) base = 11.5 + (h % 6) * 2.1;
  else if (area < 1200) base = 14.5 + (h % 7) * 2.6;
  else base = 18.0 + (h % 8) * 3.0;
  return Number(Math.min(48, base * urbanBoost).toFixed(1));
}

function assignRenderHeights(features) {
  for (const f of features) {
    if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') {
      f.renderHeight = f.height > 0 ? f.height : estimateAiBuildingHeight(f);
    }
  }
}

function inferBuildingUse(tags = {}, layer = 'buildings', area = 120, floors = 2, idSeed = '') {
  if (layer === 'heritage') return 'public';
  const am = String(tags.amenity || '').toLowerCase();
  const b = String(tags.building || '').toLowerCase();
  if (FACILITY_AMENITIES.has(am) || FACILITY_AMENITIES.has(b) || ['public', 'civic', 'government', 'religious', 'church', 'temple', 'school', 'hospital', 'university', 'kindergarten'].includes(b)) return 'public';
  if (tags.office || b === 'office') return 'office';
  if (tags.shop || BUSINESS_AMENITIES.has(am) || ['commercial', 'retail', 'hotel', 'supermarket', 'mall'].includes(b)) return 'commercial';
  if (['industrial', 'warehouse', 'factory', 'manufacture'].includes(b)) return 'industrial';
  if (b === 'parking' || am === 'parking') return 'parking';
  if (['house', 'apartments', 'residential', 'detached', 'terrace', 'semidetached_house', 'dormitory', 'bungalow'].includes(b)) return 'residential';
  if (tags.building && (tags.shop || tags.office || tags.tourism)) return 'mixed';
  // Smart architectural inference when explicit OSM/Overture tags are absent
  if (area > 1400 && floors <= 2) return 'industrial';
  if (area >= 450) return floors >= 4 ? 'office' : 'commercial';
  const h = fnvHash(String(idSeed || `${Math.round(area)}_${floors}`));
  if (area >= 170) return (floors >= 3 || (h % 10) < 4) ? 'mixed' : 'residential';
  return (h % 10) === 0 ? 'mixed' : 'residential';
}

function inferBuildingYear(tags = {}, area = 120, floors = 2, idSeed = '') {
  const rawYear = Number(tags.start_date || 0);
  if (Number.isFinite(rawYear) && rawYear >= 1000 && rawYear <= 2030) {
    return { year: rawYear, hasExplicitYear: true };
  }
  const h = fnvHash(String(idSeed || `${Math.round(area)}_${floors}`));
  const mod = h % 100;
  let year = 2012;
  if (floors >= 10 || area >= 900) year = 2008 + (mod % 16);
  else if (floors >= 4) year = 2000 + (mod % 22);
  else if (area < 75 && mod < 18) year = 1976 + (mod % 10);
  else if (mod < 48) year = 1990 + (mod % 15);
  else year = 2006 + (mod % 18);
  return { year, hasExplicitYear: false };
}

function enrichBuildingsFromPoisAndLanduse(features) {
  const bldgs = features.filter((f) => f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage');
  const pois = features.filter((f) => f.geometry === 'Point' && (f.layer === 'heritage' || f.layer === 'facility' || f.layer === 'business'));
  const landuses = features.filter((f) => f.layer === 'landuse' && f.rings?.[0]?.length >= 3);
  const primaryRoads = features.filter((f) => f.layer === 'roads-primary' && f.rings?.[0]?.length >= 2);

  for (const p of pois) {
    const [px, py] = p.center;
    let best = null, bestD = 18;
    for (const b of bldgs) {
      const d = Math.hypot(px - b.center[0], py - b.center[1]);
      if (d < bestD && (d < 8 || (b.rings?.[0] && pointInRing(px, py, b.rings[0])))) {
        bestD = d;
        best = b;
      }
    }
    if (!best) continue;
    if (p.layer === 'heritage') {
      best.layer = 'heritage';
      best.use = 'public';
      if (!best.name && p.name) best.name = p.name;
    } else if (p.layer === 'facility' && best.layer === 'buildings') {
      best.layer = 'amenity-bldg';
      best.use = 'public';
    } else if (p.layer === 'business') {
      best.use = best.floors >= 4 ? 'mixed' : 'commercial';
    }
  }

  for (const b of bldgs) {
    const [bx, by] = b.center;
    for (const lu of landuses) {
      if (Math.hypot(bx - lu.center[0], by - lu.center[1]) > Math.sqrt(lu.area) + 20) continue;
      if (!pointInRing(bx, by, lu.rings[0])) continue;
      const lt = String(lu.tags?.landuse || '').toLowerCase();
      if (lt === 'religious' && b.layer === 'heritage') b.use = 'public';
      else if (['school', 'college', 'kindergarten', 'hospital', 'civic', 'public'].includes(lt)) b.use = 'public';
      else if (['commercial', 'retail'].includes(lt)) b.use = 'commercial';
      else if (lt === 'industrial') b.use = 'industrial';
      else if (lt === 'residential' && b.use === 'other') b.use = 'residential';
      break;
    }
    if (b.use === 'residential' && primaryRoads.length) {
      for (const rd of primaryRoads) {
        const line = rd.rings[0];
        let near = false;
        for (let i = 0; i < line.length; i += 2) {
          if (Math.hypot(bx - line[i][0], by - line[i][1]) < 24) { near = true; break; }
        }
        if (near) { b.use = 'mixed'; break; }
      }
    }
    if (!b.use || b.use === 'other') {
      b.use = inferBuildingUse(b.tags, b.layer, b.area || 120, b.floors || 2, b.id);
    }
    if (!b.year || b.year < 1000) {
      const yr = inferBuildingYear(b.tags, b.area || 120, b.floors || 2, b.id);
      b.year = yr.year;
      b.hasExplicitYear = yr.hasExplicitYear;
    }
  }
}

export function ringAreaM2(ring) {
  if (!ring || ring.length < 3) return 0;
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a) * 0.5;
}

export function ringCentroid(ring) {
  if (!ring || !ring.length) return [0, 0];
  let sx = 0, sy = 0;
  for (const [x, y] of ring) { sx += x; sy += y; }
  return [sx / ring.length, sy / ring.length];
}

function lineLengthM(pts) {
  if (!pts || pts.length < 2) return 0;
  let len = 0;
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return len;
}

function pointInRing(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}

// Smart Vietnamese row-house (nhà phố) interpolation along developed urban streets with sparse footprints
function interpolateRowHouses(features, radiusM) {
  const buildings = features.filter((f) => f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage');
  const waters = features.filter((f) => f.layer === 'water');
  const greens = features.filter((f) => f.layer === 'green' && f.rings?.[0]);
  const roads = features.filter((f) => f.layer === 'roads' || f.layer === 'roads-primary');
  if (buildings.length < 15 || roads.length < 2) return [];

  const cell = 45;
  const bGrid = new Map();
  for (const b of buildings) {
    const k = `${Math.floor(b.center[0] / cell)},${Math.floor(b.center[1] / cell)}`;
    if (!bGrid.has(k)) bGrid.set(k, []);
    bGrid.get(k).push(b);
  }

  const countNearbyRealBldgs = (x, y, maxD = 95) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    let cnt = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        const arr = bGrid.get(`${cx + dx},${cy + dy}`);
        if (!arr) continue;
        for (const b of arr) {
          if (Math.hypot(x - b.center[0], y - b.center[1]) <= maxD) cnt++;
        }
      }
    }
    return cnt;
  };

  const hitsExistingBldg = (x, y, minClear = 10.5) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = bGrid.get(`${cx + dx},${cy + dy}`);
        if (!arr) continue;
        for (const b of arr) {
          if (Math.hypot(x - b.center[0], y - b.center[1]) < Math.sqrt(b.area || 75) * 0.65 + minClear) return true;
        }
      }
    }
    return false;
  };

  const waterBoxesRh = waters
    .filter((w) => w.geometry === 'Polygon' && w.rings?.[0]?.length >= 3)
    .map((w) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of w.rings[0]) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      return { rings: w.rings, minX, maxX, minY, maxY };
    });
  const greenBoxesRh = greens.map((g) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of g.rings[0]) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    return { rings: g.rings, minX, maxX, minY, maxY };
  });
  const hitsWaterOrGreen = (x, y) => {
    for (const wb of waterBoxesRh) {
      if (x >= wb.minX - 4 && x <= wb.maxX + 4 && y >= wb.minY - 4 && y <= wb.maxY + 4 && pointInRing(x, y, wb.rings[0])) return true;
    }
    for (const gb of greenBoxesRh) {
      if (x >= gb.minX && x <= gb.maxX && y >= gb.minY && y <= gb.maxY && pointInRing(x, y, gb.rings[0])) return true;
    }
    return false;
  };

  const hitsAnyRoad = (x, y, pad = 5.5) => {
    for (let ri = 0; ri < roads.length; ri++) {
      const rd = roads[ri];
      const line = rd.rings?.[0];
      if (!line || line.length < 2) continue;
      const rw = (rd.roadWidthM || 6) * 0.5 + pad;
      for (let si = 0; si < line.length - 1; si++) {
        const [x1, y1] = line[si], [x2, y2] = line[si + 1];
        const dx = x2 - x1, dy = y2 - y1;
        const l2 = dx * dx + dy * dy;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2));
        if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < rw) return true;
      }
    }
    return false;
  };

  const maxAdded = Math.min(1400, Math.max(350, Math.round(450 * (radiusM / 500) ** 1.3)));
  const added = [];

  for (let ri = 0; ri < roads.length && added.length < maxAdded; ri++) {
    const rd = roads[ri];
    if (rd.tags?.bridge === 'yes') continue;
    const hw = String(rd.tags?.highway || '').toLowerCase();
    if (/motorway|trunk|cycleway|footway|path|pedestrian/.test(hw)) continue;
    const line = rd.rings?.[0];
    if (!line || line.length < 2) continue;
    const halfRoad = (rd.roadWidthM || 6) * 0.5;

    for (let si = 0; si < line.length - 1 && added.length < maxAdded; si++) {
      const [x1, y1] = line[si], [x2, y2] = line[si + 1];
      const segLen = Math.hypot(x2 - x1, y2 - y1);
      if (segLen < 18) continue;
      const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
      if (Math.hypot(mx, my) > radiusM + 20) continue;
      if (countNearbyRealBldgs(mx, my, 82) < 3) continue;

      const ux = (x2 - x1) / segLen, uy = (y2 - y1) / segLen;
      const nx = -uy, ny = ux;

      for (const side of [1, -1]) {
        for (let dist = 10; dist < segLen - 10 && added.length < maxAdded; dist += 6.2) {
          const h = fnvHash(`rh_${ri}_${si}_${side}_${Math.round(dist)}`);
          // Cluster row-houses naturally (~60% fill in developed street strips)
          const wave = Math.sin(dist * 0.085 + ri * 1.3 + side) * 0.5 + 0.5;
          if ((h % 100) / 100 > 0.35 + wave * 0.48) continue;

          const w = 4.6 + ((h >>> 4) % 15) * 0.1; // 4.6 - 6.0 m frontage
          const d = 12.5 + ((h >>> 8) % 45) * 0.1; // 12.5 - 17.0 m depth
          const setback = halfRoad + 2.8 + d * 0.5;
          const cx = x1 + ux * dist + nx * side * setback;
          const cy = y1 + uy * dist + ny * side * setback;

          if (Math.hypot(cx, cy) > radiusM - 8) continue;
          if (hitsAnyRoad(cx, cy, d * 0.42)) continue;
          if (hitsExistingBldg(cx, cy, 4.5)) continue;
          if (hitsWaterOrGreen(cx, cy)) continue;

          const hw2 = w * 0.5, hd2 = d * 0.5;
          // Align width along street (ux, uy) and depth perpendicular (nx, ny)
          const corners = [
            [-hw2, -hd2], [hw2, -hd2], [hw2, hd2], [-hw2, hd2], [-hw2, -hd2],
          ].map(([lu, ln]) => [cx + ux * lu + nx * ln, cy + uy * lu + ny * ln]);

          const area = w * d;
          const floors = 2 + ((h >>> 12) % 3); // 2 - 4 tầng nhà phố
          const height = Math.round((floors * 3.3 + ((h >>> 16) % 12) * 0.1) * 10) / 10;
          const use = rd.layer === 'roads-primary' ? ((h % 3 === 0) ? 'commercial' : 'mixed') : ((h % 7 === 0) ? 'mixed' : 'residential');
          const id = `bldg-rh-${ri}-${si}-${side}-${Math.round(dist)}`;

          const bf = {
            id,
            baseId: id,
            geometry: 'Polygon',
            rings: [corners],
            layer: 'buildings',
            tags: { building: 'house', simulated: 'true' },
            props: {},
            height,
            floors,
            hasExplicitHeight: false,
            use,
            roadWidthM: 6,
            treeColor: '#7da86e',
            canopyR: 2.8,
            year: 2010 + (h % 14),
            hasExplicitYear: false,
            area,
            length: 0,
            center: [cx, cy],
            name: '',
          };
          added.push(bf);
          const gk = `${Math.floor(cx / cell)},${Math.floor(cy / cell)}`;
          if (!bGrid.has(gk)) bGrid.set(gk, []);
          bGrid.get(gk).push(bf);
        }
      }
    }
  }
  return added;
}

// Synthesize organic tree groves, riverside vegetation & varied avenue trees (clumped naturally, never uniform grids)
function synthesizeParkTrees(features, radiusM) {
  const greenPolys = features.filter((f) => {
    if (f.layer !== 'green' || !f.rings?.[0] || f.area < 60) return false;
    const nat = f.tags?.natural || '';
    if (/wetland|water|sand|beach|bare_rock/.test(nat)) return false;
    return true;
  });

  const buildings = features.filter((f) => f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage');
  const waters = features.filter((f) => f.layer === 'water');
  const roads = features.filter((f) => f.layer === 'roads-primary' || f.layer === 'roads-secondary' || f.layer === 'roads');
  const existingTrees = [];
  for (const f of features) {
    if (f.layer === 'trees') existingTrees.push({ x: f.center[0], y: f.center[1], r: f.canopyR || 3 });
  }

  // Spatial hash grids for fast O(1) collision checks even with 30,000+ buildings
  const cell = 45;
  const bGrid = new Map();
  for (const b of buildings) {
    const k = `${Math.floor(b.center[0] / cell)},${Math.floor(b.center[1] / cell)}`;
    if (!bGrid.has(k)) bGrid.set(k, []);
    bGrid.get(k).push(b);
  }
  const nearBuilding = (x, y, pad = 2.6) => {
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = bGrid.get(`${cx + dx},${cy + dy}`);
        if (!arr) continue;
        for (const b of arr) {
          if (Math.hypot(x - b.center[0], y - b.center[1]) < Math.sqrt(b.area || 80) * 0.72 + pad) return true;
        }
      }
    }
    return false;
  };
  const waterBoxes = waters
    .filter((w) => w.geometry === 'Polygon' && w.rings?.[0]?.length >= 3)
    .map((w) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of w.rings[0]) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      return { rings: w.rings, minX, maxX, minY, maxY };
    });
  const waterLines = waters.filter((w) => w.geometry === 'LineString' && w.rings?.[0]?.length >= 2);
  const inWater = (x, y) => {
    for (const wb of waterBoxes) {
      if (x < wb.minX - 3 || x > wb.maxX + 3 || y < wb.minY - 3 || y > wb.maxY + 3) continue;
      if (!pointInRing(x, y, wb.rings[0])) continue;
      let inHole = false;
      for (let hi = 1; hi < wb.rings.length; hi++) {
        if (pointInRing(x, y, wb.rings[hi])) { inHole = true; break; }
      }
      if (!inHole) return true;
    }
    for (const wl of waterLines) {
      const line = wl.rings[0];
      const hw = Math.max(4, (wl.roadWidthM || 8) * 0.5 + 3.5);
      for (let i = 0; i < line.length - 1; i++) {
        const [x1, y1] = line[i], [x2, y2] = line[i + 1];
        const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2));
        if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < hw) return true;
      }
    }
    return false;
  };
  const nearRoad = (x, y, pad = 3.5) => {
    for (let ri = 0; ri < roads.length; ri++) {
      const rd = roads[ri];
      const line = rd.rings?.[0];
      if (!line || line.length < 2) continue;
      const rw = (rd.roadWidthM || 6) * 0.5 + pad;
      for (let si = 0; si < line.length - 1; si++) {
        const [x1, y1] = line[si], [x2, y2] = line[si + 1];
        const dx = x2 - x1, dy = y2 - y1;
        const l2 = dx * dx + dy * dy;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2));
        if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < rw) return true;
      }
    }
    return false;
  };

  const out = [];
  const spacing = 10.0;
  const maxTrees = Math.min(4500, Math.max(950, Math.round(1050 * (radiusM / 500) ** 1.3)));
  let added = 0;

  const tCell = 18;
  const tGrid = new Map();
  for (const et of existingTrees) {
    const k = `${Math.floor(et.x / tCell)},${Math.floor(et.y / tCell)}`;
    if (!tGrid.has(k)) tGrid.set(k, []);
    tGrid.get(k).push(et);
  }

  const tryPlaceTree = (idKey, x, y, radBase = 2.8, hBase = 7.2, minDist = 6.2) => {
    if (added >= maxTrees) return false;
    if (Math.hypot(x, y) > radiusM - 3) return false;
    const h = fnvHash(idKey);
    const rand1 = (h % 1000) / 1000;
    const rand2 = ((h >>> 10) % 1000) / 1000;

    if (inWater(x, y) || nearBuilding(x, y, 2.4)) return false;

    const H = Math.round(hBase * (0.78 + rand1 * 0.72) * 2) / 2;
    const rad = Math.min(11, Math.max(1.9, radBase * (0.82 + rand2 * 0.55)));
    const cx = Math.floor(x / tCell), cy = Math.floor(y / tCell);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const arr = tGrid.get(`${cx + dx},${cy + dy}`);
        if (!arr) continue;
        for (const et of arr) {
          if (Math.hypot(x - et.x, y - et.y) < Math.max(minDist, rad + et.r + 0.3)) return false;
        }
      }
    }

    const et = { x, y, r: rad };
    const k = `${cx},${cy}`;
    if (!tGrid.has(k)) tGrid.set(k, []);
    tGrid.get(k).push(et);

    const color = TREE_CANOPY_COLORS[h % TREE_CANOPY_COLORS.length];
    out.push({
      id: idKey,
      geometry: 'Point',
      rings: [[[x, y]]],
      layer: 'trees',
      tags: { natural: 'tree', simulated: 'true' },
      props: {},
      height: H,
      floors: 0,
      use: 'tree',
      year: 2020,
      area: Math.PI * rad * rad,
      canopyR: rad,
      treeColor: color,
      length: 0,
      center: [x, y],
      name: '',
    });
    added++;
    return true;
  };

  // 1. Evenly cover EVERY real OSM/OMT green polygon from edge to edge (no mid-forest horizontal scissor cut)
  const totalGreenArea = greenPolys.reduce((s, g) => s + (g.area || 0), 0);
  const parkBudget = Math.round(maxTrees * 0.68);
  for (const g of greenPolys) {
    if (added >= maxTrees) break;
    const gQuota = totalGreenArea > 0
      ? Math.max(6, Math.round(parkBudget * ((g.area || 0) / totalGreenArea)))
      : 40;
    const ring = g.rings[0];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of ring) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    const gStep = Math.max(9.5, Math.min(28, Math.sqrt((g.area || 1000) / Math.max(1, gQuota * 0.84))));
    const cols = Math.ceil((maxX - minX) / gStep);
    const rows = Math.ceil((maxY - minY) / gStep);
    for (let r = 0; r < rows && added < maxTrees; r++) {
      for (let c = 0; c < cols && added < maxTrees; c++) {
        const h = fnvHash(`${g.id}_${c}_${r}`);
        if ((h % 100) < 16) continue; // natural lawn clearings inside parks
        const rand1 = (h % 1000) / 1000;
        const rand2 = ((h >>> 10) % 1000) / 1000;
        const x = minX + (c + 0.15 + rand1 * 0.7) * gStep;
        const y = minY + (r + 0.15 + rand2 * 0.7) * gStep;
        if (!pointInRing(x, y, ring)) continue;
        tryPlaceTree(`tree-sim-${g.id}-${c}-${r}`, x, y, 3.0, 7.8, 6.0);
      }
    }
  }

  // 2. Natural avenue & sidewalk trees along streets (with organic gaps for driveways/intersections)
  const streetStep = 17;
  for (let ri = 0; ri < roads.length && added < maxTrees; ri++) {
    const rd = roads[ri];
    if (rd.tags?.bridge === 'yes') continue;
    const line = rd.rings?.[0];
    if (!line || line.length < 2) continue;
    const offset = Math.max(3.6, (rd.roadWidthM || 7) * 0.5 + 2.1);
    for (let si = 0; si < line.length - 1 && added < maxTrees; si++) {
      const [x1, y1] = line[si], [x2, y2] = line[si + 1];
      const segLen = Math.hypot(x2 - x1, y2 - y1);
      if (segLen < 12) continue;
      const ux = (x2 - x1) / segLen, uy = (y2 - y1) / segLen;
      const nx = -uy, ny = ux;
      for (let dist = 9; dist < segLen - 7 && added < maxTrees; dist += streetStep) {
        const hL = fnvHash(`st_${ri}_${si}_${Math.round(dist)}_L`);
        const hR = fnvHash(`st_${ri}_${si}_${Math.round(dist)}_R`);
        const bx = x1 + ux * dist, by = y1 + uy * dist;
        if ((hL % 100) >= 22) {
          const j = (((hL >>> 6) % 100) / 100 - 0.5) * 1.4;
          tryPlaceTree(`tree-st-${ri}-${si}-${Math.round(dist)}-L`, bx + nx * (offset + j * 0.4) + ux * j, by + ny * (offset + j * 0.4) + uy * j, 2.4, 6.4, 7.0);
        }
        if ((hR % 100) >= 22) {
          const j = (((hR >>> 6) % 100) / 100 - 0.5) * 1.4;
          tryPlaceTree(`tree-st-${ri}-${si}-${Math.round(dist)}-R`, bx - nx * (offset + j * 0.4) + ux * j, by - ny * (offset + j * 0.4) + uy * j, 2.4, 6.4, 7.0);
        }
      }
    }
  }

  // 3. Organic clustered tree groves (dense in some zones, sparse/open in others — NEVER uniform dots)
  const groveGrid = Math.max(58, Math.round(radiusM / 8.5));
  for (let gx = -radiusM * 0.88; gx <= radiusM * 0.88 && added < maxTrees; gx += groveGrid) {
    for (let gy = -radiusM * 0.88; gy <= radiusM * 0.88 && added < maxTrees; gy += groveGrid) {
      const h = fnvHash(`gv_${Math.round(gx)}_${Math.round(gy)}`);
      // Low-frequency spatial density wave: some zones lush groves, some zones open/sparse
      const densityWave = Math.sin(gx * 0.0075 + 0.7) * Math.cos(gy * 0.0082 - 0.4) * 0.5 + 0.5;
      if (densityWave < 0.30 && (h % 10) < 7) continue;

      const cx = gx + (((h % 100) / 100) - 0.5) * groveGrid * 0.7;
      const cy = gy + ((((h >>> 8) % 100) / 100) - 0.5) * groveGrid * 0.7;
      if (Math.hypot(cx, cy) > radiusM - 20 || inWater(cx, cy) || nearRoad(cx, cy, 5.5) || nearBuilding(cx, cy, 6.0)) continue;

      const clusterCount = densityWave > 0.62 ? (8 + (h % 9)) : (3 + (h % 5));
      const groveR = 14 + ((h >>> 12) % 16);
      let placedInGrove = 0;

      for (let ti = 0; ti < clusterCount && added < maxTrees; ti++) {
        const th = fnvHash(`gv_${Math.round(gx)}_${Math.round(gy)}_${ti}`);
        const ang = ((th % 360) * Math.PI) / 180;
        const radDist = Math.sqrt(((th >>> 9) % 100) / 100) * groveR;
        const tx = cx + Math.cos(ang) * radDist;
        const ty = cy + Math.sin(ang) * radDist;
        if (nearRoad(tx, ty, 3.0)) continue;
        tryPlaceTree(`tree-gv-${Math.round(gx)}-${Math.round(gy)}-${ti}`, tx, ty, 2.9, 7.6, 5.2);
      }
    }
  }
  return out;
}

// Exact Geometric Clipping to Circle / Square / Polygon Boundary (Zero Boundary Overflow)
export function getSiteBoundaryRing(shape = 'circle', radiusM = 500, polyXY = null) {
  if (shape === 'polygon' && Array.isArray(polyXY) && polyXY.length >= 3) return polyXY;
  if (shape === 'square') {
    return [[-radiusM, -radiusM], [radiusM, -radiusM], [radiusM, radiusM], [-radiusM, radiusM]];
  }
  const pts = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2;
    pts.push([Math.cos(a) * radiusM, Math.sin(a) * radiusM]);
  }
  return pts;
}

function insideBoundary(px, py, shape, radiusM, polyXY) {
  if (shape === 'polygon' && polyXY?.length >= 3) return pointInRing(px, py, polyXY);
  if (shape === 'square') return Math.abs(px) <= radiusM && Math.abs(py) <= radiusM;
  return px * px + py * py <= radiusM * radiusM;
}

// Binary search exact intersection so thick clipped road strokes stay strictly inside site boundary rim
function clipSegmentToBoundary(a, b, shape, radiusM, polyXY) {
  const inA = insideBoundary(a[0], a[1], shape, radiusM, polyXY);
  const inB = insideBoundary(b[0], b[1], shape, radiusM, polyXY);
  if (inA && inB) return [a, b];
  if (!inA && !inB && Math.hypot((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5) > radiusM * 1.45) return null;

  const refineEdge = (ptIn, ptOut) => {
    let lo = 0, hi = 1;
    for (let it = 0; it < 11; it++) {
      const mid = (lo + hi) * 0.5;
      const mx = ptIn[0] + (ptOut[0] - ptIn[0]) * mid;
      const my = ptIn[1] + (ptOut[1] - ptIn[1]) * mid;
      if (insideBoundary(mx, my, shape, radiusM, polyXY)) lo = mid;
      else hi = mid;
    }
    return [ptIn[0] + (ptOut[0] - ptIn[0]) * lo, ptIn[1] + (ptOut[1] - ptIn[1]) * lo];
  };

  if (inA && !inB) return [a, refineEdge(a, b)];
  if (!inA && inB) return [refineEdge(b, a), b];

  const steps = 12;
  let firstIn = -1, lastIn = -1;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (insideBoundary(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, shape, radiusM, polyXY)) {
      if (firstIn < 0) firstIn = t;
      lastIn = t;
    }
  }
  if (firstIn < 0) return null;
  const pMid1 = [a[0] + (b[0] - a[0]) * firstIn, a[1] + (b[1] - a[1]) * firstIn];
  const pMid2 = [a[0] + (b[0] - a[0]) * lastIn, a[1] + (b[1] - a[1]) * lastIn];
  return [refineEdge(pMid1, a), refineEdge(pMid2, b)];
}

export function clipLineToBoundary(line, shape, radiusM, polyXY) {
  if (!line || line.length < 2) return [];
  const pieces = [];
  let cur = [];
  for (let i = 0; i < line.length - 1; i++) {
    const seg = clipSegmentToBoundary(line[i], line[i + 1], shape, radiusM, polyXY);
    if (seg) {
      if (!cur.length) cur.push(seg[0]);
      cur.push(seg[1]);
    } else if (cur.length >= 2) {
      pieces.push(cur);
      cur = [];
    } else {
      cur = [];
    }
  }
  if (cur.length >= 2) pieces.push(cur);
  return pieces;
}

export function clipFeaturesToBoundary(features, shape, radiusM, polyXY) {
  features = removeSimulatedInWater(features);
  const bRing = getSiteBoundaryRing(shape, radiusM, polyXY);
  const bClosed = [...bRing, bRing[0]];
  const clipBox = [bClosed];
  const lineRadius = (shape === 'circle' || shape === 'square') && radiusM > 20 ? radiusM - 1.8 : radiusM;
  const out = [];

  for (const f of features) {
    if (f.geometry === 'Point') {
      if (insideBoundary(f.center[0], f.center[1], shape, radiusM, polyXY)) out.push(f);
      continue;
    }
    if (f.geometry === 'LineString') {
      const pcs = clipLineToBoundary(f.rings[0], shape, lineRadius, polyXY);
      for (const p of pcs) {
        out.push({ ...f, rings: [p], length: lineLengthM(p) });
      }
      continue;
    }
    // Polygon / MultiPolygon: fast reject outside, fast pass strictly inside, exact polygonClipping if straddling boundary
    const r0 = f.rings?.[0];
    if (!r0 || r0.length < 3) continue;
    let allIn = true, anyIn = false;
    for (const [x, y] of r0) {
      if (insideBoundary(x, y, shape, radiusM, polyXY)) anyIn = true;
      else allIn = false;
    }
    if (allIn) {
      out.push(f);
      continue;
    }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of r0) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (maxX < -radiusM || minX > radiusM || maxY < -radiusM || minY > radiusM) continue;
    if (!anyIn && (maxX - minX) < 120 && (maxY - minY) < 120 && Math.hypot(f.center[0], f.center[1]) > radiusM + 120) continue;

    try {
      const closedRings = f.rings.map((r) => {
        const a = r[0], b = r[r.length - 1];
        return (a[0] === b[0] && a[1] === b[1]) ? r : [...r, a];
      });
      const clipped = polygonClipping.intersection([closedRings[0]], clipBox);
      for (const poly of clipped) {
        if (poly[0]?.length >= 4) {
          out.push({ ...f, rings: poly, area: ringAreaM2(poly[0]), center: ringCentroid(poly[0]) });
        }
      }
    } catch {
      if (anyIn) out.push(f);
    }
  }
  return out;
}

const CLEARED_BLDG_LAYERS = new Set(['buildings', 'amenity-bldg', 'heritage']);

function _ptInRingLocal(px, py, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi) inside = !inside;
  }
  return inside;
}

const _plotClearCache = new WeakMap();

export function filterBuildingsOutsidePlot(features, plot) {
  if (!Array.isArray(features) || !features.length) return features || [];
  if (!plot?.placed || !Array.isArray(plot.ring) || plot.ring.length < 3) return features;

  const sig = plot.ring.map(([x, y]) => `${Math.round(x * 10)},${Math.round(y * 10)}`).join(';');
  const cached = _plotClearCache.get(features);
  if (cached && cached.sig === sig && cached.len === features.length) return cached.out;

  const pRing = plot.ring;
  let pMinX = Infinity, pMinY = Infinity, pMaxX = -Infinity, pMaxY = -Infinity;
  for (const [px, py] of pRing) {
    if (px < pMinX) pMinX = px;
    if (py < pMinY) pMinY = py;
    if (px > pMaxX) pMaxX = px;
    if (py > pMaxY) pMaxY = py;
  }
  const pClosed = [...pRing, pRing[0]];
  const plotDiffPoly = [pClosed];
  const out = [];

  for (const f of features) {
    if (f.layer === 'trees') {
      const [cx, cy] = f.center || [0, 0];
      if (cx >= pMinX - 4 && cx <= pMaxX + 4 && cy >= pMinY - 4 && cy <= pMaxY + 4 && _ptInRingLocal(cx, cy, pRing)) {
        continue;
      }
      out.push(f);
      continue;
    }
    if (!CLEARED_BLDG_LAYERS.has(f.layer)) {
      out.push(f);
      continue;
    }
    const r0 = f.rings?.[0];
    if (!r0 || r0.length < 3) continue;

    let fMinX = Infinity, fMinY = Infinity, fMaxX = -Infinity, fMaxY = -Infinity;
    let allInPlot = true;
    for (const [vx, vy] of r0) {
      if (vx < fMinX) fMinX = vx;
      if (vy < fMinY) fMinY = vy;
      if (vx > fMaxX) fMaxX = vx;
      if (vy > fMaxY) fMaxY = vy;
      if (allInPlot && !_ptInRingLocal(vx, vy, pRing)) allInPlot = false;
    }
    if (fMaxX < pMinX || fMinX > pMaxX || fMaxY < pMinY || fMinY > pMaxY) {
      out.push(f);
      continue;
    }
    if (allInPlot) {
      continue; // Completely covered by graded Khu Đất Đồ Án -> remove cleanly
    }

    try {
      const closedRings = f.rings.map((r) => {
        const a = r[0], b = r[r.length - 1];
        return (a[0] === b[0] && a[1] === b[1]) ? r : [...r, a];
      });
      const diffed = polygonClipping.difference([closedRings[0], ...closedRings.slice(1)], plotDiffPoly);
      for (const poly of diffed) {
        if (poly[0]?.length >= 4) {
          const area = ringAreaM2(poly[0]);
          if (area >= 4) {
            out.push({ ...f, rings: poly, area, center: ringCentroid(poly[0]) });
          }
        }
      }
    } catch {
      if (!_ptInRingLocal(f.center?.[0] || 0, f.center?.[1] || 0, pRing)) out.push(f);
    }
  }
  _plotClearCache.set(features, { sig, len: features.length, out });
  return out;
}

export function normalizeGatlasDataset(raw, targetLat, targetLon, radiusM) {
  const features = raw.features || [];
  const originLat = raw.site?.lat ?? targetLat;
  const originLon = raw.site?.lon ?? targetLon;
  const dxShift = (originLon - targetLon) * 111320 * Math.cos((targetLat * Math.PI) / 180);
  const dyShift = (originLat - targetLat) * 111320;
  const wideR = radiusM * 1.45; // allow square corners up to sqrt(2)*R before exact clipFeaturesToBoundary()

  const normalized = [];
  for (const f of features) {
    const geom = f.geometry;
    const rings = f.rings;
    if (!rings || !rings.length) continue;
    const shifted = rings.map((r) => r.map(([x, y]) => [x + dxShift, y + dyShift]));
    const center = ringCentroid(shifted[0]);
    const isLine = geom === 'LineString';
    const dist = Math.hypot(center[0], center[1]);
    if (!isLine && dist > wideR) continue;
    if (isLine && !shifted[0].some(([px, py]) => Math.hypot(px, py) <= wideR)) continue;

    const tags = f.tags || {};
    const props = f.properties || {};
    const layer = classifyOsmElement(tags, props);
    const { height, floors, hasExplicit } = inferHeightAndFloors(tags, props);
    const use = inferBuildingUse(tags, layer);
    const area = geom === 'Polygon' || geom === 'MultiPolygon' ? ringAreaM2(shifted[0]) : 0;
    const length = isLine ? lineLengthM(shifted[0]) : 0;
    const hw = tags.highway || props.highway || 'unclassified';
    const roadWidthM = Number(tags.width) > 0 && Number(tags.width) < 60 ? Number(tags.width) : (ROAD_WIDTH_METERS[hw] || 6);
    const th = fnvHash(String(f.id || `${center[0]},${center[1]}`));
    const rawYear = Number(props.year || tags.start_date || 0);
    const hasExplicitYear = Number.isFinite(rawYear) && rawYear >= 1000 && rawYear <= 2030;

    normalized.push({
      id: f.id,
      baseId: String(f.id || '').replace(/(?:_clip\d+|_seg\d+)$/, ''),
      geometry: geom,
      rings: shifted,
      layer,
      tags,
      props,
      height,
      floors,
      hasExplicitHeight: hasExplicit,
      use,
      roadWidthM,
      treeColor: TREE_CANOPY_COLORS[th % TREE_CANOPY_COLORS.length],
      canopyR: Number(tags.diameter_crown) > 0 ? Math.min(15, Math.max(1.2, Number(tags.diameter_crown) / 2)) : 2.8,
      year: hasExplicitYear ? rawYear : 0,
      hasExplicitYear,
      area,
      length,
      center,
      name: tags.name || props.name || '',
    });
  }

  enrichBuildingsFromPoisAndLanduse(normalized);
  assignRenderHeights(normalized);
  // Synthesize lush park trees matching Web v2
  const parkTrees = synthesizeParkTrees(normalized, radiusM);
  return [...normalized, ...parkTrees];
}

export async function loadSampleSite(sampleId, lat, lon, radiusM) {
  let raw = null;
  try {
    const gzResp = await fetch(`./data/sites/${sampleId}.gatlas.gz`);
    if (gzResp.ok && typeof DecompressionStream !== 'undefined' && gzResp.body) {
      raw = await new Response(gzResp.body.pipeThrough(new DecompressionStream('gzip'))).json();
    }
  } catch {}
  if (!raw) {
    const resp = await fetch(`./data/sites/${sampleId}.gatlas`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    raw = await resp.json();
  }
  return {
    features: normalizeGatlasDataset(raw, lat, lon, radiusM),
    sourceLabel: raw.source?.attribution || 'Dữ Liệu Ghép Sẵn (Overture / OSM)',
  };
}

export async function fetchOverpassSite(lat, lon, radiusM, externalSignal = null) {
  const r = Math.min(2500, Math.max(250, radiusM));
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  const fullQ = `[out:json][timeout:25][maxsize:33554432];(way["building"](around:${r},${lat},${lon});relation["building"](around:${r},${lat},${lon});way["building:part"](around:${r},${lat},${lon});way["highway"](around:${r},${lat},${lon});way["natural"="water"](around:${r},${lat},${lon});relation["natural"="water"](around:${r},${lat},${lon});way["waterway"="riverbank"](around:${r},${lat},${lon});relation["waterway"="riverbank"](around:${r},${lat},${lon});way["waterway"](around:${r},${lat},${lon});way["leisure"~"park|garden|pitch|playground|nature_reserve"](around:${r},${lat},${lon});way["landuse"~"grass|park|forest|meadow|orchard|village_green|recreation_ground"](around:${r},${lat},${lon});way["natural"~"wood|scrub|grassland"](around:${r},${lat},${lon});node["amenity"](around:${r},${lat},${lon});node["shop"](around:${r},${lat},${lon});node["natural"="tree"](around:${Math.min(1250, r)},${lat},${lon}););out body;>;out skel qt;`;
  const lightQ = `[out:json][timeout:25][maxsize:33554432];(way["highway"](around:${r},${lat},${lon});way["natural"="water"](around:${r},${lat},${lon});relation["natural"="water"](around:${r},${lat},${lon});way["waterway"="riverbank"](around:${r},${lat},${lon});relation["waterway"="riverbank"](around:${r},${lat},${lon});way["waterway"](around:${r},${lat},${lon});way["leisure"~"park|garden|pitch|playground|nature_reserve"](around:${r},${lat},${lon});way["landuse"~"grass|park|forest|meadow|orchard|village_green|recreation_ground"](around:${r},${lat},${lon});way["natural"~"wood|scrub|grassland"](around:${r},${lat},${lon}););out body;>;out skel qt;`;
  const endpoints = [
    'https://overpass.private.coffee/api/interpreter',
    'https://overpass-api.de/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];
  const queryMirror = async (baseUrl, queryStr, timeoutMs = 14000) => {
    const ac = new AbortController();
    const tid = setTimeout(() => ac.abort(), timeoutMs);
    const onExtAbort = () => ac.abort();
    externalSignal?.addEventListener('abort', onExtAbort, { once: true });
    try {
      const resp = await fetch(`${baseUrl}?data=${encodeURIComponent(queryStr)}`, {
        method: 'GET',
        signal: ac.signal,
      });
      if (!resp.ok) throw new Error(`Overpass HTTP ${resp.status}`);
      const txt = await resp.text();
      if (!txt || txt.trimStart().startsWith('<')) throw new Error('Overpass XML/HTML error response');
      const json = JSON.parse(txt);
      if (!Array.isArray(json?.elements) || json.elements.length === 0) throw new Error('Overpass empty elements');
      const hasWaysOrBuildings = json.elements.some((el) => el.type === 'way' && (el.tags?.building || el.tags?.highway));
      if (!hasWaysOrBuildings && json.elements.length < 15) throw new Error('Overpass sparse payload');
      return json;
    } finally {
      clearTimeout(tid);
      externalSignal?.removeEventListener('abort', onExtAbort);
    }
  };

  let data = null;
  const primaryTimeout = r >= 1200 ? 18000 : 12000;
  try {
    data = await Promise.any(endpoints.slice(0, 3).map((u) => queryMirror(u, fullQ, primaryTimeout)));
  } catch {
    try {
      data = await queryMirror(endpoints[3], fullQ, 12000);
    } catch {
      // For large radii (3000-4000m+), fall back to lightweight roads+water+parks query so Overture buildings still get full context
      data = await Promise.any(endpoints.slice(0, 3).map((u) => queryMirror(u, lightQ, 14000)));
    }
  }
  const nodes = new Map();
  const ways = new Map();
  for (const el of data.elements || []) {
    if (el.type === 'node') nodes.set(el.id, [(el.lon - lon) * 111320 * cosLat, (el.lat - lat) * 111320]);
    else if (el.type === 'way' && Array.isArray(el.nodes)) ways.set(el.id, el.nodes);
  }
  const stitchWaysToRings = (wayIds) => {
    const segs = wayIds.map((wid) => ways.get(wid)).filter((nids) => nids && nids.length >= 2).map((nids) => [...nids]);
    const rings = [];
    while (segs.length) {
      const cur = segs.shift();
      let changed = true;
      while (changed && cur[0] !== cur[cur.length - 1]) {
        changed = false;
        const head = cur[0], tail = cur[cur.length - 1];
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i];
          if (s[0] === tail) { cur.push(...s.slice(1)); segs.splice(i, 1); changed = true; break; }
          if (s[s.length - 1] === tail) { cur.push(...s.slice(0, -1).reverse()); segs.splice(i, 1); changed = true; break; }
          if (s[s.length - 1] === head) { cur.unshift(...s.slice(0, -1)); segs.splice(i, 1); changed = true; break; }
          if (s[0] === head) { cur.unshift(...s.slice(1).reverse()); segs.splice(i, 1); changed = true; break; }
        }
      }
      if (cur.length >= 4 && cur[0] === cur[cur.length - 1]) {
        const xy = cur.map((nid) => nodes.get(nid)).filter(Boolean);
        if (xy.length >= 4) rings.push(xy);
      }
    }
    return rings;
  };
  const features = [];
  for (const el of data.elements || []) {
    const tags = el.tags || {};
    if (el.type === 'node' && (tags.amenity || tags.shop || tags.natural === 'tree' || tags.highway === 'bus_stop')) {
      const xy = nodes.get(el.id);
      if (!xy) continue;
      const layer = classifyOsmElement(tags, {});
      const rawY = Number(tags.start_date || 0);
      const hasExplicitYear = Number.isFinite(rawY) && rawY >= 1000 && rawY <= 2030;
      features.push({
        id: `osm-node-${el.id}`, baseId: `osm-node-${el.id}`, geometry: 'Point', rings: [[xy]], layer, tags, props: {},
        height: 7, floors: 1, hasExplicitHeight: false, use: inferBuildingUse(tags, layer), roadWidthM: 1.4,
        treeColor: TREE_CANOPY_COLORS[el.id % 3], canopyR: 2.8, year: hasExplicitYear ? rawY : 0, hasExplicitYear, area: 0, length: 0, center: xy, name: tags.name || '',
      });
    } else if (el.type === 'way' && Array.isArray(el.nodes) && el.nodes.length >= 2) {
      const ring = el.nodes.map((nid) => nodes.get(nid)).filter(Boolean);
      if (ring.length < 2) continue;
      const closed = el.nodes[0] === el.nodes[el.nodes.length - 1] && ring.length >= 4;
      const isArea = closed && (tags.building || tags.natural === 'water' || tags.waterway === 'riverbank' || tags.landuse || tags.leisure);
      const geom = isArea ? 'Polygon' : 'LineString';
      const layer = classifyOsmElement(tags, {});
      const { height, floors, hasExplicit } = inferHeightAndFloors(tags, {});
      const hw = tags.highway || 'unclassified';
      const rawY = Number(tags.start_date || 0);
      const hasExplicitYear = Number.isFinite(rawY) && rawY >= 1000 && rawY <= 2030;
      features.push({
        id: `osm-way-${el.id}`, baseId: `osm-way-${el.id}`, geometry: geom, rings: [ring], layer, tags, props: {},
        height, floors, hasExplicitHeight: hasExplicit, use: inferBuildingUse(tags, layer), roadWidthM: ROAD_WIDTH_METERS[hw] || 6,
        treeColor: '#7da86e', canopyR: 2.8, year: hasExplicitYear ? rawY : 0, hasExplicitYear,
        area: geom === 'Polygon' ? ringAreaM2(ring) : 0, length: geom === 'LineString' ? lineLengthM(ring) : 0, center: ringCentroid(ring), name: tags.name || '',
      });
    } else if (el.type === 'relation' && Array.isArray(el.members) && (tags.natural === 'water' || tags.waterway === 'riverbank' || tags.building || tags.landuse || tags.leisure)) {
      const outerIds = el.members.filter((m) => m.type === 'way' && (!m.role || m.role === 'outer')).map((m) => m.ref);
      const innerIds = el.members.filter((m) => m.type === 'way' && m.role === 'inner').map((m) => m.ref);
      const outerRings = stitchWaysToRings(outerIds);
      if (!outerRings.length) continue;
      const innerRings = stitchWaysToRings(innerIds);
      const layer = classifyOsmElement(tags, {});
      const { height, floors, hasExplicit } = inferHeightAndFloors(tags, {});
      const rawY = Number(tags.start_date || 0);
      const hasExplicitYear = Number.isFinite(rawY) && rawY >= 1000 && rawY <= 2030;
      for (let oi = 0; oi < outerRings.length; oi++) {
        const rings = oi === 0 && innerRings.length ? [outerRings[oi], ...innerRings] : [outerRings[oi]];
        const area = ringAreaM2(outerRings[oi]);
        features.push({
          id: `osm-rel-${el.id}-${oi}`, baseId: `osm-rel-${el.id}`, geometry: 'Polygon', rings, layer, tags, props: {},
          height, floors, hasExplicitHeight: hasExplicit, use: inferBuildingUse(tags, layer, area, floors, `osm-rel-${el.id}`), roadWidthM: 6,
          treeColor: '#7da86e', canopyR: 2.8, year: hasExplicitYear ? rawY : 0, hasExplicitYear,
          area, length: 0, center: ringCentroid(outerRings[oi]), name: tags.name || '',
        });
      }
    }
  }
  enrichBuildingsFromPoisAndLanduse(features);
  assignRenderHeights(features);
  const parkTrees = synthesizeParkTrees(features, radiusM);
  return { features: [...features, ...parkTrees], sourceLabel: 'OpenStreetMap Trực Tiếp (Overpass API)' };
}

const OVERTURE_PMTILES_URL = 'https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/2026-12-16.0/buildings.pmtiles';
const VIDA_PMTILES_URL = 'https://data.source.coop/vida/google-microsoft-open-buildings/pmtiles/go_ms_building_footprints.pmtiles';
let _ovPm = null;
let _vidaPm = null;

export async function fetchOvertureBuildings(lat, lon, radiusM, externalSignal = null) {
  const r = Math.min(2500, Math.max(250, radiusM));
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  const toXY = ([lng, lt]) => [(lng - lon) * 111320 * cosLat, (lt - lat) * 111320];
  const dLat = (r * 1.45) / 111320;
  const dLon = (r * 1.45) / (111320 * cosLat);

  const lon2x = (ln, z) => Math.floor(((ln + 180) / 360) * (1 << z));
  const lat2y = (lt, z) => Math.floor(((1 - Math.log(Math.tan((lt * Math.PI) / 180) + 1 / Math.cos((lt * Math.PI) / 180)) / Math.PI) / 2) * (1 << z));

  const queryArchive = async (pm, srcTag) => {
    if (externalSignal?.aborted) return [];
    const hdr = await pm.getHeader();
    const z = Math.min(14, hdr.maxZoom || 14);
    const x0 = lon2x(lon - dLon, z), x1 = lon2x(lon + dLon, z);
    const y0 = lat2y(lat + dLat, z), y1 = lat2y(lat - dLat, z);

    const tileCoords = [];
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        tileCoords.push([z, x, y]);
      }
    }
    const tiles = await Promise.all(tileCoords.slice(0, 16).map(([tz, tx, ty]) => pm.getZxy(tz, tx, ty).then((t) => ({ tz, tx, ty, t })).catch(() => null)));
    const features = [];
    const seen = new Set();
    const wideR = r * 1.45;

    for (const item of tiles) {
      if (!item?.t?.data || externalSignal?.aborted) continue;
      const vt = new VectorTile(new PbfReader(new Uint8Array(item.t.data)));
      const lyr = vt.layers.building || vt.layers.building_footprints || Object.values(vt.layers)[0];
      if (!lyr) continue;

      for (let i = 0; i < lyr.length; i++) {
        const f = lyr.feature(i);
        const p = f.properties || {};
        if (p.is_underground === true) continue;
        const gj = f.toGeoJSON(item.tx, item.ty, item.tz);
        const geom = gj?.geometry;
        if (!geom) continue;
        const polyList = geom.type === 'Polygon' ? [geom.coordinates] : geom.type === 'MultiPolygon' ? geom.coordinates : [];

        for (const polyLL of polyList) {
          if (!polyLL?.[0] || polyLL[0].length < 3) continue;
          const rings = polyLL.map((ringLL) => ringLL.map(toXY));
          const center = ringCentroid(rings[0]);
          if (Math.hypot(center[0], center[1]) > wideR) continue;
          const dedupKey = `${Math.round(center[0] * 0.5)},${Math.round(center[1] * 0.5)}`;
          if (seen.has(dedupKey)) continue;
          seen.add(dedupKey);
          const area = ringAreaM2(rings[0]);
          if (area < 6) continue;

          const hRaw = Number(p.height || 0);
          const flRaw = Number(p.num_floors || 0);
          const bClass = String(p.class || p.subtype || '').toLowerCase();
          const tags = bClass ? { building: bClass } : { building: 'yes' };
          const { height, floors, hasExplicit } = hRaw > 0
            ? { height: hRaw, floors: flRaw > 0 ? flRaw : Math.max(1, Math.round(hRaw / 3.2)), hasExplicit: true }
            : inferHeightAndFloors(tags, { floors: flRaw });

          features.push({
            id: `ov-${p.id || `${item.tx}-${item.ty}-${i}-${features.length}`}`,
            baseId: `ov-${p.id || features.length}`,
            geometry: 'Polygon',
            rings,
            layer: 'buildings',
            tags,
            props: p,
            height,
            floors,
            hasExplicitHeight: hasExplicit,
            use: inferBuildingUse(tags, 'buildings', area, floors, `ov-${p.id || `${item.tx}-${item.ty}-${i}`}`),
            roadWidthM: 6,
            treeColor: '#7da86e',
            canopyR: 2.8,
            year: 0,
            hasExplicitYear: false,
            area,
            length: 0,
            center,
            name: '',
          });
        }
      }
    }
    return { features, srcTag };
  };

  if (!_ovPm) _ovPm = new PMTiles(OVERTURE_PMTILES_URL);
  if (!_vidaPm) _vidaPm = new PMTiles(VIDA_PMTILES_URL);
  const [ovRes, vdRes] = await Promise.allSettled([
    queryArchive(_ovPm, 'Overture Maps (Google/Microsoft/OSM)'),
    queryArchive(_vidaPm, 'Google + Microsoft Open Buildings'),
  ]);
  const ovF = ovRes.status === 'fulfilled' && ovRes.value?.features?.length ? ovRes.value.features : [];
  const vdF = vdRes.status === 'fulfilled' && vdRes.value?.features?.length ? vdRes.value.features : [];
  let combined = [];
  if (ovF.length && vdF.length) {
    combined = mergeFeaturesUnique(ovF, vdF, r);
  } else {
    combined = ovF.length ? ovF : vdF;
  }
  if (combined.length) {
    enrichBuildingsFromPoisAndLanduse(combined);
    assignRenderHeights(combined);
    const label = ovF.length && vdF.length
      ? 'Overture + Google + Microsoft Open Buildings'
      : (ovF.length ? 'Overture Maps (Google/Microsoft/OSM)' : 'Google + Microsoft Open Buildings');
    return { features: combined, sourceLabel: label };
  }

  return { features: [], sourceLabel: '' };
}

export function buildFeaturesFromMapTiles(map, lat, lon, radiusM) {
  if (!map || typeof map.querySourceFeatures !== 'function') return null;
  const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
  const toXY = ([lng, lt]) => [(lng - lon) * 111320 * cosLat, (lt - lat) * 111320];
  const wideR = radiusM * 1.45;
  const seen = new Set();
  const features = [];

  const addPoly = (ringsLL, layer, props, use, tags = {}) => {
    if (!ringsLL?.length || !ringsLL[0] || ringsLL[0].length < 3) return;
    const rings = ringsLL.map((r) => r.map(toXY));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of rings[0]) {
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
    if (maxX < -wideR || minX > wideR || maxY < -wideR || minY > wideR) return;
    const center = ringCentroid(rings[0]);
    const key = `${layer}:${Math.round(center[0] * 2)},${Math.round(center[1] * 2)}:${rings[0].length}`;
    if (seen.has(key)) return;
    seen.add(key);
    const area = ringAreaM2(rings[0]);
    if (area < 4) return;
    const h = Number(props.render_height || props.height || 0);
    const levels = Number(props['building:levels'] || 0);
    const { height, floors, hasExplicit } = h > 0
      ? { height: h, floors: Math.max(1, Math.round(h / 3.2)), hasExplicit: true }
      : inferHeightAndFloors(tags, { ...props, height: h, floors: levels });
    features.push({
      id: `mvt-${layer}-${features.length}`,
      baseId: `mvt-${layer}-${features.length}`,
      geometry: 'Polygon',
      rings,
      layer,
      tags,
      props,
      height,
      floors,
      hasExplicitHeight: hasExplicit,
      use,
      roadWidthM: 6,
      treeColor: TREE_CANOPY_COLORS[features.length % TREE_CANOPY_COLORS.length],
      canopyR: 2.8,
      year: 0,
      hasExplicitYear: false,
      area,
      length: 0,
      center,
      name: props.name || '',
    });
  };

  const addLine = (coordsLL, layer, roadWidthM, props = {}, tags = {}) => {
    if (!coordsLL || coordsLL.length < 2) return;
    const ring = coordsLL.map(toXY);
    if (!ring.some(([px, py]) => Math.hypot(px, py) <= wideR)) return;
    const center = ringCentroid(ring);
    const key = `${layer}:${Math.round(center[0])},${Math.round(center[1])}:${ring.length}`;
    if (seen.has(key)) return;
    seen.add(key);
    features.push({
      id: `mvt-${layer}-${features.length}`,
      baseId: `mvt-${layer}-${features.length}`,
      geometry: 'LineString',
      rings: [ring],
      layer,
      tags,
      props,
      height: 0,
      floors: 0,
      hasExplicitHeight: false,
      use: layer === 'water' ? 'water' : 'road',
      roadWidthM,
      treeColor: '#7da86e',
      canopyR: 2.8,
      year: 0,
      hasExplicitYear: false,
      area: 0,
      length: lineLengthM(ring),
      center,
      name: props.name || '',
    });
  };

  const queryLayer = (sourceLayer) => {
    try { return map.querySourceFeatures('openmaptiles', { sourceLayer }) || []; } catch { return []; }
  };

  for (const f of queryLayer('building')) {
    const g = f.geometry, p = f.properties || {};
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
    for (const poly of polys) addPoly(poly, 'buildings', p, 'residential', { building: 'yes' });
  }
  for (const f of queryLayer('transportation')) {
    const g = f.geometry, p = f.properties || {};
    if (!g) continue;
    const cls = p.class || 'minor';
    const isFoot = cls === 'path' || cls === 'track' || cls === 'pedestrian';
    const isPrimary = cls === 'motorway' || cls === 'trunk' || cls === 'primary' || cls === 'secondary';
    const layer = isFoot ? 'walkways' : (isPrimary ? 'roads-primary' : 'roads');
    const widthM = ROAD_WIDTH_METERS[cls] || (isFoot ? 2.2 : 6.5);
    const lines = g.type === 'LineString' ? [g.coordinates] : (g.type === 'MultiLineString' ? g.coordinates : []);
    for (const ln of lines) addLine(ln, layer, widthM, p, { highway: cls });
  }
  for (const f of queryLayer('water')) {
    const g = f.geometry, p = f.properties || {};
    if (!g) continue;
    const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
    for (const poly of polys) addPoly(poly, 'water', p, 'water', { natural: 'water' });
  }
  for (const f of queryLayer('waterway')) {
    const g = f.geometry, p = f.properties || {};
    if (!g) continue;
    const lines = g.type === 'LineString' ? [g.coordinates] : (g.type === 'MultiLineString' ? g.coordinates : []);
    for (const ln of lines) addLine(ln, 'water', 8, p, { waterway: p.class || 'river' });
  }
  for (const sl of ['park', 'landcover', 'landuse']) {
    for (const f of queryLayer(sl)) {
      const g = f.geometry, p = f.properties || {};
      const cls = String(p.class || p.subclass || '');
      if (sl !== 'park' && !/park|grass|wood|forest|garden|recreation/.test(cls)) continue;
      if (!g) continue;
      const polys = g.type === 'Polygon' ? [g.coordinates] : (g.type === 'MultiPolygon' ? g.coordinates : []);
      for (const poly of polys) addPoly(poly, 'green', p, 'park', { leisure: 'park' });
    }
  }

  const bldgCount = features.filter((x) => x.layer === 'buildings').length;
  if (bldgCount === 0 && features.length < 5) return null;
  assignRenderHeights(features);
  const parkTrees = synthesizeParkTrees(features, radiusM);
  return {
    features: [...features, ...parkTrees],
    sourceLabel: 'OpenFreeMap / OpenMapTiles Vector Tiles (OSM Thực Tế)',
  };
}

export function mergeFeaturesUnique(primaryFeatures, extraFeatures, radiusM = 500) {
  if (!extraFeatures?.length) return primaryFeatures || [];
  if (!primaryFeatures?.length) return extraFeatures;
  const out = [...primaryFeatures];

  const bGrid = new Map();
  const addBGrid = (pt) => {
    const k = `${Math.floor(pt[0] / 10)},${Math.floor(pt[1] / 10)}`;
    if (!bGrid.has(k)) bGrid.set(k, []);
    bGrid.get(k).push(pt);
  };
  const nearBldg = (pt, threshM = 7) => {
    const gx = Math.floor(pt[0] / 10), gy = Math.floor(pt[1] / 10);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const cell = bGrid.get(`${gx + dx},${gy + dy}`);
        if (!cell) continue;
        for (const c of cell) {
          if (Math.hypot(c[0] - pt[0], c[1] - pt[1]) < threshM) return true;
        }
      }
    }
    return false;
  };
  for (const f of primaryFeatures) {
    if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') addBGrid(f.center);
  }
  const greenCenters = primaryFeatures.filter((f) => f.layer === 'green').map((f) => f.center);
  const waterCenters = primaryFeatures.filter((f) => f.layer === 'water' && f.geometry === 'Polygon').map((f) => f.center);

  const nearAny = (pt, arr, threshM) => arr.some((c) => Math.hypot(c[0] - pt[0], c[1] - pt[1]) < threshM);

  for (const ef of extraFeatures) {
    if (ef.layer === 'buildings') {
      if (!nearBldg(ef.center, 7)) {
        addBGrid(ef.center);
        out.push(ef);
      }
    } else if (ef.layer === 'green') {
      if (!nearAny(ef.center, greenCenters, 18)) {
        greenCenters.push(ef.center);
        out.push(ef);
      }
    } else if (ef.layer === 'water') {
      if (ef.geometry === 'Polygon') {
        if (!waterCenters.some((c) => Math.hypot(c[0] - ef.center[0], c[1] - ef.center[1]) < 8)) {
          waterCenters.push(ef.center);
          out.push(ef);
        }
      } else if (!nearAny(ef.center, waterCenters, 25)) {
        out.push(ef);
      }
    }
  }
  const rowHouses = interpolateRowHouses(out, radiusM);
  const withRowHouses = rowHouses.length ? [...out, ...rowHouses] : out;
  const extraTrees = synthesizeParkTrees(withRowHouses, radiusM).filter(
    (t) => !withRowHouses.some((x) => x.layer === 'trees' && Math.hypot(x.center[0] - t.center[0], x.center[1] - t.center[1]) < 6.5)
  );
  return removeSimulatedInWater([...withRowHouses, ...extraTrees]);
}

export function removeSimulatedInWater(features) {
  const waterBoxes = features
    .filter((w) => w.layer === 'water' && w.geometry === 'Polygon' && w.rings?.[0]?.length >= 3)
    .map((w) => {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const [x, y] of w.rings[0]) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      return { rings: w.rings, minX, maxX, minY, maxY };
    });
  const waterLines = features.filter((w) => w.layer === 'water' && w.geometry === 'LineString' && w.rings?.[0]?.length >= 2);
  if (!waterBoxes.length && !waterLines.length) return features;
  const inWater = (x, y) => {
    for (const wb of waterBoxes) {
      if (x < wb.minX - 3 || x > wb.maxX + 3 || y < wb.minY - 3 || y > wb.maxY + 3) continue;
      if (!pointInRing(x, y, wb.rings[0])) continue;
      let inHole = false;
      for (let hi = 1; hi < wb.rings.length; hi++) {
        if (pointInRing(x, y, wb.rings[hi])) { inHole = true; break; }
      }
      if (!inHole) return true;
    }
    for (const wl of waterLines) {
      const line = wl.rings[0];
      const hw = Math.max(4, (wl.roadWidthM || 8) * 0.5 + 3.5);
      for (let i = 0; i < line.length - 1; i++) {
        const [x1, y1] = line[i], [x2, y2] = line[i + 1];
        const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
        if (l2 < 1) continue;
        const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l2));
        if (Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy)) < hw) return true;
      }
    }
    return false;
  };
  return features.filter((f) => {
    const isSim = f.tags?.simulated === 'true' || String(f.id || '').startsWith('bldg-rh-') || String(f.id || '').startsWith('green-grove-') || String(f.id || '').startsWith('tree-sim-') || String(f.id || '').startsWith('tree-st-') || String(f.id || '').startsWith('tree-gv-');
    if (!isSim || !f.center) return true;
    return !inWater(f.center[0], f.center[1]);
  });
}

export function generateSyntheticDemoSite(radiusM) {
  const features = [];
  const step = 95;
  for (let gx = -radiusM + 80; gx <= radiusM - 80; gx += step) {
    features.push({ id: `demo-rx-${gx}`, baseId: `demo-rx-${gx}`, geometry: 'LineString', rings: [[[gx, -radiusM], [gx, radiusM]]], layer: Math.abs(gx) < 100 ? 'roads-primary' : 'roads', tags: { highway: Math.abs(gx) < 100 ? 'primary' : 'residential' }, props: {}, height: 0, floors: 0, hasExplicitHeight: false, use: 'road', roadWidthM: Math.abs(gx) < 100 ? 14 : 6, year: 2020, area: 0, length: radiusM * 2, center: [gx, 0], name: 'Đường Quy Hoạch' });
    features.push({ id: `demo-ry-${gx}`, baseId: `demo-ry-${gx}`, geometry: 'LineString', rings: [[[-radiusM, gx], [radiusM, gx]]], layer: Math.abs(gx) < 100 ? 'roads-primary' : 'roads', tags: { highway: Math.abs(gx) < 100 ? 'primary' : 'residential' }, props: {}, height: 0, floors: 0, hasExplicitHeight: false, use: 'road', roadWidthM: Math.abs(gx) < 100 ? 14 : 6, year: 2020, area: 0, length: radiusM * 2, center: [0, gx], name: 'Phố Ngang' });
    for (let gy = -radiusM + 80; gy <= radiusM - 80; gy += step) {
      if (Math.hypot(gx, gy) > radiusM * 0.92) continue;
      if (Math.abs(gx) < 55 && Math.abs(gy) < 55) {
        features.push({ id: `demo-park-${gx}-${gy}`, baseId: `demo-park-${gx}-${gy}`, geometry: 'Polygon', rings: [[[gx + 8, gy + 8], [gx + 75, gy + 8], [gx + 75, gy + 75], [gx + 8, gy + 75]]], layer: 'green', tags: { leisure: 'park' }, props: {}, height: 0, floors: 0, use: 'park', area: 4489, length: 0, center: [gx + 40, gy + 40], name: 'Công Viên Trung Tâm' });
        continue;
      }
      const w = 26 + ((Math.abs(gx * 7 + gy) % 5) * 6), d = 22 + ((Math.abs(gx + gy * 11) % 4) * 5);
      const floors = 2 + (Math.abs(gx + gy) % 9);
      const ring = [[gx + 14, gy + 14], [gx + 14 + w, gy + 14], [gx + 14 + w, gy + 14 + d], [gx + 14, gy + 14 + d]];
      features.push({ id: `demo-b-${gx}-${gy}`, baseId: `demo-b-${gx}-${gy}`, geometry: 'Polygon', rings: [ring], layer: 'buildings', tags: { building: 'yes' }, props: {}, height: floors * 3.2, floors, hasExplicitHeight: true, use: (Math.abs(gx + gy) % 3 === 0) ? 'commercial' : 'residential', year: 2005, area: w * d, length: 0, center: [gx + 14 + w / 2, gy + 14 + d / 2], name: '' });
    }
  }
  return { features: [...features, ...synthesizeParkTrees(features, radiusM)], sourceLabel: 'Bản Mẫu Đô Thị Minh Họa' };
}

function multiPolygonArea(mp) {
  let tot = 0;
  for (const poly of mp || []) {
    if (!poly[0]) continue;
    tot += ringAreaM2(poly[0]);
    for (let i = 1; i < poly.length; i++) tot -= ringAreaM2(poly[i]);
  }
  return Math.max(0, tot);
}

// Exact Web v2 computeMetrics (96-gon site area, deduplicated IDs, polygonClipping union BCR & GFA/FAR)
export function computeSiteMetrics(features, radiusM = 500) {
  // 96-vertex site area (R=500 -> 784,838 m²)
  const siteAreaM2 = 0.5 * 96 * radiusM * radiusM * Math.sin((2 * Math.PI) / 96);

  const uniqueBldgs = new Map();
  const bldgPolys = [];
  let greenM2 = 0;
  let waterM2 = 0;
  let roadM = 0;
  let walkM = 0;
  let poiCount = 0;
  let maxHeight = 0;
  let sumHeight = 0;
  let heightKnownCount = 0;

  const heightBins = { '<6 m': 0, '6–12 m': 0, '12–24 m': 0, '24–45 m': 0, '≥45 m': 0 };
  const useAreas = { residential: 0, commercial: 0, civic: 0, heritage: 0, mixed: 0 };
  const floorBins = { '1F': 0, '2F': 0, '3–4F': 0, '5–9F': 0, '≥10F': 0 };

  for (const f of features) {
    if (f.layer === 'buildings' || f.layer === 'amenity-bldg' || f.layer === 'heritage') {
      const uid = f.baseId || f.id;
      const prev = uniqueBldgs.get(uid);
      const fl = f.floors > 0 ? f.floors : (f.height > 0 ? Math.max(1, Math.round(f.height / 3.2)) : 1);
      if (prev) {
        prev.area += f.area;
      } else {
        uniqueBldgs.set(uid, { area: f.area, height: f.height, floors: fl, hasH: f.hasExplicitHeight, use: f.use, layer: f.layer });
      }
      if (f.rings?.[0]?.length >= 3) {
        bldgPolys.push([f.rings[0]]);
      }
    } else if (f.layer === 'green') {
      greenM2 += f.area;
    } else if (f.layer === 'water') {
      waterM2 += f.area;
    } else if (f.layer === 'roads' || f.layer === 'roads-primary') {
      roadM += f.length;
    } else if (f.layer === 'walk' || f.layer === 'cycle') {
      walkM += f.length;
    } else if (f.layer === 'business' || f.layer === 'facility' || f.layer === 'transit') {
      poiCount++;
    }
  }

  let rawFootprint = 0;
  let gfaM2 = 0;
  for (const b of uniqueBldgs.values()) {
    rawFootprint += b.area;
    gfaM2 += b.area * b.floors;
    if (b.height > 0) {
      heightKnownCount++;
      sumHeight += b.height;
      if (b.height > maxHeight) maxHeight = b.height;
      if (b.height < 6) heightBins['<6 m']++;
      else if (b.height < 12) heightBins['6–12 m']++;
      else if (b.height < 24) heightBins['12–24 m']++;
      else if (b.height < 45) heightBins['24–45 m']++;
      else heightBins['≥45 m']++;
    }
    if (b.floors < 2) floorBins['1F']++;
    else if (b.floors < 3) floorBins['2F']++;
    else if (b.floors < 5) floorBins['3–4F']++;
    else if (b.floors < 10) floorBins['5–9F']++;
    else floorBins['≥10F']++;

    if (b.layer === 'heritage' || b.use === 'public') useAreas.civic += b.area;
    else if (b.use === 'commercial' || b.use === 'office') useAreas.commercial += b.area;
    else if (b.use === 'mixed') useAreas.mixed += b.area;
    else useAreas.residential += b.area;
  }

  // Exact polygonClipping.union in chunks for accurate BCR without self-overlap double counting
  let unionFootprint = rawFootprint;
  try {
    if (bldgPolys.length > 0 && bldgPolys.length <= 4000) {
      const u = polygonClipping.union(...bldgPolys);
      unionFootprint = multiPolygonArea(u);
    }
  } catch {
    unionFootprint = rawFootprint;
  }

  const bcr = siteAreaM2 > 0 ? Math.min(85, (unionFootprint / siteAreaM2) * 100) : 0;
  const far = siteAreaM2 > 0 ? gfaM2 / siteAreaM2 : 0;
  const greenPct = siteAreaM2 > 0 ? Math.min(100, (greenM2 / siteAreaM2) * 100) : 0;
  const waterPct = siteAreaM2 > 0 ? Math.min(100, (waterM2 / siteAreaM2) * 100) : 0;

  return {
    siteAreaM2,
    bldgCount: uniqueBldgs.size,
    heightKnownCount,
    footprintM2: unionFootprint,
    gfaM2,
    bcr,
    far,
    avgHeight: heightKnownCount ? sumHeight / heightKnownCount : 10,
    maxHeight,
    greenM2,
    waterM2,
    roadM: roadM + walkM,
    motorRoadM: roadM,
    walkM,
    poiCount,
    greenPct,
    waterPct,
    heightBins,
    floorBins,
    useAreas,
  };
}
