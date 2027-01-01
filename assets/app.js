/**
 * Shiji Atlas — Open-source Multi-Dimensional Interactive Shiji Reader
 * Features: Classical Reader · Full-Book Timeline · Person Index · Region Explorer · Character Relationship Graph
 * Live historical map engine powered by 江山入画 (https://jsrh.world/)
 */

const ATLAS_ORIGIN = 'https://jsrh.world';

// A fixed source label on the official demo only. No user or session identifiers.
function atlasLink(path) {
  const url = new URL(path, ATLAS_ORIGIN);
  if (location.origin === 'https://duliangang.github.io' && location.pathname.startsWith('/shiji-atlas/')) {
    url.searchParams.set('utm_source', 'shiji_atlas');
  }
  return url.href;
}
for (const link of document.querySelectorAll('#link-atlas-main, .powered-badge')) {
  link.href = atlasLink('/');
}

const $ = (sel, root = document) => root.querySelector(sel);
const els = {
  volTitle: $('#vol-title'),
  volMeta: $('#vol-meta'),
  modeNav: $('#mode-nav'),
  readerPane: $('#reader-pane'),
  loading: $('#loading-state'),
  volumeMessage: $('#volume-message'),
  volumeRetry: $('#volume-retry'),
  sectionsRoot: $('#sections-root'),
  prevVol: $('#btn-prev-vol'),
  nextVol: $('#btn-next-vol'),
  linkFullShiji: $('#link-full-shiji'),
  linkModernGo: $('#link-modern-go'),
  frame: $('#atlas-frame'),
  overlay: $('#route-overlay'),
  mapYearLabel: $('#map-year-label'),
  btnFollow: $('#btn-follow'),
  btnOverview: $('#btn-overview'),
  btnOpenYear: $('#btn-open-year'),
  guideStep: $('#guide-step'),
  guideTitle: $('#guide-title'),
  guideDesc: $('#guide-desc'),
  guidePlaces: $('#guide-places'),
  btnPrevSec: $('#btn-prev-sec'),
  btnNextSec: $('#btn-next-sec'),
  btnCatalog: $('#btn-catalog'),
  catalogDialog: $('#catalog-dialog'),
  btnCloseCatalog: $('#btn-close-catalog'),
  catalogSearch: $('#catalog-search'),
  catTabs: $('#cat-tabs'),
  catalogList: $('#catalog-list'),
  btnModern: $('#btn-modern'),
  modernDialog: $('#modern-dialog'),
  btnCloseModern: $('#btn-close-modern'),
  btnFontDec: $('#btn-font-dec'),
  btnFontInc: $('#btn-font-inc'),
  splitter: $('#splitter'),
  // Explorer views
  tlSearch: $('#tl-search'),
  tlEras: $('#tl-eras'),
  tlList: $('#tl-list'),
  pplSearch: $('#ppl-search'),
  pplEras: $('#ppl-eras'),
  pplDetail: $('#ppl-detail'),
  pplGrid: $('#ppl-grid'),
  regionCards: $('#region-cards'),
  regionEventsHead: $('#region-events-head'),
  regionEvents: $('#region-events'),
  graphClusters: $('#graph-clusters'),
  relSvg: $('#rel-svg'),
  graphInspector: $('#graph-inspector'),
};

const ERAS = ['全部', '上古三代', '春秋', '战国', '秦汉之际', '西汉前期', '汉武盛世'];
const CLUSTERS = ['楚汉争霸', '大秦帝国', '战国纵横', '春秋孔门', '汉武盛世'];
const REGION_SPOTLIGHTS = {
  guanzhong: { cx: 108.8, cy: 34.5, rx: 2.6, ry: 1.5, spanLon: 13, year: -206 },
  zhongyuan: { cx: 113.5, cy: 34.3, rx: 3.1, ry: 1.8, spanLon: 15, year: -206 },
  jiangdong: { cx: 117.4, cy: 31.6, rx: 4.5, ry: 2.9, spanLon: 19, year: -206 },
  qilu:      { cx: 118.2, cy: 36.2, rx: 3.4, ry: 1.8, spanLon: 16, year: -206 },
  yanzhao:   { cx: 115.6, cy: 38.6, rx: 3.2, ry: 2.3, spanLon: 17, year: -206 },
  jin:       { cx: 111.9, cy: 36.8, rx: 2.2, ry: 2.4, spanLon: 15, year: -206 },
  bashu:     { cx: 105.8, cy: 31.4, rx: 3.4, ry: 2.4, spanLon: 17, year: -206 },
  frontier:  { cx: 99.0,  cy: 40.5, rx: 18.0, ry: 5.5, spanLon: 52, year: -119 },
};
const REL_COLORS = {
  宿敌: '#9a341f',
  君臣: '#2b6cb0',
  知己: '#2f855a',
  同盟: '#2f855a',
  亲族: '#b7791f',
  师徒: '#6b46c1',
  传承: '#6b46c1',
};

const state = {
  mode: 'read',
  catalog: [],
  indexes: null,
  volData: null,
  volume: 7,
  sectionIdx: 0,
  selectedPlace: null,
  following: true,
  overview: false,
  mapReady: false,
  projection: null,
  reqSeq: 0,
  catFilter: '全部',
  fontSize: 18,
  scrollLockUntil: 0,
  // Explorer state
  tlEra: '全部',
  pplEra: '全部',
  selectedPerson: null,
  activeRegionId: 'guanzhong',
  activeCluster: '楚汉争霸',
  graphSelectedNode: '项羽',
};

const CHINESE_NUMS = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function toZhNum(n) {
  if (n <= 0) return String(n);
  if (n < 10) return CHINESE_NUMS[n];
  if (n < 20) return '十' + CHINESE_NUMS[n % 10];
  if (n < 100) return CHINESE_NUMS[Math.floor(n / 10)] + '十' + CHINESE_NUMS[n % 10];
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (rem === 0) return CHINESE_NUMS[h] + '百';
  if (rem < 10) return CHINESE_NUMS[h] + '百零' + CHINESE_NUMS[rem];
  return CHINESE_NUMS[h] + '百' + (rem < 20 ? '一十' + CHINESE_NUMS[rem % 10] : toZhNum(rem));
}

function mapYearOf(yearVal) {
  const y = Number(yearVal);
  if (!Number.isFinite(y) || y === 0) return -206;
  return y > 0 ? -y : y;
}

function formatYearLabel(yearVal) {
  const y = Number(yearVal);
  if (!Number.isFinite(y) || y === 0) return '上古地望';
  return y > 0 ? `公元前 ${y} 年` : `公元 ${Math.abs(y)} 年`;
}

