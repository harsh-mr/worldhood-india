import './styles.css';
import maplibregl from 'maplibre-gl';
import { CITY_SCENARIOS, TOOLS, MONTHS } from './cities.js';

// =========================================================================
// GEOMETRY HELPERS (Haversine meters, GeoJSON circles & line interpolation)
// =========================================================================
function distMeters([lon1, lat1], [lon2, lat2]) {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function makeCirclePoly([lon, lat], radiusM, steps = 36) {
  const coords = [];
  const dLat = radiusM / 111320;
  const dLon = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    coords.push([lon + Math.cos(a) * dLon, lat + Math.sin(a) * dLat]);
  }
  return coords;
}

function pointToSegmentDistM(pt, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  if (l2 === 0) return distMeters(pt, a);
  const t = Math.max(0, Math.min(1, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / l2));
  return distMeters(pt, [a[0] + t * dx, a[1] + t * dy]);
}

function distToPolylineM(pt, coords) {
  let best = Infinity;
  for (let i = 0; i < coords.length - 1; i++) {
    best = Math.min(best, pointToSegmentDistM(pt, coords[i], coords[i + 1]));
  }
  return best;
}

function sampleLine(coords, tNorm) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const d = distMeters(coords[i], coords[i + 1]);
    segs.push(d);
    total += d;
  }
  if (total <= 0) return coords[0];
  let target = Math.max(0, Math.min(1, tNorm)) * total;
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const f = segs[i] > 0 ? target / segs[i] : 0;
      return [
        coords[i][0] + (coords[i + 1][0] - coords[i][0]) * f,
        coords[i][1] + (coords[i + 1][1] - coords[i][1]) * f,
      ];
    }
    target -= segs[i];
  }
  return coords[coords.length - 1];
}

// =========================================================================
// GAME STATE & DOM REFS
// =========================================================================
const state = {
  city: CITY_SCENARIOS[0],
  tool: 'metro',
  budget: CITY_SCENARIOS[0].startBudget,
  monthIdx: 0,
  monthProgress: 0,
  playing: false,
  speed: 1,
  tilted: true,
  auditShown: false,
  // Player-built infrastructure on the real satellite map
  metroLines: [], // array of { coords: [[lon,lat], ...] }
  activeMetroLineIdx: -1,
  upgradedCorridors: new Set(),
  parks: [], // array of { coord: [lon,lat], radiusM }
  busHubs: [], // array of { coord: [lon,lat] }
  history: [], // undo stack
};

const els = {
  citySwitcher: document.getElementById('city-switcher'),
  cityRegion: document.getElementById('city-region'),
  hudBudget: document.getElementById('hud-budget'),
  hudMonth: document.getElementById('hud-month'),
  hudSeason: document.getElementById('hud-season'),
  hudCityName: document.getElementById('hud-city-name'),
  hudGrade: document.getElementById('hud-grade'),
  legendMetroDot: document.getElementById('legend-metro-dot'),
  mCommute: document.getElementById('m-commute'),
  mAqi: document.getElementById('m-aqi'),
  mFlood: document.getElementById('m-flood'),
  mWalk: document.getElementById('m-walk'),
  mApproval: document.getElementById('m-approval'),
  newsBanner: document.getElementById('news-banner'),
  newsText: document.getElementById('news-text'),
  toolList: document.getElementById('tool-list'),
  toolDesc: document.getElementById('tool-desc'),
  btnFinishMetro: document.getElementById('btn-finish-metro'),
  btnUndo: document.getElementById('btn-undo'),
  btnPlay: document.getElementById('btn-play'),
  btnSpeed: document.getElementById('btn-speed'),
  btnTilt: document.getElementById('btn-tilt'),
  btnDemo: document.getElementById('btn-demo'),
  btnReset: document.getElementById('btn-reset'),
  reportModal: document.getElementById('report-modal'),
  reportTitle: document.getElementById('report-title'),
  reportVerdict: document.getElementById('report-verdict'),
  reportGrade: document.getElementById('report-grade'),
  reportCompare: document.getElementById('report-compare'),
  btnCopyScore: document.getElementById('btn-copy-score'),
  btnKeepPlaying: document.getElementById('btn-keep-playing'),
  btnNextCity: document.getElementById('btn-next-city'),
  fxCanvas: document.getElementById('fx-canvas'),
};

