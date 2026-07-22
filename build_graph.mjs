// build_graph.mjs — 烘焙「中国K12孩子所学的一切 · China K12 Knowledge Taxonomy」交互数据
// 数据主干：tokenmap.com.cn/knowledge 真实知识点组织（10 学科 / 6657 知识点 / 9297 依赖）
//   subject(学科) ──> cluster(年级册次·单元/章节) ──> kp(知识点, 带年级 1–12, pre=先修依赖)
// 暗资源层：TapXWorld/ChinaTextbook 真实教科书（按 学科+年级 就近挂到 kp，默认隐藏）
// 边：subject→cluster / cluster→kp（层级硬边）· kp→kp（先修依赖, kind=pre）· kp─kp（关联, kind=rel）· kp→textbook（资源暗边）
// 布局：学科锚点(全部精修内环) + 领域簇绕学科成环 + 知识点力导向(含前置弹簧) + 教科书向日葵螺旋聚簇(隐藏)

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const TM_PATH = path.join(ROOT, '_raw', 'tokenmap-data.json');
const SRC = path.join(ROOT, '_raw', 'ct_tree.json');
const OUT = path.join(ROOT, 'site', 'data');
fs.mkdirSync(OUT, { recursive: true });

const TM = JSON.parse(fs.readFileSync(TM_PATH, 'utf8'));
const tree = JSON.parse(fs.readFileSync(SRC, 'utf8')).tree;

// ── tokenmap 学科（10，全部精修）─────────────────────
const TM_SUBJECTS = [
  { code: 'chi', name: '语文', color: '#EC4899' },
  { code: 'math', name: '数学', color: '#3B82F6' },
  { code: 'eng', name: '英语', color: '#F59E0B' },
  { code: 'sci', name: '科学', color: '#84CC16' },
  { code: 'phy', name: '物理', color: '#22D3EE' },
  { code: 'chem', name: '化学', color: '#10B981' },
  { code: 'bio', name: '生物', color: '#14B8A6' },
  { code: 'pol', name: '政治', color: '#A855F7' },
  { code: 'his', name: '历史', color: '#F97316' },
  { code: 'geo', name: '地理', color: '#06B6D4' },
];
const CODE_TO_NAME = {}; const NAME_TO_CODE = {}; const COLOR = {};
for (const s of TM_SUBJECTS) { CODE_TO_NAME[s.code] = s.name; NAME_TO_CODE[s.name] = s.code; COLOR[s.name] = s.color; }
const CORE_SET = new Set(TM_SUBJECTS.map(s => s.name));

// ── 年级推断（volume 字符串 → 1–12；13=大学）──────────
function gradeFromVolume(vol) {
  const cn = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
  const m = vol.match(/([一二三四五六七八九])年级/);
  if (m) return cn[m[1]];
  if (/九年级/.test(vol)) return 9;
  if (/必修/.test(vol)) {
    const num = vol.match(/必修\s*(\d)/);
    if (num) return Math.min(12, 9 + (+num[1]));      // 必修1=10 … 必修4=12
    if (/第一册|上册/.test(vol)) return 10;
    if (/第二册|中册/.test(vol)) return 11;
    if (/第三册|下册/.test(vol)) return 12;
    if (/第四册/.test(vol)) return 12;
    return 10;
  }
  if (/选择性必修/.test(vol)) {
    const num = vol.match(/选择性必修\s*(\d)/);
    if (num) return Math.min(12, 10 + (+num[1]));    // 选必1=11 … 选必4=12
    if (/上册|中册/.test(vol)) return 11;
    if (/下册/.test(vol)) return 12;
    return 11;
  }
  return 7;
}

