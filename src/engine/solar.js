// Exact Solar Geometry, Shadow Wall+Roof Extrusion & Day/Night Filter — Web v2 Parity

const DEG = Math.PI / 180;
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export const SEASONS = {
  spring: '2026-03-20',
  summer: '2026-06-21',
  autumn: '2026-09-22',
  winter: '2026-12-21',
};

export const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

export function daysInMonth(year, month) {
  const m = clamp(Math.trunc(Number(month) || 6), 1, 12);
  if (m === 2 && ((year % 4 === 0 && year % 100 !== 0) || year % 400 === 0)) return 29;
  return MONTH_DAYS[m - 1];
}

export function formatSolarClock(hour) {
  const h = clamp(Number.isFinite(Number(hour)) ? Number(hour) : 14, 0, 24);
  const mins = Math.round(h * 60) % 1440;
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

export function computeSolarPosition(dateStr = '2026-06-21', hour = 14, lat = 21.0288, lon = 105.8525, tz = 7) {
  const base = new Date(`${dateStr}T00:00:00Z`);
  const ms = (Number.isFinite(base.getTime()) ? base.getTime() : Date.UTC(2026, 5, 21)) + (hour - tz) * 36e5;
  const u = new Date(ms);
  const yStart = Date.UTC(u.getUTCFullYear(), 0, 0);
  const dStart = Date.UTC(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate());
  const doy = Math.floor((dStart - yStart) / 864e5);
  const frac = (u.getUTCHours() + u.getUTCMinutes() / 60 - 12) / 24;
  const gamma = (2 * Math.PI / 365) * (doy - 1 + frac);

  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));

  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);

  const tst = hour * 60 + eqTime + 4 * lon - 60 * tz;
  const ha = ((tst / 4) - 180) * DEG;
  const latR = lat * DEG;

  const east = -Math.cos(decl) * Math.sin(ha);
  const north = Math.cos(latR) * Math.sin(decl) - Math.sin(latR) * Math.cos(decl) * Math.cos(ha);
  const up = Math.sin(latR) * Math.sin(decl) + Math.cos(latR) * Math.cos(decl) * Math.cos(ha);

  const alt = Math.asin(clamp(up, -1, 1)) / DEG;
  const az = (Math.atan2(east, north) / DEG + 360) % 360;

  // Web v2 computeShadowVector exact formula: ratio = clamp(1 / tan(max(0.5, alt)), 0, 3.2)
  const ratio = alt > 0.5 ? clamp(1 / Math.tan(Math.max(0.5, alt) * DEG), 0, 3.2) : 0;
  const dxPerM = alt > 0.5 ? -Math.sin(az * DEG) * ratio : 0;
  const dyPerM = alt > 0.5 ? -Math.cos(az * DEG) * ratio : 0; // North (+Y) metric offset pointing away from sun

  return {
    alt,
    az,
    east,
    north,
    up,
    ratio,
    shadowDxPerM: dxPerM,
    shadowDyPerM: dyPerM,
    hour,
    clock: formatSolarClock(hour),
  };
}

export function computeDayNightFilter(alt, enabled = false) {
  if (!enabled) return 'none';
  if (alt >= 22) return 'brightness(1) contrast(1) saturate(1)';
  if (alt > 4) {
    const k = (22 - alt) / 18;
    return `brightness(${(1 - 0.14 * k).toFixed(3)}) contrast(${(1 + 0.05 * k).toFixed(3)}) sepia(${(0.18 * k).toFixed(3)}) saturate(${(1 + 0.08 * k).toFixed(3)})`;
  }
  const n = clamp((4 - alt) / 12, 0, 1);
  return `brightness(${(0.76 - 0.14 * n).toFixed(3)}) contrast(1.08) saturate(0.78)`;
}

// Exact Web v2 buildVectorScene shadow extrusion (roof + wall quads)
export function projectShadowPolygon(ring, heightM, sun) {
  if (!sun || sun.alt <= 0.5 || !ring || ring.length < 3) return null;
  const A = clamp(heightM || 10, 1, 300);
  const L = sun.shadowDxPerM * A;
  const k = sun.shadowDyPerM * A;
  if (Math.hypot(L, k) < 0.25) return null;

  const polys = [];
  // Shifted roof polygon
  polys.push(ring.map(([x, y]) => [x + L, y + k]));

  // Signed shoelace area sign
  let area2 = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    area2 += x1 * y2 - x2 * y1;
  }
  const H = area2 >= 0 ? 1 : -1;

  for (let i = 0; i < ring.length; i++) {
    const E = ring[i];
    const U = ring[(i + 1) % ring.length];
    const G = U[0] - E[0];
    const J = U[1] - E[1];
    if (H * (J * L - G * k) > 0.01) {
      polys.push([E, U, [U[0] + L, U[1] + k], [E[0] + L, E[1] + k]]);
    }
  }
  return polys;
}
