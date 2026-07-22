<p align="center">
  <a href="README.md">🇨🇳 简体中文</a> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<h1 align="center">Everything Chinese K12 Children Learn · China K12 Knowledge Taxonomy</h1>

<p align="center">
  <em>A faithful interactive re-rendering of tokenmap.com.cn/knowledge. With the spine of "Subject → Domain Cluster → Knowledge Point → Prerequisite · Related", we weave China's primary-to-senior-high education system into a roamable, traceable, and beautiful interactive knowledge graph.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/knowledge%20points-6657-blue" />
  <img src="https://img.shields.io/badge/domain%20clusters-874-purple" />
  <img src="https://img.shields.io/badge/prerequisite%20deps-7396-green" />
  <img src="https://img.shields.io/badge/related-1901-teal" />
  <img src="https://img.shields.io/badge/subjects-10-orange" />
  <img src="https://img.shields.io/badge/textbook%20dark%20resource-1128-important" />
</p>

---

## Overview

This project is a **faithful interactive re-rendering** of [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/) (the "Twelve-Year Knowledge Scroll") — it adopts tokenmap's *real* knowledge organization (subjects, domain clusters, knowledge points, prerequisite and related dependencies) verbatim, and upgrades it from a static scroll into a roamable, traceable interactive graph; on top of that it layers the real textbooks of [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) as an expandable "dark-resource" layer.

The core questions it answers are: **What do Chinese K12 children actually learn?** and *what to learn, what to learn first, what comes next*.

- **Backbone data (authoritative)**: tokenmap's real knowledge graph (`_raw/tokenmap-data.json`, exported from the page's inline `<script id="DATA">`). It contains **10 subjects, 6657 knowledge points, and 9297 dependencies** (7396 prerequisite dependencies + 1901 related links), sliced into **874 domain clusters** by "grade-volume · unit".
- **10 subjects** (as set by tokenmap): Chinese · Math · English · Science · Physics · Chemistry · Biology · Politics · History · Geography.
- **Dependency semantics**: edges come in two kinds — `type=1` prerequisite (learn-first → learn-later, e.g. "learn 田字格 before 笔顺"), `type=0` related (auxiliary links within the same volume/theme, rendered as faint helper edges and excluded from the prerequisite lineage highlight).
- **Dark-resource layer**: the real **1128 textbooks** from the [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) repo, attached to knowledge points by "same subject + nearest grade (≤3 levels)" and **hidden by default**, expandable with one click; the 758 orthogonal-subject volumes (Music / Art / PE / …) are excluded from this graph.
- **Visual reference**: the Ethereal Glass dark star-map language of [os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy) ("Everything a Child Learns") — 60px aurora blur, feTurbulence grain, deep shadows, and magnification-glow nodes.

> **Design trade-off**: textbooks, editions, and publishers are all demoted to a "dark-resource layer" and no longer occupy attention. The question the graph always answers is — **what to learn, what to learn first, what comes next**.

## Live Demo

- GitHub Pages: https://bewho.github.io/China-K12-knowledge-taxonomy/
- Project repo: https://github.com/bewho/China-K12-knowledge-taxonomy

## Comparison · Enhancements

| Dimension | tokenmap original | This graph |
|---|---|---|
| Data organization | Subject → Domain Cluster → KP → Dependency (scroll) | **Fully reused** — every node and dependency reproduced 1:1 |
| Dependency visualization | static scroll | Select a KP: gold = prerequisites (learned), indigo = dependents (to learn), expanded layer by layer |
| Related edges | implicit | Separately extracted as `related` edges (1901, faint helpers), kept out of the prereq lineage |
| Textbook role | not included | Layered as an expandable **dark resource** (1128 volumes, jump straight to the GitHub raw PDF) |
| Timeline | "Scroll" concept | Interactive **twelve-year grade axis** (x = grade · y = subject lane) |
| Density view | — | **Subject × Grade heatmap matrix** (130 cells, shade = KP density) |
| Visuals | web page | Force-directed star map + Sphere / Tornado / Ring 3D + os-taxonomy magnification glow |
| Interaction | browse | drag / zoom / click-lineage / double-click-focus / search / subject·grade filters / resource toggle |

## Data Model (tokenmap real four-level + dark resource)

```
Subject (10: Chinese/Math/English/Science/Physics/Chemistry/Biology/Politics/History/Geography)
  └─ Domain Cluster (874)        e.g. Chinese → 我上学了 / 识字 / 阅读 … (sliced by "grade-volume · unit")
       └─ Knowledge Point (6657) e.g. 我上学了 → 我是中国人 / 上学歌与小学生身份 …
            ├─ Prerequisite Dependency (7396)  e.g. learn 田字格 before 笔顺 (type=1, prereq→dependent)
            ├─ Related (1901)                   e.g. same-volume / same-theme auxiliary links (type=0, faint)
            └─ Textbook (dark resource)        e.g. 我是中国人 ⟶ PEP·Grade-1·Chinese Vol-1.pdf (1128, hidden)
```