// =========================================================================
// MAPLIBRE GL REAL SATELLITE MAP (Esri World Imagery + Esri Place Labels)
// =========================================================================
const map = new maplibregl.Map({
  container: 'map',
  attributionControl: false,
  style: {
    version: 8,
    sources: {
      satellite: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics',
      },
      labels: {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        attribution: 'Labels © Esri',
      },
    },
    layers: [
      {
        id: 'satellite-base',
        type: 'raster',
        source: 'satellite',
        paint: {
          'raster-saturation': -0.05,
          'raster-contrast': 0.08,
          'raster-brightness-max': 0.95,
        },
      },
      {
        id: 'street-labels',
        type: 'raster',
        source: 'labels',
        paint: { 'raster-opacity': 0.88 },
      },
    ],
  },
  center: state.city.center,
  zoom: state.city.zoom,
  pitch: state.city.pitch,
  bearing: state.city.bearing,
  maxPitch: 60,
});
const attribCtrl = new maplibregl.AttributionControl({ compact: true });
map.addControl(attribCtrl, 'bottom-right');
map.once('load', () => {
  const el = document.querySelector('.maplibregl-ctrl-attrib');
  if (el) el.classList.remove('maplibregl-compact-show');
});

let hubMarkers = [];
let mapReady = false;

function initGameLayers() {
  const emptyFC = { type: 'FeatureCollection', features: [] };

  // 1. Flood Zones & Sponge Parks
  map.addSource('floods', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'floods-fill',
    type: 'fill',
    source: 'floods',
    paint: {
      'fill-color': ['case', ['get', 'protected'], '#10B981', '#0EA5E9'],
      'fill-opacity': ['case', ['get', 'protected'], 0.14, 0.34],
    },
  });
  map.addLayer({
    id: 'floods-outline',
    type: 'line',
    source: 'floods',
    paint: {
      'line-color': ['case', ['get', 'protected'], '#34D399', '#38BDF8'],
      'line-width': 2.5,
      'line-dasharray': [2, 2],
    },
  });

  map.addSource('parks', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'parks-fill',
    type: 'fill',
    source: 'parks',
    paint: { 'fill-color': '#10B981', 'fill-opacity': 0.34 },
  });
  map.addLayer({
    id: 'parks-ring',
    type: 'line',
    source: 'parks',
    paint: { 'line-color': '#6EE7B7', 'line-width': 2.5 },
  });

  // 2. Real Road Corridors (Red Jammed -> Amber Relieved -> Emerald Complete Street!)
  map.addSource('corridors', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'corridors-glow',
    type: 'line',
    source: 'corridors',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': [
        'case',
        ['get', 'upgraded'], '#10B981',
        ['<', ['get', 'congestion'], 0.45], '#34D399',
        ['<', ['get', 'congestion'], 0.72], '#F59E0B',
        '#EF4444',
      ],
      'line-width': 16,
      'line-opacity': 0.28,
      'line-blur': 6,
    },
  });
  map.addLayer({
    id: 'corridors-line',
    type: 'line',
    source: 'corridors',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': [
        'case',
        ['get', 'upgraded'], '#10B981',
        ['<', ['get', 'congestion'], 0.45], '#34D399',
        ['<', ['get', 'congestion'], 0.72], '#F59E0B',
        '#EF4444',
      ],
      'line-width': ['case', ['get', 'upgraded'], 6.5, 5.5],
      'line-opacity': 0.94,
    },
  });

  // 3. Player-Drawn Elevated Metro Lines & Stations
  map.addSource('metro-lines', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'metro-glow',
    type: 'line',
    source: 'metro-lines',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': 14,
      'line-opacity': 0.34,
      'line-blur': 5,
    },
  });
  map.addLayer({
    id: 'metro-track',
    type: 'line',
    source: 'metro-lines',
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: {
      'line-color': ['get', 'color'],
      'line-width': 5,
    },
  });

  map.addSource('metro-stations', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'metro-station-dots',
    type: 'circle',
    source: 'metro-stations',
    paint: {
      'circle-radius': 7,
      'circle-color': '#FFFFFF',
      'circle-stroke-color': ['get', 'color'],
      'circle-stroke-width': 4,
    },
  });

  // 4. EV Feeder Bus Hubs
  map.addSource('bus-hubs', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'bus-hub-rings',
    type: 'fill',
    source: 'bus-hubs',
    paint: { 'fill-color': '#38BDF8', 'fill-opacity': 0.16 },
  });
  map.addLayer({
    id: 'bus-hub-outline',
    type: 'line',
    source: 'bus-hubs',
    paint: { 'line-color': '#38BDF8', 'line-width': 2, 'line-dasharray': [3, 2] },
  });

  // 5. Animated Moving Dots (Traffic Flows, Gliding Metro Trains & Orbiting EV Buses!)
  map.addSource('movers', { type: 'geojson', data: emptyFC });
  map.addLayer({
    id: 'movers-layer',
    type: 'circle',
    source: 'movers',
    paint: {
      'circle-radius': ['get', 'r'],
      'circle-color': ['get', 'color'],
      'circle-stroke-color': '#FFFFFF',
      'circle-stroke-width': ['get', 'stroke'],
      'circle-opacity': 0.96,
    },
  });

  mapReady = true;
  refreshHubMarkers();
  syncMapData();
}

