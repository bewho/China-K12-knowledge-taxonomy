<p align="center">
  <a href="README.md">🇨🇳 简体中文</a> &nbsp;|&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<h1 align="center">十二年知识长卷 · 中国教材知识图谱</h1>

<p align="center">
  <em>以真实的教材目录为骨，把中国小学到大学的教科书，织成一张可漫游、可追溯、可品读的交互知识图谱艺术品。</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/教科书-1880-blue" />
  <img src="https://img.shields.io/badge/版本-266-purple" />
  <img src="https://img.shields.io/badge/出版方-85-green" />
  <img src="https://img.shields.io/badge/学科-23-orange" />
  <img src="https://img.shields.io/badge/数据源-TapXWorld%2FChinaTextbook-important" />
</p>

---

## 项目简介

本项目是 [tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/)（「十二年知识长卷」）的**完整复刻与全面增强**。

- **复刻对象**：tokenmap 以「十二年知识长卷」为概念，按 10 个学科组织 K12+ 知识点（语文 1299、数学 915…）。
- **数据源**：[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook) 仓库——收录小学/初中/高中/大学全部 PDF 教材（76k★，目录树即真实教材清单）。
- **结合参考**：[os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy)（「孩子所学的一切」）的 Ethereal Glass 暗色星图视觉语言与力导向引擎。

我们没有搬运 PDF（43 GB），而是以仓库**真实的目录树**为骨架，把每一册教科书落成一个可追溯的节点——点开任意教科书，即可跳转到 GitHub 仓库查看或下载原始 PDF。这是本图谱对原网站最核心的增强：**把静态的「知识点清单」变为可对照真实教材的「教科书时间轴」**。

## 与 tokenmap 的对比 · 增强点

| 维度 | tokenmap 原站 | 本图谱 |
|---|---|---|
| 数据真实性 | 知识点计数（未公开数据源） | 真实教材目录树（学段→学科→版本→教科书） |
| 教科书可达性 | — | 每册教科书直达 GitHub 仓库 PDF |
| 时间轴 | 「长卷」概念 | 交互式**十二年年级轴**（横轴=年级·纵轴=学科泳道） |
| 版本多样性 | — | 266 个版本 / 85 家出版方，可按出版方筛选高亮 |
| 层级信息 | 学科→知识点 | 四级层级：学段·学科·版本·教科书，逐级下钻 |
| 跨学段主线 | — | 同名学科在小学·初中·高中·大学间以金色虚线连成「长卷主线」 |
| 视觉 | 网页 | 力导向星图 + 球体/龙卷风/环状 3D 视图（Ethereal Glass） |
| 交互 | 浏览 | 拖拽/缩放/单击脉络/双击聚焦/搜索/学科·年级·出版方筛选 |

## 数据模型（四级层级）

```
学段 (4)  ──▶  学科 (23 门，按学段)  ──▶  版本 (266)  ──▶  教科书 (1880 册 PDF)
 小学          数学·语文·英语…              人教版·北师大版…        义务教育教科书·数学一年级上册.pdf
 初中          体育与健康·美术…
 高中          信息技术·通用技术…
 大学          高等数学·线性代数…
```

- **跨学段桥**：同名学科（如「数学」）在小学/初中/高中/大学四段的学科节点间以金色虚线相连，构成跨越十二年的「长卷主线」。
- **年份推断**：每册教科书按年级/册次推断所属年级（1–12 级，大学=13），用于长卷布局与年级筛选。
- **出版方**：从版本名提取出版方（如「人教版」→ 人民教育出版社），共 85 家，支撑版本多样性分析。

## 视觉与交互特性

- **六种布局**：星图（力导向）· 长卷（十二年年级轴）· 矩阵（学科×年级）· 球体 · 龙卷风 · 环状（三种 3D 视图，切换保持当前视角）。
- **层级脉络高亮**：单击节点 → 金色高亮向上全部归属（学段·学科·版本），靛蓝高亮向下全部教科书；无关节点淡出。
- **真实链接**：教科书详情面板内置「在仓库查看 / 下载原始 PDF / 复制路径」。
- **筛选体系**：学段（小学/初中/高中/大学）· 学科（23 门）· 年级段 · 出版方（85 家）。
- **搜索**：按教科书/版本/学科名检索并飞向目标。
- **Ethereal Glass 视觉**：暗色 `#060912` 底 + 靛紫辉光 + 颗粒质感，支持浅色主题；发光节点精灵缓存保证 60fps。
- **响应式**：移动端抽屉式筛选与控制。

## 技术架构

```
china-textbook-knowledge-map/
├── build_graph.mjs        # 数据烘焙：解析目录树 → 层级 → 混合布局（骨架力导向 + 教科书向日葵螺旋聚簇）→ graph.json
├── _raw/                  # 原始数据（GitHub 目录树、解析脚本）
│   └── ct_tree.json       # TapXWorld/ChinaTextbook 递归目录树（3112 条目，1.16 MB）
├── site/                  # 可部署的静态站点
│   ├── index.html
│   ├── css/styles.css
│   ├── js/app.js          # Canvas 引擎：3D 相机投影 · 六布局 · 物理过渡 · 脉络高亮
│   └── data/graph.json    # 烘焙产物（2197 节点 / 2217 边）
├── README.md              # 本文件
└── README.en.md           # English
```

- **数据烘焙**：`build_graph.mjs` 在构建期完成力导向布局（网格加速斥力 + 剩余长度弹簧 + 学段钉死），教科书以向日葵螺旋聚簇于版本锚点，避免 O(n²) 全图求解，保证浏览器内零计算加载。
- **渲染引擎**：纯 Canvas 2D，无框架依赖；发光精灵按颜色缓存；3D 布局用透视投影 + Y/X 旋转，过渡用阻尼插值并保留相机视角。

## 本地运行

```bash
cd site
python -m http.server 8123
# 浏览器打开 http://localhost:8123
```

> 必须经 HTTP 访问（`fetch` 加载 `data/graph.json`），`file://` 直接打开会被浏览器拦截。

重新烘焙数据：

```bash
node build_graph.mjs
```

## 部署

站点为纯静态资源，`site/` 目录即站点根。已可部署至 GitHub Pages / EdgeOne Pages / 任意静态托管。

## 许可证与致谢

- **数据**：[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)（CC BY 4.0）。本图谱仅索引其目录结构，教科书版权归原作者与出版方所有；查阅/下载请遵守各出版方规定。
- **视觉参考**：[os-taxonomy-zh-art](https://github.com/bewho/os-taxonomy)（「孩子所学的一切」，Marble 技能分类法中文版）的 Ethereal Glass 视觉语言。
- **概念参考**：[tokenmap.com.cn/knowledge](https://tokenmap.com.cn/knowledge/)（「十二年知识长卷」）。
