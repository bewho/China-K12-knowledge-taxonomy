/* ============================================================
   十二年知识长卷 · 交互引擎
   Canvas 渲染 · 六布局(星图/长卷/矩阵/球体/龙卷风/环状) ·
   层级脉络高亮 · 真实教材仓库链接 · 跨学段主线
   ============================================================ */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 状态 ----------
  let graph = null, N = 0, nodes = [], links = [];
  let SUBJECTS = [], subjectColors = {};
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function hexA(hex, a) {
    hex = (hex || '#888').replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16);
    return `rgba(${r},${g},${b},${a})`;
  }

  // ---------- 相机（世界→屏幕，含 3D 旋转 + 透视）----------
  const cam = { x: 0, y: 0, scale: 1, rotY: 0, tiltX: 0 };
  let bounds = { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  let W = 0, H = 0, dpr = 1;
  const canvas = $('#graph-canvas');
  const ctx = canvas.getContext('2d');

  // ---------- 渲染样式变量 ----------
  let linkRGB = '150,162,185', nodeRingRGB = '255,255,255', goldRGB = '232,181,61', coolRGB = '91,157,255', labelHalo = 'rgba(4,5,9,0.72)';
  function refreshTheme() {
    const dark = document.documentElement.getAttribute('data-theme') !== 'light';
    linkRGB = dark ? '150,162,185' : '96,84,62';
    nodeRingRGB = dark ? '255,255,255' : '20,20,28';
    goldRGB = dark ? '232,181,61' : '176,116,16';
    coolRGB = dark ? '91,157,255' : '40,90,200';
    labelHalo = dark ? 'rgba(4,5,9,0.78)' : 'rgba(248,246,241,0.85)';
  }

  // ---------- 发光精灵缓存 ----------
  const spriteCache = new Map();
  function glowSprite(color) {
    if (spriteCache.has(color)) return spriteCache.get(color);
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, hexA(color, 0.95));
    grd.addColorStop(0.25, hexA(color, 0.55));
    grd.addColorStop(1, hexA(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    spriteCache.set(color, c); return c;
  }

  // ---------- 筛选/选择状态 ----------
  let stageFilter = 'all';
  let hiddenSubjects = new Set();
  let yearRange = 'all';           // 'all' | [lo,hi]
  let publisherFilter = null;
  let selIdx = null, hoverIdx = null;
  let upSet = new Set(), downSet = new Set(), crossSet = new Set();
  let visTarget = null, visCur = null; // 每节点可见度
  const idToIdx = {};
  const childrenOf = []; // 每节点的子节点索引
  const parentsOf = [];  // 每节点的父节点索引（向上）
  let layoutMode = 'force';
  let autoRotate = false;
  const SCALE_W = 5200;
  const LANE_GAP = 165;
  let laneIndex = {}; // subject -> lane
  let yearMean = [];  // 每节点平均年级
  let hasInRange = [];

  // ---------- 数据加载 ----------
  async function load() {
    try {
      const g = await fetch('data/graph.json').then(r => r.json());
      graph = g; nodes = g.nodes; links = g.links; N = nodes.length;
      SUBJECTS = g.subjects; subjectColors = g.subjectColors || {};
      nodes.forEach((n, i) => { idToIdx[n.id] = i; n.cx = n.x; n.cy = n.y; n.cz = 0; n.tx = n.x; n.ty = n.y; n.tz = 0; n.vx = 0; n.vy = 0; n.vz = 0; n.vis = 1; n.born = 0; });
      links.forEach(l => {
        (childrenOf[l.s] = childrenOf[l.s] || []).push(l.t);
        (parentsOf[l.t] = parentsOf[l.t] || []).push(l.s);
      });
      computeYearMean();
      computeLanes();
      computeHasInRange();
      visTarget = new Float32Array(N).fill(1); visCur = new Float32Array(N).fill(1);
      buildSubjectChips();
      buildLegend();
      buildSubjectBars();
      buildPublisherList();
      buildMobileSheet();
      buildYearAxis();
      computeBounds();
      resize();
      fitCamera(true);
      refreshTheme();
      applyLayout('force', true);
      render();
      $('#loader').classList.add('hidden');
      document.body.setAttribute('data-loading', 'false');
      $('#stat-nodes').textContent = N;
      $('#stat-text').textContent = g.byType.textbook;
      $('#stat-edit').textContent = g.byType.edition;
      $('#stat-pub').textContent = (new Set(nodes.filter(n => n.publisher).map(n => n.publisher))).size;
    } catch (e) {
      console.error(e);
      $('#loader-sub').textContent = '数据加载失败：' + e.message;
    }
  }

  function computeYearMean() {
    yearMean = new Float32Array(N);
    const rank = { textbook: 0, edition: 1, subject: 2, stage: 3 };
    const order = nodes.map((n, i) => i).sort((a, b) => rank[nodes[a].type] - rank[nodes[b].type]);
    for (const i of order) {
      const n = nodes[i];
      if (n.type === 'textbook') { yearMean[i] = n.year || 7; continue; }
      const ch = childrenOf[i] || [];
      if (ch.length) { let s = 0; for (const c of ch) s += yearMean[c]; yearMean[i] = s / ch.length; }
      else yearMean[i] = n.year || 7;
    }
  }
  function computeLanes() {
    const stageOrder = ['小学', '初中', '高中', '大学'];
    let lane = 0;
    for (const st of stageOrder) {
      for (const s of SUBJECTS) {
        if ((s.stages || []).includes(st) && laneIndex[s.name] === undefined) laneIndex[s.name] = lane++;
      }
    }
    // 未覆盖的学科补到末尾
    for (const s of SUBJECTS) if (laneIndex[s.name] === undefined) laneIndex[s.name] = lane++;
  }
  function computeHasInRange() {
    hasInRange = new Uint8Array(N);
    const rank = { textbook: 0, edition: 1, subject: 2, stage: 3 };
    const order = nodes.map((n, i) => i).sort((a, b) => rank[nodes[a].type] - rank[nodes[b].type]);
    for (const i of order) {
      const n = nodes[i];
      let self = false;
      if (yearRange === 'all') self = true;
      else { const lo = yearRange[0], hi = yearRange[1]; self = yearMean[i] >= lo - 0.5 && yearMean[i] <= hi + 0.5; }
      const ch = childrenOf[i] || [];
      let child = false; for (const c of ch) if (hasInRange[c]) child = true;
      hasInRange[i] = (self || child) ? 1 : 0;
    }
  }

  // ---------- 计算边界 ----------
  function computeBounds() {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const n of nodes) { if (n.cx < minX) minX = n.cx; if (n.cx > maxX) maxX = n.cx; if (n.cy < minY) minY = n.cy; if (n.cy > maxY) maxY = n.cy; }
    bounds = { minX, minY, maxX, maxY };
  }

  // ---------- 布局 ----------
  function applyLayout(mode, instant) {
    layoutMode = mode;
    document.body.setAttribute('data-layout', mode === 'scroll' ? 'scroll' : 'other');
    if (mode === 'force') {
      for (const n of nodes) { n.tx = n.x; n.ty = n.y; n.tz = 0; }
    } else if (mode === 'scroll') {
      layoutScroll();
    } else if (mode === 'grid') {
      layoutGrid();
    } else if (mode === 'sphere' || mode === 'tornado' || mode === 'ring') {
      layout3D(mode);
    }
    if (instant) { for (const n of nodes) { n.cx = n.tx; n.cy = n.ty; n.cz = n.tz; } computeBounds(); }
    else { startTransition(); }
  }

  // 长卷：横轴=年级，纵轴=学科泳道
  function layoutScroll() {
    const nLanes = Object.keys(laneIndex).length || 1;
    const yMid = (nLanes - 1) / 2;
    // 同 (学科, 年级桶) 的教科书计数，用于纵向铺开
    const cellCount = {}, cellIdx = {};
    for (const n of nodes) {
      if (n.type !== 'textbook') continue;
      const key = n.subject + '|' + Math.round(yearMean[n.i]);
      cellCount[key] = (cellCount[key] || 0) + 1;
    }
    for (const n of nodes) {
      const yN = yearMean[n.i];
      const xn = clamp((yN - 1) / 12, 0, 1);
      const X = (xn - 0.5) * SCALE_W;
      const lane = laneIndex[n.subject] !== undefined ? laneIndex[n.subject] : 0;
      const Y = (lane - yMid) * LANE_GAP;
      if (n.type === 'textbook') {
        const key = n.subject + '|' + Math.round(yN);
        const m = cellCount[key]; const k = (cellIdx[key] = (cellIdx[key] || 0)); cellIdx[key]++;
        const off = (k - (m - 1) / 2) * 15;
        n.tx = X + (((n.i * 53) % 17) - 8) * 4;
        n.ty = Y + off;
        n.tz = 0;
      } else {
        n.tx = X; n.ty = Y; n.tz = 0;
      }
    }
  }

  // 矩阵：学科(行) × 年级桶(列)
  function layoutGrid() {
    const nLanes = Object.keys(laneIndex).length || 1;
    const yMid = (nLanes - 1) / 2;
    const cols = 13; // 年级 1..13
    const colW = SCALE_W / cols;
    const gridX = (c) => (c - (cols - 1) / 2) * colW;
    const gridY = (lane) => (lane - yMid) * LANE_GAP * 1.4;
    for (const n of nodes) {
      const lane = laneIndex[n.subject] !== undefined ? laneIndex[n.subject] : 0;
      const col = clamp(Math.round(yearMean[n.i]) - 1, 0, cols - 1);
      n.tx = gridX(col); n.ty = gridY(lane); n.tz = 0;
    }
  }

  // 3D：球体 / 龙卷风 / 环状
  function layout3D(mode) {
    const nLanes = Object.keys(laneIndex).length || 1;
    const R = 1500;
    const sphereR = 1750;
    for (const n of nodes) {
      const lane = laneIndex[n.subject] !== undefined ? laneIndex[n.subject] : 0;
      const latN = (lane / Math.max(1, nLanes - 1)) * Math.PI - Math.PI / 2; // -π/2..π/2
      const lon = ((yearMean[n.i] - 1) / 12) * TAU - Math.PI;                 // 经度按年级
      if (mode === 'sphere') {
        const r = sphereR * (0.6 + 0.4 * (n.type === 'textbook' ? 0.5 : 1));
        const cl = Math.cos(latN), sl = Math.sin(latN);
        n.tx = r * cl * Math.cos(lon);
        n.ty = r * sl;
        n.tz = r * cl * Math.sin(lon);
      } else if (mode === 'tornado') {
        // 年级越高 → 半径越小、越高
        const h = (yearMean[n.i] / 13) * 2600 - 1300;
        const rad = R * (1.05 - 0.7 * (yearMean[n.i] / 13)) * (n.type === 'textbook' ? 0.85 : 1);
        n.tx = rad * Math.cos(lon);
        n.ty = h;
        n.tz = rad * Math.sin(lon);
      } else { // ring 管状
        const h = (yearMean[n.i] / 13) * 2400 - 1200;
        const rad = R * (n.type === 'textbook' ? 0.9 : 1);
        n.tx = rad * Math.cos(lon);
        n.ty = h;
        n.tz = rad * Math.sin(lon);
      }
    }
  }

  // ---------- 布局过渡（保持视角）----------
  let transition = null;
  function startTransition() {
    if (reduceMotion) { for (const n of nodes) { n.cx = n.tx; n.cy = n.ty; n.cz = n.tz; } computeBounds(); return; }
    transition = { t: 0, dur: 0.9 };
  }

  // ---------- 相机适配 ----------
  function fitCamera(instant) {
    const cx = (bounds.minX + bounds.maxX) / 2, cy = (bounds.minY + bounds.maxY) / 2;
    const w = Math.max(1, bounds.maxX - bounds.minX), h = Math.max(1, bounds.maxY - bounds.minY);
    const pad = 80;
    const sx = (W - pad * 2) / w, sy = (H - pad * 2) / h;
    const targetScale = clamp(Math.min(sx, sy), 0.05, 3);
    if (instant) { cam.x = cx; cam.y = cy; cam.scale = targetScale; }
    else { camTween = { x: cx, y: cy, scale: targetScale, t: 0, dur: 0.8 }; }
  }
  let camTween = null;

  // ---------- 投影 ----------
  function project(n) {
    const wx = n.cx - cam.x, wy = n.cy - cam.y, wz = n.cz;
    const cy_ = Math.cos(cam.rotY), sy_ = Math.sin(cam.rotY);
    const x1 = wx * cy_ + wz * sy_;
    const z1 = -wx * sy_ + wz * cy_;
    const y1 = wy;
    const ct = Math.cos(cam.tiltX), st = Math.sin(cam.tiltX);
    const y2 = y1 * ct - z1 * st;
    const z2 = y1 * st + z1 * ct;
    const x2 = x1;
    const persp = 1700;
    const scale = persp / (persp + z2);
    const sx = W / 2 + x2 * cam.scale * scale;
    const sy = H / 2 + y2 * cam.scale * scale;
    return { sx, sy, scale, depth: z2, sz: Math.max(0.6, n.r * cam.scale * scale) };
  }

  // ---------- 可见度计算 ----------
  function computeVis() {
    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      let v = 1;
      if (stageFilter !== 'all') {
        if (n.type === 'stage') v = (n.stage === stageFilter) ? 1 : 0;
        else v = (n.stage === stageFilter) ? 1 : 0;
      }
      if (hiddenSubjects.has(n.subject)) v = 0;
      if (yearRange !== 'all' && !hasInRange[i]) v = 0;
      if (publisherFilter && (n.type === 'edition' || n.type === 'textbook')) {
        v = (n.publisher === publisherFilter) ? 1 : 0.12;
      }
      visTarget[i] = v;
    }
  }

  // ---------- 选择脉络 ----------
  function selectNode(i, fromUser) {
    selIdx = i;
    upSet.clear(); downSet.clear(); crossSet.clear();
    if (i == null) { render(); updatePanel(null); return; }
    // 向上（祖先）
    const upQ = [i]; upSet.add(i);
    while (upQ.length) { const c = upQ.pop(); for (const p of (parentsOf[c] || [])) if (!upSet.has(p)) { upSet.add(p); upQ.push(p); } }
    // 向下（后代）
    const dnQ = [i]; downSet.add(i);
    while (dnQ.length) { const c = dnQ.pop(); for (const ch of (childrenOf[c] || [])) if (!downSet.has(ch)) { downSet.add(ch); dnQ.push(ch); } }
    // 跨学段主线（同名学科桥）
    if (nodes[i].type === 'subject' || nodes[i].type === 'stage') {
      for (const l of links) if (l.cross) { if (l.s === i || l.t === i) { crossSet.add(l.s); crossSet.add(l.t); } }
    }
    render();
    updatePanel(i);
    if (fromUser) $('#panel').classList.add('open');
  }

  // ---------- 渲染 ----------
  let dashPhase = 0, lastT = 0, looping = false;
  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    const hasSel = selIdx != null;
    // 连线
    ctx.lineCap = 'round';
    for (const l of links) {
      const a = nodes[l.s], b = nodes[l.t];
      const va = visCur[l.s], vb = visCur[l.t];
      if (va < 0.04 && vb < 0.04) continue;
      const pa = project(a), pb = project(b);
      let stroke, lw, alpha;
      if (l.cross) {
        if (hasSel && (selIdx === l.s || selIdx === l.t)) { stroke = `rgba(${goldRGB},0.9)`; lw = 2; }
        else { stroke = `rgba(${goldRGB},${0.18 * Math.min(va, vb)})`; lw = 1; }
        if (visCur[l.s] < 0.05 && visCur[l.t] < 0.05) continue;
        ctx.setLineDash(hasSel && (selIdx === l.s || selIdx === l.t) ? [6, 6] : [3, 7]);
        ctx.lineDashOffset = -dashPhase * 12;
      } else {
        const onUp = hasSel && upSet.has(l.s) && upSet.has(l.t);
        const onDown = hasSel && downSet.has(l.s) && downSet.has(l.t);
        const onChain = onUp || onDown;
        if (onChain) {
          stroke = onUp ? `rgba(${goldRGB},0.85)` : `rgba(${coolRGB},0.85)`;
          lw = clamp((pa.sz + pb.sz) / 14, 1, 3);
        } else {
          stroke = `rgba(${linkRGB},${0.10 * Math.min(va, vb)})`;
          lw = 0.6;
        }
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = stroke; ctx.lineWidth = lw * (pb.scale + pa.scale) / 2;
      ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy); ctx.stroke();
    }
    ctx.setLineDash([]);

    // 节点
    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      const v = visCur[i];
      if (v < 0.03) continue;
      const p = project(n);
      if (p.sx < -60 || p.sx > W + 60 || p.sy < -60 || p.sy > H + 60) continue;
      const isSel = i === selIdx;
      const inChain = hasSel && (upSet.has(i) || downSet.has(i) || crossSet.has(i));
      let alpha = v;
      if (hasSel && !inChain) alpha *= 0.14;
      // 辉光
      const glow = glowSprite(n.color);
      const haloR = p.sz * (n.type === 'textbook' ? 3.2 : 4.2);
      ctx.globalAlpha = alpha * (n.type === 'textbook' ? 0.5 : 0.7);
      ctx.drawImage(glow, p.sx - haloR, p.sy - haloR, haloR * 2, haloR * 2);
      // 核心
      ctx.globalAlpha = alpha;
      ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(1.1, p.sz), 0, TAU);
      ctx.fillStyle = n.color; ctx.fill();
      if (n.type !== 'textbook') {
        ctx.lineWidth = isSel ? 2.2 : 1; ctx.strokeStyle = isSel ? '#fff' : hexA('#ffffff', 0.5); ctx.stroke();
      }
      // 选中环
      if (isSel) {
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(6, p.sz + 5), 0, TAU);
        ctx.strokeStyle = `rgba(${goldRGB},0.95)`; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // 标签（大节点或选中/悬停）
      if ((n.type !== 'textbook' && p.sz > 3) || isSel || i === hoverIdx) {
        const label = n.type === 'textbook' ? n.stage + '·' + (n.gradeLabel || n.subject) : n.name;
        ctx.font = `${n.type === 'stage' ? 600 : 500} ${clamp(p.sz * 1.4 + 9, 9, 15)}px "Noto Sans SC", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 3; ctx.strokeStyle = labelHalo; ctx.strokeText(label, p.sx, p.sy - p.sz - 4);
        ctx.fillStyle = `rgba(${nodeRingRGB},${alpha})`; ctx.fillText(label, p.sx, p.sy - p.sz - 4);
      }
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 动画循环 ----------
  function loop(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0); lastT = t;
    dashPhase += dt;
    // 布局过渡
    if (transition) {
      transition.t += dt / transition.dur;
      const k = easeInOut(clamp(transition.t, 0, 1));
      for (const n of nodes) { n.cx = lerp(n.cx, n.tx, k > 1 ? 1 : (transition.t < 0.06 ? 0.5 : 0.12)); n.cy = lerp(n.cy, n.ty, k > 1 ? 1 : 0.12); n.cz = lerp(n.cz, n.tz, 0.12); }
      // 平滑收敛
      for (const n of nodes) { n.cx += (n.tx - n.cx) * (transition.t > 0.9 ? 0.3 : 0.08); n.cy += (n.ty - n.cy) * 0.08; n.cz += (n.tz - n.cz) * 0.08; }
      if (transition.t >= 1) { for (const n of nodes) { n.cx = n.tx; n.cy = n.ty; n.cz = n.tz; } transition = null; computeBounds(); }
    }
    // 相机补间
    if (camTween) {
      camTween.t += dt / camTween.dur;
      const k = easeInOut(clamp(camTween.t, 0, 1));
      cam.x = lerp(cam.x, camTween.x, 0.18); cam.y = lerp(cam.y, camTween.y, 0.18); cam.scale = lerp(cam.scale, camTween.scale, 0.18);
      if (camTween.t >= 1) { cam.x = camTween.x; cam.y = camTween.y; cam.scale = camTween.scale; camTween = null; }
    }
    // 可见度补间
    if (visCur && visTarget) { let changed = false; for (let i = 0; i < N; i++) { const d = visTarget[i] - visCur[i]; if (Math.abs(d) > 0.002) { visCur[i] += d * 0.18; changed = true; } else visCur[i] = visTarget[i]; } }
    // 自转
    if (autoRotate && (layoutMode === 'sphere' || layoutMode === 'tornado' || layoutMode === 'ring')) cam.rotY += dt * 0.25;
    if (hoverIdx != null) updateTooltip();
    render();
    requestAnimationFrame(loop);
  }

  // ---------- 交互 ----------
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, camx: cam.x, camy: cam.y, moved: false, shift: e.shiftKey };
  });
  canvas.addEventListener('pointermove', (e) => {
    if (drag) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      if (drag.shift || layoutMode === 'sphere' || layoutMode === 'tornado' || layoutMode === 'ring') {
        cam.rotY += dx * 0.005; cam.tiltX = clamp(cam.tiltX + dy * 0.005, -1.2, 1.2);
      } else {
        cam.x = drag.camx - dx / cam.scale; cam.y = drag.camy - dy / cam.scale;
      }
      drag.x = e.clientX; drag.y = e.clientY; drag.camx = cam.x; drag.camy = cam.y;
    } else {
      const i = pick(e);
      if (i !== hoverIdx) { hoverIdx = i; canvas.style.cursor = i != null ? 'pointer' : 'grab'; }
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    if (drag && !drag.moved) { const i = pick(e); if (i != null) selectNode(i, true); else { selectNode(null); $('#panel').classList.remove('open'); } }
    drag = null;
  });
  canvas.addEventListener('pointerleave', () => { hoverIdx = null; $('#tooltip').hidden = true; });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = Math.pow(1.0015, -e.deltaY);
    // 以光标为中心缩放
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    const wx = (mx - W / 2) / cam.scale + cam.x, wy = (my - H / 2) / cam.scale + cam.y;
    cam.scale = clamp(cam.scale * factor, 0.04, 6);
    cam.x = wx - (mx - W / 2) / cam.scale; cam.y = wy - (my - H / 2) / cam.scale;
  }, { passive: false });
  canvas.addEventListener('dblclick', (e) => {
    const i = pick(e); if (i == null) return;
    const n = nodes[i];
    camTween = { x: n.cx, y: n.cy, scale: clamp(cam.scale * 1.8, 0.1, 6), t: 0, dur: 0.7 };
  });

  function pick(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left, my = e.clientY - rect.top;
    let best = null, bestD = 1e9;
    for (let i = 0; i < N; i++) {
      if (visCur[i] < 0.1) continue;
      const p = project(nodes[i]);
      const d = Math.hypot(p.sx - mx, p.sy - my);
      const hit = Math.max(p.sz + 4, nodes[i].type === 'textbook' ? 6 : 9);
      if (d < hit && d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function updateTooltip() {
    const tt = $('#tooltip'); const n = nodes[hoverIdx];
    if (!n) { tt.hidden = true; return; }
    const kindMap = { stage: '学段', subject: '学科', edition: '版本', textbook: '教科书' };
    let info = n.name;
    if (n.type === 'textbook') info = n.filename || n.name;
    else if (n.type === 'edition') info = `${n.edition} · ${n.textbooks} 册`;
    else if (n.type === 'subject') info = `${n.subject} · ${n.stage || ''}`;
    tt.innerHTML = `<span class="tt-kind">${kindMap[n.type]}</span>${info}`;
    const p = project(n); tt.style.left = p.sx + 'px'; tt.style.top = p.sy + 'px'; tt.hidden = false;
  }

  // ---------- 详情面板 ----------
  function updatePanel(i) {
    const panel = $('#panel');
    if (i == null) { panel.classList.remove('open'); return; }
    const n = nodes[i];
    const kindMap = { stage: '学段', subject: '学科', edition: '版本', textbook: '教科书' };
    $('#p-kind').textContent = kindMap[n.type];
    $('#p-title').textContent = n.type === 'textbook' ? (n.filename || n.name) : n.name;

    // 元信息徽章
    const meta = $('#p-meta'); meta.innerHTML = '';
    const addMeta = (k, v, color) => {
      const el = document.createElement('span'); el.className = 'pmeta';
      el.innerHTML = (color ? `<span class="dot" style="background:${color}"></span>` : '') + `<span class="pm-k">${k}</span> ${v}`;
      meta.appendChild(el);
    };
    if (n.stage) addMeta('学段', n.stage);
    if (n.subject) addMeta('学科', n.subject, n.color);
    if (n.edition) addMeta('版本', n.edition);
    if (n.publisher) addMeta('出版方', n.publisher);
    if (n.gradeLabel) addMeta('年级', n.gradeLabel);
    if (n.year) addMeta('年级序', '第 ' + (n.year <= 12 ? Math.round(n.year) : '大学') + ' 级');
    if (n.size) addMeta('大小', (n.size / 1048576).toFixed(1) + ' MB');

    // 说明
    const descBlock = $('#p-desc-block'), descEl = $('#p-desc'), descLabel = $('#p-desc-label');
    if (n.type === 'textbook') {
      descLabel.textContent = '这本教科书';
      descEl.innerHTML = `收录于 <b>${n.edition}</b>（${n.publisher}），属${n.stage}${n.subject ? '·' + n.subject : ''}。${n.wusi ? '该版本为<b>五·四学制</b>对应教材。' : ''}点击下方按钮可在 GitHub 仓库中直接查看或下载原始 PDF。`;
    } else if (n.type === 'edition') {
      descLabel.textContent = '关于此版本';
      descEl.innerHTML = `<b>${n.edition}</b> 是 <b>${n.subject}</b> 在 <b>${n.stage}</b> 的一个教材版本，由 <b>${n.publisher}</b> 出版，共收录 <b>${n.textbooks}</b> 册教科书。同一学科往往有多个版本（如人教版、北师大版等），这正是教材市场的版本多样性。`;
    } else if (n.type === 'subject') {
      descLabel.textContent = '关于此学科';
      const stages = (SUBJECTS.find(s => s.name === n.subject) || {}).stages || [];
      descEl.innerHTML = `<b>${n.subject}</b> 在 <b>${n.stage}</b> 学段开设。它还在 ${stages.filter(s => s !== n.stage).join('、') || '本学段'} 出现，横跨十二年——选中后，星图中会以金色虚线连起它在各学段的「长卷主线」。`;
    } else {
      descLabel.textContent = '关于此学段';
      descEl.innerHTML = `<b>${n.stage}</b> 学段，是这条十二年长卷的一段。下方列出其涵盖的学科与版本规模。`;
    }

    // 面包屑（教科书）
    const bcBlock = $('#p-path-block');
    if (n.type === 'textbook' && n.path) {
      bcBlock.hidden = false;
      $('#p-breadcrumb').innerHTML = n.path.split('/').map((seg, k, arr) => {
        const cls = k === 0 ? 'bc-stage' : '';
        return `<span class="${cls}">${seg}</span>${k < arr.length - 1 ? '<span class="bc-sep">/</span>' : ''}`;
      }).join('');
    } else bcBlock.hidden = true;

    // 列表（版本/学科/学段→教科书或子项）
    const listBlock = $('#p-list-block'), listEl = $('#p-list'), listLabel = $('#p-list-label');
    listEl.innerHTML = '';
    let listItems = [];
    if (n.type === 'edition') {
      listLabel.textContent = '包含的教科书（' + n.textbooks + '）';
      listItems = (childrenOf[i] || []).map(c => nodes[c]);
    } else if (n.type === 'subject') {
      listLabel.textContent = '包含的版本（' + (childrenOf[i] || []).length + '）';
      listItems = (childrenOf[i] || []).map(c => nodes[c]);
    } else if (n.type === 'stage') {
      listLabel.textContent = '包含的学科（' + (childrenOf[i] || []).length + '）';
      listItems = (childrenOf[i] || []).map(c => nodes[c]);
    }
    if (listItems.length) {
      listBlock.hidden = false;
      listItems.sort((a, b) => (a.year || 0) - (b.year || 0)).forEach(c => {
        const li = document.createElement('li');
        const dot = document.createElement('span'); dot.className = 'pl-dot'; dot.style.background = c.color;
        const name = document.createElement('span'); name.textContent = c.type === 'textbook' ? (c.gradeLabel ? c.gradeLabel + ' · ' + c.name : c.name) : c.name;
        li.appendChild(dot); li.appendChild(name);
        if (c.type === 'textbook' && c.gradeLabel) { const g = document.createElement('span'); g.className = 'pl-grp'; g.textContent = c.gradeLabel; li.appendChild(g); }
        li.addEventListener('click', () => selectNode(c.i, true));
        listEl.appendChild(li);
      });
    } else listBlock.hidden = true;

    // 操作按钮
    const acts = $('#p-actions'); acts.innerHTML = '';
    if (n.type === 'textbook' && n.url) {
      const a1 = document.createElement('a'); a1.className = 'btn-ghost'; a1.href = n.url; a1.target = '_blank'; a1.rel = 'noopener';
      a1.innerHTML = '<span>在仓库查看</span><span class="btn-ico-sm">↗</span>'; acts.appendChild(a1);
      if (n.raw) {
        const a2 = document.createElement('a'); a2.className = 'btn-ghost'; a2.href = n.raw; a2.target = '_blank'; a2.rel = 'noopener';
        a2.innerHTML = '<span>下载原始 PDF</span><span class="btn-ico-sm">↓</span>'; acts.appendChild(a2);
      }
      const a3 = document.createElement('button'); a3.className = 'btn-ghost'; a3.type = 'button';
      a3.textContent = '复制仓库路径'; a3.addEventListener('click', () => { navigator.clipboard?.writeText(n.path || ''); toast('已复制路径'); });
      acts.appendChild(a3);
    } else if (n.type === 'edition') {
      const a = document.createElement('button'); a.className = 'btn-ghost'; a.type = 'button';
      a.innerHTML = '<span>在长卷中查看此版本</span>';
      a.addEventListener('click', () => { publisherFilter = n.publisher; syncPublisherUI(); computeVis(); $('#pub-overlay').classList.remove('open'); });
      acts.appendChild(a);
    } else if (n.type === 'subject') {
      const a = document.createElement('button'); a.className = 'btn-ghost'; a.type = 'button';
      a.innerHTML = '<span>沿长卷查看此学科</span>';
      a.addEventListener('click', () => { applyLayout('scroll'); setLayoutBtn('scroll'); fitCamera(false); });
      acts.appendChild(a);
    }
    panel.classList.add('open');
  }

  function toast(msg, actionLabel, actionFn) {
    const t = $('#toast'); t.hidden = false; t.innerHTML = msg;
    if (actionLabel) { const a = document.createElement('span'); a.className = 'toast-action'; a.textContent = actionLabel; a.onclick = () => { actionFn && actionFn(); t.classList.remove('show'); }; t.appendChild(a); }
    t.classList.add('show'); clearTimeout(t._tm); t._tm = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.hidden = true, 300); }, 3200);
  }

  // ---------- 学科 chips / legend / bars ----------
  function buildSubjectChips() {
    const box = $('#subject-chips'); box.innerHTML = '';
    SUBJECTS.slice().sort((a, b) => (b.textbooks || 0) - (a.textbooks || 0)).forEach(s => {
      const c = document.createElement('button'); c.className = 'chip'; c.dataset.subject = s.name; c.type = 'button';
      c.innerHTML = `<span class="dot" style="background:${s.color}"></span>${s.name}`;
      c.addEventListener('click', () => {
        if (hiddenSubjects.has(s.name)) hiddenSubjects.delete(s.name); else hiddenSubjects.add(s.name);
        c.classList.toggle('is-active'); computeVis();
      });
      c.classList.add('is-active'); box.appendChild(c);
    });
  }
  function buildLegend() {
    const ul = $('#legend-list'); ul.innerHTML = '';
    SUBJECTS.slice().sort((a, b) => (b.textbooks || 0) - (a.textbooks || 0)).forEach(s => {
      const li = document.createElement('li'); li.dataset.subject = s.name;
      const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = s.color; dot.style.color = s.color;
      const name = document.createElement('span'); name.textContent = s.name; name.style.flex = '1';
      const cnt = document.createElement('span'); cnt.className = 'lg-count'; cnt.textContent = s.textbooks;
      li.appendChild(dot); li.appendChild(name); li.appendChild(cnt);
      li.addEventListener('click', (e) => { e.stopPropagation(); hiddenSubjects.has(s.name) ? hiddenSubjects.delete(s.name) : hiddenSubjects.add(s.name); computeVis(); syncChip(s.name); });
      ul.appendChild(li);
    });
  }
  function syncChip(name) {
    const c = $(`#subject-chips .chip[data-subject="${CSS.escape(name)}"]`);
    if (c) c.classList.toggle('is-active', !hiddenSubjects.has(name));
  }
  function buildSubjectBars() {
    const box = $('#subject-bars'); box.innerHTML = '';
    const max = Math.max(...SUBJECTS.map(s => s.textbooks || 0));
    SUBJECTS.slice().sort((a, b) => (b.textbooks || 0) - (a.textbooks || 0)).slice(0, 12).forEach(s => {
      const row = document.createElement('div'); row.className = 'sb-row';
      row.innerHTML = `<span>${s.name}</span><span class="sb-track"><span class="sb-fill" style="width:${(s.textbooks / max * 100).toFixed(1)}%;background:${s.color}"></span></span><span class="sb-num">${s.textbooks}</span>`;
      box.appendChild(row);
    });
  }

  // ---------- 出版方列表 ----------
  function buildPublisherList() {
    const box = $('#pub-body'); box.innerHTML = '';
    const map = {};
    for (const n of nodes) if (n.publisher && (n.type === 'edition' || n.type === 'textbook')) map[n.publisher] = (map[n.publisher] || 0) + 1;
    const arr = Object.entries(map).sort((a, b) => b[1] - a[1]);
    arr.forEach(([pub, cnt]) => {
      const c = document.createElement('button'); c.className = 'pub-chip'; c.dataset.pub = pub; c.type = 'button';
      c.innerHTML = `<span>${pub}</span><span class="pc-count">${cnt}</span>`;
      c.addEventListener('click', () => {
        publisherFilter = (publisherFilter === pub) ? null : pub;
        $$('#pub-body .pub-chip').forEach(x => x.classList.toggle('is-active', x.dataset.pub === publisherFilter));
        computeVis();
      });
      box.appendChild(c);
    });
  }
  function syncPublisherUI() {
    $$('#pub-body .pub-chip').forEach(x => x.classList.toggle('is-active', x.dataset.pub === publisherFilter));
  }

  // ---------- 年份轴 ----------
  function buildYearAxis() {
    const ax = $('#year-axis'); ax.innerHTML = '';
    const stages = [['小学', 1, 6], ['初中', 7, 9], ['高中', 10, 12], ['大学', 13, 13]];
    for (const [name, lo, hi] of stages) {
      const it = document.createElement('span'); it.className = 'ya-item ya-stage'; it.textContent = name;
      it.style.margin = '0 38px 0 8px'; ax.appendChild(it);
      for (let y = lo; y <= hi; y++) { const yi = document.createElement('span'); yi.className = 'ya-item'; yi.textContent = y === 13 ? '大' : y; ax.appendChild(yi); }
    }
  }

  // ---------- 移动端 ----------
  function buildMobileSheet() {
    const ms = $('#mobile-stage'); ms.innerHTML = '';
    [['all', '全部'], ['小学', '小学'], ['初中', '初中'], ['高中', '高中'], ['大学', '大学']].forEach(([v, l]) => {
      const b = document.createElement('button'); b.className = 'age-q' + (v === 'all' ? ' is-active' : ''); b.dataset.stage = v; b.textContent = l;
      b.addEventListener('click', () => { stageFilter = v; $$('#mobile-stage .age-q').forEach(x => x.classList.toggle('is-active', x.dataset.stage === v)); $$('.stage-btn').forEach(x => x.classList.toggle('is-active', x.dataset.stage === v)); computeVis(); });
      ms.appendChild(b);
    });
    const mf = $('#mobile-filters'); mf.innerHTML = '';
    SUBJECTS.forEach(s => { const c = document.createElement('button'); c.className = 'chip is-active'; c.dataset.subject = s.name; c.innerHTML = `<span class="dot" style="background:${s.color}"></span>${s.name}`; c.addEventListener('click', () => { hiddenSubjects.has(s.name) ? hiddenSubjects.delete(s.name) : hiddenSubjects.add(s.name); c.classList.toggle('is-active'); computeVis(); }); mf.appendChild(c); });
    const ml = $('#mobile-layout'); ml.innerHTML = '';
    [['force', '星图'], ['scroll', '长卷'], ['grid', '矩阵'], ['sphere', '球体'], ['tornado', '龙卷风'], ['ring', '环状']].forEach(([v, l]) => { const b = document.createElement('button'); b.className = 'age-q'; b.dataset.layout = v; b.textContent = l; b.addEventListener('click', () => { applyLayout(v); setLayoutBtn(v); }); ml.appendChild(b); });
  }

  // ---------- UI 事件绑定 ----------
  function setLayoutBtn(mode) { $$('.ls-btn').forEach(b => { const on = b.dataset.layout === mode; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on); }); }
  function bindUI() {
    $('#enter-btn').addEventListener('click', () => { $('#intro').classList.add('hidden'); });
    $('#layout-switch').addEventListener('click', (e) => { const b = e.target.closest('.ls-btn'); if (!b) return; const m = b.dataset.layout; applyLayout(m); setLayoutBtn(m); if (m !== 'force' && m !== 'scroll' && m !== 'grid') { autoRotate = true; $('#rotate-btn').setAttribute('aria-pressed', 'true'); } else autoRotate = false; });
    document.querySelectorAll('.stage-btn').forEach(b => b.addEventListener('click', () => { stageFilter = b.dataset.stage; document.querySelectorAll('.stage-btn').forEach(x => x.classList.toggle('is-active', x === b)); $$('#mobile-stage .age-q').forEach(x => x.classList.toggle('is-active', x.dataset.stage === stageFilter)); computeVis(); }));
    $('#year-quick').addEventListener('click', (e) => { const b = e.target.closest('.age-q'); if (!b) return; document.querySelectorAll('#year-quick .age-q').forEach(x => x.classList.remove('is-active')); b.classList.add('is-active'); const r = b.dataset.range; yearRange = r === 'all' ? 'all' : r.split('-').map(Number); computeHasInRange(); computeVis(); });
    $('#pub-btn').addEventListener('click', () => $('#pub-overlay').classList.add('open'));
    $('#pub-close').addEventListener('click', () => $('#pub-overlay').classList.remove('open'));
    $('#pub-overlay').addEventListener('click', (e) => { if (e.target === $('#pub-overlay')) $('#pub-overlay').classList.remove('open'); });
    $('#theme-btn').addEventListener('click', () => { const cur = document.documentElement.getAttribute('data-theme'); const next = cur === 'light' ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', next); $('#theme-btn').textContent = next === 'light' ? '☾' : '☀'; refreshTheme(); });
    $('#rotate-btn').addEventListener('click', () => { autoRotate = !autoRotate; $('#rotate-btn').setAttribute('aria-pressed', String(autoRotate)); });
    $('#help-btn-top').addEventListener('click', () => $('#help-modal').classList.add('open'));
    $('#help-close').addEventListener('click', () => $('#help-modal').classList.remove('open'));
    $('#help-modal').addEventListener('click', (e) => { if (e.target === $('#help-modal')) $('#help-modal').classList.remove('open'); });
    $('#panel-close').addEventListener('click', () => { $('#panel').classList.remove('open'); selectNode(null); });
    $('#sb-prev').addEventListener('click', () => $('#subject-chips').scrollBy({ left: -220, behavior: 'smooth' }));
    $('#sb-next').addEventListener('click', () => $('#subject-chips').scrollBy({ left: 220, behavior: 'smooth' }));
    $('#menu-btn').addEventListener('click', () => { $('#mobile-sheet').classList.add('open'); $('#sheet-scrim').classList.add('open'); });
    $('#sheet-scrim').addEventListener('click', () => { $('#mobile-sheet').classList.remove('open'); $('#sheet-scrim').classList.remove('open'); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { $('#panel').classList.remove('open'); $('#help-modal').classList.remove('open'); $('#pub-overlay').classList.remove('open'); selectNode(null); }
      if (e.key === 'r' || e.key === 'R') { autoRotate = !autoRotate; $('#rotate-btn').setAttribute('aria-pressed', String(autoRotate)); }
    });
    // 搜索
    const si = $('#search-input'), sr = $('#search-results');
    si.addEventListener('input', () => { const q = si.value.trim().toLowerCase(); if (!q) { sr.hidden = true; return; } const res = []; for (let i = 0; i < N; i++) { const n = nodes[i]; const nm = (n.filename || n.name || '').toLowerCase(); if (nm.includes(q) || (n.edition && n.edition.toLowerCase().includes(q)) || (n.subject && n.subject.toLowerCase().includes(q))) res.push(i); if (res.length > 40) break; } renderSearch(res, q); });
    si.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const first = sr.querySelector('.sr-item'); if (first) { first.click(); } } });
    sr.addEventListener('click', (e) => { const it = e.target.closest('.sr-item'); if (!it) return; const i = +it.dataset.i; selectNode(i, true); sr.hidden = true; si.value = ''; const n = nodes[i]; camTween = { x: n.cx, y: n.cy, scale: clamp(cam.scale * 2.2, 0.2, 6), t: 0, dur: 0.7 }; });
    sr.addEventListener('keydown', () => {});
    // 移动端搜索
    const msi = $('#mobile-search-input');
    msi.addEventListener('input', () => { si.value = msi.value; si.dispatchEvent(new Event('input')); });
  }
  function renderSearch(res, q) {
    const sr = $('#search-results'); sr.hidden = false; sr.innerHTML = '';
    if (!res.length) { sr.innerHTML = '<div class="sr-empty">未找到匹配项</div>'; return; }
    const kindMap = { stage: '学段', subject: '学科', edition: '版本', textbook: '教科书' };
    res.forEach(i => { const n = nodes[i]; const div = document.createElement('div'); div.className = 'sr-item'; div.dataset.i = i;
      const dot = document.createElement('span'); dot.className = 'sr-dot'; dot.style.background = n.color;
      const label = document.createElement('span'); label.textContent = (n.type === 'textbook' ? (n.gradeLabel ? n.gradeLabel + ' · ' : '') + n.name : n.name);
      const meta = document.createElement('span'); meta.className = 'sr-meta'; meta.textContent = `${kindMap[n.type]}·${n.stage || n.subject || ''}`;
      div.appendChild(dot); div.appendChild(label); div.appendChild(meta); sr.appendChild(div);
    });
  }

  // ---------- resize ----------
  function resize() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
  }
  window.addEventListener('resize', resize);

  // ---------- 启动 ----------
  bindUI();
  load().then(() => { lastT = performance.now(); requestAnimationFrame(loop); });
})();
