import type { CityHub } from './types';

export interface RoadSample {
  segmentId: string;
  t: number; // 0..1 along its segment
  x: number;
  z: number;
  tx: number;
  tz: number;
  nx: number; // right normal in XZ
  nz: number;
  heading: number; // atan2(tx, tz) matching +Z forward in Three.js
  lengthSoFar: number;
}

export interface RoadSegment {
  id: string;
  name: string;
  highwayCode: string;
  fromCityId: string;
  toCityId: string;
  speedLimitKmh: number;
  isBridge?: boolean;
  bridgeRange?: [number, number];
  samples: RoadSample[];
  lengthM: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ServiceStationDef {
  id: string;
  kind: 'fuel' | 'wash';
  name: string;
  segmentId: string;
  splineT: number;
  side: 1 | -1;
  pos: { x: number; z: number; heading: number };
}

export const ROAD_HALF_WIDTH = 9.5;
export const LANE_OFFSET = 3.8;

/** Real Turkey geographic projection centered around Marmara / Central Anatolia */
export const MAP_REF_LAT = 39.85;
export const MAP_REF_LON = 29.85;
export const MAP_SCALE_X = 340;
export const MAP_SCALE_Z = 440;

export const WORLD_BOUNDS = {
  minX: -1450,
  maxX: 1500,
  minZ: -1020,
  maxZ: 1120,
};

export function latLonToWorld(lat: number, lon: number): { x: number; z: number } {
  return {
    x: Math.round((lon - MAP_REF_LON) * MAP_SCALE_X),
    z: Math.round(-(lat - MAP_REF_LAT) * MAP_SCALE_Z),
  };
}

export function worldToLatLon(x: number, z: number): { lat: number; lon: number } {
  return {
    lat: MAP_REF_LAT - z / MAP_SCALE_Z,
    lon: MAP_REF_LON + x / MAP_SCALE_X,
  };
}

function catmullRom(p0: number, p1: number, p2: number, p3: number, u: number): number {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * u +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * u3)
  );
}

/** 7 Real Turkish Provinces positioned using their geographic latitude & longitude */
function makeCity(
  id: string,
  name: string,
  district: string,
  plateCode: string,
  accentColor: string,
  lat: number,
  lon: number,
  bayAngleRad: number,
  splineT: number
): CityHub {
  const pt = latLonToWorld(lat, lon);
  const plazaRadius = 26;
  const bayDist = 38;
  const depotDist = 54;
  const bayX = pt.x + Math.sin(bayAngleRad) * bayDist;
  const bayZ = pt.z + Math.cos(bayAngleRad) * bayDist;
  const depotX = pt.x + Math.sin(bayAngleRad) * depotDist;
  const depotZ = pt.z + Math.cos(bayAngleRad) * depotDist;
  const heading = bayAngleRad + Math.PI * 0.5;
  return {
    id,
    name,
    district,
    plateCode,
    accentColor,
    lat,
    lon,
    x: pt.x,
    z: pt.z,
    plazaRadius,
    splineT,
    side: 1,
    bayPos: { x: bayX, z: bayZ, heading },
    depotPos: { x: depotX, z: depotZ, heading },
  };
}

export const CITY_HUBS: CityHub[] = [
  makeCity('tekirdag', 'Tekirdağ', 'Trakya Sahil Terminali', '59', '#06b6d4', 40.9781, 27.5110, Math.PI * 1.11, 0.0),
  makeCity('istanbul', 'İstanbul', 'Kadıköy / Boğaz Merkezi', '34', '#f59e0b', 41.0082, 28.9784, -Math.PI * 0.06, 0.14),
  makeCity('kocaeli', 'Kocaeli', 'İzmit Körfez Lojistik', '41', '#14b8a6', 40.7653, 29.9408, Math.PI * 0.92, 0.28),
  makeCity('bursa', 'Bursa', 'Uludağ Sanayi Üssü', '16', '#22c55e', 40.1885, 29.0610, Math.PI * 1.25, 0.42),
  makeCity('eskisehir', 'Eskişehir', 'Anadolu Kavşak Deposu', '26', '#a855f7', 39.7767, 30.5206, 0.0, 0.58),
  makeCity('izmir', 'İzmir', 'Ege Liman Terminali', '35', '#3b82f6', 38.4237, 27.1428, Math.PI * 0.03, 0.74),
  makeCity('ankara', 'Ankara', 'Başkent Kargo Merkezi', '06', '#ef4444', 39.9334, 32.8597, Math.PI * 0.42, 0.88),
];