// ── 解析树 → 真实教科书（学科 / 学段 / 年级 / 路径）──
const SKIP_TOP = new Set(['.cache', '学数学最重要的刷习题在这里']);
function normStage(top) {
  if (top.startsWith('小学')) return '小学';
  if (top.startsWith('初中')) return '初中';
  if (top.startsWith('高中')) return '高中';
  if (top.startsWith('大学')) return '大学';
  return null;
}
function parseYear(stage, seg, filename) {
  const s = ((seg || '') + ' ' + filename).toLowerCase();
  const cn = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  for (let i = 0; i < 6; i++) if (s.includes(cn[i] + '年级')) return i + 1;
  for (let i = 6; i < 9; i++) if (s.includes(cn[i] + '年级')) return i + 1;
  if (stage === '大学') return 13;
  if (stage === '高中' || s.includes('高中')) {
    let base = 10;
    if (s.includes('选择性必修')) base = 11; else if (s.includes('选修')) base = 12;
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
const textbooksRaw = [];
let wholeCount = 0;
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
  if (/\.\d+$/.test(filename.replace(/\.pdf$/i, ''))) continue;
  wholeCount++;
  const gradeDir = parts.length >= 4 ? parts[parts.length - 2] : null;
  const baseName = filename.replace(/\.pdf$/i, '');
  const year = parseYear(st, gradeDir, filename);
  const publisher = edition.split(/[-（(]/)[0].trim();
  pubSet.add(publisher);
  textbooksRaw.push({ subject, stage: st, year, gradeDir, name: baseName, path: e.path, publisher, filename });
}

// 教科书学科 → tokenmap 学科（正交学科如音乐/美术/体育 等不纳入暗资源层）
const BOOK_TO_TM = {
  '语文': '语文', '数学': '数学', '英语': '英语', '物理': '物理', '化学': '化学',
  '生物学': '生物', '历史': '历史', '地理': '地理', '道德与法治': '政治', '思想政治': '政治',
  '地理图册': '地理', '语文·书法练习指导': '语文', '高等数学': '数学', '人文地理': '地理', '科学': '科学'
};

// ── 构建节点 / 边 ───────────────────────────────────
const nodes = [];
const links = [];
const idOf = new Map();
function addNode(n) { n.i = nodes.length; idOf.set(n.id, n.i); nodes.push(n); return n; }

// 学科节点（全部精修内环，锚点后续定位）
const subjectNodes = {};
for (const s of TM_SUBJECTS) {
  subjectNodes[s.name] = addNode({
    id: `subj|${s.name}`, type: 'subject', name: s.name, subject: s.name,
    color: s.color, core: true,
    deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, kpCount: 0, clusterCount: 0, textbookCount: 0,
    gradeMin: 99, gradeMax: 0, year: null
  });
}

// 领域簇 + 知识点（从 tokenmap 真实数据）
const clusterNodes = [];
const kpNodes = [];
const clusterMap = new Map();
const idxMap = [];           // tokenmap 节点数组下标 → 本图 kp 节点下标
for (let ti = 0; ti < TM.nodes.length; ti++) {
  const t = TM.nodes[ti];
  const id = t[0], name = t[1], subjIdx = t[2], volume = t[6], unit = t[7], desc = t[8], standard = t[9];
  const code = TM.subjects[subjIdx].code;
  const subjName = CODE_TO_NAME[code];
  const grade = gradeFromVolume(volume);
  const ckey = code + '||' + volume + '||' + unit;
  let cl = clusterMap.get(ckey);
  if (!cl) {
    cl = addNode({
      id: `clu|${ckey}`, type: 'cluster', name: unit, subject: subjName, volume,
      color: COLOR[subjName], deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, kpCount: 0, year: null
    });
    clusterMap.set(ckey, cl); clusterNodes.push(cl);
    subjectNodes[subjName].clusterCount++;
    links.push({ s: subjectNodes[subjName].i, t: cl.i, kind: 'hier' });
    subjectNodes[subjName].deg++; cl.deg++;
  }
  const kp = addNode({
    id: `kp|${id}`, type: 'kp', name, subject: subjName,
    color: COLOR[subjName], grade, pre: [], desc, standard,
    deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbookCount: 0, year: grade
  });
  kpNodes.push(kp); idxMap[ti] = kp.i;
  links.push({ s: cl.i, t: kp.i, kind: 'hier' });
  cl.deg++; kp.deg++; cl.kpCount++;
  const sn = subjectNodes[subjName];
  sn.kpCount++;
  if (grade < sn.gradeMin) sn.gradeMin = grade;
  if (grade > sn.gradeMax) sn.gradeMax = grade;
}

// 依赖边：type 1 = 先修依赖（src=后学/dependent，tgt=先学/prereq）→ 发射 pre 边 prereq→dependent
//        type 0 = 关联（related）→ 发射 rel 边
let preCount = 0, relCount = 0, preMissing = 0;
for (const e of TM.edges) {
  const sIdx = e[0], tIdx = e[1], type = e[2];
  const si = idxMap[sIdx], ti = idxMap[tIdx];
  if (si == null || ti == null) { preMissing++; continue; }
  if (type === 1) {
    links.push({ s: ti, t: si, kind: 'pre' });   // prereq(ti) → dependent(si)
    nodes[ti].deg++; nodes[si].deg++; preCount++;
    nodes[si].pre.push(TM.nodes[tIdx][0]);        // 记录先修原始 id
  } else {
    links.push({ s: si, t: ti, kind: 'rel' });
    nodes[si].deg++; nodes[ti].deg++; relCount++;
  }
}

// ── 暗资源层：真实教科书就近挂到 kp ───────────────────
const kpBySubject = {};
for (const kp of kpNodes) (kpBySubject[kp.subject] = kpBySubject[kp.subject] || []).push(kp);

const textbookNodes = [];
let attachedToKp = 0, attachedToSubj = 0, droppedBooks = 0;
for (const tb of textbooksRaw) {
  const tmSubj = BOOK_TO_TM[tb.subject];
  if (!tmSubj || !subjectNodes[tmSubj]) { droppedBooks++; continue; } // 正交学科不纳入
  const subjNode = subjectNodes[tmSubj];
  const cand = kpBySubject[tmSubj] || [];
  let best = null, bestD = 99;
  for (const kp of cand) { const d = Math.abs(kp.grade - tb.year); if (d < bestD) { bestD = d; best = kp; } }
  const parent = (best && bestD <= 3) ? best : subjNode;
  const tbNode = addNode({
    id: `book|${tb.path}`, type: 'textbook', name: tb.name, subject: tmSubj,
    color: COLOR[tmSubj], grade: Math.round(tb.year), year: tb.year,
    gradeLabel: tb.gradeDir && !/^mergePDFs/.test(tb.gradeDir) ? tb.gradeDir : null,
    stage: tb.stage, path: tb.path, publisher: tb.publisher, filename: tb.filename,
    parent: parent.i, deg: 1, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbookCount: 0, layer: 'resource'
  });
  textbookNodes.push(tbNode);
  links.push({ s: parent.i, t: tbNode.i, kind: 'resource' });
  parent.textbookCount++; subjNode.textbookCount++;
  if (parent.type === 'kp') attachedToKp++; else attachedToSubj++;
}

// ── 学科锚点（全部精修，内环）────────────────────────
const R_INNER = 1700;
function placeRing(list, radius) {
  list.forEach((subject, k) => {
    const a = (k / list.length) * Math.PI * 2 - Math.PI / 2;
    subjectNodes[subject].ax = Math.cos(a) * radius;
    subjectNodes[subject].ay = Math.sin(a) * radius;
  });
}
placeRing(TM_SUBJECTS.map(s => s.name), R_INNER);
for (const s of Object.keys(subjectNodes)) { const n = subjectNodes[s]; if (n.ax === undefined) { n.ax = 0; n.ay = 0; } }

// 初始化：领域簇绕学科成环；知识点绕领域簇成环
function ringInit(list, cx, cy, radius) {
  list.forEach((n, k) => {
    const a = (k / Math.max(1, list.length)) * Math.PI * 2;
    n.x = cx + Math.cos(a) * radius + (Math.random() - 0.5) * 140;
    n.y = cy + Math.sin(a) * radius + (Math.random() - 0.5) * 140;
  });
}
for (const subject of Object.keys(subjectNodes)) {
  const sub = subjectNodes[subject];
  const cls = clusterNodes.filter(c => c.subject === subject);
  ringInit(cls, sub.ax, sub.ay, Math.max(420, Math.min(900, 95 * Math.sqrt(cls.length))));
}
const kpCluster = new Map();
for (const l of links) if (l.kind === 'hier' && nodes[l.t].type === 'kp') kpCluster.set(l.t, l.s);
for (const cl of clusterNodes) {
  const kps = kpNodes.filter(k => kpCluster.get(k.i) === cl.i);
  ringInit(kps, cl.x, cl.y, Math.max(140, Math.min(420, 40 * Math.sqrt(kps.length))));
}

// ── 骨架力导向（学科钉死 + 簇/知识点 FR + 前置弹簧 + 网格加速）──
const skeleton = nodes.filter(n => n.type !== 'textbook');
const K = 92, k2 = K * K, ITER = 380, cutoff = 950 * 950;
const cell = 1000;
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
  for (const l of links) {
    if (l.kind === 'resource') continue;
    const a = nodes[l.s], b = nodes[l.t];
    if (a.type === 'textbook' || b.type === 'textbook') continue;
    let L0, ks;
    if (l.kind === 'pre') { L0 = 240; ks = 0.05; }
    else if (l.kind === 'rel') { L0 = 320; ks = 0.022; }
    else if (a.type === 'subject' || b.type === 'subject') { L0 = 600; ks = 0.03; }
    else { L0 = 180; ks = 0.055; }
    let dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
    const f = (d - L0) * ks;
    const fx = dx / d * f, fy = dy / d * f;
    a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
  }
  for (const cl of clusterNodes) {
    const sub = subjectNodes[cl.subject];
    cl.vx += (sub.ax - cl.x) * 0.03; cl.vy += (sub.ay - cl.y) * 0.03;
  }
  for (const kp of kpNodes) {
    const cl = nodes[kpCluster.get(kp.i)];
    if (cl) { kp.vx += (cl.x - kp.x) * 0.035; kp.vy += (cl.y - kp.y) * 0.035; }
  }
  for (const n of skeleton) { if (n.type === 'subject') continue; n.vx += -n.x * 0.0004; n.vy += -n.y * 0.0004; }
  const temp = K * Math.pow(1 - it / ITER, 1.4);
  for (const n of skeleton) {
    if (n.type === 'subject') { n.x = n.ax; n.y = n.ay; continue; }
    const d = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
    if (d > 1e-9) { const mv = Math.min(d, temp); n.x += n.vx / d * mv; n.y += n.vy / d * mv; }
  }
}

// ── 教科书星系：向日葵螺旋聚簇于父节点（隐藏资源层）──
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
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
}

