// build_graph.mjs — 烘焙「十二年知识长卷 · 中国知识点图谱」交互数据
// 主层：自构知识点本体（_raw/knowledge-data.mjs）
//   subject(学科) ──> cluster(领域簇) ──> kp(知识点, 带年级 1–12 / 13=大学, pre=前置依赖)
// 暗资源层：TapXWorld/ChinaTextbook 真实教科书（按 学科+年级 就近挂到 kp，默认隐藏）
// 边：subject→cluster / cluster→kp（层级硬边）· kp→kp（前置依赖，kind=pre）· kp→textbook（资源暗边）
// 布局：学科锚点(精修内环/占位外环) + 领域簇绕学科成环 + 知识点力导向(含前置弹簧) + 教科书向日葵螺旋聚簇(隐藏)

import fs from 'fs';
import path from 'path';
import { CORE, KNOWLEDGE, PLACEHOLDER } from './_raw/knowledge-data.mjs';

const SRC = 'F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/_raw/ct_tree.json';
const OUT = 'F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/site/data';
fs.mkdirSync(OUT, { recursive: true });

const tree = JSON.parse(fs.readFileSync(SRC, 'utf8')).tree;

// ── 跳过非课标目录 ──────────────────────────────────
const SKIP_TOP = new Set(['.cache', '学数学最重要的刷习题在这里']);

// ── 学段归一 ────────────────────────────────────────
function normStage(top) {
  if (top.startsWith('小学')) return '小学';
  if (top.startsWith('初中')) return '初中';
  if (top.startsWith('高中')) return '高中';
  if (top.startsWith('大学')) return '大学';
  return null;
}

// ── 年份推断（1–12 学段，13=大学）─────────────────────
function parseYear(stage, seg, filename) {
  const s = ((seg || '') + ' ' + filename).toLowerCase();
  const cn = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  for (let i = 0; i < 6; i++) if (s.includes(cn[i] + '年级') || s.includes(cn[i] + '年') || s.includes('年级' + cn[i])) return i + 1;
  for (let i = 6; i < 9; i++) if (s.includes(cn[i] + '年级') || s.includes(cn[i] + '年')) return i + 1;
  if (stage === '大学') return 13;
  if (stage === '高中' || s.includes('高中') || s.includes('普通高中')) {
    let base = 10;
    if (s.includes('选择性必修')) base = 11;
    else if (s.includes('选修')) base = 12;
    let idx = 0;
    if (s.includes('第一册') || s.includes('上册')) idx = 0;
    else if (s.includes('第二册') || s.includes('中册')) idx = 1;
    else if (s.includes('第三册') || s.includes('下册')) idx = 2;
    else if (s.includes('第四册')) idx = 3;
    return Math.min(12.9, base + idx * 0.3);
  }
  if (stage === '小学') return 3.5;
  if (stage === '初中') return 8;
  return 11;
}