export function getCityById(id: string): CityHub {
  return CITY_HUBS.find((c) => c.id === id) ?? CITY_HUBS[0];
}

function buildOpenSegment(
  id: string,
  name: string,
  highwayCode: string,
  fromCityId: string,
  toCityId: string,
  waypoints: Array<[number, number]>,
  speedLimitKmh: number,
  isBridge?: boolean,
  bridgeRange?: [number, number]
): RoadSegment {
  const from = getCityById(fromCityId);
  const to = getCityById(toCityId);
  const pts: Array<[number, number]> = [[from.x, from.z], ...waypoints, [to.x, to.z]];

  // Estimate raw length to choose smooth sample density (~1 sample per 11m)
  let approxLen = 0;
  for (let i = 1; i < pts.length; i++) {
    approxLen += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  }
  const sampleStepM = isBridge ? 3.6 : 11;
  const sampleCount = Math.max(28, Math.min(isBridge ? 140 : 110, Math.round(approxLen / sampleStepM)));

  const rawPts: Array<{ t: number; x: number; z: number }> = [];
  const segs = pts.length - 1;
  for (let i = 0; i <= sampleCount; i++) {
    const t = i / sampleCount;
    const scaled = t * segs;
    const idx = Math.min(segs - 1, Math.floor(scaled));
    const u = scaled - idx;
    const p0 = pts[Math.max(0, idx - 1)];
    const p1 = pts[idx];
    const p2 = pts[Math.min(pts.length - 1, idx + 1)];
    const p3 = pts[Math.min(pts.length - 1, idx + 2)];
    rawPts.push({
      t,
      x: catmullRom(p0[0], p1[0], p2[0], p3[0], u),
      z: catmullRom(p0[1], p1[1], p2[1], p3[1], u),
    });
  }

  let lengthSoFar = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  const samples: RoadSample[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    const prev = rawPts[Math.max(0, i - 1)];
    const curr = rawPts[i];
    const next = rawPts[Math.min(rawPts.length - 1, i + 1)];
    if (i > 0) {
      lengthSoFar += Math.hypot(curr.x - prev.x, curr.z - prev.z);
    }
    const dx = next.x - prev.x;
    const dz = next.z - prev.z;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len;
    const tz = dz / len;
    const nx = -tz;
    const nz = tx;
    minX = Math.min(minX, curr.x);
    maxX = Math.max(maxX, curr.x);
    minZ = Math.min(minZ, curr.z);
    maxZ = Math.max(maxZ, curr.z);
    samples.push({
      segmentId: id,
      t: curr.t,
      x: curr.x,
      z: curr.z,
      tx,
      tz,
      nx,
      nz,
      heading: Math.atan2(tx, tz),
      lengthSoFar,
    });
  }

  return {
    id,
    name,
    highwayCode,
    fromCityId,
    toCityId,
    speedLimitKmh,
    isBridge,
    bridgeRange,
    samples,
    lengthM: lengthSoFar,
    minX: minX - ROAD_HALF_WIDTH - 36,
    maxX: maxX + ROAD_HALF_WIDTH + 36,
    minZ: minZ - ROAD_HALF_WIDTH - 36,
    maxZ: maxZ + ROAD_HALF_WIDTH + 36,
  };
}

/**
 * 9 Interconnected Branching Inter-Province Highways across Western & Central Turkey.
 * Non-circular graph with real T-junctions, crossroads & expressways!
 */
