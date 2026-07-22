<p align="center">
  <a href="README.md">🇨🇳 简体中文</a> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<h1 align="center">中国K12孩子所学的一切 · China K12 Knowledge Taxonomy</h1>

<p align="center">
  <em>完整复现 tokenmap.com.cn/knowledge 的知识点组织，以「学科 → 领域簇 → 知识点 → 先修依赖 · 关联」为主干，把中国小学到高中的教学体系，织成一张可漫游、可追溯、可品读的交互知识图谱。</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/知识点-6657-blue" />
  <img src="https://img.shields.io/badge/领域簇-874-purple" />
  <img src="https://img.shields.io/badge/先修依赖-7396-green" />
  <img src="https://img.shields.io/badge/关联-1901-teal" />
  <img src="https://img.shields.io/badge/学科-10-orange" />
  <img src="https://img.shields.io/badge/教材暗资源-1128-important" />
</p>

---

## 项目简介

本项目是对 [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/)（「十二年知识长卷」）的**忠实交互重绘**——直接采用 tokenmap 真实的知识点组织（学科、领域簇、知识点、先修依赖与关联），并以可视化手段把它从一张静态长卷，升级为可漫游、可追溯的交互知识图谱；再叠加 [TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) 的真实教科书作为可展开「暗资源层」。

项目回答的核心问题是：**中国K12孩子，到底在学些什么？** 以及「学什么、先学什么、后学什么」。

- **数据主干（权威）**：tokenmap 真实知识点图（`_raw/tokenmap-data.json`，从 tokenmap 页面内联 `<script id="DATA">` 导出）。包含 **10 门学科、6657 个知识点、9297 条依赖**（其中 7396 条为先修依赖、1901 条为关联），按「年级册次·单元」切分为 **874 个领域簇**。
- **10 门学科**（tokenmap 原设）：语文 · 数学 · 英语 · 科学 · 物理 · 化学 · 生物 · 政治 · 历史 · 地理。
- **依赖语义**：边分两类——`type=1` 先修依赖（先学→后学，如「先会田字格才能笔顺」）、`type=0` 关联（同册次/同主题的辅助联系，渲染为淡色辅助边，不计入依赖脉络高亮）。
- **暗资源层**：TapXWorld/ChinaTextbook 仓库中真实的 **1128 册教科书**，按「学科一致 + 年级就近（≤3 级）」挂到对应知识点，默认隐藏，可一键展开；与其余 13 门正交学科（音乐/美术/体育…）无关的 758 册不纳入本图谱。
- **视觉参考**：[os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy)（「孩子所学的一切」）的 Ethereal Glass 暗色星图语言——60px 极光模糊、feTurbulence 颗粒、深阴影、放大辉光节点。

> **设计取舍**：教科书、版本、出版方一律退居为「暗资源层」，不再占据视线。图谱回答的核心问题始终是——**学什么、先学什么、后学什么**。

## 在线体验

- GitHub Pages：https://bewho.github.io/China-K12-knowledge-taxonomy/
- 项目仓库：https://github.com/bewho/China-K12-knowledge-taxonomy

## 与 tokenmap 原站的对比 · 增强点

| 维度 | tokenmap 原站 | 本图谱 |
|---|---|---|
| 数据组织 | 学科 → 领域簇 → 知识点 → 依赖（长卷） | **完全沿用**上述真实组织，逐节点、逐依赖 1:1 复现 |
| 依赖可视化 | 静态长卷 | 选中知识点：金色=先修（已学）、靛蓝=后继（待学），逐层展开脉络 |
| 关联边 | 隐含 | 单独抽离为 `关联` 边（淡色辅助，1901 条），不干扰先修脉络 |
| 教科书角色 | 不在其内 | 叠加为可展开**暗资源**（1128 册，直达 GitHub 原始 PDF） |
| 时间轴 | 「长卷」概念 | 交互式**十二年年级轴**（横轴=年级·纵轴=学科泳道） |
| 密度视图 | — | **学科×年级 热力矩阵**（130 单元格，深浅即知识点密度） |
| 视觉 | 网页 | 力导向星图 + 球体/龙卷风/环状 3D + os-taxonomy 放大辉光 |
| 交互 | 浏览 | 拖拽/缩放/单击脉络/双击聚焦/搜索/学科·年级筛选/资源开关 |

## 数据模型（tokenmap 真实四层 + 暗资源）

```
学科 (10 门：语文/数学/英语/科学/物理/化学/生物/政治/历史/地理)
  └─ 领域簇 (874)              例：语文 → 我上学了 / 识字 / 阅读 …（按「年级册次·单元」切分）
       └─ 知识点 (6657)         例：我上学了 → 我是中国人 / 上学歌与小学生身份 …
            ├─ 先修依赖 (7396)   例：先会[田字格]才能[笔顺]（type=1，prereq→dependent）
            ├─ 关联 (1901)       例：同册次/同主题知识点辅助联系（type=0，淡色辅助边）
            └─ 教科书 (暗资源)    例：我是中国人 ⟶ 人教版·一年级·语文上册.pdf（1128 册，默认隐藏）
```