// ── 解析树 → 真实教科书（学科 / 学段 / 年级 / 路径）──
const textbooksRaw = []; // {subject, stage, year, gradeDir, name, path, publisher}
let wholeCount = 0, splitCount = 0;
const pubSet = new Set();
for (const e of tree) {
  if (e.type !== 'blob') continue;
  const parts = e.path.split('/');
  const top = parts[0];
  if (SKIP_TOP.has(top) || top === 'README.md') continue;
  const st = normStage(top);
  if (!st) continue;
  if (parts.length < 3) continue;
  const subject = parts[1];
  const edition = parts[2];
  const filename = parts[parts.length - 1];
  if (!/\.pdf$/i.test(filename)) continue;
  if (/\.\d+$/.test(filename.replace(/\.pdf$/i, ''))) { splitCount++; continue; }
  wholeCount++;
  const gradeDir = parts.length >= 4 ? parts[parts.length - 2] : null;
  const baseName = filename.replace(/\.pdf$/i, '');
  const year = parseYear(st, gradeDir, filename);
  const publisher = edition.split(/[-（(]/)[0].trim();
  pubSet.add(publisher);
  textbooksRaw.push({ subject, stage: st, year, gradeDir, name: baseName, path: e.path, publisher, filename });
}

// ── 学科配色（来自本体）──────────────────────────────
function colorOf(subject) {
  if (KNOWLEDGE[subject]) return KNOWLEDGE[subject].color;
  if (PLACEHOLDER[subject]) return PLACEHOLDER[subject].color;
  let h = 0; for (let i = 0; i < subject.length; i++) h = (h * 31 + subject.charCodeAt(i)) % 360;
  return `hsl(${h} 75% 64%)`;
}
const SUBJECT_COLORS = {};
for (const s of [...Object.keys(KNOWLEDGE), ...Object.keys(PLACEHOLDER)]) SUBJECT_COLORS[s] = colorOf(s);

// ── 构建节点 / 边 ───────────────────────────────────
const nodes = [];
const links = [];
const idOf = new Map();
function addNode(n) { n.i = nodes.length; idOf.set(n.id, n.i); nodes.push(n); return n; }

// 学科节点（精修内环 + 占位外环，锚点后续定位）
const subjectNodes = {};
const CORE_SET = new Set(CORE);
for (const subject of [...Object.keys(KNOWLEDGE), ...Object.keys(PLACEHOLDER)]) {
  const node = addNode({
    id: `subj|${subject}`, type: 'subject', name: subject, subject,
    color: SUBJECT_COLORS[subject], core: CORE_SET.has(subject),
    deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, kpCount: 0, clusterCount: 0, textbookCount: 0,
    gradeMin: 99, gradeMax: 0, year: null
  });
  subjectNodes[subject] = node;
}

// 领域簇 + 知识点
const clusterNodes = [];
const kpNodes = [];
const kpById = new Map();
for (const subject of Object.keys(KNOWLEDGE)) addSubjectClusters(subject, KNOWLEDGE[subject]);
for (const subject of Object.keys(PLACEHOLDER)) addSubjectClusters(subject, PLACEHOLDER[subject]);

function addSubjectClusters(subject, data) {
  const subjNode = subjectNodes[subject];
  for (const cl of data.clusters) {
    const clNode = addNode({
      id: `clu|${subject}|${cl.name}`, type: 'cluster', name: cl.name, subject,
      color: SUBJECT_COLORS[subject], deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, kpCount: cl.points.length,
      year: null
    });
    clusterNodes.push(clNode);
    subjNode.clusterCount++;
    links.push({ s: subjNode.i, t: clNode.i, kind: 'hier' });
    subjNode.deg++; clNode.deg++;
    for (const pt of cl.points) {
      const kp = addNode({
        id: `kp|${pt.id}`, type: 'kp', name: pt.name, subject,
        color: SUBJECT_COLORS[subject], grade: pt.grade, pre: pt.pre || [],
        deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbookCount: 0, year: pt.grade
      });
      kpNodes.push(kp); kpById.set(pt.id, kp);
      links.push({ s: clNode.i, t: kp.i, kind: 'hier' });
      clNode.deg++; kp.deg++; subjNode.kpCount++;
      if (pt.grade < subjNode.gradeMin) subjNode.gradeMin = pt.grade;
      if (pt.grade > subjNode.gradeMax) subjNode.gradeMax = pt.grade;
    }
  }
}

// 前置依赖边（pre：从先修知识点指向本知识点）
let preCount = 0, preMissing = 0;
for (const kp of kpNodes) {
  for (const preId of kp.pre) {
    const preKp = kpById.get(preId);
    if (!preKp) { preMissing++; continue; }
    links.push({ s: preKp.i, t: kp.i, kind: 'pre' });
    preKp.deg++; kp.deg++; preCount++;
  }
}

// ── 暗资源层：真实教科书就近挂到 kp ───────────────────
// 每个学科下，按年级聚合 kp，教科书就近匹配（|grade-year|<=3）到 kp，否则挂到学科
const kpBySubject = {};
for (const kp of kpNodes) (kpBySubject[kp.subject] = kpBySubject[kp.subject] || []).push(kp);

const textbookNodes = [];
let attachedToKp = 0, attachedToSubj = 0;
for (const tb of textbooksRaw) {
  const subjNode = subjectNodes[tb.subject];
  if (!subjNode) continue; // 本体未覆盖的学科不纳入
  const cand = kpBySubject[tb.subject] || [];
  let best = null, bestD = 99;
  for (const kp of cand) { const d = Math.abs(kp.grade - tb.year); if (d < bestD) { bestD = d; best = kp; } }
  const parent = (best && bestD <= 3) ? best : subjNode;
  const tbNode = addNode({
    id: `book|${tb.path}`, type: 'textbook', name: tb.name, subject: tb.subject,
    color: SUBJECT_COLORS[tb.subject], grade: Math.round(tb.year), year: tb.year,
    gradeLabel: tb.gradeDir && !/^mergePDFs/.test(tb.gradeDir) ? tb.gradeDir : null,
    stage: tb.stage, path: tb.path, publisher: tb.publisher, filename: tb.filename,
    parent: parent.i, deg: 1, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbookCount: 0, layer: 'resource'
  });
  textbookNodes.push(tbNode);
  links.push({ s: parent.i, t: tbNode.i, kind: 'resource' });
  parent.textbookCount++; subjNode.textbookCount++;
  if (parent.type === 'kp') attachedToKp++; else attachedToSubj++;
}

// ── 学科锚点（精修内环 / 占位外环）────────────────────
const coreSubs = [...Object.keys(KNOWLEDGE)];
const placeSubs = [...Object.keys(PLACEHOLDER)];
const R_INNER = 1500, R_OUTER = 2850;
function placeRing(list, radius) {
  list.forEach((subject, k) => {
    const a = (k / list.length) * Math.PI * 2 - Math.PI / 2;
    subjectNodes[subject].ax = Math.cos(a) * radius;
    subjectNodes[subject].ay = Math.sin(a) * radius;
  });
}
placeRing(coreSubs, R_INNER);
placeRing(placeSubs, R_OUTER);
for (const s of Object.keys(subjectNodes)) { const n = subjectNodes[s]; if (n.ax === undefined) { n.ax = 0; n.ay = 0; } }

// 初始化：领域簇绕学科成环；知识点绕领域簇成环
function ringInit(list, cx, cy, radius) {
  list.forEach((n, k) => {
    const a = (k / Math.max(1, list.length)) * Math.PI * 2;
    n.x = cx + Math.cos(a) * radius + (Math.random() - 0.5) * 120;
    n.y = cy + Math.sin(a) * radius + (Math.random() - 0.5) * 120;
  });
}
for (const subject of Object.keys(subjectNodes)) {
  const sub = subjectNodes[subject];
  const cls = clusterNodes.filter(c => c.subject === subject);
  ringInit(cls, sub.ax, sub.ay, Math.max(360, Math.min(720, 90 * Math.sqrt(cls.length))));
}
// 知识点所属簇：从层级边反推
const kpCluster = new Map();
for (const l of links) if (l.kind === 'hier' && nodes[l.t].type === 'kp') kpCluster.set(l.t, l.s);
for (const cl of clusterNodes) {
  const kps = kpNodes.filter(k => kpCluster.get(k.i) === cl.i);
  ringInit(kps, cl.x, cl.y, Math.max(120, Math.min(360, 36 * Math.sqrt(kps.length))));
}

// ── 骨架力导向（学科钉死 + 簇/知识点 FR + 前置弹簧 + 网格加速）──
const skeleton = nodes.filter(n => n.type !== 'textbook');
const K = 90, k2 = K * K, ITER = 360, cutoff = 900 * 900;
const cell = 950;
function buildGrid(list) {
  const g = new Map();
  for (const n of list) {
    const cx = Math.floor(n.x / cell), cy = Math.floor(n.y / cell);
    const key = cx + ',' + cy;
    if (!g.has(key)) g.set(key, []);
    g.get(key).push(n);
  }
  return g;
}
for (let it = 0; it < ITER; it++) {
  const grid = buildGrid(skeleton);
  for (const n of skeleton) { n.vx = 0; n.vy = 0; }
  // 网格加速斥力（学科除外——它们钉死为锚）
  for (const n of skeleton) {
    if (n.type === 'subject') continue;
    const cx = Math.floor(n.x / cell), cy = Math.floor(n.y / cell);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const bucket = grid.get(gx + ',' + gy); if (!bucket) continue;
      for (const m of bucket) {
        if (m === n || m.i <= n.i || m.type === 'subject') continue;
        let dx = n.x - m.x, dy = n.y - m.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1e-3) { d2 = 1e-3; dx = Math.random() - 0.5; dy = Math.random() - 0.5; }
        if (d2 > cutoff) continue;
        const d = Math.sqrt(d2);
        const f = k2 / d;
        const fx = dx / d * f, fy = dy / d * f;
        n.vx += fx; n.vy += fy; m.vx -= fx; m.vy -= fy;
      }
    }
  }
  // 弹簧
  for (const l of links) {
    if (l.kind === 'resource') continue;
    const a = nodes[l.s], b = nodes[l.t];
    if (a.type === 'textbook' || b.type === 'textbook') continue;
    let L0, ks;
    if (l.kind === 'pre') { L0 = 250; ks = 0.045; }
    else if (a.type === 'subject' || b.type === 'subject') { L0 = 560; ks = 0.03; }
    else { L0 = 175; ks = 0.055; }
    let dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
    const f = (d - L0) * ks;
    const fx = dx / d * f, fy = dy / d * f;
    a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
  }
  // 知识点向簇、簇向学科的轻度吸引
  for (const cl of clusterNodes) {
    const sub = subjectNodes[cl.subject];
    cl.vx += (sub.ax - cl.x) * 0.03; cl.vy += (sub.ay - cl.y) * 0.03;
  }
  for (const kp of kpNodes) {
    const cl = nodes[kpCluster.get(kp.i)];
    if (cl) { kp.vx += (cl.x - kp.x) * 0.035; kp.vy += (cl.y - kp.y) * 0.035; }
  }
  // 中心弱重力
  for (const n of skeleton) { if (n.type === 'subject') continue; n.vx += -n.x * 0.0005; n.vy += -n.y * 0.0005; }
  const temp = K * Math.pow(1 - it / ITER, 1.4);
  for (const n of skeleton) {
    if (n.type === 'subject') { n.x = n.ax; n.y = n.ay; continue; }
    const d = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
    if (d > 1e-9) { const mv = Math.min(d, temp); n.x += n.vx / d * mv; n.y += n.vy / d * mv; }
  }
}