export const ROAD_SEGMENTS: RoadSegment[] = [
  buildOpenSegment('tekirdag-istanbul', 'Trakya Otoyolu', 'O-3', 'tekirdag', 'istanbul', [[-590, -565], [-435, -550]], 110),
  buildOpenSegment('istanbul-kocaeli', 'Boğaz Köprüsü & Anadolu Otoyolu', 'O-4', 'istanbul', 'kocaeli', [[-155, -505], [-55, -460]], 90, true, [0.22, 0.56]),
  buildOpenSegment('kocaeli-bursa', 'Osmangazi Yolu', 'O-5', 'kocaeli', 'bursa', [[-80, -320], [-185, -245]], 100),
  buildOpenSegment('kocaeli-eskisehir', 'Sakarya Vadisi', 'D-650', 'kocaeli', 'eskisehir', [[165, -260], [215, -120]], 90),
  buildOpenSegment('kocaeli-ankara', 'Bolu Dağı Otoyolu', 'O-4', 'kocaeli', 'ankara', [[350, -430], [720, -310]], 120),
  buildOpenSegment('bursa-eskisehir', 'Mezitli Geçidi', 'D-200', 'bursa', 'eskisehir', [[-40, -65], [105, -20]], 90),
  buildOpenSegment('bursa-izmir', 'Ege Otoyolu', 'O-5', 'bursa', 'izmir', [[-560, 85], [-745, 360]], 110),
  buildOpenSegment('eskisehir-ankara', 'Polatlı Düzlüğü', 'D-200', 'eskisehir', 'ankara', [[560, 35], [820, 10]], 110),
  buildOpenSegment('tekirdag-izmir', 'Ege Sahil Yolu', 'D-550', 'tekirdag', 'izmir', [[-965, -110], [-1045, 290]], 90),
];

export const ROAD_SEGMENT_MAP = new Map<string, RoadSegment>(ROAD_SEGMENTS.map((s) => [s.id, s]));

export function getSegmentById(id: string): RoadSegment {
  return ROAD_SEGMENT_MAP.get(id) ?? ROAD_SEGMENTS[0];
}

export function getSegmentSampleAtT(segmentId: string, tRaw: number): RoadSample {
  const seg = getSegmentById(segmentId);
  const samples = seg.samples;
  const maxIdx = samples.length - 1;
  if (maxIdx <= 0) return samples[0];
  const t = Math.max(0, Math.min(1, tRaw));
  const f = t * maxIdx;
  const i0 = Math.min(maxIdx, Math.floor(f));
  const i1 = Math.min(maxIdx, i0 + 1);
  const frac = f - i0;
  if (frac <= 1e-5 || i0 === i1) return samples[i0];
  const a = samples[i0];
  const b = samples[i1];
  const x = a.x + (b.x - a.x) * frac;
  const z = a.z + (b.z - a.z) * frac;
  const lengthSoFar = a.lengthSoFar + (b.lengthSoFar - a.lengthSoFar) * frac;
  let tx = a.tx + (b.tx - a.tx) * frac;
  let tz = a.tz + (b.tz - a.tz) * frac;
  const tLen = Math.hypot(tx, tz) || 1;
  tx /= tLen;
  tz /= tLen;
  const nx = -tz;
  const nz = tx;
  const heading = Math.atan2(tx, tz);
  return {
    segmentId: seg.id,
    t,
    x,
    z,
    tx,
    tz,
    nx,
    nz,
    heading,
    lengthSoFar,
  };
}

/** Flattened samples (used by GPS minimap & general utilities) */
export const ROAD_SAMPLES: RoadSample[] = ROAD_SEGMENTS.flatMap((seg) => seg.samples);
export const TOTAL_NETWORK_LENGTH_M = ROAD_SEGMENTS.reduce((sum, s) => sum + s.lengthM, 0);
export const TOTAL_LOOP_LENGTH_M = TOTAL_NETWORK_LENGTH_M;

// Bridge markers on the Istanbul -> Kocaeli segment for Bosphorus suspension bridge
export const BOSPHORUS_SEGMENT_ID = 'istanbul-kocaeli';
export const BOSPHORUS_BRIDGE_START_T = 0.22;
export const BOSPHORUS_BRIDGE_END_T = 0.56;
export const BOSPHORUS_TOWER1_T = 0.29;
export const BOSPHORUS_TOWER2_T = 0.49;
export const BOSPHORUS_BRIDGE_PEAK_Y = 8.2;

export function isOnBosphorusBridge(segmentId: string, t: number, padT = 0): boolean {
  return (
    segmentId === BOSPHORUS_SEGMENT_ID &&
    t >= BOSPHORUS_BRIDGE_START_T - padT &&
    t <= BOSPHORUS_BRIDGE_END_T + padT
  );
}

export function getBridgeDeckElevationAtT(segmentId: string, t: number): number {
  if (segmentId !== BOSPHORUS_SEGMENT_ID) return 0;
  if (t <= BOSPHORUS_BRIDGE_START_T || t >= BOSPHORUS_BRIDGE_END_T) return 0;
  const u = (t - BOSPHORUS_BRIDGE_START_T) / (BOSPHORUS_BRIDGE_END_T - BOSPHORUS_BRIDGE_START_T);
  const s = Math.sin(Math.PI * u);
  return BOSPHORUS_BRIDGE_PEAK_Y * s * s;
}