function primaryStop(sec) {
  if (sec?.route?.length) return sec.route[0];
  return [108.94, 34.26, '长安'];
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/* ---------- Cross-Origin Map Bridge (jsrh.world) ---------- */

// The frame changes the year asynchronously. Finish one request before
// sending the most recent camera, so an older year cannot win a race.
let pendingView, inFlight, frameTimer;
function failMap() {
  clearTimeout(frameTimer);
  state.mapReady = false;
  inFlight = pendingView = state.projection = null;
  els.overlay.replaceChildren();
  els.mapYearLabel.textContent = '地图暂不可用';
  $('#map-retry').hidden = false;
}

function bootAtlasIframe(initialYear) {
  clearTimeout(frameTimer);
  $('#map-retry').hidden = true;
  state.mapReady = false;
  els.mapYearLabel.textContent = '地图加载中…';
  els.frame.src = atlasLink(`/?year=${initialYear}&presentation=1`);
  frameTimer = setTimeout(failMap, 18000);
}
$('#map-retry').onclick = () => state.volData && bootAtlasIframe(mapYearOf(state.volData.sections[state.sectionIdx].year));

function flushView() {
  if (!pendingView || inFlight || !state.mapReady) return;
  inFlight = pendingView;
  pendingView = null;
  els.frame.contentWindow.postMessage(inFlight, ATLAS_ORIGIN);
  frameTimer = setTimeout(failMap, 15000);
}

window.addEventListener('message', (ev) => {
  if (ev.origin !== ATLAS_ORIGIN || ev.source !== els.frame.contentWindow) return;
  const d = ev.data;
  if (!d || typeof d !== 'object') return;
  if (d.type === 'atlas:ready') {
    clearTimeout(frameTimer);
    $('#map-retry').hidden = true;
    state.mapReady = true;
    inFlight = null;
    syncMap();
    return;
  }
  if (!state.mapReady || !Number.isInteger(d.reqId) || (d.reqId !== state.reqSeq && d.reqId !== inFlight?.reqId)) return;
  if (d.type === 'atlas:projection' && d.reqId === state.reqSeq) {
    if (![d.ox,d.oy,d.kx,d.ky].every(Number.isFinite)) return;
    state.projection = { ox: d.ox, oy: d.oy, kx: d.kx, ky: d.ky };
    paintOverlay();
  } else if (d.type === 'atlas:done' && inFlight && d.reqId === inFlight.reqId) {
    clearTimeout(frameTimer);
    inFlight = null;
    if (pendingView) return flushView();
    if (!state.volData) return; // The previous camera can finish while a new volume loads.
    const sec = state.volData.sections[state.sectionIdx];
    const reg = state.indexes?.regions.find(r => r.id === state.activeRegionId);
    els.mapYearLabel.textContent = state.mode === 'regions' && reg
      ? `${reg.name.split(' · ')[0]} · 前${Math.abs(d.year)}年`
      : sec.year ? formatYearLabel(sec.year) : '上古地望 · 前206年底图';
  } else if (d.type === 'atlas:error' && inFlight && d.reqId === inFlight.reqId) failMap();
});

function projectLonLat(lon, lat) {
  const p = state.projection;
  if (!p) return null;
  return [
    Math.round(p.ox + (lon - 110) * p.kx),
    Math.round(p.oy + (lat - 34) * p.ky),
  ];
}

// Match two zoom-out clicks in the atlas for the default reading view.
const READING_ZOOM_FACTOR = 1 / (1.35 ** 2);

function sendCamera(year, lon, lat, customK = null) {
  const w = els.frame.clientWidth || 640;
  const h = els.frame.clientHeight || 480;
  const mobile = window.innerWidth <= 860;
  const topPad = customK ? 48 : mobile ? 46 : 64;
  const bottomPad = customK ? 24 : mobile ? 84 : 136;
  const availH = Math.max(100, h - topPad - bottomPad);
  const cy = topPad + availH / 2;

  let base;
  if (customK) {
    base = { x: lon, y: lat, k: customK };
  } else if (state.overview) {
    base = {
      x: lon < 85 ? 98 : 109,
      y: 34,
      k: Math.min(w / (lon < 85 ? 61 : 38), availH / 28),
    };
  } else {
    base = {
      x: lon,
      y: lat,
      k: Math.max(10, 0.88 * Math.min(w / 17, availH / 10)) * READING_ZOOM_FACTOR,
    };
  }

  const camera = {
    x: base.x,
    y: base.y + (cy - h / 2) / (base.k * 1.215),
    k: base.k,
    cx: w / 2,
    cy: h / 2,
  };

  els.btnOpenYear.href = atlasLink(`/?year=${year}`);
  if (!els.frame.src) {
    bootAtlasIframe(year);
    return;
  }
  if (!state.mapReady || !els.frame.contentWindow) return;

  pendingView = { type: 'atlas:present', reqId: ++state.reqSeq, year, camera };
  flushView();
}

function syncMap() {
  if (!state.volData || state.mode === 'graph') return;
  if (state.mode === 'regions') {
    const spot = REGION_SPOTLIGHTS[state.activeRegionId];
    const k = Math.min(55, els.frame.clientWidth / spot.spanLon,
      (els.frame.clientHeight - 64) / (3.1 * spot.ry));
    sendCamera(spot.year, spot.cx, spot.cy, Math.max(5, k));
    return;
  }
  const sec = state.volData?.sections?.[state.sectionIdx];
  if (!sec) return;
  const [lon, lat] = state.selectedPlace || primaryStop(sec);
  sendCamera(mapYearOf(sec.year), lon, lat);
}

/* ---------- SVG Route, Pin & Glowing Region Overlay ---------- */

function paintOverlay() {
  if (!state.projection) return;
  const w = els.frame.clientWidth;
  const h = els.frame.clientHeight;
  els.overlay.setAttribute('viewBox', `0 0 ${w} ${h}`);

  // In Regions mode: smooth cinematic radial spotlight (dim surroundings, illuminate active region, zero boxy borders!)
  if (state.mode === 'regions' && state.indexes) {
    const regs = state.indexes.regions;
    const activeReg = regs.find((r) => r.id === state.activeRegionId) || regs[0];
    const spot = activeReg && REGION_SPOTLIGHTS[activeReg.id];
    if (!spot) return;

    const cxy = projectLonLat(spot.cx, spot.cy);
    const exy = projectLonLat(spot.cx + spot.rx, spot.cy);
    const nxy = projectLonLat(spot.cx, spot.cy + spot.ry);
    if (!cxy || !exy || !nxy) return;

    const rxPx = Math.max(48, Math.abs(exy[0] - cxy[0]));
    const ryPx = Math.max(36, Math.abs(cxy[1] - nxy[1]));

    let svg = `<defs>
      <radialGradient id="spotGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="black" stop-opacity="1"/>
        <stop offset="68%" stop-color="black" stop-opacity="1"/>
        <stop offset="100%" stop-color="black" stop-opacity="0"/>
      </radialGradient>
      <mask id="regionSpotlight">
        <rect x="0" y="0" width="${w}" height="${h}" fill="white"/>
        <ellipse cx="${cxy[0]}" cy="${cxy[1]}" rx="${Math.round(rxPx * 1.25)}" ry="${Math.round(ryPx * 1.25)}" fill="url(#spotGrad)"/>
      </mask>
    </defs>`;

    // Dim everything outside the soft feathered spotlight
    svg += `<rect x="0" y="0" width="${w}" height="${h}" fill="rgba(16, 12, 9, 0.47)" mask="url(#regionSpotlight)" style="pointer-events:none"/>`;

    // Subtle clickable labels for other regions in the darkened area (no ugly boxes!)
    regs.forEach((r) => {
      if (r.id === activeReg.id) return;
      const rs = REGION_SPOTLIGHTS[r.id];
      if (!rs) return;
      const rxy = projectLonLat(rs.cx, rs.cy);
      if (!rxy || rxy[0] < 36 || rxy[0] > w - 36 || rxy[1] < 54 || rxy[1] > h - 48) return;
      const shortName = r.name.split(' · ')[0];
      svg += `<g class="reg-label-idle" data-reg-id="${r.id}" transform="translate(${rxy[0]} ${rxy[1]})">
        <circle r="4" fill="rgba(255,244,220,0.45)"/>
        <text y="-10" text-anchor="middle">${escapeHtml(shortName)}</text>
        <title>点击切换至 ${escapeHtml(r.name)} (${r.count} 节)</title>
      </g>`;
    });

    // Plot ONLY event dots that actually fall inside the spotlighted region ellipse
    const placed = [];
    for (const item of activeReg.items) {
      if (!item.coord) continue;
      const dx = (item.coord[0] - spot.cx) / (spot.rx * 1.15);
      const dy = (item.coord[1] - spot.cy) / (spot.ry * 1.15);
      if (dx * dx + dy * dy > 1) continue;
      const xy = projectLonLat(item.coord[0], item.coord[1]);
      if (!xy) continue;
      if (xy[0] < 16 || xy[0] > w - 16 || xy[1] < 52 || xy[1] > h - 48) continue;
      if (placed.some((p) => Math.hypot(p[0] - xy[0], p[1] - xy[1]) < 18)) continue;
      placed.push(xy);
      svg += `<g class="pin-hit reg-ev-pin" data-ev-v="${item.v}" data-ev-s="${item.s}" transform="translate(${xy[0]} ${xy[1]})">
        <circle r="9" fill="rgba(184,52,24,0.22)"/>
        <circle r="4.5" fill="#b83418" stroke="#fffdf8" stroke-width="2"/>
        <title>${escapeHtml(item.title)} · ${escapeHtml(item.head)} (${escapeHtml(formatYearLabel(item.year))}) — 点击直达正文</title>
      </g>`;
      if (placed.length >= 22) break;
    }

    const label = escapeHtml(activeReg.name.split(' · ')[0]);
    const labelY = Math.max(78, cxy[1] - ryPx - 27);
    svg += `<g transform="translate(${cxy[0]} ${labelY})" class="spot-title">
      <text text-anchor="middle">${label}</text>
    </g>`;
    els.overlay.innerHTML = svg;
    return;
  }

  // Default Reading/Timeline/People/Graph mode: draw active section route & pin
  const sec = state.volData?.sections?.[state.sectionIdx];
  if (!sec) return;

  const activePt = state.selectedPlace || primaryStop(sec);
  const activeXY = projectLonLat(activePt[0], activePt[1]);
  if (!activeXY) return;
  const [ax, ay] = activeXY;

  const label = activePt[2] || '';
  const boxW = Math.max(46, label.length * 16 + 20);
  const tx = ax + boxW + 30 > w ? -boxW - 14 : 15;

  const pts = sec.route || [];
  let svg = '';

  if (pts.length > 1) {
    const coords = pts.map((p) => projectLonLat(p[0], p[1])).filter(Boolean);
    if (coords.length > 1) {
      const d = 'M' + coords.map((c) => c.join(',')).join('L');
      svg += `<path d="${d}" fill="none" stroke="#fff7e2" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>`;
      svg += `<path d="${d}" fill="none" stroke="#9a341f" stroke-width="2.8" stroke-dasharray="7 5" stroke-linecap="round" stroke-linejoin="round"/>`;
    }
    const labels = [];
    pts.forEach((p, idx) => {
      const xy = projectLonLat(p[0], p[1]);
      if (!xy) return;
      if (Math.hypot(xy[0] - ax, xy[1] - ay) < 14) return;
      const name = p[2] || '';
      const half = name.length * 7 + 5;
      const sign = xy[0] > ax ? 1 : -1;
      // Try both sides and vertical offsets when the wider view clusters stops.
      const side = sign * (half + 12);
      const slot = name && [[side,0],[-side,0],[0,-26],[0,26],[side,-24],[-side,-24]]
        .map(([dx,dy]) => [xy[0]+dx, xy[1]+dy])
        .find(([x,y]) => x > half && x + half < w && y > 55 && y < h - 30 &&
          !labels.some(([a,b,r]) => Math.abs(a-x) < r+half && Math.abs(b-y) < 22) &&
          !coords.some(([a,b]) => Math.abs(a-x) < half+9 && Math.abs(b-y) < 18) &&
          (Math.abs(y-ay) > 26 || x+half < ax+tx || x-half > ax+tx+boxW));
      if (slot) labels.push([...slot,half]);
      svg += `<g class="pin-hit" data-place-idx="${idx}" transform="translate(${xy[0]} ${xy[1]})">
        <circle r="13" fill="transparent"/>
        ${slot ? `<text class="waypoint" x="${slot[0]-xy[0]}" y="${slot[1]-xy[1]+5}" text-anchor="middle">${escapeHtml(name)}</text>` : ''}
        <circle r="6.5"  fill="#fffdf8" stroke="#9a341f" stroke-width="2.2"/>
        <title>${escapeHtml(p[2] || '')}</title>
      </g>`;
    });
  }

  svg += `<g transform="translate(${ax} ${ay})">
    <circle r="17" fill="rgba(154,52,31,0.22)" stroke="#9a341f" stroke-width="1.2"/>
    <circle r="7.5" fill="#a82d18" stroke="#fffdf8" stroke-width="2.8"/>
    ${label ? `<rect x="${tx}" y="-14" width="${boxW}" height="28" rx="6" fill="#9a341f"/>
    <text x="${tx + boxW / 2}" y="5" text-anchor="middle">${escapeHtml(label)}</text>` : ''}
  </g>`;

  els.overlay.innerHTML = svg;
}

els.overlay.addEventListener('click', (e) => {
  const regLbl = e.target.closest('.reg-label-idle');
  if (regLbl) {
    state.activeRegionId = regLbl.dataset.regId;
    renderRegions(true);
    return;
  }
  const evPin = e.target.closest('.reg-ev-pin');
  if (evPin) {
    jumpTo(Number(evPin.dataset.evV), Number(evPin.dataset.evS));
    return;
  }
  const hit = e.target.closest('.pin-hit');
  if (!hit) return;
  const idx = Number(hit.dataset.placeIdx);
  const sec = state.volData?.sections?.[state.sectionIdx];
  if (sec?.route?.[idx]) {
    state.selectedPlace = sec.route[idx];
    updateGuideCard();
    syncMap();
  }
});

/* ---------- Mode Switcher ---------- */

const scrollPositions = new Map();
let pendingSectionScroll = false;

function updateLink() {
  const url = new URL(location.href);
  const params = { v: state.volume, s: state.sectionIdx + 1,
    tab: state.mode === 'read' ? null : state.mode,
    region: state.mode === 'regions' ? state.activeRegionId : null,
    cluster: state.mode === 'graph' ? state.activeCluster : null,
    person: state.mode === 'graph' ? state.graphSelectedNode : null };
  for (const [key,value] of Object.entries(params)) {
    if (value == null) url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  history.replaceState(null, '', url);
}

function setMode(mode) {
  scrollPositions.set(state.mode, els.readerPane.scrollTop);
  document.body.dataset.mode = mode;
  state.mode = mode;
  els.modeNav.querySelectorAll('.mode-tab').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === mode);
    b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  });
  ['read', 'timeline', 'people', 'regions', 'graph'].forEach((m) => {
    const view = $(`#view-${m}`);
    if (view) view.classList.toggle('active', m === mode);
  });
  $('#guide-card').hidden = mode !== 'read';

  if (mode === 'timeline') renderTimeline();
  else if (mode === 'people') renderPeople();
  else if (mode === 'regions') {
    renderRegions(true);
    paintOverlay();
  } else if (mode === 'graph') renderGraph();

  if (mode === 'read' && pendingSectionScroll) {
    scrollToActiveSection();
  } else {
    els.readerPane.scrollTo({ top: scrollPositions.get(mode) || 0, behavior: 'instant' });
  }
  updateLink();
  if (mode !== 'regions' && mode !== 'graph') {
    paintOverlay();
    syncMap();
  }
}