// ── 教科书星系：向日葵螺旋聚簇于父节点（隐藏资源层）──
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
let galN = 0, galSum = 0, overlapWarn = 0;
const parentGroups = {};
for (const tb of textbookNodes) (parentGroups[tb.parent] = parentGroups[tb.parent] || []).push(tb);
for (const parentI in parentGroups) {
  const myBooks = parentGroups[parentI];
  const par = nodes[parentI];
  const n = myBooks.length;
  if (!n) continue;
  const spread = 60 + 14 * Math.sqrt(n);
  myBooks.forEach((b, k) => {
    const r = spread * Math.sqrt((k + 0.5) / n);
    const a = k * GOLDEN;
    b.x = par.x + Math.cos(a) * r;
    b.y = par.y + Math.sin(a) * r;
  });
  for (let it = 0; it < 50; it++) {
    for (const b of myBooks) { b.vx = 0; b.vy = 0; }
    for (let i = 0; i < n; i++) {
      const a = myBooks[i];
      a.vx += (par.x - a.x) * 0.02; a.vy += (par.y - a.y) * 0.02;
      for (let j = i + 1; j < n; j++) {
        const b = myBooks[j];
        let dx = a.x - b.x, dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1e-3) { d2 = 1e-3; dx = Math.random() - 0.5; dy = Math.random() - 0.5; }
        const d = Math.sqrt(d2);
        if (d < 11) { const f = (11 - d) * 0.6; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; }
      }
    }
    for (const b of myBooks) { b.x += Math.max(-3, Math.min(3, b.vx)); b.y += Math.max(-3, Math.min(3, b.vy)); }
  }
  let dsum = 0; for (const b of myBooks) dsum += Math.hypot(b.x - par.x, b.y - par.y);
  galSum += dsum / n; galN++;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const d = Math.hypot(myBooks[i].x - myBooks[j].x, myBooks[i].y - myBooks[j].y);
    if (d < 6) overlapWarn++;
  }
}