map.on('load', initGameLayers);

// =========================================================================
// SIMULATION MATH (Transparent, Spatial, Responsive!)
// =========================================================================
function getCorridorCongestion(corridor) {
  if (state.upgradedCorridors.has(corridor.id)) return 0.22;
  let sev = corridor.severity;

  // Metro stations within 1.1km drain traffic off this road!
  for (const line of state.metroLines) {
    if (line.coords.length < 2) continue;
    let stationsNear = 0;
    for (const pt of line.coords) {
      if (distToPolylineM(pt, corridor.coords) < 1200) stationsNear++;
    }
    if (stationsNear >= 2) sev -= 0.42;
    else if (stationsNear === 1) sev -= 0.22;
  }

  // EV Feeder Hubs within 950m reduce congestion
  for (const hub of state.busHubs) {
    if (distToPolylineM(hub.coord, corridor.coords) < 950) sev -= 0.16;
  }

  // July/Aug Monsoon slows unprotected roads
  if (state.monthIdx === 6 || state.monthIdx === 7) {
    sev += 0.08;
  }
  return Math.max(0.18, Math.min(1.0, sev));
}

function isFloodZoneProtected(fz) {
  for (const p of state.parks) {
    if (distMeters(fz.coord, p.coord) < p.radiusM + fz.radiusM * 0.75) return true;
  }
  return false;
}

function computeCityMetrics() {
  const b = state.city.baseline;
  const totalStations = state.metroLines.reduce((acc, l) => acc + (l.coords.length >= 2 ? l.coords.length : 0), 0);
  const completedLines = state.metroLines.filter((l) => l.coords.length >= 2).length;
  const avgCong =
    state.city.corridors.reduce((s, c) => s + getCorridorCongestion(c), 0) /
    Math.max(1, state.city.corridors.length);
  const baseAvgCong =
    state.city.corridors.reduce((s, c) => s + c.severity, 0) / Math.max(1, state.city.corridors.length);
  const congGain = Math.max(0, baseAvgCong - avgCong);

  const protectedFloods = state.city.floodZones.filter(isFloodZoneProtected).length;
  const floodRatio = protectedFloods / Math.max(1, state.city.floodZones.length);

  const isHeatwave = state.monthIdx === 4;
  const isMonsoon = state.monthIdx === 6 || state.monthIdx === 7;
  const isSmog = state.monthIdx === 10;

  let commuteMin = Math.round(b.commuteMin - congGain * 42 - completedLines * 5 - state.busHubs.length * 1.8);
  if (isMonsoon) commuteMin += Math.round((1 - floodRatio) * 14);
  commuteMin = Math.max(12, Math.min(85, commuteMin));

  let aqi = Math.round(
    b.aqi - totalStations * 9 - state.upgradedCorridors.size * 12 - state.parks.length * 14 - state.busHubs.length * 11
  );
  if (isSmog) aqi += Math.round(Math.max(0, 65 - totalStations * 10 - state.parks.length * 12));
  aqi = Math.max(28, Math.min(360, aqi));

  let floodRisk = Math.round(b.floodRisk * (1 - floodRatio * 0.85) - state.upgradedCorridors.size * 4);
  if (isMonsoon) floodRisk += Math.round((1 - floodRatio) * 12);
  floodRisk = Math.max(6, Math.min(98, floodRisk));

  let walkability = Math.round(
    b.walkability + state.upgradedCorridors.size * 14 + state.parks.length * 9 + totalStations * 3
  );
  if (isHeatwave) walkability -= Math.max(0, 14 - state.parks.length * 5);
  walkability = Math.max(15, Math.min(98, walkability));

  const score = Math.round(
    Math.max(0, 100 - commuteMin * 1.15) * 0.3 +
      Math.max(0, 100 - aqi * 0.36) * 0.25 +
      (100 - floodRisk) * 0.23 +
      walkability * 0.22
  );
  const approval = Math.max(18, Math.min(98, Math.round(b.approval * 0.35 + score * 0.72)));

  let grade = 'D';
  let gradeClass = 'grade-d';
  if (score >= 86) { grade = 'S+'; gradeClass = 'grade-s'; }
  else if (score >= 76) { grade = 'A'; gradeClass = 'grade-a'; }
  else if (score >= 63) { grade = 'B'; gradeClass = 'grade-b'; }
  else if (score >= 48) { grade = 'C'; gradeClass = 'grade-c'; }

  return {
    commuteMin,
    aqi,
    aqiLabel: aqi <= 60 ? 'Good' : aqi <= 110 ? 'Moderate' : aqi <= 180 ? 'Poor' : 'Severe',
    floodRisk,
    floodLabel: floodRisk <= 24 ? 'Resilient' : floodRisk <= 52 ? 'Moderate' : 'High',
    walkability,
    approval,
    score,
    grade,
    gradeClass,
  };
}