els.modeNav.addEventListener('click', (e) => {
  const btn = e.target.closest('.mode-tab');
  if (!btn) return;
  setMode(btn.dataset.mode);
});

async function jumpTo(vol, secIdx = 0) {
  setMode('read');
  if (state.volume !== vol || !state.volData) {
    await loadVolume(vol, secIdx);
  } else {
    // Returning to the current volume supersedes any pending switch.
    volumeRequest++;
    els.loading.hidden = true;
    selectSection(secIdx, { scroll: true, updateUrl: true });
  }
}

/* ---------- View 2: Full-Book Timeline ---------- */

function initTimelineUI() {
  els.tlEras.innerHTML = ERAS.map(
    (era) => `<button type="button" data-era="${era}" class="${era === state.tlEra ? 'active' : ''}">${era}</button>`
  ).join('');
  els.tlEras.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-era]');
    if (!b) return;
    state.tlEra = b.dataset.era;
    els.tlEras.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    renderTimeline();
  });
  els.tlSearch.addEventListener('input', renderTimeline);
  els.tlList.addEventListener('click', (e) => {
    const btn = e.target.closest('.tl-item');
    if (!btn) return;
    jumpTo(Number(btn.dataset.v), Number(btn.dataset.s));
  });
}

function renderTimeline() {
  if (!state.indexes) return;
  const kw = els.tlSearch.value.trim();
  const list = state.indexes.timeline.filter((item) => {
    if (state.tlEra !== '全部' && item.era !== state.tlEra) return false;
    if (kw) {
      const hay = `${item.year} ${item.title} ${item.head} ${item.places.join(' ')}`;
      if (!hay.replaceAll('钜','巨').includes(kw.replaceAll('钜','巨'))) return false;
    }
    return true;
  });

  if (!list.length) {
    els.tlList.innerHTML = '<div class="loading-state">未找到匹配的时间节点</div>';
    return;
  }

  els.tlList.innerHTML = list
    .map(
      (item) => `<button type="button" class="tl-item" data-v="${item.v}" data-s="${item.s}">
        <div class="tl-top">
          <span class="tl-year">${escapeHtml(formatYearLabel(item.year))}</span>
          <span class="tl-vol">卷${toZhNum(item.v)} · ${escapeHtml(item.title)}</span>
        </div>
        <div class="tl-title">${escapeHtml(item.head)}</div>
        ${item.places.length ? `<div class="tl-places">${item.places.map((p) => `<span><i class="pin-icon" aria-hidden="true"></i>${escapeHtml(p)}</span>`).join('')}</div>` : ''}
      </button>`
    )
    .join('');
}

