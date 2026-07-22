/* ============================================================
   中国K12孩子所学的一切 · China K12 Knowledge Taxonomy · 交互引擎
   Canvas 渲染 · 七布局(星图/长卷/矩阵/热力/球体/龙卷风/环状) ·
   依赖脉络高亮(先修=金 / 后继=靛) · 真实教材资源暗层 ·
   学科×年级热力矩阵 · os-taxonomy 放大辉光
   ============================================================ */
'use strict';
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 状态 ----------
  let graph = null, N = 0, nodes = [], links = [];
  let SUBJECTS = [], subjectColors = {}, coreSubjects = new Set();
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
  function esc(s) { return (s == null ? '' : String(s)).replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])); }

  // ---------- 相机 ----------
  const cam = { x: 0, y: 0, scale: 1, rotY: 0, tiltX: 0 };
  let bounds = { minX: -1, minY: -1, maxX: 1, maxY: 1 };
  let W = 0, H = 0, dpr = 1;
  const canvas = $('#graph-canvas');
  const ctx = canvas.getContext('2d');

  // ---------- 渲染样式 ----------
  let linkRGB = '150,162,185', nodeRingRGB = '255,255,255', goldRGB = '232,181,61', coolRGB = '91,157,255', labelHalo = 'rgba(4,5,9,0.72)';
  function refreshTheme() {
    const dark = document.documentElement.getAttribute('data-theme') !== 'light';
    linkRGB = dark ? '150,162,185' : '96,84,62';
    nodeRingRGB = dark ? '255,255,255' : '20,20,28';
    goldRGB = dark ? '232,181,61' : '176,116,16';
    coolRGB = dark ? '91,157,255' : '40,90,200';
    labelHalo = dark ? 'rgba(4,5,9,0.80)' : 'rgba(248,246,241,0.88)';
  }

  // ---------- 发光精灵缓存（os-taxonomy 放大辉光）----------
  const spriteCache = new Map();
  function glowSprite(color) {
    if (spriteCache.has(color)) return spriteCache.get(color);
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    grd.addColorStop(0, hexA(color, 0.95));
    grd.addColorStop(0.25, hexA(color, 0.5));
    grd.addColorStop(1, hexA(color, 0));
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    spriteCache.set(color, c); return c;
  }

  // ---------- 筛选/选择状态 ----------
  let hiddenSubjects = new Set();
  let yearRange = 'all';
  let resourceOn = false;
  let selIdx = null, hoverIdx = null;
  let selUpHier = new Set(), selDownHier = new Set(), selUpDep = new Set(), selDownDep = new Set();
  let inChain = new Set();
  let visTarget = null, visCur = null;
  const idToIdx = {};
  const childrenHier = [], parentsHier = [], childrenPre = [], parentsPre = [], childrenRes = [], parentsRes = [], childrenRel = [], parentsRel = [];
  let layoutMode = 'force';
  let lastCanvasLayout = 'force';
  let autoRotate = false;
  const SCALE_W = 5200;
  const LANE_GAP = 165;
  let laneIndex = {};
  let yearMean = [];
  let hasInRange = [];

  // ---------- 数据加载 ----------
  async function load() {
    try {
      const g = await fetch('data/graph.json').then(r => r.json());
      graph = g; nodes = g.nodes; links = g.links; N = nodes.length;
      SUBJECTS = g.subjects; subjectColors = g.subjectColors || {};
      coreSubjects = new Set(g.coreSubjects || []);
      nodes.forEach((n, i) => { idToIdx[n.id] = i; n.cx = n.x; n.cy = n.y; n.cz = 0; n.tx = n.x; n.ty = n.y; n.tz = 0; n.vx = 0; n.vy = 0; n.vz = 0; n.vis = 1; });
      links.forEach(l => {
        if (l.kind === 'hier') { (childrenHier[l.s] = childrenHier[l.s] || []).push(l.t); (parentsHier[l.t] = parentsHier[l.t] || []).push(l.s); }
        else if (l.kind === 'pre') { (childrenPre[l.s] = childrenPre[l.s] || []).push(l.t); (parentsPre[l.t] = parentsPre[l.t] || []).push(l.s); }
        else if (l.kind === 'rel') { (childrenRel[l.s] = childrenRel[l.s] || []).push(l.t); (parentsRel[l.t] = parentsRel[l.t] || []).push(l.s); }
        else if (l.kind === 'resource') { (childrenRes[l.s] = childrenRes[l.s] || []).push(l.t); (parentsRes[l.t] = parentsRes[l.t] || []).push(l.s); }
      });
      computeYearMean();
      computeLanes();
      computeHasInRange();
      visTarget = new Float32Array(N).fill(1); visCur = new Float32Array(N).fill(1);
      buildSubjectChips();
      buildLegend();
      buildSubjectBars();
      buildMobileSheet();
      buildYearAxis();
      buildHeatmap();
      computeBounds();
      resize();
      fitCamera(true);
      refreshTheme();
      applyLayout('force', true);
      render();
      $('#loader').classList.add('hidden');
      document.body.setAttribute('data-loading', 'false');
      $('#stat-nodes').textContent = N;
      $('#stat-kp').textContent = g.byType.kp;
      $('#stat-clu').textContent = g.byType.cluster;
      $('#stat-book').textContent = g.byType.textbook;
      $('#heatmap-total').textContent = g.byType.kp + ' 个知识点 · ' + g.byType.textbook + ' 册教材作暗资源';
    } catch (e) {
      console.error(e);
      $('#loader-sub').textContent = '数据加载失败：' + e.message;
    }
  }

  function computeYearMean() {
    yearMean = new Float32Array(N);
    const rank = { textbook: 0, kp: 1, cluster: 2, subject: 3 };
    const order = nodes.map((n, i) => i).sort((a, b) => rank[nodes[a].type] - rank[nodes[b].type]);
    for (const i of order) {
      const n = nodes[i];
      if (n.type === 'textbook') { yearMean[i] = n.year || 7; continue; }
      if (n.type === 'kp') { yearMean[i] = n.grade || 7; continue; }
      const ch = childrenHier[i] || [];
      if (ch.length) { let s = 0; for (const c of ch) s += yearMean[c]; yearMean[i] = s / ch.length; }
      else yearMean[i] = n.grade || n.year || 7;
    }
  }
  function computeLanes() {
    const core = SUBJECTS.filter(s => s.core).sort((a, b) => b.kp - a.kp);
    const other = SUBJECTS.filter(s => !s.core).sort((a, b) => b.kp - a.kp);
    let lane = 0;
    for (const s of [...core, ...other]) laneIndex[s.name] = lane++;
  }
  function computeHasInRange() {
    hasInRange = new Uint8Array(N);
    const rank = { textbook: 0, kp: 1, cluster: 2, subject: 3 };
    const order = nodes.map((n, i) => i).sort((a, b) => rank[nodes[a].type] - rank[nodes[b].type]);
    for (const i of order) {
      const n = nodes[i];
      let self = false;
      if (yearRange === 'all') self = true;
      else { const lo = yearRange[0], hi = yearRange[1]; self = yearMean[i] >= lo - 0.5 && yearMean[i] <= hi + 0.5; }
      const ch = childrenHier[i] || [];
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
    document.body.setAttribute('data-layout', mode === 'scroll' ? 'scroll' : mode === 'heatmap' ? 'heatmap' : 'other');
    if (mode === 'heatmap') { enterHeatmap(); return; }
    exitHeatmap();
    if (mode === 'force') {
      for (const n of nodes) { n.tx = n.x; n.ty = n.y; n.tz = 0; }
    } else if (mode === 'scroll') {
      layoutScroll();
    } else if (mode === 'grid') {
      layoutGrid();
    } else if (mode === 'sphere' || mode === 'tornado' || mode === 'ring') {
      layout3D(mode);
    }
    lastCanvasLayout = mode;
    if (instant) { for (const n of nodes) { n.cx = n.tx; n.cy = n.ty; n.cz = n.tz; } computeBounds(); }
    else { startTransition(); }
    // 切换布局时按目标坐标重新取景（首载重力的初始 fit 由 load() 负责）
    if (!(mode === 'force' && instant)) fitCameraToTargets(instant);
  }
  function fitCameraToTargets(instant) {
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const n of nodes) { if (n.tx < minX) minX = n.tx; if (n.tx > maxX) maxX = n.tx; if (n.ty < minY) minY = n.ty; if (n.ty > maxY) maxY = n.ty; }
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const w = Math.max(1, maxX - minX), h = Math.max(1, maxY - minY);
    const pad = 80;
    const sx = (W - pad * 2) / w, sy = (H - pad * 2) / h;
    const targetScale = clamp(Math.min(sx, sy), 0.05, 3);
    if (instant) { cam.x = cx; cam.y = cy; cam.scale = targetScale; }
    else { camTween = { x: cx, y: cy, scale: targetScale, t: 0, dur: 0.8 }; }
  }
  function enterHeatmap() { canvas.style.display = 'none'; const h = $('#heatmap'); if (h) h.classList.add('open'); }
  function exitHeatmap() { canvas.style.display = 'block'; const h = $('#heatmap'); if (h) h.classList.remove('open'); }

  function layoutScroll() {
    const nLanes = Object.keys(laneIndex).length || 1;
    const yMid = (nLanes - 1) / 2;
    for (const n of nodes) {
      const yN = yearMean[n.i];
      const xn = clamp((yN - 1) / 12, 0, 1);
      const X = (xn - 0.5) * SCALE_W;
      const lane = laneIndex[n.subject] !== undefined ? laneIndex[n.subject] : 0;
      const Y = (lane - yMid) * LANE_GAP;
      if (n.type === 'textbook') {
        const p = nodes[n.parent];
        n.tx = (p ? p.tx : X) + (((n.i * 53) % 17) - 8) * 3;
        n.ty = (p ? p.ty : Y) + (((n.i * 31) % 13) - 6) * 3;
        n.tz = 0;
      } else {
        n.tx = X; n.ty = Y; n.tz = 0;
      }
    }
  }
  function layoutGrid() {
    const nLanes = Object.keys(laneIndex).length || 1;
    const yMid = (nLanes - 1) / 2;
    const cols = 13;
    const colW = SCALE_W / cols;
    const gridX = (c) => (c - (cols - 1) / 2) * colW;
    const gridY = (lane) => (lane - yMid) * LANE_GAP * 1.4;
    for (const n of nodes) {
      const lane = laneIndex[n.subject] !== undefined ? laneIndex[n.subject] : 0;
      const col = clamp(Math.round(yearMean[n.i]) - 1, 0, cols - 1);
      if (n.type === 'textbook') {
        const p = nodes[n.parent];
        n.tx = (p ? p.tx : gridX(col)) + (((n.i * 53) % 17) - 8) * 3;
        n.ty = (p ? p.ty : gridY(lane)) + (((n.i * 31) % 13) - 6) * 3;
        n.tz = 0;
      } else { n.tx = gridX(col); n.ty = gridY(lane); n.tz = 0; }
    }
  }
  function layout3D(mode) {
    const nLanes = Object.keys(laneIndex).length || 1;
    const R = 1500, sphereR = 1750;
    for (const n of nodes) {
      const lane = laneIndex[n.subject] !== undefined ? laneIndex[n.subject] : 0;
      const latN = (lane / Math.max(1, nLanes - 1)) * Math.PI - Math.PI / 2;
      const lon = ((yearMean[n.i] - 1) / 12) * TAU - Math.PI;
      if (mode === 'sphere') {
        const r = sphereR * (0.6 + 0.4 * (n.type === 'textbook' ? 0.5 : 1));
        const cl = Math.cos(latN), sl = Math.sin(latN);
        n.tx = r * cl * Math.cos(lon); n.ty = r * sl; n.tz = r * cl * Math.sin(lon);
      } else if (mode === 'tornado') {
        const h = (yearMean[n.i] / 13) * 2600 - 1300;
        const rad = R * (1.05 - 0.7 * (yearMean[n.i] / 13)) * (n.type === 'textbook' ? 0.85 : 1);
        n.tx = rad * Math.cos(lon); n.ty = h; n.tz = rad * Math.sin(lon);
      } else {
        const h = (yearMean[n.i] / 13) * 2400 - 1200;
        const rad = R * (n.type === 'textbook' ? 0.9 : 1);
        n.tx = rad * Math.cos(lon); n.ty = h; n.tz = rad * Math.sin(lon);
      }
    }
  }

  // ---------- 布局过渡 ----------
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

  // ---------- 可见度计算（资源暗层默认隐藏）----------
  function computeVis() {
    for (let i = 0; i < N; i++) {
      const n = nodes[i];
      let v = 1;
      if (hiddenSubjects.has(n.subject)) v = 0;
      if (yearRange !== 'all' && !hasInRange[i]) v = 0;
      if (n.type === 'textbook' && !resourceOn) v = 0;
      visTarget[i] = v;
    }
  }

  // ---------- 选择脉络（层级 + 依赖）----------
  function selectNode(i, fromUser) {
    selIdx = i;
    selUpHier.clear(); selDownHier.clear(); selUpDep.clear(); selDownDep.clear(); inChain.clear();
    if (i == null) { render(); updatePanel(null); return; }
    walk(selUpHier, i, parentsHier);
    walk(selDownHier, i, childrenHier);
    walk(selUpDep, i, parentsPre);
    walk(selDownDep, i, childrenPre);
    inChain.add(i);
    for (const s of [selUpHier, selDownHier, selUpDep, selDownDep]) for (const x of s) inChain.add(x);
    render();
    updatePanel(i);
    if (fromUser) $('#panel').classList.add('open');
  }
  function walk(set, start, adj) {
    const q = [start];
    while (q.length) { const c = q.pop(); for (const p of (adj[c] || [])) if (!set.has(p)) { set.add(p); q.push(p); } }
  }

  // ---------- 渲染 ----------
  let dashPhase = 0, lastT = 0;
  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const hasSel = selIdx != null;
    const zoom = cam.scale;

    // 连线
    ctx.lineCap = 'round';
    // 批量淡边：关联(rel) + 非高亮的层级(hier)/先修(pre)；单批次绘制，性能友好
    ctx.strokeStyle = `rgba(${linkRGB},${hasSel ? 0.05 : 0.09})`;
    ctx.lineWidth = 0.6;
    ctx.setLineDash([]);
    ctx.beginPath();
    for (const l of links) {
      if (l.kind === 'resource') continue;
      const va = visCur[l.s], vb = visCur[l.t];
      if (va < 0.04 && vb < 0.04) continue;
      if (hasSel) {
        if (l.kind === 'pre' && ((selUpDep.has(l.s) && selUpDep.has(l.t)) || (selDownDep.has(l.s) && selDownDep.has(l.t)))) continue;
        if (l.kind === 'hier' && ((selUpHier.has(l.s) && selUpHier.has(l.t)) || (selDownHier.has(l.s) && selDownHier.has(l.t)))) continue;
      }
      const pa = project(nodes[l.s]), pb = project(nodes[l.t]);
      ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy);
    }
    ctx.stroke();
    // 高亮边（仅选中时）：先修=金 / 后继=靛，逐条绘制于淡边之上
    if (hasSel) {
      const drawHi = (set, rgb, w) => {
        ctx.strokeStyle = `rgba(${rgb},0.9)`;
        ctx.lineWidth = w;
        ctx.setLineDash([]);
        ctx.beginPath();
        for (const l of links) {
          if (!set.has(l.s) || !set.has(l.t)) continue;
          const pa = project(nodes[l.s]), pb = project(nodes[l.t]);
          ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy);
        }
        ctx.stroke();
      };
      drawHi(selUpDep, goldRGB, 2.4);
      drawHi(selDownDep, coolRGB, 2.4);
      drawHi(selUpHier, goldRGB, 1.8);
      drawHi(selDownHier, coolRGB, 1.8);
    }
    // 资源暗边（仅开资源时）：批量淡青
    if (resourceOn) {
      ctx.strokeStyle = `rgba(${linkRGB},0.12)`;
      ctx.lineWidth = 0.5;
      ctx.setLineDash([]);
      ctx.beginPath();
      for (const l of links) {
        if (l.kind !== 'resource') continue;
        const va = visCur[l.s], vb = visCur[l.t];
        if (va < 0.05 && vb < 0.05) continue;
        const pa = project(nodes[l.s]), pb = project(nodes[l.t]);
        ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // 节点（先画教科书资源层，再画知识点/簇/学科，保证层级清晰）
    const order = nodes.map((n, i) => i).sort((a, b) => typeRank(nodes[a].type) - typeRank(nodes[b].type));
    for (const i of order) {
      const n = nodes[i];
      const v = visCur[i];
      if (v < 0.03) continue;
      if (n.type === 'textbook' && !resourceOn) continue;
      const p = project(n);
      if (p.sx < -80 || p.sx > W + 80 || p.sy < -80 || p.sy > H + 80) continue;
      const isSel = i === selIdx;
      const inUp = hasSel && (selUpHier.has(i) || selUpDep.has(i));
      const inDown = hasSel && (selDownHier.has(i) || selDownDep.has(i));
      let alpha = v;
      if (hasSel && !inChain.has(i)) alpha *= 0.13;

      const glow = glowSprite(n.color);
      const mag = 1 + Math.min(1.4, Math.log2(zoom + 1) * 0.5); // os-taxonomy 放大辉光
      const haloBase = n.type === 'textbook' ? 3.0 : n.type === 'kp' ? 4.6 : 3.8;
      const haloR = p.sz * haloBase * mag;
      ctx.globalAlpha = alpha * (n.type === 'textbook' ? 0.42 : 0.7);
      ctx.drawImage(glow, p.sx - haloR, p.sy - haloR, haloR * 2, haloR * 2);

      // 核心（带高光，模拟脏化放大质感）
      ctx.globalAlpha = alpha;
      const cr = Math.max(1.1, p.sz);
      ctx.beginPath(); ctx.arc(p.sx, p.sy, cr, 0, TAU);
      ctx.fillStyle = n.color; ctx.fill();
      if (n.type !== 'textbook') {
        // 内高光
        ctx.beginPath(); ctx.arc(p.sx - cr * 0.28, p.sy - cr * 0.28, cr * 0.5, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,0.32)'; ctx.fill();
        ctx.lineWidth = isSel ? 2.4 : 1; ctx.strokeStyle = isSel ? '#fff' : hexA('#ffffff', 0.5);
        ctx.beginPath(); ctx.arc(p.sx, p.sy, cr, 0, TAU); ctx.stroke();
      }
      // 先修/后继 着色环
      if (inUp && !isSel) { ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(p.sx, p.sy, cr + 3, 0, TAU); ctx.strokeStyle = `rgba(${goldRGB},0.9)`; ctx.lineWidth = 1.6; ctx.stroke(); }
      else if (inDown && !isSel) { ctx.globalAlpha = alpha; ctx.beginPath(); ctx.arc(p.sx, p.sy, cr + 3, 0, TAU); ctx.strokeStyle = `rgba(${coolRGB},0.9)`; ctx.lineWidth = 1.6; ctx.stroke(); }
      // 选中环
      if (isSel) {
        ctx.globalAlpha = 1; ctx.beginPath(); ctx.arc(p.sx, p.sy, Math.max(7, cr + 6), 0, TAU);
        ctx.strokeStyle = `rgba(${goldRGB},0.95)`; ctx.lineWidth = 2; ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // 标签
      const showLabel = (n.type === 'subject' && p.sz > 2) || (n.type === 'cluster' && (p.sz > 5 || isSel)) || (n.type === 'kp' && (p.sz > 4 || isSel || i === hoverIdx)) || (n.type === 'textbook' && resourceOn && (p.sz > 3 || i === hoverIdx));
      if (showLabel) {
        const label = n.type === 'textbook' ? (n.gradeLabel || n.name) : n.name;
        ctx.font = `${n.type === 'subject' ? 600 : n.type === 'cluster' ? 550 : 500} ${clamp(p.sz * 1.3 + 9, 9, 15)}px "Noto Sans SC", sans-serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
        ctx.lineWidth = 3.5; ctx.strokeStyle = labelHalo; ctx.strokeText(label, p.sx, p.sy - p.sz - 4);
        ctx.fillStyle = `rgba(${nodeRingRGB},${alpha})`; ctx.fillText(label, p.sx, p.sy - p.sz - 4);
      }
    }
    ctx.globalAlpha = 1;
  }
  function typeRank(t) { return t === 'textbook' ? 0 : t === 'kp' ? 1 : t === 'cluster' ? 2 : 3; }

  // ---------- 动画循环 ----------
  function loop(t) {
    if (layoutMode === 'heatmap') { requestAnimationFrame(loop); return; }
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0); lastT = t;
    dashPhase += dt;
    if (transition) {
      transition.t += dt / transition.dur;
      for (const n of nodes) { n.cx = lerp(n.cx, n.tx, 0.12); n.cy = lerp(n.cy, n.ty, 0.12); n.cz = lerp(n.cz, n.tz, 0.12); }
      if (transition.t >= 1) { for (const n of nodes) { n.cx = n.tx; n.cy = n.ty; n.cz = n.tz; } transition = null; computeBounds(); }
    }
    if (camTween) {
      camTween.t += dt / camTween.dur;
      cam.x = lerp(cam.x, camTween.x, 0.18); cam.y = lerp(cam.y, camTween.y, 0.18); cam.scale = lerp(cam.scale, camTween.scale, 0.18);
      if (camTween.t >= 1) { cam.x = camTween.x; cam.y = camTween.y; cam.scale = camTween.scale; camTween = null; }
    }
    if (visCur && visTarget) { for (let i = 0; i < N; i++) { const d = visTarget[i] - visCur[i]; if (Math.abs(d) > 0.002) visCur[i] += d * 0.18; else visCur[i] = visTarget[i]; } }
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
      if (i !== hoverIdx) { hoverIdx = i; canvas.style.cursor = i != null ? 'pointer' : 'grab'; if (i == null) $('#tooltip').hidden = true; }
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
      if (nodes[i].type === 'textbook' && !resourceOn) continue;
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
    const kindMap = { subject: '学科', cluster: '领域簇', kp: '知识点', textbook: '教科书' };
    tt.innerHTML = `<span class="tt-kind">${kindMap[n.type]}</span>${n.name}`;
    const p = project(n); tt.style.left = p.sx + 'px'; tt.style.top = p.sy + 'px'; tt.hidden = false;
  }

  // ---------- 详情面板 ----------
  function githubUrl(path) {
    if (!path) return null;
    const enc = path.split('/').map(encodeURIComponent).join('/');
    return `https://github.com/TapXWorld/ChinaTextbook/blob/master/${enc}`;
  }
  function gradeLabelOf(n) {
    if (n.grade == null) return '';
    const g = Math.round(n.grade);
    if (g >= 1 && g <= 6) return '小学 ' + g + ' 年级';
    if (g >= 7 && g <= 9) return '初中 ' + (g - 6) + ' 年级';
    if (g >= 10 && g <= 12) return '高中 ' + (g - 9) + ' 年级';
    if (g >= 13) return '大学';
    return '第 ' + g + ' 级';
  }
  function updatePanel(i) {
    const panel = $('#panel');
    if (i == null) { panel.classList.remove('open'); return; }
    const n = nodes[i];
    const kindMap = { subject: '学科', cluster: '领域簇', kp: '知识点', textbook: '教科书' };
    $('#p-kind').textContent = kindMap[n.type];
    $('#p-title').textContent = n.name;

    const meta = $('#p-meta'); meta.innerHTML = '';
    const addMeta = (k, v, color) => {
      const el = document.createElement('span'); el.className = 'pmeta';
      el.innerHTML = (color ? `<span class="dot" style="background:${color}"></span>` : '') + `<span class="pm-k">${k}</span> ${v}`;
      meta.appendChild(el);
    };
    if (n.subject) addMeta('学科', n.subject, n.color);
    if (n.type === 'kp') addMeta('年级', gradeLabelOf(n));
    if (n.type === 'textbook') { if (n.stage) addMeta('学段', n.stage); if (n.gradeLabel) addMeta('年级', n.gradeLabel); if (n.publisher) addMeta('出版方', n.publisher); }
    if (n.type === 'subject') { addMeta('核心', n.core ? '精修学科' : '占位学科'); if (n.gradeMin != null) addMeta('年级跨度', gradeLabelOf({ grade: n.gradeMin }) + '～' + gradeLabelOf({ grade: n.gradeMax })); }
    if (n.type === 'cluster') addMeta('知识点', n.kpCount + ' 个');

    // 说明
    const descBlock = $('#p-desc-block'), descEl = $('#p-desc'), descLabel = $('#p-desc-label');
    $('#p-actions').innerHTML = '';
    if (n.type === 'textbook') {
      descLabel.textContent = '这本教科书';
      descEl.innerHTML = `收录于 <b>${n.publisher || '未知出版方'}</b>，属 <b>${n.subject}</b>（${n.stage}）。它是该知识点的<b>真实教材资源</b>——图谱以知识点为主干，教材作为可展开的暗资源层。`;
    } else if (n.type === 'cluster') {
      descLabel.textContent = '关于此领域簇';
      descEl.innerHTML = `<b>${n.name}</b> 是 <b>${n.subject}</b> 的一个领域簇，下辖 <b>${n.kpCount}</b> 个知识点。选中任一知识点，可见其先修（金色）与后继（靛蓝）依赖脉络。`;
    } else if (n.type === 'kp') {
      descLabel.textContent = '关于此知识点';
      let html = `<b>${esc(n.name)}</b> 属 <b>${esc(n.subject)}</b>（${gradeLabelOf(n)}）`;
      if (n.volume) html += `，出自 <b>${esc(n.volume)}</b>`;
      html += '。它是「中国K12孩子所学的一切」中的一个最小教学单元；下方的先修与后继，勾勒出它在学科体系中的依赖位置。';
      if (n.desc) html += `<br><br>${esc(n.desc)}`;
      const std = n.standard ? n.standard.replace(/^掌握标准[：:]\s*/, '') : '';
      if (std) html += `<br><br><b>掌握标准：</b>${esc(std)}`;
      descEl.innerHTML = html;
    } else {
      descLabel.textContent = '关于此学科';
      descEl.innerHTML = `<b>${n.name}</b> 共 <b>${n.kpCount}</b> 个知识点、<b>${n.clusterCount}</b> 个领域簇，跨度 ${gradeLabelOf({ grade: n.gradeMin })}～${gradeLabelOf({ grade: n.gradeMax })}。${n.core ? '这是<b>精修学科</b>，知识点由人工细构。' : '这是<b>占位学科</b>，知识点为示意结构。'}`;
    }

    // 面包屑（教科书）
    const bcBlock = $('#p-path-block');
    if (n.type === 'textbook' && n.path) {
      bcBlock.hidden = false;
      $('#p-breadcrumb').innerHTML = n.path.split('/').map((seg, k, arr) => `<span class="${k === 0 ? 'bc-stage' : ''}">${seg}</span>${k < arr.length - 1 ? '<span class="bc-sep">/</span>' : ''}`).join('');
    } else bcBlock.hidden = true;

    // 列表（先修/后继/下属/资源）
    const listBlock = $('#p-list-block'), listEl = $('#p-list'), listLabel = $('#p-list-label');
    listEl.innerHTML = '';
    let listItems = [], label = '';
    if (n.type === 'kp') {
      const pre = (parentsPre[i] || []).map(c => nodes[c]);
      const dep = (childrenPre[i] || []).map(c => nodes[c]);
      if (pre.length) { label = '先修知识点（' + pre.length + '）'; listItems = pre; }
      else if (dep.length) { label = '后继知识点（' + dep.length + '）'; listItems = dep; }
      else { label = '依赖'; listItems = []; }
      // 若同时有先修与后继，先修优先展示；并列给出按钮切换
      $('#p-dep-toggle').hidden = !(pre.length && dep.length);
      if (pre.length && dep.length) {
        $('#p-dep-toggle').onclick = () => {
          const showing = $('#p-dep-toggle').dataset.mode === 'pre';
          $('#p-dep-toggle').dataset.mode = showing ? 'dep' : 'pre';
          $('#p-dep-toggle').textContent = showing ? '查看后继 ▸' : '◂ 查看先修';
          renderKpList(showing ? dep : pre, showing ? '后继知识点（' + dep.length + '）' : '先修知识点（' + pre.length + '）');
        };
        $('#p-dep-toggle').dataset.mode = 'pre';
        $('#p-dep-toggle').textContent = '查看后继 ▸';
      }
      renderKpList(listItems, label, true);
      // 资源教材
      const res = (childrenRes[i] || []).map(c => nodes[c]);
      if (res.length) {
        const rl = document.createElement('li'); rl.className = 'res-head'; rl.textContent = '可展开教材资源（' + res.length + ' 册）';
        listEl.appendChild(rl);
        res.slice(0, 12).forEach(c => {
          const li = document.createElement('li');
          const dot = document.createElement('span'); dot.className = 'pl-dot'; dot.style.background = c.color;
          const name = document.createElement('span'); name.textContent = c.gradeLabel ? c.gradeLabel + ' · ' + c.name : c.name;
          li.appendChild(dot); li.appendChild(name);
          const u = githubUrl(c.path);
          if (u) { const a = document.createElement('a'); a.className = 'pl-grp'; a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = '↗'; li.appendChild(a); }
          li.addEventListener('click', (e) => { if (e.target.tagName !== 'A') selectNode(c.i, true); });
          listEl.appendChild(li);
        });
        if (res.length > 12) { const more = document.createElement('li'); more.className = 'pl-more'; more.textContent = '…另有 ' + (res.length - 12) + ' 册'; listEl.appendChild(more); }
      }
      listBlock.hidden = listItems.length === 0 && listEl.querySelectorAll('li').length === 0;
      listBlock.style.display = listBlock.hidden ? 'none' : '';
      return;
    } else if (n.type === 'cluster') {
      label = '知识点（' + (childrenHier[i] || []).length + '）';
      listItems = (childrenHier[i] || []).map(c => nodes[c]);
    } else if (n.type === 'subject') {
      label = '领域簇（' + (childrenHier[i] || []).length + '）';
      listItems = (childrenHier[i] || []).map(c => nodes[c]);
    }
    if (n.type === 'textbook') {
      const u = githubUrl(n.path);
      const acts = $('#p-actions');
      if (u) {
        const a1 = document.createElement('a'); a1.className = 'btn-ghost'; a1.href = u; a1.target = '_blank'; a1.rel = 'noopener'; a1.innerHTML = '<span>在仓库查看</span><span class="btn-ico-sm">↗</span>'; acts.appendChild(a1);
        const raw = u.replace('/blob/master/', '/raw/master/');
        const a2 = document.createElement('a'); a2.className = 'btn-ghost'; a2.href = raw; a2.target = '_blank'; a2.rel = 'noopener'; a2.innerHTML = '<span>下载原始 PDF</span><span class="btn-ico-sm">↓</span>'; acts.appendChild(a2);
        const a3 = document.createElement('button'); a3.className = 'btn-ghost'; a3.type = 'button'; a3.textContent = '复制仓库路径'; a3.addEventListener('click', () => { navigator.clipboard?.writeText(n.path || ''); toast('已复制路径'); }); acts.appendChild(a3);
      }
      listBlock.hidden = true;
      $('#p-dep-toggle').hidden = true;
      panel.classList.add('open');
      return;
    }
    listLabel.textContent = label;
    if (listItems.length) {
      listBlock.hidden = false; listBlock.style.display = '';
      listItems.sort((a, b) => (a.grade || 0) - (b.grade || 0)).forEach(c => {
        const li = document.createElement('li');
        const dot = document.createElement('span'); dot.className = 'pl-dot'; dot.style.background = c.color;
        const name = document.createElement('span'); name.textContent = c.name;
        li.appendChild(dot); li.appendChild(name);
        if (c.grade) { const g = document.createElement('span'); g.className = 'pl-grp'; g.textContent = gradeLabelOf(c); li.appendChild(g); }
        li.addEventListener('click', () => selectNode(c.i, true));
        listEl.appendChild(li);
      });
    } else listBlock.hidden = true;

    $('#p-dep-toggle').hidden = true;
    panel.classList.add('open');
  }
  function renderKpList(items, label) {
    const listBlock = $('#p-list-block'), listEl = $('#p-list'), listLabel = $('#p-list-label');
    listLabel.textContent = label;
    listEl.innerHTML = '';
    items.forEach(c => {
      const li = document.createElement('li');
      const dot = document.createElement('span'); dot.className = 'pl-dot'; dot.style.background = c.color;
      const name = document.createElement('span'); name.textContent = c.name;
      li.appendChild(dot); li.appendChild(name);
      if (c.grade) { const g = document.createElement('span'); g.className = 'pl-grp'; g.textContent = gradeLabelOf(c); li.appendChild(g); }
      li.addEventListener('click', () => selectNode(c.i, true));
      listEl.appendChild(li);
    });
  }

  function toast(msg, actionLabel, actionFn) {
    const t = $('#toast'); t.hidden = false; t.innerHTML = msg;
    if (actionLabel) { const a = document.createElement('span'); a.className = 'toast-action'; a.textContent = actionLabel; a.onclick = () => { actionFn && actionFn(); t.classList.remove('show'); }; t.appendChild(a); }
    t.classList.add('show'); clearTimeout(t._tm); t._tm = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.hidden = true, 300); }, 3200);
  }

  // ---------- 学科 chips / legend / bars ----------
  function buildSubjectChips() {
    const box = $('#subject-chips'); box.innerHTML = '';
    SUBJECTS.slice().sort((a, b) => (b.kp || 0) - (a.kp || 0)).forEach(s => {
      const c = document.createElement('button'); c.className = 'chip' + (s.core ? ' core' : ''); c.dataset.subject = s.name; c.type = 'button';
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
    SUBJECTS.slice().sort((a, b) => (b.kp || 0) - (a.kp || 0)).forEach(s => {
      const li = document.createElement('li'); li.dataset.subject = s.name;
      const dot = document.createElement('span'); dot.className = 'dot'; dot.style.background = s.color; dot.style.color = s.color;
      const name = document.createElement('span'); name.textContent = s.name + (s.core ? '' : ' ·'); name.style.flex = '1';
      const cnt = document.createElement('span'); cnt.className = 'lg-count'; cnt.textContent = s.kp;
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
    const max = Math.max(...SUBJECTS.map(s => s.kp || 0));
    SUBJECTS.slice().sort((a, b) => (b.kp || 0) - (a.kp || 0)).slice(0, 12).forEach(s => {
      const row = document.createElement('div'); row.className = 'sb-row';
      row.innerHTML = `<span>${s.name}</span><span class="sb-track"><span class="sb-fill" style="width:${max ? (s.kp / max * 100).toFixed(1) : 0}%;background:${s.color}"></span></span><span class="sb-num">${s.kp}</span>`;
      box.appendChild(row);
    });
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

  // ---------- 热力矩阵（学科 × 年级）----------
  function buildHeatmap() {
    const root = $('#heatmap'); if (!root) return;
    const grid = root.querySelector('#heat-grid'); if (!grid) return;
    grid.innerHTML = '';
    const data = graph.heat;
    const grades = data.grades; // 13
    const globalMax = Math.max(1, ...data.subjects.map(s => Math.max(...s.grades)));
    // 表头：年级 1..13 含学段底色
    const head = document.createElement('div'); head.className = 'hm-head';
    head.appendChild(cellEl('hm-corner', '学科＼年级'));
    const stageOf = (g) => g <= 6 ? 'e' : g <= 9 ? 'm' : g <= 12 ? 'h' : 'u';
    for (let g = 1; g <= grades; g++) {
      const c = cellEl('hm-col-h hm-' + stageOf(g), g === 13 ? '大' : String(g));
      grid.appendChild(c);
    }
    // 行
    for (const s of data.subjects) {
      const rowHead = cellEl('hm-row-h' + (s.core ? ' core' : ''), s.name);
      rowHead.style.borderLeft = '3px solid ' + s.color;
      grid.appendChild(rowHead);
      for (let g = 1; g <= grades; g++) {
        const cnt = s.grades[g - 1];
        const intensity = cnt / globalMax;
        const c = cellEl('hm-cell', cnt ? String(cnt) : '');
        c.style.background = cnt ? hexA(s.color, 0.12 + 0.82 * intensity) : 'rgba(255,255,255,0.025)';
        if (cnt > globalMax * 0.62) c.style.color = '#0a0c14';
        c.title = `${s.name} · ${gradeLabelOf({ grade: g })}：${cnt} 个知识点`;
        c.addEventListener('click', () => focusSubject(s.name));
        grid.appendChild(c);
      }
    }
    // 网格列数
    grid.style.gridTemplateColumns = `minmax(110px, 160px) repeat(${grades}, 1fr)`;
    $('#heatmap-total').textContent = graph.byType.kp + ' 个知识点 · ' + graph.byType.textbook + ' 册真实教材作暗资源';
  }
  function cellEl(cls, text) { const d = document.createElement('div'); d.className = cls; if (text != null) d.textContent = text; return d; }
  function focusSubject(name) {
    const idx = nodes.findIndex(n => n.type === 'subject' && n.name === name);
    if (idx == null) return;
    selectNode(idx, true);
    // 若在热力视图，切回星图聚焦
    if (layoutMode === 'heatmap') { applyLayout(lastCanvasLayout || 'force'); }
    camTween = { x: nodes[idx].cx, y: nodes[idx].cy, scale: clamp(cam.scale * 1.4, 0.15, 6), t: 0, dur: 0.7 };
    toast(`已定位学科：<b>${name}</b>`);
  }

  // ---------- 移动端 ----------
  function buildMobileSheet() {
    const ms = $('#mobile-stage'); ms.innerHTML = '';
    [['all', '全部'], ['小学', '小学'], ['初中', '初中'], ['高中', '高中'], ['大学', '大学']].forEach(([v, l]) => {
      const b = document.createElement('button'); b.className = 'age-q' + (v === 'all' ? ' is-active' : ''); b.dataset.stage = v; b.textContent = l;
      b.addEventListener('click', () => { yearRange = v; $$('#mobile-stage .age-q').forEach(x => x.classList.toggle('is-active', x.dataset.stage === v)); $$('#year-quick .age-q').forEach(x => x.classList.toggle('is-active', x.dataset.range === (v === 'all' ? 'all' : v === '小学' ? '1-6' : v === '初中' ? '7-9' : v === '高中' ? '10-12' : '13'))); computeHasInRange(); computeVis(); });
      ms.appendChild(b);
    });
    const mf = $('#mobile-filters'); mf.innerHTML = '';
    SUBJECTS.forEach(s => { const c = document.createElement('button'); c.className = 'chip is-active' + (s.core ? ' core' : ''); c.dataset.subject = s.name; c.innerHTML = `<span class="dot" style="background:${s.color}"></span>${s.name}`; c.addEventListener('click', () => { hiddenSubjects.has(s.name) ? hiddenSubjects.delete(s.name) : hiddenSubjects.add(s.name); c.classList.toggle('is-active'); computeVis(); }); mf.appendChild(c); });
    const ml = $('#mobile-layout'); ml.innerHTML = '';
    [['force', '星图'], ['scroll', '长卷'], ['grid', '矩阵'], ['heatmap', '热力'], ['sphere', '球体'], ['tornado', '龙卷风'], ['ring', '环状']].forEach(([v, l]) => { const b = document.createElement('button'); b.className = 'age-q'; b.dataset.layout = v; b.textContent = l; b.addEventListener('click', () => { if (v === 'heatmap') { applyLayout('heatmap'); setLayoutBtn('heatmap'); } else { applyLayout(v); setLayoutBtn(v); } }); ml.appendChild(b); });
  }

  // ---------- UI 事件绑定 ----------
  function setLayoutBtn(mode) { $$('.ls-btn').forEach(b => { const on = b.dataset.layout === mode; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', on); }); }
  function bindUI() {
    $('#enter-btn').addEventListener('click', () => { $('#intro').classList.add('hidden'); });
    $('#layout-switch').addEventListener('click', (e) => {
      const b = e.target.closest('.ls-btn'); if (!b) return;
      const m = b.dataset.layout;
      if (m === 'heatmap') { applyLayout('heatmap'); setLayoutBtn('heatmap'); }
      else { applyLayout(m); setLayoutBtn(m); }
      if (m !== 'force' && m !== 'scroll' && m !== 'grid' && m !== 'heatmap') { autoRotate = true; $('#rotate-btn').setAttribute('aria-pressed', 'true'); }
      else autoRotate = false;
    });
    $('#year-quick').addEventListener('click', (e) => {
      const b = e.target.closest('.age-q'); if (!b) return;
      $$('#year-quick .age-q').forEach(x => x.classList.remove('is-active')); b.classList.add('is-active');
      const r = b.dataset.range; yearRange = r === 'all' ? 'all' : r.split('-').map(Number);
      computeHasInRange(); computeVis();
    });
    $('#resource-btn').addEventListener('click', () => {
      resourceOn = !resourceOn;
      $('#resource-btn').setAttribute('aria-pressed', String(resourceOn));
      $('#resource-btn').classList.toggle('is-active', resourceOn);
      computeVis();
      toast(resourceOn ? '已显示教材资源暗层' : '已隐藏教材资源暗层');
    });
    $('#theme-btn').addEventListener('click', () => { const cur = document.documentElement.getAttribute('data-theme'); const next = cur === 'light' ? 'dark' : 'light'; document.documentElement.setAttribute('data-theme', next); $('#theme-btn').textContent = next === 'light' ? '☾' : '☀'; refreshTheme(); });
    $('#rotate-btn').addEventListener('click', () => { autoRotate = !autoRotate; $('#rotate-btn').setAttribute('aria-pressed', String(autoRotate)); });
    $('#help-btn-top').addEventListener('click', () => $('#help-modal').classList.add('open'));
    $('#help-close').addEventListener('click', () => $('#help-modal').classList.remove('open'));
    $('#help-modal').addEventListener('click', (e) => { if (e.target === $('#help-modal')) $('#help-modal').classList.remove('open'); });
    $('#heatmap-close').addEventListener('click', () => { applyLayout(lastCanvasLayout || 'force'); setLayoutBtn(lastCanvasLayout || 'force'); });
    $('#heatmap').addEventListener('click', (e) => { if (e.target === $('#heatmap')) { applyLayout(lastCanvasLayout || 'force'); setLayoutBtn(lastCanvasLayout || 'force'); } });
    $('#panel-close').addEventListener('click', () => { $('#panel').classList.remove('open'); selectNode(null); });
    $('#panel').addEventListener('click', (e) => { if (e.target.closest('#p-dep-toggle')) return; });
    $('#sb-prev').addEventListener('click', () => $('#subject-chips').scrollBy({ left: -220, behavior: 'smooth' }));
    $('#sb-next').addEventListener('click', () => $('#subject-chips').scrollBy({ left: 220, behavior: 'smooth' }));
    $('#menu-btn').addEventListener('click', () => { $('#mobile-sheet').classList.add('open'); $('#sheet-scrim').classList.add('open'); });
    $('#sheet-scrim').addEventListener('click', () => { $('#mobile-sheet').classList.remove('open'); $('#sheet-scrim').classList.remove('open'); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { $('#panel').classList.remove('open'); $('#help-modal').classList.remove('open'); selectNode(null); }
      if (e.key === 'r' || e.key === 'R') { autoRotate = !autoRotate; $('#rotate-btn').setAttribute('aria-pressed', String(autoRotate)); }
      if ((e.key === 'h' || e.key === 'H') && !e.target.matches('input,textarea')) { applyLayout('heatmap'); setLayoutBtn('heatmap'); }
    });
    // 搜索
    const si = $('#search-input'), sr = $('#search-results');
    si.addEventListener('input', () => {
      const q = si.value.trim().toLowerCase(); if (!q) { sr.hidden = true; return; }
      const res = [];
      for (let i = 0; i < N; i++) {
        const n = nodes[i];
        if (n.type === 'textbook' && !resourceOn) { /* 仍可被搜到，但选择需资源开 */ }
        const nm = (n.filename || n.name || '').toLowerCase();
        if (nm.includes(q) || (n.subject && n.subject.toLowerCase().includes(q)) || (n.type === 'kp' && n.name.toLowerCase().includes(q))) res.push(i);
        if (res.length > 40) break;
      }
      renderSearch(res, q);
    });
    si.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const first = sr.querySelector('.sr-item'); if (first) first.click(); } });
    sr.addEventListener('click', (e) => { const it = e.target.closest('.sr-item'); if (!it) return; const i = +it.dataset.i; selectNode(i, true); sr.hidden = true; si.value = ''; const n = nodes[i]; camTween = { x: n.cx, y: n.cy, scale: clamp(cam.scale * 2.2, 0.2, 6), t: 0, dur: 0.7 }; });
    const msi = $('#mobile-search-input');
    msi.addEventListener('input', () => { si.value = msi.value; si.dispatchEvent(new Event('input')); });
  }
  function renderSearch(res, q) {
    const sr = $('#search-results'); sr.hidden = false; sr.innerHTML = '';
    if (!res.length) { sr.innerHTML = '<div class="sr-empty">未找到匹配项</div>'; return; }
    const kindMap = { subject: '学科', cluster: '领域簇', kp: '知识点', textbook: '教科书' };
    res.forEach(i => { const n = nodes[i]; const div = document.createElement('div'); div.className = 'sr-item'; div.dataset.i = i;
      const dot = document.createElement('span'); dot.className = 'sr-dot'; dot.style.background = n.color;
      const label = document.createElement('span'); label.textContent = n.name;
      const meta = document.createElement('span'); meta.className = 'sr-meta'; meta.textContent = `${kindMap[n.type]}·${n.subject || n.stage || ''}`;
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
