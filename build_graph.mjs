// build_graph.mjs — 烘焙「十二年知识长卷 · 中国教材知识图谱」交互数据
// 数据源：TapXWorld/ChinaTextbook 仓库目录树（_raw/ct_tree.json）
// 产出：site/data/{graph.json, meta.json}
//
// 节点层级（4 级）：
//   stage(学段) ──> subject(学科·按学段) ──> edition(版本) ──> textbook(教科书 PDF)
// 边：stage→subject / subject→edition / edition→textbook（硬边）
// 跨学段桥：同名学科在 小学/初中/高中/大学 间以金色虚线相连（渲染关系，不入依赖链）
// 布局：骨架(学段+学科+版本) 力导向烘焙 + 教科书以向日葵螺旋聚簇于版本锚点
// 时间轴：每个节点带 year(1–12, 大学=13) 用于「长卷」布局

import fs from 'fs';
import path from 'path';

const SRC = 'F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/_raw/ct_tree.json';
const OUT = 'F:/Documents/notey/002-Area/AI时代的教育/china-textbook-knowledge-map/site/data';
fs.mkdirSync(OUT, { recursive: true });

const tree = JSON.parse(fs.readFileSync(SRC, 'utf8')).tree;

// ── 跳过非课标目录 ──────────────────────────────────
const SKIP_TOP = new Set(['.cache', '学数学最重要的刷习题在这里']);

