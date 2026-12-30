/**
 * OpenStreet3D-inspired Interactive Street Cross-Section Designer for Indian Cities.
 * Renders a crisp architectural curb-to-curb SVG profile with live dimension bars,
 * real people-per-hour capacity physics, monsoon drainage, heat/AQI impact, and presets.
 */

export const SEGMENT_TYPES = {
  footpath: {
    id: 'footpath',
    label: 'Footpath',
    short: 'Walk',
    icon: '🚶',
    defaultW: 3.0,
    minW: 1.5,
    maxW: 5.5,
    color: '#D6B88D',
    surface: '#C8A97E',
    accent: '#F5E6CC',
    peoplePerM: 1200,
    walk: 8.5,
    drain: 1.5,
    aqi: 3.0,
    congestionRelief: 0.04,
  },
  bioswale: {
    id: 'bioswale',
    label: 'Trees + Drain',
    short: 'Green',
    icon: '🌳',
    defaultW: 2.0,
    minW: 1.2,
    maxW: 4.0,
    color: '#10B981',
    surface: '#15803D',
    accent: '#6EE7B7',
    peoplePerM: 0,
    walk: 6.0,
    drain: 11.0,
    aqi: 7.5,
    congestionRelief: 0.02,
  },
  cycle: {
    id: 'cycle',
    label: 'Cycle Lane',
    short: 'Cycle',
    icon: '🚲',
    defaultW: 2.0,
    minW: 1.5,
    maxW: 3.5,
    color: '#06B6D4',
    surface: '#0E7490',
    accent: '#67E8F9',
    peoplePerM: 1900,
    walk: 6.5,
    drain: 2.0,
    aqi: 5.5,
    congestionRelief: 0.08,
  },
  brt: {
    id: 'brt',
    label: 'EV Bus / BRT',
    short: 'EV Bus',
    icon: '🚌',
    defaultW: 3.5,
    minW: 3.2,
    maxW: 4.0,
    color: '#F97316',
    surface: '#9A3412',
    accent: '#FDBA74',
    peoplePerM: 2800,
    walk: 4.0,
    drain: 1.0,
    aqi: 6.5,
    congestionRelief: 0.22,
  },
  car: {
    id: 'car',
    label: 'Mixed Traffic',
    short: 'Cars',
    icon: '🚗',
    defaultW: 3.25,
    minW: 3.0,
    maxW: 4.0,
    color: '#64748B',
    surface: '#334155',
    accent: '#CBD5E1',
    peoplePerM: 420,
    walk: -2.2,
    drain: -1.8,
    aqi: -3.2,
    congestionRelief: 0.03,
  },
  parking: {
    id: 'parking',
    label: 'Auto / Park Bay',
    short: 'Bay',
    icon: '🛺',
    defaultW: 2.2,
    minW: 2.0,
    maxW: 3.0,
    color: '#8B5CF6',
    surface: '#4C1D95',
    accent: '#C4B5FD',
    peoplePerM: 180,
    walk: 1.5,
    drain: 0,
    aqi: 0.5,
    congestionRelief: 0.05,
  },
  chaos: {
    id: 'chaos',
    label: 'Encroached Edge',
    short: 'Chaos',
    icon: '🚧',
    defaultW: 2.5,
    minW: 1.5,
    maxW: 4.0,
    color: '#EF4444',
    surface: '#7F1D1D',
    accent: '#FCA5A5',
    peoplePerM: 60,
    walk: -8.0,
    drain: -7.5,
    aqi: -5.5,
    congestionRelief: -0.08,
  },
};

export function getBaselineSegments(rowMeters = 24) {
  if (rowMeters >= 28) {
    return [
      { type: 'chaos', w: 2.5 },
      { type: 'car', w: 3.5 },
      { type: 'car', w: 3.5 },
      { type: 'car', w: 3.5 },
      { type: 'car', w: 3.5 },
      { type: 'car', w: 3.5 },
      { type: 'car', w: 3.5 },
      { type: 'chaos', w: 2.5 },
      { type: 'footpath', w: Math.max(1.5, +(rowMeters - 26).toFixed(1)) },
    ];
  }
  const rem = Math.max(1.5, +(rowMeters - 21.5).toFixed(1));
  return [
    { type: 'chaos', w: 2.5 },
    { type: 'car', w: 3.5 },
    { type: 'car', w: 3.5 },
    { type: 'car', w: 3.5 },
    { type: 'car', w: 3.5 },
    { type: 'chaos', w: 2.5 },
    { type: 'parking', w: 2.5 },
    { type: 'footpath', w: rem },
  ];
}