// =========================================================================
// MAP DATA SYNC & LIVE ANIMATED MOVERS
// =========================================================================
function refreshHubMarkers() {
  for (const m of hubMarkers) m.remove();
  hubMarkers = [];
  for (const h of state.city.hubs) {
    const el = document.createElement('div');
    el.className = 'hub-pill';
    el.textContent = h.name;
    const mk = new maplibregl.Marker({ element: el, anchor: 'bottom', offset: [0, -8] })
      .setLngLat(h.coord)
      .addTo(map);
    hubMarkers.push(mk);
  }
}

function syncMapData() {
  if (!mapReady) return;

  // Corridors
  map.getSource('corridors').setData({
    type: 'FeatureCollection',
    features: state.city.corridors.map((c) => ({
      type: 'Feature',
      properties: {
        id: c.id,
        name: c.name,
        upgraded: state.upgradedCorridors.has(c.id),
        congestion: getCorridorCongestion(c),
      },
      geometry: { type: 'LineString', coordinates: c.coords },
    })),
  });

  // Flood Zones
  const monsoonBoost = state.monthIdx === 6 || state.monthIdx === 7 ? 1.22 : 1.0;
  map.getSource('floods').setData({
    type: 'FeatureCollection',
    features: state.city.floodZones.map((fz) => {
      const prot = isFloodZoneProtected(fz);
      return {
        type: 'Feature',
        properties: { id: fz.id, name: fz.name, protected: prot },
        geometry: {
          type: 'Polygon',
          coordinates: [makeCirclePoly(fz.coord, fz.radiusM * (prot ? 0.65 : monsoonBoost))],
        },
      };
    }),
  });

  // Sponge Parks
  map.getSource('parks').setData({
    type: 'FeatureCollection',
    features: state.parks.map((p, idx) => ({
      type: 'Feature',
      properties: { idx },
      geometry: { type: 'Polygon', coordinates: [makeCirclePoly(p.coord, p.radiusM)] },
    })),
  });

  // Metro Lines & Stations
  const lineFeatures = [];
  const stationFeatures = [];
  for (const line of state.metroLines) {
    if (line.coords.length >= 2) {
      lineFeatures.push({
        type: 'Feature',
        properties: { color: state.city.metroColor },
        geometry: { type: 'LineString', coordinates: line.coords },
      });
    }
    for (const pt of line.coords) {
      stationFeatures.push({
        type: 'Feature',
        properties: { color: state.city.metroColor },
        geometry: { type: 'Point', coordinates: pt },
      });
    }
  }
  map.getSource('metro-lines').setData({ type: 'FeatureCollection', features: lineFeatures });
  map.getSource('metro-stations').setData({ type: 'FeatureCollection', features: stationFeatures });

  // EV Feeder Hubs
  map.getSource('bus-hubs').setData({
    type: 'FeatureCollection',
    features: state.busHubs.map((h) => ({
      type: 'Feature',
      properties: {},
      geometry: { type: 'Polygon', coordinates: [makeCirclePoly(h.coord, 440)] },
    })),
  });

  renderHUD();
}

// =========================================================================
// CLICK-TO-BUILD INFRASTRUCTURE DIRECTLY ON THE REAL SATELLITE MAP
// =========================================================================
function setBanner(text, tag = 'UPDATE', isCrisis = false) {
  els.newsBanner.classList.toggle('crisis', isCrisis);
  els.newsBanner.querySelector('.news-tag').textContent = tag;
  els.newsText.textContent = text;
}

function snapToNearbyHub(coord) {
  for (const h of state.city.hubs) {
    if (distMeters(coord, h.coord) < 320) return h.coord;
  }
  return coord;
}