/* ---------- View 3: Full-Book Person Index ---------- */

function initPeopleUI() {
  els.pplEras.innerHTML = ERAS.map(
    (era) => `<button type="button" data-era="${era}" class="${era === state.pplEra ? 'active' : ''}">${era}</button>`
  ).join('');
  els.pplEras.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-era]');
    if (!b) return;
    els.pplDetail.hidden = true;
    state.pplEra = b.dataset.era;
    els.pplEras.querySelectorAll('button').forEach((x) => x.classList.toggle('active', x === b));
    renderPeople();
  });
  els.pplSearch.addEventListener('input', () => {
    els.pplDetail.hidden = true;
    renderPeople();
  });
  els.pplGrid.addEventListener('click', (e) => {
    const card = e.target.closest('.person-card');
    if (!card) return;
    selectPersonDetail(card.dataset.name);
  });
  els.pplDetail.addEventListener('click', (e) => {
    const hit = e.target.closest('.hit-chip');
    if (hit) {
      jumpTo(Number(hit.dataset.v), Number(hit.dataset.s));
      return;
    }
    const gbtn = e.target.closest('[data-open-graph]');
    if (gbtn) {
      openPersonInGraph(gbtn.dataset.openGraph);
    }
  });
}

function renderPeople() {
  if (!state.indexes) return;
  const kw = els.pplSearch.value.trim();
  const list = state.indexes.people.filter((p) => {
    if (state.pplEra !== '全部' && p.era !== state.pplEra) return false;
    if (kw && !p.name.includes(kw) && !p.bio.includes(kw) && !p.mainTitle.includes(kw)) return false;
    return true;
  });

  els.pplGrid.innerHTML = list
    .map(
      (p) => `<button type="button" class="person-card ${state.selectedPerson === p.name ? 'selected' : ''}" data-name="${escapeHtml(p.name)}">
        <div class="person-card-top">
          <span class="person-name">${escapeHtml(p.name)}</span>
          <span class="person-era">${escapeHtml(p.era)}</span>
        </div>
        <div class="person-stat">见于 ${p.volCount} 卷 · ${p.secCount} 节</div>
        <div class="person-stat">本传：${escapeHtml(p.mainTitle)}</div>
      </button>`
    )
    .join('');
}