export function getPresetsForROW(rowMeters = 24) {
  const r = rowMeters;
  if (r >= 28) {
    return {
      current: {
        name: '⚠️ Current Chaos',
        buryWires: false,
        segments: getBaselineSegments(r),
      },
      tendersure: {
        name: '🌿 TenderSURE Street',
        buryWires: true,
        segments: [
          { type: 'footpath', w: 3.5 },
          { type: 'bioswale', w: 2.0 },
          { type: 'cycle', w: 2.0 },
          { type: 'car', w: 3.0 },
          { type: 'car', w: 3.0 },
          { type: 'car', w: 3.0 },
          { type: 'car', w: 3.0 },
          { type: 'parking', w: 2.5 },
          { type: 'bioswale', w: 2.0 },
          { type: 'footpath', w: +(r - 24.0).toFixed(1) },
        ],
      },
      brt: {
        name: '🚌 Transit BRT Blvd',
        buryWires: true,
        segments: [
          { type: 'footpath', w: 3.5 },
          { type: 'bioswale', w: 2.0 },
          { type: 'cycle', w: 2.0 },
          { type: 'car', w: 3.0 },
          { type: 'brt', w: 3.5 },
          { type: 'brt', w: 3.5 },
          { type: 'car', w: 3.0 },
          { type: 'bioswale', w: 2.0 },
          { type: 'footpath', w: +(r - 22.5).toFixed(1) },
        ],
      },
      promenade: {
        name: '🚶 Heritage Promenade',
        buryWires: true,
        segments: [
          { type: 'footpath', w: 5.0 },
          { type: 'bioswale', w: 3.0 },
          { type: 'cycle', w: 2.5 },
          { type: 'brt', w: 3.5 },
          { type: 'brt', w: 3.5 },
          { type: 'cycle', w: 2.5 },
          { type: 'bioswale', w: 3.0 },
          { type: 'footpath', w: +(r - 23.0).toFixed(1) },
        ],
      },
    };
  }

  return {
    current: {
      name: '⚠️ Current Chaos',
      buryWires: false,
      segments: getBaselineSegments(r),
    },
    tendersure: {
      name: '🌿 TenderSURE Street',
      buryWires: true,
      segments: [
        { type: 'footpath', w: 3.0 },
        { type: 'bioswale', w: 1.5 },
        { type: 'cycle', w: 2.0 },
        { type: 'car', w: 3.0 },
        { type: 'car', w: 3.0 },
        { type: 'parking', w: 2.5 },
        { type: 'cycle', w: 2.0 },
        { type: 'bioswale', w: 1.5 },
        { type: 'footpath', w: +(r - 18.5).toFixed(1) },
      ],
    },
    brt: {
      name: '🚌 Transit BRT Blvd',
      buryWires: true,
      segments: [
        { type: 'footpath', w: 3.5 },
        { type: 'bioswale', w: 1.5 },
        { type: 'car', w: 3.0 },
        { type: 'brt', w: 3.5 },
        { type: 'brt', w: 3.5 },
        { type: 'car', w: 3.0 },
        { type: 'bioswale', w: 1.5 },
        { type: 'footpath', w: +(r - 19.5).toFixed(1) },
      ],
    },
    promenade: {
      name: '🚶 Heritage Promenade',
      buryWires: true,
      segments: [
        { type: 'footpath', w: 4.5 },
        { type: 'bioswale', w: 2.0 },
        { type: 'cycle', w: 2.0 },
        { type: 'brt', w: 3.5 },
        { type: 'brt', w: 3.5 },
        { type: 'bioswale', w: 2.0 },
        { type: 'footpath', w: +(r - 17.5).toFixed(1) },
      ],
    },
  };
}