// ── 半径 ─────────────────────────────────────────────
for (const n of nodes) {
  if (n.type === 'subject') n.r = n.core ? 24 : 16;
  else if (n.type === 'cluster') n.r = 11 + Math.min(9, Math.sqrt(n.kpCount || 1) * 1.6);
  else if (n.type === 'kp') n.r = 6.2;
  else n.r = 2.3; // textbook（资源层）
}

// ── 教科书链接（GitHub 仓库视图，由 path 派生）────────
// 仅保留 path，url 在 app.js 端派生，减小体积

// ── 边界 ────────────────────────────────────────────
let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
for (const n of nodes) { if (n.x < minX) minX = n.x; if (n.x > maxX) maxX = n.x; if (n.y < minY) minY = n.y; if (n.y > maxY) maxY = n.y; }

// ── 热力矩阵：学科 × 年级(1..13) 知识点计数 ──────────
const heatSubjects = [...Object.keys(KNOWLEDGE), ...Object.keys(PLACEHOLDER)].map(name => {
  const grades = new Array(13).fill(0);
  for (const kp of kpBySubject[name] || []) { const g = Math.max(1, Math.min(13, Math.round(kp.grade))); grades[g - 1]++; }
  return { name, color: SUBJECT_COLORS[name], core: CORE_SET.has(name), grades, total: grades.reduce((a, b) => a + b, 0) };
});