map.on('click', (e) => {
  if (!mapReady) return;
  const rawCoord = [e.lngLat.lng, e.lngLat.lat];
  const toolDef = TOOLS.find((t) => t.id === state.tool);

  if (state.tool === 'metro') {
    if (state.budget < toolDef.cost) {
      setBanner(`Need ₹${toolDef.cost} Cr for a Metro station! Hit ▶ Play to earn monthly city tax revenue.`, 'BUDGET', true);
      return;
    }
    const snapped = snapToNearbyHub(rawCoord);
    let line;
    if (state.activeMetroLineIdx < 0 || !state.metroLines[state.activeMetroLineIdx]) {
      line = { coords: [snapped] };
      state.metroLines.push(line);
      state.activeMetroLineIdx = state.metroLines.length - 1;
      state.history.push({ type: 'metro-new', cost: toolDef.cost });
    } else {
      line = state.metroLines[state.activeMetroLineIdx];
      line.coords.push(snapped);
      state.history.push({ type: 'metro-pt', lineIdx: state.activeMetroLineIdx, cost: toolDef.cost });
    }
    state.budget -= toolDef.cost;
    els.btnFinishMetro.classList.remove('hidden');
    if (line.coords.length === 1) {
      setBanner(`${state.city.metroName} Station #1 placed! Click another hub on the map to connect the track.`, 'METRO');
    } else {
      setBanner(state.city.headlines.metro, 'METRO LIVE');
    }
    syncMapData();
    return;
  }

  if (state.tool === 'street') {
    // Find nearest road corridor within 450m
    let bestC = null;
    let bestD = 480;
    for (const c of state.city.corridors) {
      const d = distToPolylineM(rawCoord, c.coords);
      if (d < bestD) {
        bestD = d;
        bestC = c;
      }
    }
    if (!bestC) {
      setBanner('Click directly on any red or amber road corridor to convert it into a TenderSURE Complete Street.', 'TIP');
      return;
    }
    if (state.upgradedCorridors.has(bestC.id)) {
      setBanner(`${bestC.name} is already upgraded to a Complete Street!`, 'INFO');
      return;
    }
    if (state.budget < toolDef.cost) {
      setBanner(`Need ₹${toolDef.cost} Cr to upgrade ${bestC.name}. Press ▶ Play to earn monthly revenue.`, 'BUDGET', true);
      return;
    }
    state.budget -= toolDef.cost;
    state.upgradedCorridors.add(bestC.id);
    state.history.push({ type: 'street', id: bestC.id, cost: toolDef.cost });
    setBanner(`${bestC.name}: ${state.city.headlines.street}`, 'COMPLETE ST');
    syncMapData();
    return;
  }

  if (state.tool === 'park') {
    if (state.budget < toolDef.cost) {
      setBanner(`Need ₹${toolDef.cost} Cr to build a Sponge Park & Desilted Lake.`, 'BUDGET', true);
      return;
    }
    state.budget -= toolDef.cost;
    state.parks.push({ coord: rawCoord, radiusM: 520 });
    state.history.push({ type: 'park', cost: toolDef.cost });
    setBanner(state.city.headlines.park, 'SPONGE PARK');
    syncMapData();
    return;
  }

  if (state.tool === 'bus') {
    if (state.budget < toolDef.cost) {
      setBanner(`Need ₹${toolDef.cost} Cr to deploy an EV Feeder Bus Hub.`, 'BUDGET', true);
      return;
    }
    const snapped = snapToNearbyHub(rawCoord);
    state.budget -= toolDef.cost;
    state.busHubs.push({ coord: snapped });
    state.history.push({ type: 'bus', cost: toolDef.cost });
    setBanner(state.city.headlines.bus, 'EV FEEDER');
    syncMapData();
  }
});

map.on('contextmenu', () => {
  if (state.activeMetroLineIdx >= 0) {
    state.activeMetroLineIdx = -1;
    els.btnFinishMetro.classList.add('hidden');
    setBanner('Metro line completed! Click anywhere to start a new line or pick another tool.', 'METRO');
  }
});

// =========================================================================
// HUD RENDERING, CITY SWITCHING, AUTO-PLAN DEMO & YEAR-1 AUDIT
// =========================================================================
function renderCitySwitcher() {
  els.citySwitcher.innerHTML = '';
  for (const c of CITY_SCENARIOS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `city-btn ${c.id === state.city.id ? 'active' : ''}`;
    b.textContent = c.name;
    b.addEventListener('click', () => loadCity(c));
    els.citySwitcher.appendChild(b);
  }
}

function renderTools() {
  els.toolList.innerHTML = '';
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `tool-btn ${state.tool === t.id ? 'active' : ''}`;
    b.dataset.tool = t.id;
    b.innerHTML = `
      <span class="tool-ico">${t.icon}</span>
      <span>
        <span class="tool-name">${t.name} [${t.shortcut}]</span>
        <span class="tool-cost">₹${t.cost} Cr · ${t.unit}</span>
      </span>
    `;
    b.addEventListener('click', () => selectTool(t.id));
    els.toolList.appendChild(b);
  }
  const active = TOOLS.find((t) => t.id === state.tool);
  els.toolDesc.textContent = active ? active.desc : '';
}

function selectTool(id) {
  state.tool = id;
  if (id !== 'metro') {
    state.activeMetroLineIdx = -1;
    els.btnFinishMetro.classList.add('hidden');
  }
  renderTools();
}

