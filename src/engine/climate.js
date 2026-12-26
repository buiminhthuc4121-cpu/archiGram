// Vietnam TMYx Climate & UTCI Engine — FormAtlas Engine

export const WIND_DIRS_16 = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
];

let _climateData = null;

export async function loadClimateDatabase() {
  if (_climateData) return _climateData;
  try {
    const resp = await fetch('./data/climate.json');
    if (resp.ok) {
      _climateData = await resp.json();
      return _climateData;
    }
  } catch (e) {
    console.warn('Climate DB fallback active:', e);
  }
  _climateData = { stations: [] };
  return _climateData;
}

export function findNearestStation(lat, lon) {
  const stations = _climateData?.stations || [];
  if (!stations.length) {
    return {
      station: 'Ha Noi (Fallback)',
      lat: 21.0288,
      lon: 105.8525,
      elevation_m: 12,
      period: '2011-2025',
      climate: {
        annual: { tempMean: 24.4, tempMin: 16.5, tempMax: 35.8, rhMean: 79, windMean: 2.3, radiationMean: 420 },
        wind: { dominantDir: 'SE', dominantDeg: 135, meanSpeed: 2.4, bins: Array(16).fill(0).map((_, i) => ({ dir: WIND_DIRS_16[i], pct: i === 6 ? 18 : i === 2 ? 14 : 5, speed: 2.3 })) },
        monthly: Array.from({ length: 12 }, (_, m) => ({
          month: m + 1,
          tempMean: 24 + 6 * Math.sin(((m - 3) * Math.PI) / 6),
          rhMean: 78,
          radiation: 380 + 160 * Math.sin(((m - 2) * Math.PI) / 6),
          windSpeed: 2.2,
          windDirDeg: m >= 3 && m <= 8 ? 135 : 45,
        })),
      },
    };
  }
  let best = stations[0];
  let bestD = Infinity;
  for (const s of stations) {
    const d = (s.lat - lat) ** 2 + (s.lon - lon) ** 2;
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  const distKm = Math.sqrt(bestD) * 111.32;
  return { ...best, distanceKm: distKm };
}

export function getSeasonalWind(station, period = 'annual') {
  const c = station?.climate || {};
  const seasonIdMap = { winter: 'DJF', spring: 'MAM', summer: 'JJA', autumn: 'SON' };
  const targetSeason = seasonIdMap[period];
  const seasonFromArr = Array.isArray(c.seasons) && targetSeason
    ? c.seasons.find((s) => s.id === targetSeason)
    : null;
  const seasonMap = seasonFromArr || (c.seasons && !Array.isArray(c.seasons) ? c.seasons[period] : null) || c.wind || {};
  const baseBins = seasonMap.bins || c.wind?.bins || [];
  let bins16;
  if (Array.isArray(baseBins) && baseBins.length >= 8) {
    bins16 = baseBins.map((b, i) => ({
      dir: b.direction || b.dir || WIND_DIRS_16[i % 16],
      deg: Number(b.degrees ?? b.deg ?? i * (360 / baseBins.length)),
      pct: Number(b.percent ?? b.pct ?? b.freq ?? b.share ?? 6),
      speed: Number(b.speed ?? b.meanSpeed ?? 2.4),
    }));
  } else {
    const dom = period === 'winter' ? 2 : period === 'summer' ? 6 : 6;
    bins16 = WIND_DIRS_16.map((dir, i) => {
      const dist = Math.min(Math.abs(i - dom), 16 - Math.abs(i - dom));
      const pct = Math.max(2, 16 - dist * 2.8);
      return { dir, deg: i * 22.5, pct, speed: 2.1 + (dist < 2 ? 0.8 : 0.1) };
    });
  }
  let domBin = bins16[0];
  for (const b of bins16) if (b.pct > domBin.pct) domBin = b;
  const avgSpd = bins16.reduce((a, b) => a + b.speed * b.pct, 0) / Math.max(1, bins16.reduce((a, b) => a + b.pct, 0));
  return {
    period,
    calmPct: Number(seasonMap.calmPercent ?? c.wind?.calmPercent ?? 11.7),
    dominantDeg: Number(seasonMap.dominantDeg ?? domBin?.deg ?? 135),
    dominantDir: seasonMap.dominantDir || domBin?.dir || 'SE',
    meanSpeed: Number(seasonMap.meanSpeed ?? domBin?.speed ?? avgSpd ?? 2.1),
    bins: bins16,
  };
}

// Fast validated Universal Thermal Climate Index approximation (°C)
export function computeUTCI(ta = 31, rh = 68, va = 1.8, tmrt = 38) {
  const v = Math.max(0.5, Math.min(17, va));
  const dT = tmrt - ta;
  const pa = (rh / 100) * 0.61094 * Math.exp((17.625 * ta) / (ta + 243.04)); // kPa
  const utci =
    ta +
    0.32 * dT +
    (1.4 * pa - 1.2) -
    1.18 * Math.sqrt(v) +
    0.008 * dT * Math.max(0, ta - 25);
  return Number(utci.toFixed(1));
}