const BOSPHORUS_MID_SAMPLE = getSegmentSampleAtT(
  BOSPHORUS_SEGMENT_ID,
  (BOSPHORUS_BRIDGE_START_T + BOSPHORUS_BRIDGE_END_T) * 0.5
);

/** Returns true if world (x, z) falls inside the Bosphorus Strait water channel below the bridge */
export function isInsideBosphorusStrait(x: number, z: number, padAlong = 0, padAcross = 0): boolean {
  const dx = x - BOSPHORUS_MID_SAMPLE.x;
  const dz = z - BOSPHORUS_MID_SAMPLE.z;
  const along = Math.abs(dx * BOSPHORUS_MID_SAMPLE.tx + dz * BOSPHORUS_MID_SAMPLE.tz);
  const across = Math.abs(dx * BOSPHORUS_MID_SAMPLE.nx + dz * BOSPHORUS_MID_SAMPLE.nz);
  return along < 54 + padAlong && across < 335 + padAcross;
}

export function getRoadSampleAtT(tRaw: number): RoadSample {
  const t = ((tRaw % 1) + 1) % 1;
  const idx = Math.floor(t * ROAD_SAMPLES.length) % ROAD_SAMPLES.length;
  return ROAD_SAMPLES[idx];
}

function createServiceStation(
  id: string,
  kind: 'fuel' | 'wash',
  name: string,
  segmentId: string,
  splineT: number,
  side: 1 | -1
): ServiceStationDef {
  const s = getSegmentSampleAtT(segmentId, splineT);
  const lateral = side * (ROAD_HALF_WIDTH + 9.8);
  return {
    id,
    kind,
    name,
    segmentId,
    splineT,
    side,
    pos: { x: s.x + s.nx * lateral, z: s.z + s.nz * lateral, heading: s.heading },
  };
}

export const FUEL_STATIONS: ServiceStationDef[] = [
  createServiceStation('fuel-tekirdag', 'fuel', 'Tekirdağ Akaryakıt', 'tekirdag-istanbul', 0.42, -1),
  createServiceStation('fuel-kocaeli', 'fuel', 'Kocaeli Körfez Enerji', 'istanbul-kocaeli', 0.78, -1),
  createServiceStation('fuel-bursa', 'fuel', 'Bursa Otoyol Petrol', 'bursa-eskisehir', 0.42, -1),
  createServiceStation('fuel-izmir', 'fuel', 'İzmir Ege Akaryakıt', 'bursa-izmir', 0.62, -1),
  createServiceStation('fuel-ankara', 'fuel', 'Ankara Polatlı Yakıt', 'eskisehir-ankara', 0.52, -1),
];

export const WASH_STATIONS: ServiceStationDef[] = [
  createServiceStation('wash-istanbul', 'wash', 'İstanbul Tır Yıkama', 'tekirdag-istanbul', 0.72, 1),
  createServiceStation('wash-eskisehir', 'wash', 'Eskişehir Parlatma Merkezi', 'kocaeli-eskisehir', 0.55, -1),
  createServiceStation('wash-bolu', 'wash', 'Bolu Dağı Tır Yıkama', 'kocaeli-ankara', 0.52, 1),
];

export interface NearestRoadInfo {
  sample: RoadSample;
  segment: RoadSegment;
  distance: number; // distance from centerline (0 inside a city plaza!)
  signedOffset: number;
  inPlaza: boolean;
}

const ROAD_GRID_CELL = 90;
const ROAD_SAMPLE_GRID = new Map<number, Array<{ seg: RoadSegment; sample: RoadSample }>>();
for (let si = 0; si < ROAD_SEGMENTS.length; si++) {
  const seg = ROAD_SEGMENTS[si];
  for (let i = 0; i < seg.samples.length; i++) {
    const sample = seg.samples[i];
    const cx = Math.floor(sample.x / ROAD_GRID_CELL);
    const cz = Math.floor(sample.z / ROAD_GRID_CELL);
    const key = (cx + 512) * 1024 + (cz + 512);
    let bucket = ROAD_SAMPLE_GRID.get(key);
    if (!bucket) {
      bucket = [];
      ROAD_SAMPLE_GRID.set(key, bucket);
    }
    bucket.push({ seg, sample });
  }
}