function renderHUD() {
  const m = computeCityMetrics();
  const mon = MONTHS[state.monthIdx];

  els.cityRegion.textContent = `${state.city.name} · ${state.city.region}`;
  els.hudCityName.textContent = state.city.name;
  els.hudBudget.textContent = `₹${Math.round(state.budget)} Cr`;
  els.hudMonth.textContent = `${mon.name} · Yr 1`;
  els.hudSeason.textContent = mon.season;
  els.legendMetroDot.style.background = state.city.metroColor;
  els.legendMetroDot.style.boxShadow = `0 0 6px ${state.city.metroColor}`;

  els.hudGrade.textContent = m.grade;
  els.hudGrade.className = `grade-badge ${m.gradeClass}`;

  els.mCommute.textContent = `${m.commuteMin} min`;
  els.mCommute.className = m.commuteMin <= 24 ? 'good' : m.commuteMin <= 40 ? 'warn' : 'bad';

  els.mAqi.textContent = `${m.aqi} ${m.aqiLabel}`;
  els.mAqi.className = m.aqi <= 65 ? 'good' : m.aqi <= 125 ? 'warn' : 'bad';

  els.mFlood.textContent = `${m.floodRisk}% ${m.floodLabel}`;
  els.mFlood.className = m.floodRisk <= 25 ? 'good' : m.floodRisk <= 55 ? 'warn' : 'bad';

  els.mWalk.textContent = `${m.walkability} / 100`;
  els.mWalk.className = m.walkability >= 72 ? 'good' : m.walkability >= 48 ? 'warn' : 'bad';

  els.mApproval.textContent = `${m.approval}%`;
  els.mApproval.className = m.approval >= 72 ? 'good' : m.approval >= 50 ? 'warn' : 'bad';
}

function loadCity(cityCfg) {
  state.city = cityCfg;
  state.budget = cityCfg.startBudget;
  state.monthIdx = 0;
  state.monthProgress = 0;
  state.playing = false;
  state.auditShown = false;
  state.metroLines = [];
  state.activeMetroLineIdx = -1;
  state.upgradedCorridors.clear();
  state.parks = [];
  state.busHubs = [];
  state.history = [];

  els.btnPlay.textContent = '▶';
  els.btnFinishMetro.classList.add('hidden');
  els.reportModal.classList.add('hidden');

  renderCitySwitcher();
  setBanner(cityCfg.tagline, `${cityCfg.name.toUpperCase()} MISSION`);

  if (mapReady) {
    map.flyTo({
      center: cityCfg.center,
      zoom: cityCfg.zoom,
      pitch: state.tilted ? cityCfg.pitch : 0,
      bearing: cityCfg.bearing,
      duration: 1100,
    });
    refreshHubMarkers();
    syncMapData();
  } else {
    renderHUD();
  }
}

function autoPlanDemo() {
  // Instantly builds a gorgeous smart master plan for the current Indian city!
  state.metroLines = [];
  state.upgradedCorridors.clear();
  state.parks = [];
  state.busHubs = [];
  state.activeMetroLineIdx = -1;
  els.btnFinishMetro.classList.add('hidden');

  const hubMap = new Map(state.city.hubs.map((h) => [h.id, h.coord]));
  if (state.city.autoPlanLines?.length) {
    for (const seq of state.city.autoPlanLines) {
      const coords = seq.map((id) => hubMap.get(id)).filter(Boolean);
      if (coords.length >= 2) state.metroLines.push({ coords });
    }
  } else {
    state.metroLines.push({
      coords: state.city.hubs.slice(0, 5).map((h) => h.coord),
    });
  }
  // Upgrade 3 major congested arteries to Complete Streets
  state.city.corridors.slice(0, 3).forEach((c) => state.upgradedCorridors.add(c.id));
  // Protect all flood zones with Sponge Parks
  state.city.floodZones.forEach((fz) => state.parks.push({ coord: fz.coord, radiusM: 520 }));
  // Deploy 2 EV Feeder Bus hubs
  state.busHubs.push({ coord: state.city.hubs[0].coord }, { coord: state.city.hubs[2].coord });

  state.budget = 65;
  setBanner(
    `Master Plan deployed for ${state.city.name}! Watch animated ${state.city.metroName} trains glide, traffic turn green, and monsoon flood zones turn resilient.`,
    'MASTER PLAN'
  );
  syncMapData();
}

function showYearEndAudit() {
  state.playing = false;
  state.auditShown = true;
  els.btnPlay.textContent = '▶';
  const m = computeCityMetrics();
  const b = state.city.baseline;

  els.reportTitle.textContent = `${state.city.name} — Year 1 Results`;
  els.reportGrade.textContent = m.grade;
  els.reportVerdict.textContent =
    m.score >= 76
      ? `Model Indian City! Commuters across ${state.city.name} are calling this a historic urban turnaround.`
      : m.score >= 52
      ? `Solid progress! Adding more Metro stations and Sponge Parks will push ${state.city.name} to S+ Grade.`
      : `${state.city.name} still struggled through monsoon & traffic jams — expand Metro & Sponge Parks next!`;

  els.reportCompare.innerHTML = `
    <div class="rep-box"><span>Avg Commute</span><strong>${b.commuteMin}m → <span class="good">${m.commuteMin}m</span></strong></div>
    <div class="rep-box"><span>Air Quality (AQI)</span><strong>${b.aqi} → <span class="good">${m.aqi} ${m.aqiLabel}</span></strong></div>
    <div class="rep-box"><span>Monsoon Flood Risk</span><strong>${b.floodRisk}% → <span class="good">${m.floodRisk}%</span></strong></div>
    <div class="rep-box"><span>Walkability & Approval</span><strong>${m.walkability}/100 · ${m.approval}%</strong></div>
  `;
  els.reportModal.classList.remove('hidden');
}

