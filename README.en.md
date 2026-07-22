<p align="center">
  <a href="README.md">🇨🇳 简体中文</a> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<h1 align="center">Twelve-Year Knowledge Scroll · China Knowledge-Point Graph</h1>

<p align="center">
  <em>With the spine of "Subject → Domain Cluster → Knowledge Point → Prerequisite Dependency", we weave China's primary-to-university education system into a roamable, traceable, and beautiful interactive knowledge graph.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/knowledge%20points-213-blue" />
  <img src="https://img.shields.io/badge/domain%20clusters-64-purple" />
  <img src="https://img.shields.io/badge/prerequisite%20deps-179-green" />
  <img src="https://img.shields.io/badge/subjects-23-orange" />
  <img src="https://img.shields.io/badge/textbook%20dark%20resource-1880-important" />
</p>

---

## Overview

This project is a **replica and a re-focus** of [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/) (the "Twelve-Year Knowledge Scroll") — shifting the narrative spine from "textbooks / editions / publishers" to **knowledge points and their dependencies**.

- **Replicated**: tokenmap organizes K12+ knowledge into 10 subjects by a "twelve-year scroll" concept (Chinese 1299, Math 915, …).
- **Backbone data**: a self-authored **knowledge-point ontology** (`_raw/knowledge-data.mjs`) — 10 meticulously curated subjects (Math / Chinese / English / Physics / Chemistry / Biology / History / Geography / Morality & Rule of Law / Science) with detailed domain clusters and knowledge points, each tagged with a grade and prerequisite dependencies; the remaining 13 subjects are kept as placeholder structures.
- **Dark-resource layer**: the real **1880 textbooks** from the [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) repo, attached to knowledge points by "subject + nearest grade" and **hidden by default**, expandable with one click.
- **Visual reference**: the Ethereal Glass dark star-map language of [os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy) ("Everything a Child Learns") — 60px aurora blur, feTurbulence grain, deep shadows, and magnification-glow nodes.

> **Design trade-off**: textbooks, editions, and publishers are all demoted to a "dark-resource layer" and no longer occupy attention. The question the graph always answers is — **what to learn, what to learn first, what comes next**.

## Comparison · Enhancements

| Dimension | tokenmap original | This graph |
|---|---|---|
| Narrative spine | knowledge-point counts | **Subject → Domain Cluster → Knowledge Point → Prerequisite Dependency** four-level backbone |
| Dependency visualization | — | Select a KP: gold = prerequisites (already learned), indigo = dependents (to learn), expanded layer by layer |
| Textbook role | — | Demoted to an expandable **dark resource** (1880 volumes, jump straight to the GitHub raw PDF) |
| Timeline | "Scroll" concept | Interactive **twelve-year grade axis** (x = grade · y = subject lane) |
| Density view | — | **Subject × Grade heatmap matrix** (299 cells, shade = KP density) |
| Visuals | web page | Force-directed star map + Sphere / Tornado / Ring 3D + os-taxonomy magnification glow |
| Interaction | browse | drag / zoom / click-lineage / double-click-focus / search / subject·grade filters / resource toggle |

## Data Model (four-level backbone + dark resource)

```
Subject (23)
  └─ Domain Cluster (64)        e.g. Math → Number & Algebra / Geometry / Stats & Probability / Comprehensive Practice
       └─ Knowledge Point (213)  e.g. Number & Algebra → Integers & Arithmetic (G2) → Fractions & Decimals (G3) → … → Derivatives (G11)
            ├─ Prerequisite Dependency (179)  e.g. Linear Function ⟶ Integral Expressions & Equations, Cartesian Coordinate System
            └─ Textbook (dark resource)        e.g. Linear Function ⟶ PEP · Grade-8 · Math Vol-1.pdf … (1880 volumes, hidden by default)
```

- **Prerequisite dependencies**: the prerequisite relations between knowledge points (`kp→kp` edges, bridged automatically across stages, e.g. Physics→Math, Chemistry→Math, Biology→Chemistry).
- **Grade tagging**: every knowledge point is tagged with grade 1–12 (university = 13), used for the scroll layout, grade filter, and heatmap matrix.
- **Dark-resource mapping**: real textbooks are attached to the nearest matching knowledge point by "same subject + nearest grade (≤3 levels)"; those that cannot be matched are attached to the subject node. 1768 volumes attach to KPs, 112 to subjects.

## Visual & Interaction Features

- **Seven layouts**: Star (force) · Scroll (twelve-year grade axis) · Matrix (subject×grade) · **Heatmap (subject×grade density matrix)** · Sphere · Tornado · Ring (three 3D views, preserving current viewpoint on switch).
- **Dependency-lineage highlight**: click a KP → gold highlights all prerequisites (foundations already learned), indigo highlights all dependents (extensions to learn); clicking a subject / domain cluster expands its hierarchical membership; unrelated nodes fade out.
- **Textbook dark-resource layer**: the "Textbook Resource" toggle in the top bar; when on, each KP's real textbooks surface around it, and the detail panel has built-in "View in repo / Download raw PDF / Copy path".
- **Heatmap matrix**: subjects as rows, grades as columns; cell shade = KP density for that subject-grade; clicking a row locates back to the star map.
- **Filters**: subject (23, curated highlighted) · grade band (primary / junior / senior / university).
- **Search**: by knowledge point / subject / textbook name, then fly to target.
- **os-taxonomy visuals**: dark `#060912` base + 60px aurora blur + feTurbulence grain + deep shadows; node glow magnifies with zoom; light theme supported; cached glow sprites keep it smooth.
- **Responsive**: mobile drawer for filters and controls.

## Tech Architecture

```
china-textbook-knowledge-map/
├── build_graph.mjs          # data baking: self-authored KP ontology + real textbook catalog → hybrid layout → graph.json
├── _raw/
│   ├── knowledge-data.mjs   # self-authored KP ontology (subject→cluster→KP→prereq)
│   └── ct_tree.json         # TapXWorld/ChinaTextbook recursive directory tree (real textbook inventory)
├── site/                    # deployable static site
│   ├── index.html
│   ├── css/styles.css       # Ethereal Glass + heatmap matrix + os-taxonomy magnification glow
│   ├── js/app.js            # Canvas engine: 3D camera projection · seven layouts · dependency-lineage highlight · resource dark layer
│   └── data/graph.json      # baked output (2180 nodes / 2336 edges)
├── README.md
└── README.en.md
```

- **Data baking**: `build_graph.mjs` runs the force-directed layout at build time — subject anchors (curated inner ring / placeholder outer ring) are pinned, domain clusters ring around subjects, knowledge points are force-directed (with prerequisite springs), and textbooks cluster around their parent via a phyllotaxis spiral and are hidden by default; grid-accelerated repulsion avoids O(n²) full-graph solving, so the browser loads with zero layout cost.
- **Render engine**: pure Canvas 2D, no framework dependency; glow sprites cached per color; 3D layouts use perspective projection + rotation; transitions use damped interpolation while preserving the camera viewpoint.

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

The site is fully static; the `site/` folder is the site root. Already deployable to GitHub Pages / EdgeOne Pages / any static host.

## License & Credits

- **Backbone data**: self-authored knowledge-point ontology, structured per China's K12 curriculum standards, for teaching & research reference.
- **Dark resource**: [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) (CC BY 4.0). This graph only indexes its directory structure; textbook copyright belongs to the original authors and publishers. Access/download per each publisher's terms.
- **Visual reference**: the Ethereal Glass visual language and magnification-glow nodes of [os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy) ("Everything a Child Learns").
- **Concept reference**: [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/) ("Twelve-Year Knowledge Scroll").
