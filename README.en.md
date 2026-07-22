<p align="center">
  <a href="README.md">🇨🇳 简体中文</a> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<h1 align="center">Twelve-Year Knowledge Scroll · China Textbook Knowledge Graph</h1>

<p align="center">
  <em>Built from the real textbook catalog — a roamable, traceable, and beautiful interactive knowledge-graph artwork spanning China's primary to university textbooks.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/textbooks-1880-blue" />
  <img src="https://img.shields.io/badge/editions-266-purple" />
  <img src="https://img.shields.io/badge/publishers-85-green" />
  <img src="https://img.shields.io/badge/subjects-23-orange" />
  <img src="https://img.shields.io/badge/source-TapXWorld%2FChinaTextbook-important" />
</p>

---

## Overview

This project is a **full replica and a comprehensive enhancement** of [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/) (the "Twelve-Year Knowledge Scroll").

- **Replicated**: tokenmap organizes K12+ knowledge into 10 subjects by a "twelve-year scroll" concept (Chinese 1299, Math 915, …).
- **Data source**: the [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) repo — the complete PDF textbook catalog for primary/secondary/high/university (76k★; its directory tree *is* the real textbook inventory).
- **Visual reference**: the Ethereal Glass dark-star-map language and force-directed engine of [os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy) ("Everything a Child Learns").

We do not ship the 43 GB of PDFs. Instead we use the repo's **real directory tree** as the skeleton and turn every textbook into a traceable node — open any textbook and jump straight to its PDF in the GitHub repo. This is the core enhancement over the original: turning a static "knowledge-point list" into a **textbook timeline anchored to real materials**.

## Comparison · Enhancements

| Dimension | tokenmap original | This graph |
|---|---|---|
| Data authenticity | Knowledge-point counts (source undisclosed) | Real textbook catalog tree (stage→subject→edition→textbook) |
| Textbook reachability | — | Every textbook links to its GitHub repo PDF |
| Timeline | "Scroll" concept | Interactive **twelve-year grade axis** (x=grade · y=subject lane) |
| Edition diversity | — | 266 editions / 85 publishers, filterable & highlightable |
| Information hierarchy | subject→point | 4 levels: stage · subject · edition · textbook, drill-down |
| Cross-stage thread | — | Same subject across primary/secondary/high/university linked by a gold "scroll thread" |
| Visuals | web page | Force-directed star map + sphere/tornado/ring 3D views (Ethereal Glass) |
| Interaction | browse | drag/zoom/click-lineage/double-click-focus/search/stage·subject·grade·publisher filters |

## Data Model (four levels)

```
Stage (4)  ──▶  Subject (23, per stage)  ──▶  Edition (266)  ──▶  Textbook (1880 PDFs)
 Primary      Math·Chinese·English…          PEP·Beijing Normal…     Compulsory Math Grade-1 Vol-1.pdf
 Junior       PE·Art…
 Senior       IT·General Tech…
 University   Calculus·Linear Algebra…
```

- **Cross-stage bridges**: a same-named subject (e.g. "Math") is linked across its primary/junior/senior/university nodes with a gold dashed line — the "scroll thread" spanning twelve years.
- **Year inference**: each textbook's grade (1–12; university = 13) is inferred from its grade/volume, used for the scroll layout and grade filter.
- **Publisher**: extracted from the edition name (e.g. "人教版" → People's Education Press); 85 publishers total, enabling edition-diversity analysis.

## Visual & Interaction Features

- **Six layouts**: Star (force) · Scroll (twelve-year axis) · Matrix (subject×grade) · Sphere · Tornado · Ring (three 3D views, preserving current viewpoint on switch).
- **Lineage highlight**: click a node → gold highlights all upward lineage (stage·subject·edition), indigo highlights all downward textbooks; unrelated nodes fade out.
- **Real links**: textbook panel has "View in repo / Download PDF / Copy path".
- **Filters**: stage (primary/junior/senior/university) · subject (23) · grade band · publisher (85).
- **Search**: by textbook/edition/subject name, then fly to target.
- **Ethereal Glass visuals**: dark `#060912` + indigo glow + grain; light theme supported; cached glow sprites keep 60fps.
- **Responsive**: mobile drawer for filters and controls.

## Tech Architecture

```
china-textbook-knowledge-map/
├── build_graph.mjs        # bake: parse tree → hierarchy → hybrid layout (skeleton force + textbook phyllotaxis) → graph.json
├── _raw/                  # raw data (GitHub tree, parse scripts)
│   └── ct_tree.json       # TapXWorld/ChinaTextbook recursive tree (3112 entries, 1.16 MB)
├── site/                  # deployable static site
│   ├── index.html
│   ├── css/styles.css
│   ├── js/app.js          # Canvas engine: 3D camera projection · 6 layouts · physics transitions · lineage highlight
│   └── data/graph.json    # baked output (2197 nodes / 2217 edges)
├── README.md              # 简体中文
└── README.en.md           # English
```

- **Data baking**: `build_graph.mjs` runs the force-directed layout at build time (grid-accelerated repulsion + rest-length springs + pinned stages); textbooks cluster around editions via a phyllotaxis spiral — avoiding O(n²) full-graph solving so the browser loads with zero layout cost.
- **Render engine**: pure Canvas 2D, no framework; glow sprites cached per color; 3D layouts use perspective projection + Y/X rotation; transitions use damped interpolation while preserving the camera.

## Run locally

```bash
cd site
python -m http.server 8123
# open http://localhost:8123
```

> Must be served over HTTP (`fetch` loads `data/graph.json`); opening via `file://` is blocked by browsers.

Re-bake data:

```bash
node build_graph.mjs
```

## Deploy

The site is fully static; the `site/` folder is the site root. Deployable to GitHub Pages / EdgeOne Pages / any static host.

## License & Credits

- **Data**: [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) (CC BY 4.0). This graph only indexes its directory structure; textbook copyright belongs to the original authors and publishers. Access/download per each publisher's terms.
- **Visual reference**: the Ethereal Glass language of [os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy) ("Everything a Child Learns", Marble taxonomy Chinese edition).
- **Concept reference**: [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/) ("Twelve-Year Knowledge Scroll").