// ── 学科统计 ────────────────────────────────────────
const subjectsList = [...Object.keys(KNOWLEDGE), ...Object.keys(PLACEHOLDER)].map(name => {
  const n = subjectNodes[name];
  return { name, color: SUBJECT_COLORS[name], core: CORE_SET.has(name), kp: n.kpCount, clusters: n.clusterCount, textbooks: n.textbookCount, gradeMin: n.gradeMin === 99 ? null : n.gradeMin, gradeMax: n.gradeMax || null };
});

const byType = { subject: 0, cluster: 0, kp: 0, textbook: 0 };
for (const n of nodes) byType[n.type]++;

const meta = {
  title: '十二年知识长卷 · 中国知识点图谱',
  generated: new Date().toISOString(),
  source: 'TapXWorld/ChinaTextbook + 自构知识点本体',
  sourceUrl: 'https://github.com/TapXWorld/ChinaTextbook',
  stats: {
    subjects: subjectsList.length,
    coreSubjects: CORE.length,
    clusters: clusterNodes.length,
    knowledgePoints: kpNodes.length,
    prerequisites: preCount,
    textbooks: textbookNodes.length,
    publishers: pubSet.size,
    nodes: nodes.length,
    links: links.length,
    attachedToKp, attachedToSubj, preMissing
  },
  subjects: subjectsList
};

const graphOut = {
  generated: meta.generated,
  title: meta.title,
  bounds: { minX, minY, maxX, maxY },
  typeLabels: { subject: '学科', cluster: '领域簇', kp: '知识点', textbook: '教科书' },
  subjectColors: SUBJECT_COLORS,
  coreSubjects: CORE,
  nodeCount: nodes.length,
  linkCount: links.length,
  byType,
  heat: { subjects: heatSubjects, grades: 13 },
  subjects: subjectsList,
  nodes: nodes.map(n => ({
    i: n.i, id: n.id, type: n.type, name: n.name, subject: n.subject || null,
    color: n.color, grade: n.grade ?? null, year: n.year ?? null,
    gradeLabel: n.gradeLabel || null, stage: n.stage || null,
    pre: n.type === 'kp' ? n.pre : undefined,
    parent: n.parent ?? null, layer: n.layer || null,
    publisher: n.publisher || null, path: n.path || null, filename: n.filename || null,
    core: !!n.core, kpCount: n.kpCount || 0, clusterCount: n.clusterCount || 0,
    textbookCount: n.textbookCount || 0, deg: n.deg, r: n.r,
    x: Math.round(n.x * 100) / 100, y: Math.round(n.y * 100) / 100
  })),
  links: links.map(l => ({ s: l.s, t: l.t, kind: l.kind }))
};

fs.writeFileSync(path.join(OUT, 'graph.json'), JSON.stringify(graphOut));
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));

console.error('✓ nodes :', nodes.length, byType);
console.error('✓ links :', links.length, '(hier', links.filter(l => l.kind === 'hier').length, 'pre', preCount, 'resource', links.filter(l => l.kind === 'resource').length, ')');
console.error('✓ kp    :', kpNodes.length, ' clusters:', clusterNodes.length, ' subjects:', subjectsList.length);
console.error('✓ textbooks:', textbookNodes.length, '(→kp', attachedToKp, '→subj', attachedToSubj, 'publishers', pubSet.size, ')');
console.error('✓ preMissing:', preMissing, ' bounds', minX.toFixed(0), minY.toFixed(0), maxX.toFixed(0), maxY.toFixed(0));
console.error('✓ 星系平均半径', (galSum / galN).toFixed(1), ' 教科书过近(<6px)对数', overlapWarn);
console.error('✓ graph.json + meta.json written to', OUT);