function selectPersonDetail(name) {
  if (!state.indexes) return;
  const p = state.indexes.people.find((x) => x.name === name);
  if (!p) return;
  state.selectedPerson = name;
  renderPeople();

  const hasGraph = state.indexes.relations.some((r) => r.from === name || r.to === name);
  els.pplDetail.hidden = false;
  els.pplDetail.innerHTML = `
    <div class="pd-header">
      <h3>${escapeHtml(p.name)} <span class="person-era">${escapeHtml(p.era)}</span></h3>
      <div style="display:flex;gap:6px">
        ${hasGraph ? `<button type="button" class="tool-btn accent-outline" data-open-graph="${escapeHtml(p.name)}">在关系图中查看</button>` : ''}
        <button type="button" class="tool-btn" onclick="document.querySelector('#ppl-detail').hidden=true">收起</button>
      </div>
    </div>
    <p class="pd-bio">${escapeHtml(p.bio)}</p>
    <div class="sub-head">相关段落（共 ${p.volCount} 卷 · 点击直达正文与地图）：</div>
    <div class="pd-hits">
      ${p.hits
        .map(
          (h) => `<button type="button" class="hit-chip ${h.primary ? 'primary' : ''}" data-v="${h.v}" data-s="${h.s}">
            ${h.primary ? '★ ' : ''}${escapeHtml(h.title)} · ${escapeHtml(h.head)} (${escapeHtml(formatYearLabel(h.year))})
          </button>`
        )
        .join('')}
    </div>
  `;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  els.pplDetail.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth', block: 'nearest' });
}

/* ---------- View 4: Historical Region Explorer ---------- */

function initRegionsUI() {
  els.regionCards.addEventListener('click', (e) => {
    const card = e.target.closest('.region-card');
    if (!card) return;
    state.activeRegionId = card.dataset.rid;
    renderRegions(true);
  });
  els.regionEvents.addEventListener('click', (e) => {
    const btn = e.target.closest('.tl-item');
    if (!btn) return;
    jumpTo(Number(btn.dataset.v), Number(btn.dataset.s));
  });
}

function renderRegions(flyMap = false) {
  if (!state.indexes) return;
  const regs = state.indexes.regions;
  els.regionCards.innerHTML = regs
    .map(
      (r) => `<button type="button" class="region-card ${r.id === state.activeRegionId ? 'active' : ''}" data-rid="${r.id}">
        <div class="region-card-top">
          <strong>${escapeHtml(r.name)}</strong>
          <span class="region-count">${r.count} 节</span>
        </div>
        <p>${escapeHtml(r.desc)}</p>
      </button>`
    )
    .join('');

  const cur = regs.find((r) => r.id === state.activeRegionId) || regs[0];
  if (!cur) return;

  updateLink();
  if (flyMap) syncMap();
  paintOverlay();

  els.regionEventsHead.textContent = `${cur.name} 相关《史记》事件（共 ${cur.items.length} 节 · 按时间排列）：`;
  els.regionEvents.innerHTML = cur.items
    .map(
      (item) => `<button type="button" class="tl-item" data-v="${item.v}" data-s="${item.s}">
        <div class="tl-top">
          <span class="tl-year">${escapeHtml(formatYearLabel(item.year))}</span>
          <span class="tl-vol">卷${toZhNum(item.v)} · ${escapeHtml(item.title)}</span>
        </div>
        <div class="tl-title">${escapeHtml(item.head)}</div>
        ${item.places.length ? `<div class="tl-places">${item.places.map((p) => `<span><i class="pin-icon" aria-hidden="true"></i>${escapeHtml(p)}</span>`).join('')}</div>` : ''}
      </button>`
    )
    .join('');
}

/* ---------- View 5: Interactive SVG Relationship Graph ---------- */