/** Fast nearest road/plaza query across the entire 7-province Turkey highway network */
export function getNearestRoadInfo(x: number, z: number, out?: NearestRoadInfo): NearestRoadInfo {
  // Check city roundabout plazas first (smooth driving in any direction inside junctions!)
  let bestPlazaDistSq = Infinity;
  let bestCity: CityHub | null = null;
  for (let ci = 0; ci < CITY_HUBS.length; ci++) {
    const city = CITY_HUBS[ci];
    const dxC = x - city.x;
    const dzC = z - city.z;
    const dSq = dxC * dxC + dzC * dzC;
    if (dSq < city.plazaRadius * city.plazaRadius && dSq < bestPlazaDistSq) {
      bestPlazaDistSq = dSq;
      bestCity = city;
    }
  }

  let bestSeg = ROAD_SEGMENTS[0];
  let bestSample = ROAD_SEGMENTS[0].samples[0];
  let bestDistSq = Infinity;

  // Spatial grid fast-path: inspect 3x3 cells (~180m neighborhood) before falling back to full AABB scan
  const centerCx = Math.floor(x / ROAD_GRID_CELL);
  const centerCz = Math.floor(z / ROAD_GRID_CELL);
  for (let cx = centerCx - 1; cx <= centerCx + 1; cx++) {
    for (let cz = centerCz - 1; cz <= centerCz + 1; cz++) {
      const bucket = ROAD_SAMPLE_GRID.get((cx + 512) * 1024 + (cz + 512));
      if (!bucket) continue;
      for (let bi = 0; bi < bucket.length; bi++) {
        const entry = bucket[bi];
        const dx = x - entry.sample.x;
        const dz = z - entry.sample.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestSeg = entry.seg;
          bestSample = entry.sample;
        }
      }
    }
  }

  // Fallback only if far off-road (> 90m from any road sample)
  if (bestDistSq > 8100) {
    for (let si = 0; si < ROAD_SEGMENTS.length; si++) {
      const seg = ROAD_SEGMENTS[si];
      const dxBox = x < seg.minX ? seg.minX - x : x > seg.maxX ? x - seg.maxX : 0;
      const dzBox = z < seg.minZ ? seg.minZ - z : z > seg.maxZ ? z - seg.maxZ : 0;
      if (dxBox * dxBox + dzBox * dzBox >= bestDistSq) continue;

      const arr = seg.samples;
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i];
        const dx = x - s.x;
        const dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestDistSq) {
          bestDistSq = d2;
          bestSeg = seg;
          bestSample = s;
        }
      }
    }
  }

  const dx = x - bestSample.x;
  const dz = z - bestSample.z;
  const signedOffset = dx * bestSample.nx + dz * bestSample.nz;
  const roadDist = Math.sqrt(bestDistSq);
  const finalDist = bestCity ? Math.min(roadDist, 0) : roadDist;
  const inPlaza = bestCity !== null;

  if (out) {
    out.sample = bestSample;
    out.segment = bestSeg;
    out.distance = finalDist;
    out.signedOffset = signedOffset;
    out.inPlaza = inPlaza;
    return out;
  }

  return {
    sample: bestSample,
    segment: bestSeg,
    distance: finalDist,
    signedOffset,
    inPlaza,
  };
}

export function isOnDepotApron(x: number, z: number): boolean {
  for (const city of CITY_HUBS) {
    const dPlaza = Math.hypot(x - city.x, z - city.z);
    if (dPlaza < city.plazaRadius + 14) return true;
    const dBay = Math.hypot(x - city.bayPos.x, z - city.bayPos.z);
    if (dBay < 26) return true;
    const dDepot = Math.hypot(x - city.depotPos.x, z - city.depotPos.z);
    if (dDepot < 24) return true;
  }
  for (const st of FUEL_STATIONS) {
    if (Math.hypot(x - st.pos.x, z - st.pos.z) < 34) return true;
  }
  for (const st of WASH_STATIONS) {
    if (Math.hypot(x - st.pos.x, z - st.pos.z) < 34) return true;
  }
  return false;
}

export function getNearestServiceStation(x: number, z: number, maxRadius = 24): ServiceStationDef | null {
  let best: ServiceStationDef | null = null;
  let bestD = maxRadius;
  for (const st of [...FUEL_STATIONS, ...WASH_STATIONS]) {
    const d = Math.hypot(x - st.pos.x, z - st.pos.z);
    if (d < bestD) {
      bestD = d;
      best = st;
    }
  }
  return best;
}