export function evaluateStreetDesign(segments, rowMeters, buryWires = true) {
  let usedM = 0;
  let peoplePerHr = 0;
  let walkBonus = buryWires ? 5 : -4;
  let drainBonus = 0;
  let aqiDrop = buryWires ? 3 : 0;
  let congRelief = 0;
  let chaosCount = 0;
  let footpathW = 0;
  let greenW = 0;
  let brtCount = 0;

  for (const seg of segments) {
    const def = SEGMENT_TYPES[seg.type];
    if (!def) continue;
    usedM += seg.w;
    peoplePerHr += def.peoplePerM * seg.w;
    walkBonus += def.walk * (seg.w / def.defaultW);
    drainBonus += def.drain * (seg.w / def.defaultW);
    aqiDrop += def.aqi * (seg.w / def.defaultW);
    congRelief += def.congestionRelief;
    if (seg.type === 'chaos') chaosCount++;
    if (seg.type === 'footpath') footpathW += seg.w;
    if (seg.type === 'bioswale') greenW += seg.w;
    if (seg.type === 'brt') brtCount++;
  }

  usedM = +usedM.toFixed(2);
  const overLimit = usedM > rowMeters + 0.05;
  const walkScore = Math.max(8, Math.min(99, Math.round(32 + walkBonus)));
  const drainScore = Math.max(6, Math.min(98, Math.round(28 + drainBonus * 2.1)));
  const aqiReduction = Math.max(0, Math.min(34, Math.round(aqiDrop * 0.7)));
  const congestionFactor = Math.max(0.16, Math.min(0.95, 0.88 - congRelief - (buryWires ? 0.06 : 0)));
  const composite = Math.round(
    Math.min(100, peoplePerHr / 240) * 0.34 + walkScore * 0.3 + drainScore * 0.2 + Math.min(100, aqiReduction * 3.5) * 0.16
  );

  let grade = 'D';
  if (chaosCount === 0 && composite >= 82) grade = 'S+';
  else if (chaosCount === 0 && composite >= 70) grade = 'A';
  else if (composite >= 56) grade = 'B';
  else if (composite >= 42) grade = 'C';

  // Cost scales slightly with BRT/bioswale complexity
  const cost = Math.round(45 + brtCount * 10 + (greenW > 0 ? 8 : 0) + (buryWires ? 7 : 0));

  return {
    usedM,
    rowMeters,
    overLimit,
    peoplePerHr: Math.round(peoplePerHr),
    walkScore,
    drainScore,
    aqiReduction,
    congestionFactor,
    footpathW: +footpathW.toFixed(1),
    greenW: +greenW.toFixed(1),
    brtCount,
    chaosCount,
    composite,
    grade,
    cost,
    buryWires,
  };
}

/**
 * Renders an OpenStreet3D-inspired architectural street cross-section + perspective SVG
 * showing curb-to-curb measurement rulers, buildings, overhead/buried cables, vehicles, trees & drains.
 */