function initGraphUI() {
  els.graphClusters.innerHTML = CLUSTERS.map(
    (c) => `<button type="button" data-cluster="${c}" class="${c === state.activeCluster ? 'active' : ''}">${c}</button>`
  ).join('');
  els.graphClusters.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cluster]');
    if (!b) return;
    state.activeCluster = b.dataset.cluster;
    state.graphSelectedNode = null;
    renderGraph();
  });
  els.relSvg.addEventListener('keydown', e => {
    if (!e.target.dataset.node || !['Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    state.graphSelectedNode = e.target.dataset.node;
    renderGraph();
    els.relSvg.querySelector('.selected').focus({preventScroll:true});
  });
  els.relSvg.addEventListener('click', (e) => {
    const node = e.target.closest('.rel-node');
    if (!node) return;
    state.graphSelectedNode = node.dataset.node;
    renderGraph();
  });
  els.graphInspector.addEventListener('click', (e) => {
    const neighbour = e.target.closest('[data-neighbour]');
    if (neighbour) {
      state.graphSelectedNode = neighbour.dataset.neighbour;
      renderGraph();
      return;
    }
    const hit = e.target.closest('.hit-chip');
    if (hit) jumpTo(Number(hit.dataset.v), Number(hit.dataset.s));
  });
}

function openPersonInGraph(name) {
  if (!state.indexes) return;
  const edge = state.indexes.relations.find((r) => r.from === name || r.to === name);
  if (edge) {
    state.activeCluster = edge.cluster;
    state.graphSelectedNode = name;
    setMode('graph');
  }
}

function renderGraph() {
  els.graphClusters.querySelectorAll('button').forEach(b => b.classList.toggle('active', b.dataset.cluster === state.activeCluster));
  if (!state.indexes) return;
  const edges = state.indexes.relations.filter((r) => r.cluster === state.activeCluster);
  const degree = new Map();
  edges.forEach((e) => {
    degree.set(e.from, (degree.get(e.from) || 0) + 1);
    degree.set(e.to, (degree.get(e.to) || 0) + 1);
  });

  // Sort nodes by degree so central figures sit in the inner ring
  const nodes = Array.from(degree.keys()).sort((a, b) => degree.get(b) - degree.get(a));
  if (!state.graphSelectedNode || !nodes.includes(state.graphSelectedNode)) {
    state.graphSelectedNode = nodes[0] || null;
  }

  updateLink();
  // The selected person anchors the centre. Direct neighbours get the inner
  // ring, and the remaining people stay accessible on the perimeter.
  const CX = 310, CY = 210;
  const sel = state.graphSelectedNode;
  const connected = new Set([sel]);
  for (const e of edges) {
    if (e.from === sel) connected.add(e.to);
    if (e.to === sel) connected.add(e.from);
  }
  const pos = new Map([[sel, [CX, CY]]]);
  const ring = (names, rx, ry, offset) => names.forEach((name, i) => {
    const a = 2 * Math.PI * (i + offset) / names.length - Math.PI / 2;
    pos.set(name, [CX + rx * Math.cos(a), CY + ry * Math.sin(a)]);
  });
  ring(nodes.filter(n => n !== sel && connected.has(n)), 175, 111, 0);
  ring(nodes.filter(n => !connected.has(n)), 265, 174, .5);

  // Helper for curved quadratic Bezier edge that avoids passing straight through center/sibling nodes
  function edgeCurve(x1, y1, x2, y2) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy) || 1;
    // Curve slightly outward from the graph center
    let nx = -dy / dist;
    let ny = dx / dist;
    const toCenterX = CX - mx;
    const toCenterY = CY - my;
    if (nx * toCenterX + ny * toCenterY > 0) {
      nx = -nx;
      ny = -ny;
    }
    const bend = Math.min(54, dist * 0.26);
    const cx = mx + nx * bend;
    const cy = my + ny * bend;
    // Label at the midpoint of each highlighted connection.
    const t = 0.5;
    const lx = (1 - t) * (1 - t) * x1 + 2 * (1 - t) * t * cx + t * t * x2;
    const ly = (1 - t) * (1 - t) * y1 + 2 * (1 - t) * t * cy + t * t * y2;
    return { d: `M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`, lx, ly };
  }

  let svg = '';
  // Draw curved edges
  edges.forEach((e) => {
    const [x1, y1] = pos.get(e.from);
    const [x2, y2] = pos.get(e.to);
    const isHl = e.from === sel || e.to === sel;
    const color = REL_COLORS[e.type] || '#777';
    const { d } = edgeCurve(x1, y1, x2, y2);
    svg += `<path class="rel-edge ${isHl ? 'hl' : 'dim'}" d="${d}" fill="none" stroke="${color}"/>`;
  });

  // Draw highlighted edge labels at curve midpoints
  edges.forEach((e) => {
    if (e.from !== sel && e.to !== sel) return;
    const [x1, y1] = pos.get(e.from);
    const [x2, y2] = pos.get(e.to);
    const { lx, ly } = edgeCurve(x1, y1, x2, y2);
    svg += `<text class="rel-edge-label" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle">${escapeHtml(e.type)}</text>`;
  });

  // Draw nodes
  nodes.forEach((n) => {
    const [x, y] = pos.get(n);
    const deg = degree.get(n) || 1;
    const r = n === sel ? 32 : Math.max(n.length * 6.3 + 4, Math.min(24, 18 + deg));
    const isSel = n === sel;
    const isDim = !connected.has(n);
    svg += `<g class="rel-node ${isSel ? 'selected' : ''} ${isDim ? 'dim' : ''}" role="button" tabindex="0" aria-pressed="${isSel}" data-node="${escapeHtml(n)}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
      <circle r="${r.toFixed(1)}"/>
      <text y="4">${escapeHtml(n)}</text>
    </g>`;
  });

  els.relSvg.innerHTML = svg;
  renderGraphInspector(sel, edges);
}

function renderGraphInspector(name, clusterEdges) {
  if (!name || !state.indexes) {
    els.graphInspector.innerHTML = '';
    return;
  }
  const person = state.indexes.people.find((p) => p.name === name);
  const myEdges = clusterEdges.filter((e) => e.from === name || e.to === name);

  els.graphInspector.scrollTop = 0;
  els.graphInspector.innerHTML = `
    <div class="pd-header">
      <h3>${escapeHtml(name)} ${person ? `<span class="person-era">${escapeHtml(person.era)}</span>` : ''}</h3>
      ${person ? `<span class="person-stat">见于《史记》${person.volCount} 卷 · 本传：${escapeHtml(person.mainTitle)}</span>` : ''}
    </div>
    ${person ? `<p class="pd-bio">${escapeHtml(person.bio)}</p>` : ''}
    <div class="sub-head">直接关联 · ${myEdges.length} 人</div><div class="rel-edges-list">
      ${myEdges
        .map((e) => {
          const other = e.from === name ? e.to : e.from;
          const color = REL_COLORS[e.type] || '#666';
          return `<button type="button" class="rel-edge-row" data-neighbour="${escapeHtml(other)}">
            <span class="rel-type-tag" style="background:${color}">${escapeHtml(e.type)}</span>
            <strong>${escapeHtml(other)}</strong>
            <span style="color:var(--ink-soft)">${escapeHtml(e.label)}</span>
          </button>`;
        })
        .join('')}
    </div>
    ${
      person?.hits?.length
        ? `<div class="sub-head">相关篇章 · 点击回到地图</div>
           <div class="pd-hits">${person.hits
             .slice(0, 8)
             .map(
               (h) => `<button type="button" class="hit-chip ${h.primary ? 'primary' : ''}" data-v="${h.v}" data-s="${h.s}">
                 ${h.primary ? '★ ' : ''}${escapeHtml(h.title)} · ${escapeHtml(h.head)}
               </button>`
             )
             .join('')}</div>`
        : ''
    }
  `;
}

/* ---------- Volume & Section Rendering ---------- */

async function loadCatalogAndIndexes() {
  const [catRes, idxRes] = await Promise.all([fetch('data/catalog.json'), fetch('data/indexes.json')]);
  if (!catRes.ok) throw new Error('无法加载史记目录');
  state.catalog = await catRes.json();
  if (!idxRes.ok) throw new Error('无法加载索引');
  state.indexes = await idxRes.json();
  renderCatalog();
  initTimelineUI();
  initPeopleUI();
  initRegionsUI();
  initGraphUI();
}

function renderCatalog() {
  const kw = els.catalogSearch.value.trim();
  const cat = state.catFilter;
  const list = state.catalog.filter((item) => {
    if (cat !== '全部' && item.category !== cat) return false;
    if (kw && !item.title.includes(kw) && !String(item.volume).includes(kw)) return false;
    return true;
  });

  if (!list.length) { els.catalogList.textContent = '没有匹配的篇名或卷号'; return; }
  els.catalogList.innerHTML = list
    .map(
      (item) => `<button type="button" class="vol-card ${item.volume === state.volume ? 'current' : ''}" data-vol="${item.volume}">
        <div class="vol-card-top"><span>卷${toZhNum(item.volume)} · ${item.category}</span><span>${item.sections} 节</span></div>
        <div class="vol-card-title">${escapeHtml(item.title)}</div>
      </button>`
    )
    .join('');
}