export function getNearestCity(x: number, z: number): CityHub {
  let best = CITY_HUBS[0];
  let bestD = Infinity;
  for (const city of CITY_HUBS) {
    const d = Math.hypot(x - city.x, z - city.z);
    if (d < bestD) {
      bestD = d;
      best = city;
    }
  }
  return best;
}

/** Real Dijkstra shortest path across the 7-province Turkey highway network */
export function findRouteBetweenCities(
  fromCityId: string,
  toCityId: string
): { cityIds: string[]; segmentIds: string[]; distanceM: number } {
  if (fromCityId === toCityId) {
    return { cityIds: [fromCityId], segmentIds: [], distanceM: 0 };
  }

  const dist = new Map<string, number>();
  const prevCity = new Map<string, string>();
  const prevSeg = new Map<string, string>();
  const visited = new Set<string>();

  for (const c of CITY_HUBS) dist.set(c.id, Infinity);
  dist.set(fromCityId, 0);

  while (visited.size < CITY_HUBS.length) {
    let currId: string | null = null;
    let currD = Infinity;
    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < currD) {
        currD = d;
        currId = id;
      }
    }
    if (!currId || currId === toCityId) break;
    visited.add(currId);

    for (const seg of ROAD_SEGMENTS) {
      const nextId =
        seg.fromCityId === currId
          ? seg.toCityId
          : seg.toCityId === currId
          ? seg.fromCityId
          : null;
      if (!nextId || visited.has(nextId)) continue;
      const alt = currD + seg.lengthM;
      if (alt < (dist.get(nextId) ?? Infinity)) {
        dist.set(nextId, alt);
        prevCity.set(nextId, currId);
        prevSeg.set(nextId, seg.id);
      }
    }
  }

  const cityIds: string[] = [];
  const segmentIds: string[] = [];
  let trace: string | undefined = toCityId;
  while (trace) {
    cityIds.unshift(trace);
    const segId = prevSeg.get(trace);
    if (segId) segmentIds.unshift(segId);
    trace = prevCity.get(trace);
  }
  return {
    cityIds,
    segmentIds,
    distanceM: dist.get(toCityId) ?? 600,
  };
}

export function getShortestLoopDistanceM(_tFrom: number, _tTo: number): number {
  return 650;
}

export function getOutgoingSegmentFromCity(cityId: string, preferredDestId?: string): { segment: RoadSegment; dir: 1 | -1 } {
  if (preferredDestId) {
    const route = findRouteBetweenCities(cityId, preferredDestId);
    if (route.segmentIds.length > 0) {
      const seg = getSegmentById(route.segmentIds[0]);
      return { segment: seg, dir: seg.fromCityId === cityId ? 1 : -1 };
    }
  }
  const seg = ROAD_SEGMENTS.find((s) => s.fromCityId === cityId || s.toCityId === cityId) ?? ROAD_SEGMENTS[0];
  return { segment: seg, dir: seg.fromCityId === cityId ? 1 : -1 };
}

const EXTRA_FLAT_ZONES: Array<{ x: number; z: number; r: number }> = [];

export function clearFlatTerrainZones(): void {
  EXTRA_FLAT_ZONES.length = 0;
}

export function registerFlatTerrainZone(x: number, z: number, radius: number): void {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius <= 0) return;
  EXTRA_FLAT_ZONES.push({ x, z, r: radius });
}