// =========================================================================
// BUTTON & KEYBOARD WIRING
// =========================================================================
els.btnFinishMetro.addEventListener('click', () => {
  state.activeMetroLineIdx = -1;
  els.btnFinishMetro.classList.add('hidden');
  setBanner('Metro line finalized! Click any new spot to start another line.', 'METRO');
});

els.btnUndo.addEventListener('click', () => {
  const last = state.history.pop();
  if (!last) return;
  state.budget += last.cost;
  if (last.type === 'metro-new') {
    state.metroLines.pop();
    state.activeMetroLineIdx = -1;
    els.btnFinishMetro.classList.add('hidden');
  } else if (last.type === 'metro-pt') {
    const l = state.metroLines[last.lineIdx];
    if (l) l.coords.pop();
  } else if (last.type === 'street') {
    state.upgradedCorridors.delete(last.id);
  } else if (last.type === 'park') {
    state.parks.pop();
  } else if (last.type === 'bus') {
    state.busHubs.pop();
  }
  syncMapData();
});

els.btnPlay.addEventListener('click', () => {
  state.playing = !state.playing;
  els.btnPlay.textContent = state.playing ? '⏸' : '▶';
  if (state.playing) {
    setBanner(`Simulation running — earn monthly municipal tax revenue and prepare for May Heatwave & July Monsoon!`, 'SIMULATION');
  }
});

els.btnSpeed.addEventListener('click', () => {
  state.speed = state.speed === 1 ? 2 : 1;
  els.btnSpeed.textContent = `${state.speed}×`;
});

els.btnTilt.addEventListener('click', () => {
  state.tilted = !state.tilted;
  els.btnTilt.textContent = state.tilted ? '3D Tilt' : '2D Flat';
  map.easeTo({ pitch: state.tilted ? state.city.pitch : 0, duration: 500 });
});

els.btnDemo.addEventListener('click', autoPlanDemo);
els.btnReset.addEventListener('click', () => loadCity(state.city));

els.btnKeepPlaying.addEventListener('click', () => els.reportModal.classList.add('hidden'));
els.btnNextCity.addEventListener('click', () => {
  const idx = CITY_SCENARIOS.findIndex((c) => c.id === state.city.id);
  loadCity(CITY_SCENARIOS[(idx + 1) % CITY_SCENARIOS.length]);
});
els.btnCopyScore.addEventListener('click', () => {
  const m = computeCityMetrics();
  const b = state.city.baseline;
  const txt = `🏙️ Fix My City: India — ${state.city.name} Grade ${m.grade}!\nCommute: ${b.commuteMin}m → ${m.commuteMin}m | AQI: ${b.aqi} → ${m.aqi} | Flood Risk: ${b.floodRisk}% → ${m.floodRisk}% | Walkability: ${m.walkability}/100`;
  navigator.clipboard?.writeText(txt).catch(() => {});
  els.btnCopyScore.textContent = '✓ Copied to Clipboard!';
  setTimeout(() => (els.btnCopyScore.textContent = 'Copy Shareable Scorecard'), 2200);
});

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.key === '1') selectTool('metro');
  if (e.key === '2') selectTool('street');
  if (e.key === '3') selectTool('park');
  if (e.key === '4') selectTool('bus');
  if (e.key === ' ') {
    e.preventDefault();
    els.btnPlay.click();
  }
});

// =========================================================================
// LIVE ANIMATION LOOP: GLIDING METRO TRAINS, TRAFFIC PULSES & MONSOON RAIN
// =========================================================================
const fxCtx = els.fxCanvas.getContext('2d');
const rainDrops = Array.from({ length: 160 }, () => ({
  x: Math.random(),
  y: Math.random(),
  l: 14 + Math.random() * 18,
  s: 0.65 + Math.random() * 0.5,
}));

function resizeFx() {
  els.fxCanvas.width = window.innerWidth;
  els.fxCanvas.height = window.innerHeight;
}
resizeFx();
window.addEventListener('resize', resizeFx);