export function renderCrossSectionSVG(segments, rowMeters, buryWires, cityName) {
  const W = 860;
  const H = 264;
  const padX = 54;
  const usableW = W - padX * 2;
  const totalSpan = Math.max(rowMeters, segments.reduce((s, x) => s + x.w, 0), 1);
  const scale = usableW / totalSpan;
  const groundY = 204;

  // Compute segment screen spans (keep exact meters separate from screen pixels!)
  let curX = padX;
  const boxes = segments.map((seg, idx) => {
    const def = SEGMENT_TYPES[seg.type] || SEGMENT_TYPES.car;
    const x = curX;
    const wPx = seg.w * scale;
    curX += wPx;
    return { type: seg.type, wMeters: seg.w, def, idx, x, wPx, cx: x + wPx / 2 };
  });

  // Compute curb-to-curb roadway span (everything between outer footpaths/bioswales)
  let firstRoadIdx = boxes.findIndex((b) => !['footpath', 'bioswale'].includes(b.type));
  let lastRoadIdx = [...boxes].reverse().findIndex((b) => !['footpath', 'bioswale'].includes(b.type));
  lastRoadIdx = lastRoadIdx >= 0 ? boxes.length - 1 - lastRoadIdx : -1;

  const hasChaos = boxes.some((b) => b.type === 'chaos');
  const hasDrain = boxes.some((b) => b.type === 'bioswale');

  // Sky gradient depends on air quality / chaos
  const skyTop = hasChaos ? '#1E2430' : '#0F2537';
  const skyBot = hasChaos ? '#3B342E' : '#193B52';

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="sd-svg" role="img" aria-label="Interactive street cross-section blueprint for ${cityName}">`;
  svg += `
    <defs>
      <linearGradient id="sd-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${skyTop}"/>
        <stop offset="100%" stop-color="${skyBot}"/>
      </linearGradient>
      <linearGradient id="sd-bldg-l" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#1E293B"/>
        <stop offset="100%" stop-color="#334155"/>
      </linearGradient>
      <linearGradient id="sd-bldg-r" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#334155"/>
        <stop offset="100%" stop-color="#1E293B"/>
      </linearGradient>
    </defs>
    <rect x="0" y="0" width="${W}" height="${H}" rx="12" fill="url(#sd-sky)"/>
  `;

  // Subtle architectural drafting grid
  for (let gx = padX; gx <= W - padX; gx += 40) {
    svg += `<line x1="${gx}" y1="54" x2="${gx}" y2="${groundY}" stroke="rgba(255,255,255,0.04)" stroke-width="1"/>`;
  }

  // Left & Right Indian Urban Storefront Facades (framing the ROW edges)
  svg += `
    <rect x="0" y="64" width="${padX}" height="${groundY - 64}" fill="url(#sd-bldg-l)"/>
    <rect x="${W - padX}" y="52" width="${padX}" height="${groundY - 52}" fill="url(#sd-bldg-r)"/>
    <rect x="0" y="164" width="${padX}" height="6" fill="#D95D32" opacity="0.88"/>
    <rect x="${W - padX}" y="164" width="${padX}" height="6" fill="#D95D32" opacity="0.88"/>
  `;
  // Storefront windows
  for (let wy = 78; wy <= 138; wy += 24) {
    svg += `<rect x="10" y="${wy}" width="14" height="14" rx="2" fill="#FDE68A" opacity="0.32"/>`;
    svg += `<rect x="30" y="${wy}" width="14" height="14" rx="2" fill="#FDE68A" opacity="0.22"/>`;
    svg += `<rect x="${W - 44}" y="${wy}" width="14" height="14" rx="2" fill="#FDE68A" opacity="0.32"/>`;
    svg += `<rect x="${W - 24}" y="${wy}" width="14" height="14" rx="2" fill="#FDE68A" opacity="0.22"/>`;
  }

  // Overhead tangled power cables if NOT buried
  if (!buryWires) {
    svg += `
      <line x1="${padX + 6}" y1="84" x2="${padX + 6}" y2="${groundY}" stroke="#64748B" stroke-width="3"/>
      <line x1="${W - padX - 6}" y1="84" x2="${W - padX - 6}" y2="${groundY}" stroke="#64748B" stroke-width="3"/>
      <path d="M ${padX + 6} 90 Q ${W / 2} 118 ${W - padX - 6} 90" fill="none" stroke="#94A3B8" stroke-width="1.4" opacity="0.7"/>
      <path d="M ${padX + 6} 96 Q ${W / 2} 128 ${W - padX - 6} 98" fill="none" stroke="#CBD5E1" stroke-width="1.1" opacity="0.55"/>
      <path d="M ${padX + 6} 102 Q ${W / 2} 135 ${W - padX - 6} 104" fill="none" stroke="#64748B" stroke-width="1.2" opacity="0.65"/>
      <text x="${W / 2}" y="114" text-anchor="middle" fill="#FCA5A5" font-size="9.5" font-family="ui-monospace, monospace" font-weight="700">⚡ UNBURIED OVERHEAD CABLES</text>
    `;
  }

  // OpenStreet3D-style TOP DIMENSION RULER BAR (Curb-to-curb + Left/Right Sidewalk profile!)
  svg += `
    <rect x="${padX}" y="12" width="${usableW}" height="34" rx="7" fill="rgba(13,17,23,0.72)" stroke="rgba(255,255,255,0.14)"/>
  `;
  if (firstRoadIdx >= 0 && lastRoadIdx >= firstRoadIdx) {
    const roadX1 = boxes[firstRoadIdx].x;
    const roadX2 = boxes[lastRoadIdx].x + boxes[lastRoadIdx].wPx;
    const roadMeters = boxes.slice(firstRoadIdx, lastRoadIdx + 1).reduce((s, b) => s + b.wMeters, 0);
    const leftEdgeM = boxes.slice(0, firstRoadIdx).reduce((s, b) => s + b.wMeters, 0);
    const rightEdgeM = boxes.slice(lastRoadIdx + 1).reduce((s, b) => s + b.wMeters, 0);

    // Elevation curb-profile polyline (OpenStreet3D signature blue profile line!)
    svg += `
      <polyline points="${padX},25 ${roadX1},25 ${roadX1 + 4},30 ${(roadX1 + roadX2) / 2},28 ${roadX2 - 4},30 ${roadX2},25 ${padX + usableW},25"
        fill="none" stroke="#38BDF8" stroke-width="2"/>
    `;
    if (leftEdgeM > 0.2 && roadX1 - padX > 72) {
      svg += `<text x="${(padX + roadX1) / 2}" y="41" text-anchor="middle" fill="#E2E8F0" font-size="10" font-family="ui-monospace, monospace" font-weight="700">Walk ${leftEdgeM.toFixed(1)}m</text>`;
    }
    svg += `<text x="${(roadX1 + roadX2) / 2}" y="41" text-anchor="middle" fill="#38BDF8" font-size="10.5" font-family="ui-monospace, monospace" font-weight="800">Curb to curb ${roadMeters.toFixed(1)}m (${Math.round(roadMeters * 3.281)} ft)</text>`;
    if (rightEdgeM > 0.2 && padX + usableW - roadX2 > 72) {
      svg += `<text x="${(roadX2 + padX + usableW) / 2}" y="41" text-anchor="middle" fill="#E2E8F0" font-size="10" font-family="ui-monospace, monospace" font-weight="700">Walk ${rightEdgeM.toFixed(1)}m</text>`;
    }
  } else {
    // Full pedestrian/green plaza!
    svg += `
      <line x1="${padX}" y1="26" x2="${padX + usableW}" y2="26" stroke="#34D399" stroke-width="2.5"/>
      <text x="${W / 2}" y="41" text-anchor="middle" fill="#6EE7B7" font-size="10.5" font-family="ui-monospace, monospace" font-weight="800">100% CAR-FREE PEDESTRIAN &amp; GREEN PLAZA · ${totalSpan.toFixed(1)}m</text>
    `;
  }

  // Earth / Roadbed sub-base
  svg += `<rect x="0" y="${groundY}" width="${W}" height="${H - groundY}" fill="#0F172A"/>`;

  // Sleek underground utility duct strip visible beneath the roadbed when cables are buried!
  if (buryWires) {
    svg += `
      <rect x="${padX}" y="${groundY + 26}" width="${usableW}" height="18" rx="4" fill="rgba(16,185,129,0.14)" stroke="rgba(16,185,129,0.45)" stroke-dasharray="4 3"/>
      <text x="${W / 2}" y="${groundY + 38}" text-anchor="middle" fill="#6EE7B7" font-size="9.5" font-family="ui-monospace, monospace" font-weight="700">✓ BURIED POWER / FIBER DUCTS &amp; MONSOON STORMWATER CONDUIT</text>
    `;
  }

  // Render Each Segment Surface + Architectural Elevation Illustration
  for (const b of boxes) {
    const isRaised = b.type === 'footpath' || b.type === 'bioswale';
    const topY = isRaised ? groundY - 8 : groundY;
    const h = isRaised ? 26 : 18;

    // Cross-section pavement block
    svg += `<rect x="${b.x + 0.5}" y="${topY}" width="${Math.max(2, b.wPx - 1)}" height="${h}" fill="${b.def.surface}" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>`;
    // Top edge highlight
    svg += `<rect x="${b.x + 0.5}" y="${topY}" width="${Math.max(2, b.wPx - 1)}" height="3" fill="${b.def.color}"/>`;

    // Segment width measurement label right below roadbed
    if (b.wPx >= 34) {
      svg += `<text x="${b.cx}" y="${groundY + 13}" text-anchor="middle" fill="#F8FAFC" font-size="9.5" font-family="ui-monospace, monospace" font-weight="700">${b.wMeters.toFixed(1)}m</text>`;
    }

    // Crisp vector silhouette illustrations above each lane type
    const base = topY;
    if (b.type === 'footpath') {
      // Modern Indian street lamp + walking pedestrian
      svg += `
        <line x1="${b.cx - 10}" y1="${base - 52}" x2="${b.cx - 10}" y2="${base}" stroke="#94A3B8" stroke-width="2"/>
        <circle cx="${b.cx - 6}" cy="${base - 52}" r="3.5" fill="#FDE68A"/>
        <circle cx="${b.cx + 8}" cy="${base - 24}" r="3.6" fill="#F8FAFC"/>
        <line x1="${b.cx + 8}" y1="${base - 20}" x2="${b.cx + 8}" y2="${base - 9}" stroke="#F8FAFC" stroke-width="2.5" stroke-linecap="round"/>
        <line x1="${b.cx + 8}" y1="${base - 9}" x2="${b.cx + 4}" y2="${base}" stroke="#F8FAFC" stroke-width="2"/>
        <line x1="${b.cx + 8}" y1="${base - 9}" x2="${b.cx + 12}" y2="${base}" stroke="#F8FAFC" stroke-width="2"/>
      `;
    } else if (b.type === 'bioswale') {
      // Lush Neem/Rain tree canopy + recessed blue stormwater swale trough
      svg += `
        <rect x="${b.x + 4}" y="${base + 2}" width="${Math.max(4, b.wPx - 8)}" height="6" rx="3" fill="#0284C7" opacity="0.85"/>
        <rect x="${b.cx - 2.5}" y="${base - 36}" width="5" height="36" fill="#78350F"/>
        <circle cx="${b.cx}" cy="${base - 48}" r="${Math.min(24, b.wPx * 0.42 + 6)}" fill="#16A34A" opacity="0.92"/>
        <circle cx="${b.cx - 8}" cy="${base - 44}" r="${Math.min(16, b.wPx * 0.3 + 4)}" fill="#22C55E" opacity="0.88"/>
        <circle cx="${b.cx + 9}" cy="${base - 45}" r="${Math.min(15, b.wPx * 0.28 + 4)}" fill="#15803D" opacity="0.88"/>
      `;
    } else if (b.type === 'cycle') {
      // Bollard + cyclist silhouette
      svg += `
        <rect x="${b.x + 3}" y="${base - 11}" width="3" height="11" rx="1" fill="#67E8F9"/>
        <circle cx="${b.cx - 6}" cy="${base - 6}" r="5.5" fill="none" stroke="#67E8F9" stroke-width="1.8"/>
        <circle cx="${b.cx + 7}" cy="${base - 6}" r="5.5" fill="none" stroke="#67E8F9" stroke-width="1.8"/>
        <polyline points="${b.cx - 6},${base - 6} ${b.cx},${base - 15} ${b.cx + 7},${base - 6}" fill="none" stroke="#E0F2FE" stroke-width="1.6"/>
        <circle cx="${b.cx + 1}" cy="${base - 23}" r="3.2" fill="#E0F2FE"/>
      `;
    } else if (b.type === 'brt') {
      // Sleek Electric Indian City Bus (BMTC/BEST/DTC style)
      const bw = Math.min(54, Math.max(26, b.wPx - 10));
      const bx = b.cx - bw / 2;
      svg += `
        <rect x="${bx}" y="${base - 42}" width="${bw}" height="36" rx="6" fill="#EA580C" stroke="#FED7AA" stroke-width="1.5"/>
        <rect x="${bx + 4}" y="${base - 36}" width="${bw - 8}" height="15" rx="3" fill="#0F172A"/>
        <rect x="${bx + 6}" y="${base - 34}" width="${Math.max(4, bw - 12)}" height="11" rx="2" fill="#38BDF8" opacity="0.55"/>
        <circle cx="${bx + 9}" cy="${base - 12}" r="2.8" fill="#FEF08A"/>
        <circle cx="${bx + bw - 9}" cy="${base - 12}" r="2.8" fill="#FEF08A"/>
        <rect x="${bx + 6}" y="${base - 6}" width="7" height="6" rx="1.5" fill="#1E293B"/>
        <rect x="${bx + bw - 13}" y="${base - 6}" width="7" height="6" rx="1.5" fill="#1E293B"/>
        <text x="${b.cx}" y="${base - 11}" text-anchor="middle" fill="#FFF7ED" font-size="7.5" font-family="ui-monospace, monospace" font-weight="800">EV BUS</text>
      `;
    } else if (b.type === 'car') {
      // Compact sedan / SUV front silhouette
      const cw = Math.min(44, Math.max(24, b.wPx - 12));
      const cx = b.cx - cw / 2;
      svg += `
        <path d="M ${cx + 5} ${base - 15} L ${cx + 10} ${base - 26} L ${cx + cw - 10} ${base - 26} L ${cx + cw - 5} ${base - 15} Z" fill="#475569" stroke="#94A3B8" stroke-width="1.2"/>
        <rect x="${cx}" y="${base - 16}" width="${cw}" height="12" rx="3.5" fill="#64748B" stroke="#CBD5E1" stroke-width="1"/>
        <circle cx="${cx + 7}" cy="${base - 10}" r="2.2" fill="#FEF08A"/>
        <circle cx="${cx + cw - 7}" cy="${base - 10}" r="2.2" fill="#FEF08A"/>
        <rect x="${cx + 4}" y="${base - 4}" width="6" height="4" rx="1" fill="#0F172A"/>
        <rect x="${cx + cw - 10}" y="${base - 4}" width="6" height="4" rx="1" fill="#0F172A"/>
      `;
    } else if (b.type === 'parking') {
      // Iconic Indian Green & Yellow Auto-Rickshaw in organized bay!
      const aw = Math.min(30, Math.max(20, b.wPx - 8));
      const ax = b.cx - aw / 2;
      svg += `
        <rect x="${ax + 2}" y="${base - 28}" width="${aw - 4}" height="14" rx="4" fill="#FACC15"/>
        <rect x="${ax}" y="${base - 16}" width="${aw}" height="12" rx="3" fill="#16A34A"/>
        <rect x="${ax + 5}" y="${base - 24}" width="${Math.max(4, aw - 10)}" height="8" rx="2" fill="#1E293B"/>
        <circle cx="${b.cx}" cy="${base - 10}" r="2.4" fill="#FEF9C3"/>
      `;
    } else if (b.type === 'chaos') {
      // Broken edge, puddle & warning cones
      svg += `
        <ellipse cx="${b.cx}" cy="${base - 1}" rx="${Math.max(8, b.wPx * 0.34)}" ry="3.5" fill="#38BDF8" opacity="0.55"/>
        <polygon points="${b.cx - 7},${base} ${b.cx},${base - 16} ${b.cx + 7},${base}" fill="#F97316"/>
        <rect x="${b.cx - 4}" y="${base - 9}" width="8" height="2.5" fill="#FFFFFF"/>
        <text x="${b.cx}" y="${base - 22}" text-anchor="middle" fill="#FCA5A5" font-size="9" font-weight="800">CHAOS</text>
      `;
    }

    // Top lane pill tag
    if (b.wPx >= 40) {
      svg += `<text x="${b.cx}" y="68" text-anchor="middle" fill="${b.def.accent}" font-size="9.5" font-weight="700">${b.def.short}</text>`;
    }
  }

  // Waterlogging puddle warning if no drainage & chaos exists
  if (!hasDrain && hasChaos) {
    svg += `<text x="${W - padX - 8}" y="${groundY + 35}" text-anchor="end" fill="#38BDF8" font-size="9" font-family="ui-monospace, monospace" font-weight="700">⚠ ZERO STORMWATER DRAINAGE — FLOOD RISK HIGH</text>`;
  }

  svg += `</svg>`;
  return svg;
}