- **先修依赖**：知识点之间的前置关系（`kp→kp` 边）。tokenmap 的边语义已验证——`src`=后学（dependent），`tgt`=先学（prereq）。本图谱在烘焙期统一翻转为「先学→后学」的有向边，保证选中高亮方向正确。
- **关联边**：`type=0` 的辅助联系，渲染为极淡的灰色边，不参与「先修/后继」依赖脉络高亮，用于呈现知识间的横向联系。
- **年级标注**：每个知识点由所属册次（一年级上册…必修/选择性必修）映射为 1–12 年级，用于长卷布局、年级筛选与热力矩阵。
- **暗资源映射**：真实教科书按「学科一致 + 年级就近（≤3 级）」挂到对应知识点；无法就近的挂到学科节点。共 1128 册挂到知识点、0 册挂到学科；正交学科（音乐/美术/体育/信息技术…）758 册不纳入。

## 视觉与交互特性

- **七种布局**：星图（力导向）· 长卷（十二年年级轴）· 矩阵（学科×年级）· **热力（学科×年级密度矩阵）** · 球体 · 龙卷风 · 环状（三种 3D 视图，切换自动重新取景）。
- **依赖脉络高亮**：单击知识点 → 金色高亮全部先修（已学基础），靛蓝高亮全部后继（待学延伸）；关联边保持淡色不参与高亮；选中学科/领域簇则展开其层级归属；无关节点淡出。
- **教材资源暗层**：顶栏「教材资源」开关，开启后每个知识点周围浮现其对应真实教科书，详情面板内置「在仓库查看 / 下载原始 PDF / 复制路径」。
- **知识点说明**：详情面板直接呈现 tokenmap 的「知识点描述」与「掌握标准」（如「能看着国旗、天安门图说『我是中国人』，说出祖国全称」）。
- **热力矩阵**：学科为行、年级为列（10×13=130 单元格），单元格深浅即该学科该年级知识点密度，点击可定位回星图。
- **筛选体系**：学科（10 门）· 年级段（小学/初中/高中/大学）。
- **搜索**：按知识点/学科/教科书名检索并飞向目标。
- **os-taxonomy 视觉**：暗色 `#060912` 底 + 极光 60px 模糊 + feTurbulence 颗粒 + 深阴影；节点辉光随缩放放大；**默认暗色主题**；发光精灵缓存保证流畅。
- **批量渲染优化**：近 1.8 万条边以单批次路径绘制（淡边一次 stroke，仅选中依赖以高亮色二次描边）→ 保 60fps。
- **响应式**：移动端抽屉式筛选与控制。

## 技术架构

```
China-K12-knowledge-taxonomy/
├── build_graph.mjs          # 数据烘焙：tokenmap 真实知识点图 + 真实教材目录 → 混合布局 → graph.json
├── _raw/
│   ├── tokenmap-data.json   # tokenmap.com.cn/knowledge 导出的真实知识点图（10 学科 / 6657 知识点 / 9297 依赖）
│   ├── tokenmap.html        # tokenmap 页面存档（4MB，含内联 DATA）
│   └── ct_tree.json         # TapXWorld/ChinaTextbook 递归目录树（真实教材清单）
├── site/                    # 可部署的静态站点
│   ├── index.html
│   ├── css/styles.css       # Ethereal Glass + 热力矩阵 + os-taxonomy 放大辉光
│   ├── js/app.js            # Canvas 引擎：3D 相机投影 · 七布局 · 依赖脉络高亮 · 资源暗层
│   └── data/graph.json      # 烘焙产物（8669 节点 / 17956 边）
├── README.md
└── README.en.md
```

- **数据烘焙**：`build_graph.mjs` 在构建期完成力导向布局——10 个学科锚点全部钉死在内环，领域簇绕学科成环，知识点力导向（含前置弹簧 + 关联弹簧），教科书以向日葵螺旋聚簇于父节点并默认隐藏；网格加速斥力避免 O(n²) 全图求解，浏览器内零计算加载。
- **渲染引擎**：纯 Canvas 2D，无框架依赖；发光精灵按颜色缓存；3D 布局用透视投影 + 旋转；过渡用阻尼插值并保留相机视角；布局切换时按目标坐标自动重新取景。

## 本地运行

```bash
git clone https://github.com/bewho/China-K12-knowledge-taxonomy.git
cd China-K12-knowledge-taxonomy/site
python -m http.server 8123
# 浏览器打开 http://localhost:8123
```

> 必须经 HTTP 访问（`fetch` 加载 `data/graph.json`），`file://` 直接打开会被浏览器拦截。

重新烘焙数据（需先有 `_raw/tokenmap-data.json` 与 `_raw/ct_tree.json`）：

```bash
node build_graph.mjs
```

## 部署

站点为纯静态资源，`site/` 目录即站点根。已可部署至 GitHub Pages / EdgeOne Pages / 任意静态托管。

## 许可证与致谢

- **主干数据**：[tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/)（「十二年知识长卷」）——本图谱 1:1 复现其真实知识点组织（学科/领域簇/知识点/先修依赖/关联）。
- **暗资源**：[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)（CC BY 4.0）。本图谱仅索引其目录结构，教科书版权归原作者与出版方所有；查阅/下载请遵守各出版方规定。
- **视觉参考**：[os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy)（「孩子所学的一切」）的 Ethereal Glass 视觉语言与放大辉光节点。
- **概念参考**：tokenmap 团队对「十二年知识长卷」的整理。