let lastTs = performance.now();
let lastMoverUpdate = 0;
let animTime = 0;

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  animTime += dt;

  // 1. Advance 12-Month Calendar Clock when Playing
  if (state.playing) {
    state.monthProgress += dt * 0.24 * state.speed; // ~4s per month at 1x
    if (state.monthProgress >= 1) {
      state.monthProgress = 0;
      if (state.monthIdx < 11) {
        state.monthIdx++;
        const m = computeCityMetrics();
        const rev = Math.round(32 + m.approval * 0.55);
        state.budget += rev;
        const mon = MONTHS[state.monthIdx];
        if (mon.event) {
          setBanner(`${mon.event.title} — ${mon.event.desc} (+₹${rev} Cr tax collected)`, 'CRISIS', true);
        } else {
          setBanner(`${mon.name} Municipal Tax Collected: +₹${rev} Cr · Public Approval ${m.approval}%`, mon.name.toUpperCase());
        }
        syncMapData();
      } else if (!state.auditShown) {
        showYearEndAudit();
      }
    }
  }

  // 2. Update Animated Movers on MapLibre (~16 Hz keeps WebGL responsive & smooth)
  if (mapReady && now - lastMoverUpdate >= 60) {
    lastMoverUpdate = now;
    const moverFeatures = [];

    // Road traffic pulses (speed reflects real congestion!)
    for (const c of state.city.corridors) {
      const cong = getCorridorCongestion(c);
      const speed = 0.045 + (1 - cong) * 0.19;
      const color = state.upgradedCorridors.has(c.id)
        ? '#6EE7B7'
        : cong < 0.45
        ? '#34D399'
        : cong < 0.72
        ? '#FCD34D'
        : '#FCA5A5';
      for (let k = 0; k < 4; k++) {
        const t = (animTime * speed + k * 0.25) % 1;
        moverFeatures.push({
          type: 'Feature',
          properties: { r: 3.6, color, stroke: 0 },
          geometry: { type: 'Point', coordinates: sampleLine(c.coords, t) },
        });
      }
    }

    // Gliding Metro Trains along player-drawn lines!
    for (const line of state.metroLines) {
      if (line.coords.length < 2) continue;
      for (let k = 0; k < 2; k++) {
        const raw = (animTime * 0.16 + k * 0.5) % 2;
        const pingPong = raw <= 1 ? raw : 2 - raw;
        moverFeatures.push({
          type: 'Feature',
          properties: { r: 6.5, color: '#FFFFFF', stroke: 3 },
          geometry: { type: 'Point', coordinates: sampleLine(line.coords, pingPong) },
        });
      }
    }

    // Orbiting Electric Feeder Buses around deployed EV Hubs
    for (let i = 0; i < state.busHubs.length; i++) {
      const h = state.busHubs[i];
      const ang = animTime * 1.1 + i * 1.7;
      const dLat = (340 / 111320) * Math.sin(ang);
      const dLon = (340 / (111320 * Math.cos((h.coord[1] * Math.PI) / 180))) * Math.cos(ang);
      moverFeatures.push({
        type: 'Feature',
        properties: { r: 4.5, color: '#38BDF8', stroke: 1.5 },
        geometry: { type: 'Point', coordinates: [h.coord[0] + dLon, h.coord[1] + dLat] },
      });
    }

    map.getSource('movers').setData({ type: 'FeatureCollection', features: moverFeatures });
  }

  // 3. Seasonal Weather FX Overlay (July/Aug Monsoon Rain, May Heatwave, Nov Smog)
  const W = els.fxCanvas.width;
  const H = els.fxCanvas.height;
  fxCtx.clearRect(0, 0, W, H);
  if (state.monthIdx === 6 || state.monthIdx === 7) {
    fxCtx.strokeStyle = 'rgba(186, 224, 255, 0.34)';
    fxCtx.lineWidth = 1.4;
    fxCtx.beginPath();
    for (const d of rainDrops) {
      d.y = (d.y + dt * d.s * 1.1) % 1;
      d.x = (d.x - dt * 0.14 + 1) % 1;
      const px = d.x * W;
      const py = d.y * H;
      fxCtx.moveTo(px, py);
      fxCtx.lineTo(px - 4, py + d.l);
    }
    fxCtx.stroke();
  } else if (state.monthIdx === 4) {
    fxCtx.fillStyle = 'rgba(245, 158, 11, 0.06)';
    fxCtx.fillRect(0, 0, W, H);
  } else if (state.monthIdx === 10) {
    const m = computeCityMetrics();
    const alpha = Math.max(0, Math.min(0.24, (m.aqi - 75) / 800));
    fxCtx.fillStyle = `rgba(190, 178, 158, ${alpha})`;
    fxCtx.fillRect(0, 0, W, H);
  }
}

renderCitySwitcher();
renderTools();
renderHUD();
requestAnimationFrame(tick);