let volumeRequest = 0;
async function loadVolume(vol, targetSec = 0) {
  const request = ++volumeRequest;
  els.volumeMessage.textContent = '正在展开竹简…';
  els.volumeRetry.hidden = true;
  els.volumeRetry.onclick = null;
  els.loading.hidden = false;

  // Keep the current text and navigation intact until the new volume is ready.
  let data;
  try {
    const res = await fetch(`data/volumes/${vol}.json`);
    if (request !== volumeRequest) return;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    data = await res.json();
    if (!Array.isArray(data?.sections) || !data.sections.length) throw new Error('缺少正文');
  } catch {
    if (request !== volumeRequest) return;
    els.volumeMessage.textContent = `卷${toZhNum(vol)}加载失败`;
    els.volumeRetry.onclick = () => loadVolume(vol, targetSec);
    els.volumeRetry.hidden = false;
    return;
  }
  if (request !== volumeRequest) return;
  state.volume = vol;
  state.volData = data;
  els.loading.hidden = true;

  document.title = `${data.title} · 史记舆图跟读 | 江山入画`;
  els.volTitle.textContent = data.title;
  els.volMeta.textContent = `卷${toZhNum(data.volume)} · ${data.category} · ${data.sections.length} 节`;
  const shijiUrl = atlasLink(`/shiji/${data.volume}.html`);
  els.linkFullShiji.href = shijiUrl;
  els.linkModernGo.href = shijiUrl;

  const catIdx = state.catalog.findIndex((c) => c.volume === vol);
  const prevItem = catIdx > 0 ? state.catalog[catIdx - 1] : null;
  const nextItem = catIdx >= 0 && catIdx < state.catalog.length - 1 ? state.catalog[catIdx + 1] : null;
  els.prevVol.disabled = !prevItem;
  els.prevVol.textContent = prevItem ? `← ${prevItem.title}` : '← 已是首卷';
  els.prevVol.onclick = () => prevItem && loadVolume(prevItem.volume, 0);
  els.nextVol.disabled = !nextItem;
  els.nextVol.textContent = nextItem ? `${nextItem.title} →` : '已是末卷 →';
  els.nextVol.onclick = () => nextItem && loadVolume(nextItem.volume, 0);

  els.sectionsRoot.innerHTML = data.sections
    .map((sec, idx) => {
      const places = (sec.route || [])
        .map(
          (p, pi) =>
            `<button type="button" class="place-chip" data-sec="${idx}" data-place="${pi}"><i class="pin-icon" aria-hidden="true"></i>${escapeHtml(p[2] || '')}</button>`
        )
        .join('');
      const paras = (sec.text || []).map((t) => `<p>${escapeHtml(t)}</p>`).join('');
      return `<article class="sec-article" data-sec="${idx}">
        <div class="sec-header">
          <span class="sec-year">${escapeHtml(formatYearLabel(sec.year))}</span>
          <h2 class="sec-head">${escapeHtml(sec.head || `第 ${idx + 1} 节`)}</h2>
        </div>
        ${sec.description ? `<p class="sec-desc">${escapeHtml(sec.description)}</p>` : ''}
        <div class="sec-body">${paras}</div>
        ${places ? `<div class="sec-places">${places}</div>` : ''}
      </article>`;
    })
    .join('');

  renderCatalog();
  const safeSec = Math.max(0, Math.min(data.sections.length - 1, targetSec));
  selectSection(safeSec, { scroll: true, updateUrl: true });
}

function scrollToActiveSection() {
  // A volume can finish loading while the reader is hidden. Its old offset is then stale.
  pendingSectionScroll = state.mode !== 'read';
  if (pendingSectionScroll) return;

  const target = els.sectionsRoot.querySelector('.sec-article.active');
  if (!target) return;
  state.scrollLockUntil = Date.now() + 65;
  target.scrollIntoView({ behavior: 'instant', block: 'start' });
}

function selectSection(idx, { scroll = false, updateUrl = true, place = null } = {}) {
  if (!state.volData?.sections?.[idx]) return;
  state.sectionIdx = idx;
  state.selectedPlace = place;

  els.sectionsRoot.querySelectorAll('.sec-article').forEach((node, i) => {
    node.classList.toggle('active', i === idx);
  });

  if (scroll) scrollToActiveSection();
  if (updateUrl) updateLink();

  updateGuideCard();
  if (state.following || scroll) syncMap();
}

function updateGuideCard() {
  const secs = state.volData?.sections || [];
  const sec = secs[state.sectionIdx];
  if (!sec) return;
  els.guideStep.textContent = `${state.sectionIdx + 1} / ${secs.length}`;
  els.guideTitle.textContent = sec.head || state.volData.title;
  els.guideDesc.textContent = sec.description || '';
  els.btnPrevSec.disabled = state.sectionIdx <= 0;
  els.btnNextSec.disabled = state.sectionIdx >= secs.length - 1;

  const activePt = state.selectedPlace || primaryStop(sec);
  els.guidePlaces.innerHTML = (sec.route || [])
    .map((p, i) => {
      const sel = p[0] === activePt[0] && p[1] === activePt[1] && p[2] === activePt[2];
      return `<button type="button" class="place-chip ${sel ? 'selected' : ''}" data-guide-place="${i}">${escapeHtml(p[2] || '')}</button>`;
    })
    .join('');
}

/* ---------- Core UI Interactions ---------- */

els.sectionsRoot.addEventListener('click', (e) => {
  const chip = e.target.closest('.place-chip');
  if (chip) {
    e.stopPropagation();
    const sIdx = Number(chip.dataset.sec);
    const pIdx = Number(chip.dataset.place);
    const pt = state.volData?.sections?.[sIdx]?.route?.[pIdx] || null;
    selectSection(sIdx, { scroll: false, place: pt });
    if (!state.following) syncMap();
    return;
  }
  const art = e.target.closest('.sec-article');
  if (art) {
    const sIdx = Number(art.dataset.sec);
    selectSection(sIdx, { scroll: false });
    if (!state.following) syncMap();
  }
});

els.guidePlaces.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-guide-place]');
  if (!btn) return;
  const sec = state.volData?.sections?.[state.sectionIdx];
  const pt = sec?.route?.[Number(btn.dataset.guidePlace)];
  if (pt) {
    state.selectedPlace = pt;
    updateGuideCard();
    syncMap();
  }
});