- **Prerequisite dependencies**: prerequisite relations between knowledge points (`kp→kp` edges). tokenmap's edge semantics are verified — `src` = dependent (learn-later), `tgt` = prerequisite (learn-first). At bake time we flip them into directed "learn-first → learn-later" edges so the highlight direction is correct.
- **Related edges**: `type=0` auxiliary links, rendered as very faint gray edges; they do not participate in the gold/indigo prerequisite lineage highlight, and instead convey horizontal knowledge connections.
- **Grade tagging**: each knowledge point is mapped from its volume (一年级上册 … 必修/选择性必修) to grade 1–12, used for the scroll layout, grade filter, and heatmap matrix.
- **Dark-resource mapping**: real textbooks are attached to the nearest matching knowledge point by "same subject + nearest grade (≤3 levels)"; those that cannot be matched attach to the subject node. 1128 volumes attach to KPs, 0 to subjects; the 758 orthogonal-subject volumes are excluded.

## Visual & Interaction Features

- **Seven layouts**: Star (force) · Scroll (twelve-year grade axis) · Matrix (subject×grade) · **Heatmap (subject×grade density matrix)** · Sphere · Tornado · Ring (three 3D views, auto re-framing the camera on switch).
- **Dependency-lineage highlight**: click a KP → gold highlights all prerequisites (foundations already learned), indigo highlights all dependents (extensions to learn); related edges stay faint and are excluded from the highlight; clicking a subject / domain cluster expands its hierarchical membership; unrelated nodes fade out.
- **Textbook dark-resource layer**: the "Textbook Resource" toggle in the top bar; when on, each KP's real textbooks surface around it, and the detail panel has built-in "View in repo / Download raw PDF / Copy path".
- **Knowledge-point description**: the detail panel shows tokenmap's "description" and "mastery standard" directly (e.g. "can name the country in full while looking at the flag and Tiananmen").
- **Heatmap matrix**: subjects as rows, grades as columns (10×13 = 130 cells); cell shade = KP density for that subject-grade; clicking a row locates back to the star map.
- **Filters**: subject (10) · grade band (primary / junior / senior / university).
- **Search**: by knowledge point / subject / textbook name, then fly to target.
- **os-taxonomy visuals**: dark `#060912` base + 60px aurora blur + feTurbulence grain + deep shadows; node glow magnifies with zoom; **dark theme by default**; cached glow sprites keep it smooth.
- **Batched rendering**: nearly 18k edges are drawn in a single batched path (faint edges in one stroke; only the selected lineage is re-stroked in highlight color), keeping 60fps smooth.
- **Responsive**: mobile drawer for filters and controls.

## Tech Architecture

```
China-K12-knowledge-taxonomy/
├── build_graph.mjs          # data baking: tokenmap real KP graph + real textbook catalog → hybrid layout → graph.json
├── _raw/
│   ├── tokenmap-data.json   # tokenmap.com.cn/knowledge exported real KP graph (10 subjects / 6657 KPs / 9297 deps)
│   ├── tokenmap.html        # tokenmap page archive (4MB, with inline DATA)
│   └── ct_tree.json         # TapXWorld/ChinaTextbook recursive directory tree (real textbook inventory)
├── site/                    # deployable static site
│   ├── index.html
│   ├── css/styles.css       # Ethereal Glass + heatmap matrix + os-taxonomy magnification glow
│   ├── js/app.js            # Canvas engine: 3D camera projection · seven layouts · dependency-lineage highlight · resource dark layer
│   └── data/graph.json      # baked output (8669 nodes / 17956 edges)
├── README.md
└── README.en.md
```

- **Data baking**: `build_graph.mjs` runs the force-directed layout at build time — all 10 subject anchors are pinned on the inner ring, domain clusters ring around subjects, knowledge points are force-directed (with prerequisite springs + related springs), and textbooks cluster around their parent via a phyllotaxis spiral and are hidden by default; grid-accelerated repulsion avoids O(n²) full-graph solving, so the browser loads with zero layout cost.
- **Render engine**: pure Canvas 2D, no framework dependency; glow sprites cached per color; 3D layouts use perspective projection + rotation; transitions use damped interpolation while preserving the camera viewpoint; on layout switch the camera auto re-frames to the target coordinates.

## Run locally

```bash
git clone https://github.com/bewho/China-K12-knowledge-taxonomy.git
cd China-K12-knowledge-taxonomy/site
python -m http.server 8123
# open http://localhost:8123
```

> Must be served over HTTP (`fetch` loads `data/graph.json`); opening via `file://` is blocked by browsers.

Re-bake data (requires `_raw/tokenmap-data.json` and `_raw/ct_tree.json`):

```bash
node build_graph.mjs
```

## Deploy

The site is fully static; the `site/` folder is the site root. Already deployable to GitHub Pages / EdgeOne Pages / any static host.

## License & Credits

- **Backbone data**: [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/) ("Twelve-Year Knowledge Scroll") — this graph reproduces its real knowledge organization (subjects / domain clusters / knowledge points / prerequisite / related) 1:1.
- **Dark resource**: [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) (CC BY 4.0). This graph only indexes its directory structure; textbook copyright belongs to the original authors and publishers. Access/download per each publisher's terms.
- **Visual reference**: the Ethereal Glass visual language and magnification-glow nodes of [os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy) ("Everything a Child Learns").
- **Concept reference**: the tokenmap team's curation of the "Twelve-Year Knowledge Scroll".