// ── 半径 ─────────────────────────────────────────────
for (const n of nodes) {
  if (n.type === 'subject') n.r = 26;
  else if (n.type === 'cluster') n.r = 10 + Math.min(10, Math.sqrt(n.kpCount || 1) * 1.6);
  else if (n.type === 'kp') n.r = 5.6;
  else n.r = 2.3; // textbook（资源层）
}

// ── 边界 ────────────────────────────────────────────
let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
for (const n of nodes) { if (n.x < minX) minX = n.x; if (n.x > maxX) maxX = n.x; if (n.y < minY) minY = n.y; if (n.y > maxY) maxY = n.y; }

// ── 热力矩阵：学科 × 年级(1..13) 知识点计数 ──────────
const heatSubjects = TM_SUBJECTS.map(s => {
  const name = s.name;
  const grades = new Array(13).fill(0);
  for (const kp of kpBySubject[name] || []) { const g = Math.max(1, Math.min(13, Math.round(kp.grade))); grades[g - 1]++; }
  return { name, color: COLOR[name], core: true, grades, total: grades.reduce((a, b) => a + b, 0) };
});

// ── 学科统计 ────────────────────────────────────────
const subjectsList = TM_SUBJECTS.map(s => {
  const n = subjectNodes[s.name];
  return { name: s.name, color: COLOR[s.name], core: true, kp: n.kpCount, clusters: n.clusterCount, textbooks: n.textbookCount, gradeMin: n.gradeMin === 99 ? null : n.gradeMin, gradeMax: n.gradeMax || null };
});