els.btnPrevSec.onclick = () => selectSection(state.sectionIdx - 1, { scroll: true });
els.btnNextSec.onclick = () => selectSection(state.sectionIdx + 1, { scroll: true });

els.btnFollow.onclick = () => {
  state.following = !state.following;
  els.btnFollow.classList.toggle('active', state.following);
  els.btnFollow.setAttribute('aria-pressed', String(state.following));
  if (state.following) syncMap();
};

els.btnOverview.onclick = () => {
  state.overview = !state.overview;
  els.btnOverview.classList.toggle('active', state.overview);
  els.btnOverview.setAttribute('aria-pressed', String(state.overview));
  els.btnOverview.textContent = state.overview ? '返回原位' : '全局视野';
  syncMap();
};

let scrollTick = null;
els.readerPane.addEventListener('scroll', () => {
  if (state.mode !== 'read' || !state.following || Date.now() < state.scrollLockUntil) return;
  if (scrollTick) return;
  scrollTick = requestAnimationFrame(() => {
    scrollTick = null;
    if (state.mode !== 'read' || !state.following || Date.now() < state.scrollLockUntil) return;
    const paneTop = els.readerPane.getBoundingClientRect().top + 90;
    const nodes = els.sectionsRoot.querySelectorAll('.sec-article');
    let best = state.sectionIdx;
    for (let i = 0; i < nodes.length; i++) {
      const r = nodes[i].getBoundingClientRect();
      if (r.top <= paneTop && r.bottom > paneTop) {
        best = i;
        break;
      }
    }
    const pane = els.readerPane;
    if (nodes.length && pane.scrollTop > 0 && pane.scrollHeight - pane.clientHeight - pane.scrollTop < 2) best = nodes.length - 1;
    if (best !== state.sectionIdx) {
      selectSection(best, { scroll: false });
    }
  });
});

// Catalog dialog
els.btnCatalog.onclick = () => {
  els.catalogDialog.showModal();
  els.catalogSearch.focus();
};
els.btnCloseCatalog.onclick = () => els.catalogDialog.close();
els.catalogDialog.addEventListener('click', (e) => {
  if (e.target === els.catalogDialog) els.catalogDialog.close();
});
els.catalogSearch.addEventListener('input', renderCatalog);
els.catTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-cat]');
  if (!btn) return;
  state.catFilter = btn.dataset.cat;
  els.catTabs.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b === btn));
  renderCatalog();
});
els.catalogList.addEventListener('click', (e) => {
  const card = e.target.closest('.vol-card');
  if (!card) return;
  const vol = Number(card.dataset.vol);
  els.catalogDialog.close();
  jumpTo(vol, 0);
});

els.btnModern.onclick = () => els.modernDialog.showModal();
els.btnCloseModern.onclick = () => els.modernDialog.close();
els.modernDialog.addEventListener('click', (e) => {
  if (e.target === els.modernDialog) els.modernDialog.close();
});

function applyFontSize(sz) {
  state.fontSize = Math.max(14, Math.min(26, sz));
  document.documentElement.style.setProperty('--reader-size', state.fontSize + 'px');
  try { localStorage.setItem('shiji_atlas_font', String(state.fontSize)); } catch {}
}
els.btnFontDec.onclick = () => applyFontSize(state.fontSize - 1);
els.btnFontInc.onclick = () => applyFontSize(state.fontSize + 1);

let dragging = false;
els.splitter.addEventListener('pointerdown', (e) => {
  dragging = true;
  els.splitter.classList.add('dragging');
  els.frame.style.pointerEvents = 'none';
  els.splitter.setPointerCapture(e.pointerId);
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const pct = Math.max(28, Math.min(68, (e.clientX / window.innerWidth) * 100));
  document.documentElement.style.setProperty('--split-ratio', pct.toFixed(1) + '%');
});
function endDrag() {
  if (!dragging) return;
  dragging = false;
  els.splitter.classList.remove('dragging');
  els.frame.style.pointerEvents = '';
  syncMap();
}
els.splitter.addEventListener('lostpointercapture', endDrag);
els.splitter.addEventListener('keydown', e => {
  if (!['ArrowLeft','ArrowRight','Home'].includes(e.key)) return;
  e.preventDefault();
  const ratio = els.readerPane.offsetWidth / innerWidth * 100;
  const next = e.key === 'Home' ? 46 : ratio + (e.key === 'ArrowLeft' ? -4 : 4);
  document.documentElement.style.setProperty('--split-ratio', Math.max(28,Math.min(68,next)) + '%');
  syncMap();
});
let resizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(syncMap, 150);
});

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || els.modernDialog.open) return;
  if (e.target.matches('input,textarea,select,[contenteditable]')) return;
  if (state.mode === 'read' && (e.key === 'j' || e.key === 'ArrowDown')) {
    if (!els.catalogDialog.open) {
      e.preventDefault();
      selectSection(state.sectionIdx + 1, { scroll: true });
    }
  } else if (state.mode === 'read' && (e.key === 'k' || e.key === 'ArrowUp')) {
    if (!els.catalogDialog.open) {
      e.preventDefault();
      selectSection(state.sectionIdx - 1, { scroll: true });
    }
  } else if (e.key === 'm' || e.key === 'M') {
    if (els.catalogDialog.open) els.catalogDialog.close();
    else els.btnCatalog.click();
  }
});

/* ---------- Init ---------- */

async function init() {
  try {
    const savedFont = Number(localStorage.getItem('shiji_atlas_font'));
    if (Number.isFinite(savedFont) && savedFont >= 14 && savedFont <= 26) applyFontSize(savedFont);
  } catch {}

  const qs = new URLSearchParams(location.search);
  const initVol = Number(qs.get('v')) || 7;
  const initSec = Math.max(0, (Math.trunc(Number(qs.get('s'))) || 1) - 1);
  const initMode = qs.get('tab');

  await loadCatalogAndIndexes();
  if (state.indexes?.regions.some(r => r.id === qs.get('region'))) state.activeRegionId = qs.get('region');
  if (CLUSTERS.includes(qs.get('cluster'))) state.activeCluster = qs.get('cluster');
  if (qs.has('person')) state.graphSelectedNode = qs.get('person');
  const validVol = state.catalog.some((c) => c.volume === initVol) ? initVol : 7;
  // Keep the original deep link if the first request needs a retry.
  state.volume = validVol;
  state.sectionIdx = initSec;
  await loadVolume(validVol, initSec);

  setMode(['timeline', 'people', 'regions', 'graph'].includes(initMode) ? initMode : 'read');
}

init().catch((err) => {
  els.volumeMessage.textContent = '初始化失败：' + err.message;
  console.error(err);
});