/** Gentle scenic elevation outside flat inter-city highways, plazas, depots & stations */
export function getTerrainHeight(x: number, z: number): number {
  const info = getNearestRoadInfo(x, z);
  const flatClear = info.inPlaza ? 44 : ROAD_HALF_WIDTH + 28;
  let minExcess = info.distance - flatClear;
  if (minExcess <= 0) return 0;

  for (const city of CITY_HUBS) {
    const dCenter = Math.hypot(x - city.x, z - city.z) - (city.plazaRadius + 74);
    if (dCenter <= 0) return 0;
    if (dCenter < minExcess) minExcess = dCenter;

    const dBay = Math.hypot(x - city.bayPos.x, z - city.bayPos.z) - 44;
    if (dBay <= 0) return 0;
    if (dBay < minExcess) minExcess = dBay;

    const dDepot = Math.hypot(x - city.depotPos.x, z - city.depotPos.z) - 44;
    if (dDepot <= 0) return 0;
    if (dDepot < minExcess) minExcess = dDepot;
  }

  for (const st of FUEL_STATIONS) {
    const d = Math.hypot(x - st.pos.x, z - st.pos.z) - 56;
    if (d <= 0) return 0;
    if (d < minExcess) minExcess = d;
  }

  for (const st of WASH_STATIONS) {
    const d = Math.hypot(x - st.pos.x, z - st.pos.z) - 56;
    if (d <= 0) return 0;
    if (d < minExcess) minExcess = d;
  }

  for (let i = 0; i < EXTRA_FLAT_ZONES.length; i++) {
    const fz = EXTRA_FLAT_ZONES[i];
    const d = Math.hypot(x - fz.x, z - fz.z) - fz.r;
    if (d <= 0) return 0;
    if (d < minExcess) minExcess = d;
  }

  const blend = Math.min(1, minExcess / 85);
  const smooth = blend * blend * (3 - 2 * blend);

  // Subtle Anatolian rolling terrain + mountain ridges near Bolu (NE) & Uludağ (near Bursa)
  const h1 = Math.sin(x * 0.0042) * Math.cos(z * 0.0038) * 28;
  const h2 = Math.sin(x * 0.011 + 0.9) * Math.sin(z * 0.010 - 0.6) * 14;
  const uludag = Math.max(0, 1 - Math.hypot(x + 210, z + 30) / 260) * 65;
  const bolu = Math.max(0, 1 - Math.hypot(x - 520, z + 420) / 290) * 58;

  // Rim mountains near outer world boundaries
  const edgeX = Math.max(0, (WORLD_BOUNDS.minX + 180) - x, x - (WORLD_BOUNDS.maxX - 180));
  const edgeZ = Math.max(0, (WORLD_BOUNDS.minZ + 180) - z, z - (WORLD_BOUNDS.maxZ - 180));
  const edge = Math.min(95, Math.max(edgeX, edgeZ) * 0.42);

  return Math.max(0, (h1 + h2 + 12 + uludag + bolu + edge) * smooth);
}

/**
 * Terrain vertex height used by the ground mesh: lowers the Bosphorus Strait channel
 * and İzmir Aegean Bay cleanly below water level so grass terrain never pokes through water.
 */
export function getTerrainMeshHeight(x: number, z: number): number {
  let y = getTerrainHeight(x, z) - 0.28;

  // Carve Bosphorus Strait channel cleanly below water plane (water sits at y = -1.45, tucked behind +-54m shore walls)
  const dx = x - BOSPHORUS_MID_SAMPLE.x;
  const dz = z - BOSPHORUS_MID_SAMPLE.z;
  const along = Math.abs(dx * BOSPHORUS_MID_SAMPLE.tx + dz * BOSPHORUS_MID_SAMPLE.tz);
  const across = Math.abs(dx * BOSPHORUS_MID_SAMPLE.nx + dz * BOSPHORUS_MID_SAMPLE.nz);
  const shoreWave = across > 32 ? Math.sin(across * 0.024) * 3.5 : 0;
  const alongLimit = 62 + shoreWave;
  if (along < alongLimit && across < 345) {
    const alongT = Math.max(0, Math.min(1, (alongLimit - along) / 16));
    const acrossT = Math.max(0, Math.min(1, (345 - across) / 34));
    const sAlong = alongT * alongT * (3 - 2 * alongT);
    const sAcross = acrossT * acrossT * (3 - 2 * acrossT);
    const channelBlend = sAlong * sAcross;
    const channelFloor = -5.2;
    y = y * (1 - channelBlend) + channelFloor * channelBlend;
  }

  // Carve İzmir Aegean Bay gently below bay water plane (y = -0.85, radius 240) away from road/city plaza
  const izm = getCityById('izmir');
  const bayDist = Math.hypot(x - (izm.x - 245), z - (izm.z + 20));
  if (bayDist < 205) {
    const roadDist = getNearestRoadInfo(x, z).distance;
    if (roadDist > ROAD_HALF_WIDTH + 22) {
      const bayT = Math.max(0, Math.min(1, (205 - bayDist) / 28));
      const baySmooth = bayT * bayT * (3 - 2 * bayT);
      y = y * (1 - baySmooth) + -3.2 * baySmooth;
    }
  }

  return y;
}