// ── 学段归一（含五•四学制合并）───────────────────────
function normStage(top) {
  if (top.startsWith('小学')) return { stage: '小学', wusi: top.includes('五•四') || top.includes('五四') };
  if (top.startsWith('初中')) return { stage: '初中', wusi: top.includes('五•四') || top.includes('五四') };
  if (top.startsWith('高中')) return { stage: '高中', wusi: top.includes('五•四') || top.includes('五四') };
  if (top.startsWith('大学')) return { stage: '大学', wusi: false };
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

// 版本 → 出版方简称（取首段）
function pubKey(edition) {
  return edition.split(/[-（(]/)[0].trim();
}

// ── 学科配色（色相=学科，明暗=层级）────────────────────
const SUBJECT_COLORS = {
  '数学': '#5B9DFF', '语文': '#F5568B', '语文·书法练习指导': '#F58BB0', '英语': '#E5484D',
  '物理': '#22D3EE', '化学': '#34D399', '生物学': '#10B981', '科学': '#A3E635',
  '历史': '#F2B33D', '地理': '#2DD4BF', '地理图册': '#5EEAD4', '人文地理': '#2DD4BF',
  '思想政治': '#C067E0', '道德与法治': '#C98BE8', '政治': '#C067E0',
  '音乐': '#8B7CF6', '美术': '#FB923C', '艺术': '#E879F9',
  '体育与健康': '#FB7185', '信息技术': '#6366F1', '通用技术': '#7C83F0',
  '日语': '#94A3B8', '俄语': '#7C8DA3',
  '概率论': '#60A5FA', '离散数学': '#818CF8', '线性代数': '#A78BFA', '高等数学': '#38BDF8'
};
function colorFor(subject) {
  if (SUBJECT_COLORS[subject]) return SUBJECT_COLORS[subject];
  // 回退：稳定 HSL
  let h = 0; for (let i = 0; i < subject.length; i++) h = (h * 31 + subject.charCodeAt(i)) % 360;
  return `hsl(${h} 75% 64%)`;
}

// ── 解析树 → 层级结构 ────────────────────────────────
const stages = {};        // stage -> {subjects:{subject -> {editions:{edition -> [textbooks]}}}}
let textbookCount = 0, splitCount = 0, wholeCount = 0;
const pubSet = new Set();

for (const e of tree) {
  if (e.type !== 'blob') continue;
  const parts = e.path.split('/');
  const top = parts[0];
  if (SKIP_TOP.has(top)) continue;
  if (top === 'README.md') continue;
  const ns = normStage(top);
  if (!ns) continue;
  if (parts.length < 4) continue; // 至少 stage/subject/edition/.../file
  const [stage, subject, edition, ...rest] = parts;
  const st = ns.stage, wusi = ns.wusi;
  const filename = rest[rest.length - 1];
  const gradeDir = rest.length >= 2 ? rest[rest.length - 2] : null;
  if (!/\.pdf$/i.test(filename)) continue;
  const isSplit = /\.\d+$/.test(filename.replace(/\.pdf$/i, ''));
  if (isSplit) { splitCount++; continue; } // 分卷部分并入主文件节点（按 base 名）
  wholeCount++;
  const baseName = filename.replace(/\.pdf$/i, '');
  const year = parseYear(st, gradeDir, filename);

  if (!stages[st]) stages[st] = { wusi: wusi, subjects: {} };
  const S = stages[st].subjects;
  if (!S[subject]) S[subject] = { editions: {} };
  const E = S[subject].editions;
  if (!E[edition]) E[edition] = { textbooks: [], wusi };
  // 同名分卷合并：detect base 前缀 (e.g. "X.pdf.1" 已 skip，这里只收主名)
  const tb = {
    name: baseName,
    filename,
    path: e.path,
    gradeDir,
    year,
    size: e.size || null,
    sha: e.sha || null,
    wusi: wusi || (gradeDir && (gradeDir.includes('五•四') || gradeDir.includes('五四')))
  };
  E[edition].textbooks.push(tb);
  textbookCount++;
  pubSet.add(pubKey(edition));
}

// ── 构建节点 / 边 ─────────────────────────────────────
const nodes = [];
const links = [];
const idOf = new Map();
function addNode(n) { n.i = nodes.length; idOf.set(n.id, n.i); nodes.push(n); return n; }

const STAGE_ORDER = ['小学', '初中', '高中', '大学'];
const STAGE_COLOR = { '小学': '#7CC4FF', '初中': '#9D8BFF', '高中': '#FF9DB0', '大学': '#FFD08B' };

// 学段节点
for (const st of STAGE_ORDER) {
  if (!stages[st]) continue;
  addNode({
    id: `stage|${st}`, type: 'stage', name: st, stage: st, wusi: stages[st].wusi,
    subject: null, edition: null, color: STAGE_COLOR[st],
    deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbooks: 0, editions: 0, subjects: 0,
    year: st === '小学' ? 3.5 : st === '初中' ? 8 : st === '高中' ? 11 : 13
  });
}

// 学科节点（按学段，便于森林清晰；跨学段桥单独连）
const subjectNodesByKey = {}; // "stage|subject" -> node
for (const st of STAGE_ORDER) {
  if (!stages[st]) continue;
  for (const subject of Object.keys(stages[st].subjects)) {
    const key = `${st}|${subject}`;
    const node = addNode({
      id: `subj|${key}`, type: 'subject', name: subject, stage: st, subject,
      edition: null, color: colorFor(subject),
      deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbooks: 0, editions: 0, year: null
    });
    subjectNodesByKey[key] = node;
    links.push({ s: idOf.get(`stage|${st}`), t: node.i, strength: 'hard' });
    nodes[idOf.get(`stage|${st}`)].deg++; node.deg++;
  }
}

// 版本节点 + 教科书节点
const editionNodes = [];
for (const st of STAGE_ORDER) {
  if (!stages[st]) continue;
  for (const subject of Object.keys(stages[st].subjects)) {
    const S = stages[st].subjects[subject];
    const subjNode = subjectNodesByKey[`${st}|${subject}`];
    for (const edition of Object.keys(S.editions)) {
      const ed = S.editions[edition];
      const edNode = addNode({
        id: `edit|${st}|${subject}|${edition}`, type: 'edition', name: edition, stage: st,
        subject, edition, publisher: pubKey(edition), color: colorFor(subject),
        deg: 0, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbooks: ed.textbooks.length, year: null
      });
      editionNodes.push(edNode);
      links.push({ s: subjNode.i, t: edNode.i, strength: 'hard' });
      subjNode.deg++; edNode.deg++; subjNode.editions++;
      subjNode.textbooks += ed.textbooks.length;
      // 教科书叶子
      for (const tb of ed.textbooks) {
        const tbNode = addNode({
          id: `book|${tb.path}`, type: 'textbook', name: tb.name, stage: st, subject,
          edition, publisher: pubKey(edition), color: colorFor(subject),
          gradeDir: tb.gradeDir, year: tb.year, wusi: tb.wusi, path: tb.path,
          filename: tb.filename, size: tb.size, sha: tb.sha,
          deg: 1, x: 0, y: 0, vx: 0, vy: 0, r: 1, textbooks: 0, url: null
        });
        links.push({ s: edNode.i, t: tbNode.i, strength: 'hard' });
        edNode.deg++;
      }
    }
  }
}

// ── 跨学段桥：同名学科连成「十二年长卷」主线 ──────────
const crossMade = new Set();
let crossCount = 0;
const subjectsAll = [...new Set(Object.values(subjectNodesByKey).map(n => n.subject))];
for (const subj of subjectsAll) {
  const seq = STAGE_ORDER.map(st => subjectNodesByKey[`${st}|${subj}`]).filter(Boolean);
  for (let i = 1; i < seq.length; i++) {
    const a = seq[i - 1], b = seq[i];
    const key = a.i + '-' + b.i;
    if (crossMade.has(key)) continue; crossMade.add(key);
    links.push({ s: a.i, t: b.i, strength: 'cross', cross: true });
    crossCount++; a.deg++; b.deg++;
  }
}

// ── 骨架布局（学段+学科+版本）力导向 + 网格加速斥力 ──
const skeleton = nodes.filter(n => n.type !== 'textbook');
const R = 1500;
// 学段锚点：沿水平长卷排开（小学左 → 大学右），与「长卷」语义呼应
const stageX = { '小学': -1700, '初中': -570, '高中': 570, '大学': 1700 };
const stageAnchors = {};
STAGE_ORDER.forEach(st => { if (stages[st]) stageAnchors[st] = { x: stageX[st] || 0, y: 0 }; });

// 初始化：学科绕学段锚点成环；版本绕学科成环
function ringInit(list, cx, cy, radius, jitter = 1) {
  list.forEach((n, k) => {
    const a = (k / list.length) * Math.PI * 2;
    n.x = cx + Math.cos(a) * radius + (Math.random() - 0.5) * 200 * jitter;
    n.y = cy + Math.sin(a) * radius + (Math.random() - 0.5) * 200 * jitter;
  });
}
for (const st of STAGE_ORDER) {
  if (!stages[st]) continue;
  const subs = skeleton.filter(n => n.type === 'subject' && n.stage === st);
  ringInit(subs, stageAnchors[st].x, stageAnchors[st].y, 620);
  for (const sub of subs) {
    const eds = skeleton.filter(n => n.type === 'edition' && n.stage === st && n.subject === sub.name);
    ringInit(eds, sub.x, sub.y, Math.max(160, Math.min(520, 28 * Math.sqrt(eds.length))));
  }
}

const K = 90, k2 = K * K, ITER = 320, cutoff = 820 * 820;
const cell = 900;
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
  // 网格加速斥力
  for (const n of skeleton) {
    const cx = Math.floor(n.x / cell), cy = Math.floor(n.y / cell);
    for (let gx = cx - 1; gx <= cx + 1; gx++) for (let gy = cy - 1; gy <= cy + 1; gy++) {
      const bucket = grid.get(gx + ',' + gy); if (!bucket) continue;
      for (const m of bucket) {
        if (m === n || m.i <= n.i) continue;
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
  // 弹簧（剩余长度 Hooke，避免长边 d² 爆炸；教科书边不参与骨架求解）
  for (const l of links) {
    if (l.cross) continue;
    const a = nodes[l.s], b = nodes[l.t];
    if (a.type === 'textbook' || b.type === 'textbook') continue;
    let L0, ks;
    if (a.type === 'stage' || b.type === 'stage') { L0 = 1050; ks = 0.02; }
    else { L0 = 300; ks = 0.04; }
    let dx = b.x - a.x, dy = b.y - a.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
    const f = (d - L0) * ks;
    const fx = dx / d * f, fy = dy / d * f;
    a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
  }
  // 中心弱重力 + 学科向学段锚点的轻度吸引（稳定环面）
  for (const n of skeleton) {
    if (n.type === 'subject') {
      const an = stageAnchors[n.stage];
      n.vx += (an.x - n.x) * 0.012; n.vy += (an.y - n.y) * 0.012;
    }
    n.vx += -n.x * 0.0006; n.vy += -n.y * 0.0006;
  }
  const temp = K * Math.pow(1 - it / ITER, 1.4);
  for (const n of skeleton) {
    if (n.type === 'stage') continue; // 学段节点钉死为长卷主轴
    const d = Math.sqrt(n.vx * n.vx + n.vy * n.vy);
    if (d > 1e-9) { const mv = Math.min(d, temp); n.x += n.vx / d * mv; n.y += n.vy / d * mv; }
  }
}

// ── 教科书星系：向日葵螺旋聚簇于版本锚 + 局部松弛 ──────
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
for (const ed of editionNodes) {
  const books = skeleton.length ? [] : []; // placeholder
  const myBooks = nodes.filter(n => n.type === 'textbook' && n.edition === ed.edition && n.subject === ed.subject && n.stage === ed.stage);
  const n = myBooks.length;
  if (!n) continue;
  const spread = 70 + 12 * Math.sqrt(n);
  // 螺旋初排
  myBooks.forEach((b, k) => {
    const r = spread * Math.sqrt((k + 0.5) / n);
    const a = k * GOLDEN;
    b.x = ed.x + Math.cos(a) * r;
    b.y = ed.y + Math.sin(a) * r;
  });
  // 局部松弛（仅簇内）
  for (let it = 0; it < 60; it++) {
    for (const b of myBooks) { b.vx = 0; b.vy = 0; }
    for (let i = 0; i < n; i++) {
      const a = myBooks[i];
      // 朝向锚心
      a.vx += (ed.x - a.x) * 0.02; a.vy += (ed.y - a.y) * 0.02;
      for (let j = i + 1; j < n; j++) {
        const b = myBooks[j];
        let dx = a.x - b.x, dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1e-3) { d2 = 1e-3; dx = Math.random() - 0.5; dy = Math.random() - 0.5; }
        const d = Math.sqrt(d2);
        if (d < 12) { const f = (12 - d) * 0.6; a.vx += dx / d * f; a.vy += dy / d * f; b.vx -= dx / d * f; b.vy -= dy / d * f; }
      }
    }
    for (const b of myBooks) { b.x += Math.max(-3, Math.min(3, b.vx)); b.y += Math.max(-3, Math.min(3, b.vy)); }
  }
}

// ── 半径：层级 + 连接度 ──────────────────────────────
const maxDeg = Math.max(...nodes.map(n => n.deg));
for (const n of nodes) {
  if (n.type === 'stage') n.r = 26;
  else if (n.type === 'subject') n.r = 12 + Math.min(10, n.subjects ? 0 : Math.sqrt(n.editions) * 1.6);
  else if (n.type === 'edition') n.r = 7 + Math.min(8, Math.sqrt(n.textbooks) * 0.9);
  else n.r = 2.4; // textbook
}

// ── 教科书链接（GitHub 仓库视图 + 原始文件）────────────
for (const n of nodes) {
  if (n.type !== 'textbook') continue;
  const enc = n.path.split('/').map(encodeURIComponent).join('/');
  n.url = `https://github.com/TapXWorld/ChinaTextbook/blob/master/${enc}`;
  n.raw = `https://raw.githubusercontent.com/TapXWorld/ChinaTextbook/master/${enc}`;
  // 年级展示名
  n.gradeLabel = n.gradeDir && !/^mergePDFs/.test(n.gradeDir) ? n.gradeDir : null;
}

// ── 边界 ────────────────────────────────────────────
let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
for (const n of nodes) { if (n.x < minX) minX = n.x; if (n.x > maxX) maxX = n.x; if (n.y < minY) minY = n.y; if (n.y > maxY) maxY = n.y; }

// ── 质量诊断 ────────────────────────────────────────
let overlapWarn = 0, galSum = 0, galN = 0;
for (const ed of editionNodes) {
  const myBooks = nodes.filter(n => n.type === 'textbook' && n.edition === ed.edition && n.subject === ed.subject && n.stage === ed.stage);
  if (!myBooks.length) continue;
  let dsum = 0;
  for (const b of myBooks) { dsum += Math.hypot(b.x - ed.x, b.y - ed.y); }
  galSum += dsum / myBooks.length; galN++;
  for (let i = 0; i < myBooks.length; i++) for (let j = i + 1; j < myBooks.length; j++) {
    const d = Math.hypot(myBooks[i].x - myBooks[j].x, myBooks[i].y - myBooks[j].y);
    if (d < 6) overlapWarn++;
  }
}

// ── 学科统计（用于筛选条 + 占比）──────────────────────
const subjectStats = {};
for (const st of STAGE_ORDER) {
  if (!stages[st]) continue;
  for (const subject of Object.keys(stages[st].subjects)) {
    const key = subject;
    if (!subjectStats[key]) subjectStats[key] = { color: colorFor(subject), stages: new Set(), textbooks: 0, editions: 0 };
    subjectStats[key].stages.add(st);
    let t = 0, e = 0;
    for (const ed of Object.values(stages[st].subjects[subject].editions)) { t += ed.textbooks.length; e++; }
    subjectStats[key].textbooks += t; subjectStats[key].editions += e;
  }
}
const subjectsList = Object.keys(subjectStats).map(k => ({
  name: k, color: subjectStats[k].color,
  stages: [...subjectStats[k].stages], textbooks: subjectStats[k].textbooks, editions: subjectStats[k].editions
}));

const byType = { stage: 0, subject: 0, edition: 0, textbook: 0 };
for (const n of nodes) byType[n.type]++;

const meta = {
  title: '十二年知识长卷 · 中国教材知识图谱',
  generated: new Date().toISOString(),
  source: 'TapXWorld/ChinaTextbook',
  sourceUrl: 'https://github.com/TapXWorld/ChinaTextbook',
  stats: {
    stages: Object.keys(stages).length,
    subjects: subjectsList.length,
    editions: editionNodes.length,
    publishers: pubSet.size,
    textbooks: textbookCount,
    nodes: nodes.length,
    links: links.length,
    wholePDF: wholeCount,
    splitParts: splitCount,
    crossBridges: crossCount
  },
  subjects: subjectsList,
  stages: STAGE_ORDER.filter(s => stages[s])
};

const graphOut = {
  generated: meta.generated,
  title: meta.title,
  bounds: { minX, minY, maxX, maxY },
  stages: STAGE_ORDER.filter(s => stages[s]),
  stageColors: STAGE_COLOR,
  typeLabels: { stage: '学段', subject: '学科', edition: '版本', textbook: '教科书' },
  subjectColors: SUBJECT_COLORS,
  nodeCount: nodes.length,
  linkCount: links.length,
  maxDeg,
  byType,
  subjects: subjectsList,
  nodes: nodes.map(n => ({
    i: n.i, id: n.id, type: n.type, name: n.name, stage: n.stage, subject: n.subject || null,
    edition: n.edition || null, publisher: n.publisher || null, color: n.color,
    gradeLabel: n.gradeLabel || null, year: n.year, wusi: !!n.wusi,
    deg: n.deg, r: n.r, textbooks: n.textbooks || 0, editions: n.editions || 0,
    path: n.path || null, filename: n.filename || null, size: n.size || null,
    url: n.url || null, raw: n.raw || null,
    x: Math.round(n.x * 100) / 100, y: Math.round(n.y * 100) / 100
  })),
  links: links.map(l => ({ s: l.s, t: l.t, strength: l.strength, cross: l.cross || false }))
};

fs.writeFileSync(path.join(OUT, 'graph.json'), JSON.stringify(graphOut));
fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 2));

console.error('✓ nodes :', nodes.length, byType);
console.error('✓ links :', links.length, '(cross', crossCount + ')');
console.error('✓ textbooks:', textbookCount, ' editions:', editionNodes.length, ' publishers:', pubSet.size);
console.error('✓ bounds', minX.toFixed(0), minY.toFixed(0), maxX.toFixed(0), maxY.toFixed(0));
console.error('✓ 星系平均半径', (galSum / galN).toFixed(1), ' 教科书过近(<6px)对数', overlapWarn);
console.error('✓ graph.json + meta.json written to', OUT);