const byType = { subject: 0, cluster: 0, kp: 0, textbook: 0 };
for (const n of nodes) byType[n.type]++;

const meta = {
  title: '中国K12孩子所学的一切 · China K12 Knowledge Taxonomy',
  generated: new Date().toISOString(),
  source: 'tokenmap.com.cn/knowledge + TapXWorld/ChinaTextbook',
  sourceUrl: 'https://tokenmap.com.cn/knowledge/',
  stats: {
    subjects: subjectsList.length,
    coreSubjects: TM_SUBJECTS.length,
    clusters: clusterNodes.length,
    knowledgePoints: kpNodes.length,
    prerequisites: preCount,
    related: relCount,
    textbooks: textbookNodes.length,
    droppedTextbooks: droppedBooks,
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
  subjectColors: COLOR,
  coreSubjects: TM_SUBJECTS.map(s => s.name),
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
    volume: n.volume || null, desc: n.desc || null, standard: n.standard || null,
    core: !!n.core, kpCount: n.kpCount || 0, clusterCount: n.clusterCount || 0,
    textbookCount: n.textbookCount || 0, deg: n.deg, r: n.r,
    x: Math.round(n.x * 100) / 100, y: Math.round(n.y * 100) / 100
  })),
  links: links.map(l => ({ s: l.s, t: l.t, kind: l.kind }))
};

fs.writeFileSync(path.join(OUT, 'graph.json'), JSON.stringify(graphOut));
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));

console.error('✓ nodes :', nodes.length, byType);
console.error('✓ links :', links.length, '(hier', links.filter(l => l.kind === 'hier').length, 'pre', preCount, 'rel', relCount, 'resource', links.filter(l => l.kind === 'resource').length, ')');
console.error('✓ kp    :', kpNodes.length, ' clusters:', clusterNodes.length, ' subjects:', subjectsList.length);
console.error('✓ textbooks:', textbookNodes.length, '(→kp', attachedToKp, '→subj', attachedToSubj, 'dropped', droppedBooks, 'publishers', pubSet.size, ')');
console.error('✓ preMissing:', preMissing, ' bounds', minX.toFixed(0), minY.toFixed(0), maxX.toFixed(0), maxY.toFixed(0));
console.error('✓ graph.json + meta.json written to', OUT);
