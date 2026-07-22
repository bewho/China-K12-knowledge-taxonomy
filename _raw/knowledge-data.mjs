// knowledge-data.mjs — 自构「知识点图谱」本体（混合方案主层）
// 学科 → 领域簇(cluster) → 知识点(kp, 带年级 1–12) → 前置依赖(pre)
// 年级：1–6 小学 / 7–9 初中 / 10–12 高中 / 13 大学
// pre：指向其它知识点 id（可为跨学科，如 物理→数学）
// 教科书/版本/出版方 作为「暗资源层」由 build_graph 关联，不在此定义。

export const CORE = ['语文', '数学', '英语', '物理', '化学', '生物学', '历史', '地理', '道德与法治', '科学'];

export const KNOWLEDGE = {
  '数学': {
    color: '#5B9DFF',
    clusters: [
      { name: '数与代数', points: [
        { id: 'math-na-int', name: '整数与四则运算', grade: 2, pre: [] },
        { id: 'math-na-frac', name: '分数与小数', grade: 3, pre: ['math-na-int'] },
        { id: 'math-na-neg', name: '负数与有理数', grade: 6, pre: ['math-na-frac'] },
        { id: 'math-na-exp', name: '整式与方程', grade: 7, pre: ['math-na-neg'] },
        { id: 'math-na-func', name: '一次函数与坐标系', grade: 8, pre: ['math-na-exp', 'math-geo-coord'] },
        { id: 'math-na-quad', name: '二次函数', grade: 9, pre: ['math-na-func'] },
        { id: 'math-na-expo', name: '指数与对数', grade: 10, pre: ['math-na-quad'] },
        { id: 'math-na-deriv', name: '导数与微积分初步', grade: 11, pre: ['math-na-expo'] },
      ] },
      { name: '图形与几何', points: [
        { id: 'math-geo-shape', name: '平面图形与周长面积', grade: 3, pre: [] },
        { id: 'math-geo-angle', name: '线与角', grade: 4, pre: ['math-geo-shape'] },
        { id: 'math-geo-coord', name: '平面直角坐标系', grade: 7, pre: ['math-geo-angle'] },
        { id: 'math-geo-tri', name: '三角形与全等', grade: 7, pre: ['math-geo-angle'] },
        { id: 'math-geo-sim', name: '相似与勾股定理', grade: 8, pre: ['math-geo-tri'] },
        { id: 'math-geo-circle', name: '圆与扇形', grade: 9, pre: ['math-geo-sim'] },
        { id: 'math-geo-solid', name: '立体图形与三视图', grade: 9, pre: ['math-geo-circle'] },
      ] },
      { name: '统计与概率', points: [
        { id: 'math-sp-data', name: '数据收集与统计图表', grade: 6, pre: [] },
        { id: 'math-sp-avg', name: '平均数与方差', grade: 8, pre: ['math-sp-data'] },
        { id: 'math-sp-prob', name: '概率初步', grade: 9, pre: ['math-sp-avg'] },
        { id: 'math-sp-dist', name: '随机变量与分布', grade: 11, pre: ['math-sp-prob'] },
      ] },
      { name: '综合与实践', points: [
        { id: 'math-cp-model', name: '数学建模与课题学习', grade: 10, pre: ['math-na-func', 'math-sp-data'] },
      ] },
    ],
  },

  '语文': {
    color: '#F5568B',
    clusters: [
      { name: '识字与写字', points: [
        { id: 'chi-lit-pinyin', name: '汉语拼音', grade: 1, pre: [] },
        { id: 'chi-lit-char', name: '识字与笔顺', grade: 1, pre: ['chi-lit-pinyin'] },
        { id: 'chi-lit-common', name: '常用汉字', grade: 2, pre: ['chi-lit-char'] },
        { id: 'chi-lit-brush', name: '毛笔楷书', grade: 3, pre: ['chi-lit-common'] },
        { id: 'chi-lit-xingkai', name: '行楷与硬笔行书', grade: 5, pre: ['chi-lit-brush'] },
      ] },
      { name: '阅读', points: [
        { id: 'chi-read-recite', name: '朗读与默读', grade: 1, pre: [] },
        { id: 'chi-read-sentence', name: '词句理解', grade: 2, pre: ['chi-read-recite'] },
        { id: 'chi-read-para', name: '段落大意', grade: 3, pre: ['chi-read-sentence'] },
        { id: 'chi-read-narr', name: '记叙文阅读', grade: 4, pre: ['chi-read-para'] },
        { id: 'chi-read-expo', name: '说明文阅读', grade: 6, pre: ['chi-read-para'] },
        { id: 'chi-read-classic', name: '文言文初读', grade: 7, pre: ['chi-read-narr'] },
        { id: 'chi-read-close', name: '现代文精读', grade: 8, pre: ['chi-read-narr'] },
        { id: 'chi-read-book', name: '整本书阅读', grade: 9, pre: ['chi-read-close'] },
      ] },
      { name: '写作', points: [
        { id: 'chi-wri-pic', name: '看图写话', grade: 1, pre: [] },
        { id: 'chi-wri-sent', name: '句子写话', grade: 2, pre: ['chi-wri-pic'] },
        { id: 'chi-wri-para', name: '段落写作', grade: 3, pre: ['chi-wri-sent'] },
        { id: 'chi-wri-narr', name: '记叙文写作', grade: 5, pre: ['chi-wri-para', 'chi-read-narr'] },
        { id: 'chi-wri-prac', name: '应用文写作', grade: 7, pre: ['chi-wri-para'] },
        { id: 'chi-wri-argu', name: '议论文写作', grade: 10, pre: ['chi-wri-narr', 'chi-read-close'] },
      ] },
      { name: '口语交际', points: [
        { id: 'chi-spe-listen', name: '倾听与表达', grade: 1, pre: [] },
        { id: 'chi-spe-talk', name: '讲述与讨论', grade: 3, pre: ['chi-spe-listen'] },
        { id: 'chi-spe-speech', name: '演讲与辩论', grade: 8, pre: ['chi-spe-talk'] },
      ] },
      { name: '综合性学习', points: [
        { id: 'chi-comp-practice', name: '语文实践活动', grade: 4, pre: ['chi-spe-talk'] },
        { id: 'chi-comp-media', name: '跨媒介阅读与交流', grade: 9, pre: ['chi-read-book'] },
      ] },
    ],
  },

  '英语': {
    color: '#E5484D',
    clusters: [
      { name: '语音', points: [
        { id: 'eng-phon-letter', name: '字母与音素', grade: 3, pre: [] },
        { id: 'eng-phon-spell', name: '拼读规则', grade: 4, pre: ['eng-phon-letter'] },
        { id: 'eng-phon-tone', name: '重音与语调', grade: 6, pre: ['eng-phon-spell'] },
      ] },
      { name: '词汇', points: [
        { id: 'eng-lex-topic', name: '话题词汇', grade: 3, pre: ['eng-phon-letter'] },
        { id: 'eng-lex-word', name: '构词法', grade: 7, pre: ['eng-lex-topic'] },
        { id: 'eng-lex-strat', name: '词汇学习策略', grade: 9, pre: ['eng-lex-word'] },
        { id: 'eng-lex-phrase', name: '短语与搭配', grade: 8, pre: ['eng-lex-topic'] },
      ] },
      { name: '语法', points: [
        { id: 'eng-gra-noun', name: '名词与代词', grade: 4, pre: ['eng-lex-topic'] },
        { id: 'eng-gra-tense', name: '动词时态', grade: 5, pre: ['eng-gra-noun'] },
        { id: 'eng-gra-clause', name: '从句', grade: 8, pre: ['eng-gra-tense'] },
        { id: 'eng-gra-nonfinite', name: '非谓语动词', grade: 10, pre: ['eng-gra-clause'] },
        { id: 'eng-gra-subj', name: '虚拟语气', grade: 11, pre: ['eng-gra-nonfinite'] },
      ] },
      { name: '功能意念', points: [
        { id: 'eng-fun-greet', name: '问候与介绍', grade: 3, pre: [] },
        { id: 'eng-fun-request', name: '请求与建议', grade: 5, pre: ['eng-fun-greet'] },
        { id: 'eng-fun-attitude', name: '态度与情感', grade: 7, pre: ['eng-fun-request'] },
        { id: 'eng-fun-opinion', name: '信息与观点', grade: 9, pre: ['eng-fun-attitude'] },
      ] },
      { name: '话题', points: [
        { id: 'eng-top-self', name: '个人与家庭', grade: 3, pre: [] },
        { id: 'eng-top-school', name: '学校与日常', grade: 4, pre: ['eng-top-self'] },
        { id: 'eng-top-society', name: '社会与文化', grade: 8, pre: ['eng-top-school'] },
        { id: 'eng-top-tech', name: '科学与技术', grade: 10, pre: ['eng-top-society'] },
      ] },
    ],
  },

  '物理': {
    color: '#22D3EE',
    clusters: [
      { name: '力学', points: [
        { id: 'phy-mech-motion', name: '机械运动', grade: 8, pre: ['math-na-func'] },
        { id: 'phy-mech-force', name: '力与运动', grade: 8, pre: ['phy-mech-motion'] },
        { id: 'phy-mech-press', name: '压强', grade: 9, pre: ['phy-mech-force'] },
        { id: 'phy-mech-float', name: '浮力', grade: 9, pre: ['phy-mech-press'] },
        { id: 'phy-mech-machine', name: '简单机械', grade: 9, pre: ['phy-mech-force'] },
        { id: 'phy-mech-energy', name: '功和能', grade: 9, pre: ['phy-mech-machine'] },
      ] },
      { name: '热学', points: [
        { id: 'phy-heat-temp', name: '温度与物态变化', grade: 9, pre: [] },
        { id: 'phy-heat-internal', name: '内能', grade: 9, pre: ['phy-heat-temp'] },
        { id: 'phy-heat-engine', name: '热机', grade: 10, pre: ['phy-heat-internal'] },
      ] },
      { name: '声光', points: [
        { id: 'phy-opt-sound', name: '声现象', grade: 8, pre: [] },
        { id: 'phy-opt-light', name: '光现象', grade: 8, pre: ['math-geo-angle'] },
        { id: 'phy-opt-lens', name: '透镜成像', grade: 9, pre: ['phy-opt-light'] },
        { id: 'phy-opt-refract', name: '光的折射', grade: 9, pre: ['phy-opt-light'] },
      ] },
      { name: '电磁', points: [
        { id: 'phy-em-field', name: '静电场', grade: 10, pre: ['math-na-expo'] },
        { id: 'phy-em-circuit', name: '电路与欧姆定律', grade: 10, pre: ['phy-em-field'] },
        { id: 'phy-em-power', name: '电功与电功率', grade: 10, pre: ['phy-em-circuit'] },
        { id: 'phy-em-magnet', name: '磁场', grade: 11, pre: ['phy-em-circuit'] },
        { id: 'phy-em-induct', name: '电磁感应', grade: 11, pre: ['phy-em-magnet'] },
      ] },
      { name: '近代物理', points: [
        { id: 'phy-mod-particle', name: '粒子与原子核', grade: 11, pre: ['phy-em-induct'] },
        { id: 'phy-mod-relativ', name: '相对论初步', grade: 12, pre: ['phy-mod-particle', 'math-na-deriv'] },
      ] },
    ],
  },

  '化学': {
    color: '#34D399',
    clusters: [
      { name: '物质构成', points: [
        { id: 'chem-mat-particle', name: '物质的微粒', grade: 9, pre: [] },
        { id: 'chem-mat-element', name: '元素', grade: 9, pre: ['chem-mat-particle'] },
        { id: 'chem-mat-formula', name: '化学式与化合价', grade: 9, pre: ['chem-mat-element', 'math-na-exp'] },
      ] },
      { name: '身边的物质', points: [
        { id: 'chem-air-o2', name: '空气与氧气', grade: 9, pre: [] },
        { id: 'chem-water', name: '水与溶液', grade: 9, pre: [] },
        { id: 'chem-carbon', name: '碳和碳的氧化物', grade: 10, pre: ['chem-air-o2'] },
        { id: 'chem-metal', name: '金属与合金', grade: 10, pre: ['chem-water'] },
        { id: 'chem-acid', name: '酸碱盐', grade: 10, pre: ['chem-carbon', 'chem-metal'] },
      ] },
      { name: '化学变化', points: [
        { id: 'chem-reaction-conserv', name: '质量守恒定律', grade: 9, pre: ['chem-mat-formula'] },
        { id: 'chem-reaction-equ', name: '化学方程式', grade: 9, pre: ['chem-reaction-conserv'] },
        { id: 'chem-reaction-type', name: '基本反应类型', grade: 10, pre: ['chem-reaction-equ'] },
      ] },
      { name: '化学与社会', points: [
        { id: 'chem-soc-energy', name: '化学与能源', grade: 11, pre: ['chem-reaction-type'] },
        { id: 'chem-soc-material', name: '化学与材料', grade: 11, pre: ['chem-acid'] },
        { id: 'chem-soc-env', name: '化学与环境', grade: 11, pre: ['chem-water'] },
      ] },
    ],
  },

  '生物学': {
    color: '#10B981',
    clusters: [
      { name: '细胞与分子', points: [
        { id: 'bio-cell-struct', name: '细胞的结构', grade: 7, pre: [] },
        { id: 'bio-cell-divide', name: '细胞的分裂', grade: 7, pre: ['bio-cell-struct'] },
        { id: 'bio-cell-photo', name: '光合作用', grade: 8, pre: ['bio-cell-struct', 'chem-mat-particle'] },
      ] },
      { name: '植物', points: [
        { id: 'bio-plant-seed', name: '种子的萌发', grade: 7, pre: [] },
        { id: 'bio-plant-life', name: '绿色植物的生活', grade: 7, pre: ['bio-plant-seed'] },
      ] },
      { name: '动物与人', points: [
        { id: 'bio-anim-group', name: '动物的类群', grade: 7, pre: [] },
        { id: 'bio-human-struct', name: '人体的结构层次', grade: 8, pre: ['bio-cell-divide'] },
        { id: 'bio-human-physio', name: '人体生理与健康', grade: 8, pre: ['bio-human-struct'] },
        { id: 'bio-human-nerve', name: '神经与激素调节', grade: 9, pre: ['bio-human-physio'] },
        { id: 'bio-human-repro', name: '生殖与发育', grade: 9, pre: ['bio-human-struct'] },
      ] },
      { name: '生态', points: [
        { id: 'bio-eco-system', name: '生态系统', grade: 8, pre: ['bio-plant-life', 'bio-anim-group'] },
        { id: 'bio-eco-diversity', name: '生物多样性', grade: 9, pre: ['bio-eco-system'] },
      ] },
      { name: '遗传与进化', points: [
        { id: 'bio-gene-heredity', name: '遗传与变异', grade: 9, pre: ['bio-cell-divide'] },
        { id: 'bio-gene-evolve', name: '生物的进化', grade: 9, pre: ['bio-gene-heredity'] },
      ] },
    ],
  },

  '历史': {
    color: '#F2B33D',
    clusters: [
      { name: '中国古代史', points: [
        { id: 'his-cn-pre', name: '史前与先秦', grade: 7, pre: [] },
        { id: 'his-cn-qinhan', name: '秦汉统一', grade: 7, pre: ['his-cn-pre'] },
        { id: 'his-cn-tangsui', name: '隋唐繁荣', grade: 7, pre: ['his-cn-qinhan'] },
        { id: 'his-cn-songyuan', name: '宋元格局', grade: 7, pre: ['his-cn-tangsui'] },
        { id: 'his-cn-mingqing', name: '明清兴衰', grade: 8, pre: ['his-cn-songyuan'] },
        { id: 'his-cn-tech', name: '古代科技与文化', grade: 8, pre: ['his-cn-mingqing'] },
      ] },
      { name: '中国近现代史', points: [
        { id: 'his-md-opium', name: '鸦片战争与近代开端', grade: 8, pre: ['his-cn-mingqing'] },
        { id: 'his-md-1911', name: '辛亥革命', grade: 8, pre: ['his-md-opium'] },
        { id: 'his-md-newdemo', name: '新民主主义革命', grade: 9, pre: ['his-md-1911'] },
        { id: 'his-md-war', name: '抗日战争', grade: 9, pre: ['his-md-newdemo'] },
        { id: 'his-md-prc', name: '新中国的成立与建设', grade: 9, pre: ['his-md-war'] },
      ] },
      { name: '世界史', points: [
        { id: 'his-wd-ancient', name: '古代文明', grade: 9, pre: [] },
        { id: 'his-wd-capital', name: '资本主义兴起', grade: 9, pre: ['his-wd-ancient'] },
        { id: 'his-wd-wars', name: '两次世界大战', grade: 9, pre: ['his-wd-capital'] },
        { id: 'his-wd-cold', name: '冷战与多极化', grade: 10, pre: ['his-wd-wars'] },
      ] },
      { name: '史学方法', points: [
        { id: 'his-me-source', name: '史料实证', grade: 7, pre: [] },
        { id: 'his-me-space', name: '时空观念', grade: 7, pre: ['his-me-source'] },
      ] },
    ],
  },

  '地理': {
    color: '#2DD4BF',
    clusters: [
      { name: '地球与地图', points: [
        { id: 'geo-earth-grid', name: '地球与经纬网', grade: 7, pre: [] },
        { id: 'geo-map-read', name: '地图的阅读', grade: 7, pre: ['geo-earth-grid'] },
        { id: 'geo-map-terrain', name: '地形图判读', grade: 8, pre: ['geo-map-read'] },
      ] },
      { name: '自然地理', points: [
        { id: 'geo-nat-climate', name: '气候', grade: 7, pre: ['geo-earth-grid'] },
        { id: 'geo-nat-landform', name: '地形与地貌', grade: 8, pre: ['geo-map-terrain'] },
        { id: 'geo-nat-water', name: '水文与河流', grade: 8, pre: ['geo-nat-landform'] },
        { id: 'geo-nat-hazard', name: '自然灾害', grade: 9, pre: ['geo-nat-water'] },
      ] },
      { name: '人文地理', points: [
        { id: 'geo-hum-pop', name: '人口与聚落', grade: 7, pre: [] },
        { id: 'geo-hum-agri', name: '农业', grade: 8, pre: ['geo-hum-pop'] },
        { id: 'geo-hum-industry', name: '工业与交通', grade: 9, pre: ['geo-hum-agri'] },
        { id: 'geo-hum-region', name: '区域发展与联系', grade: 10, pre: ['geo-hum-industry'] },
      ] },
      { name: '区域地理', points: [
        { id: 'geo-reg-china', name: '中国地理', grade: 8, pre: ['geo-nat-climate'] },
        { id: 'geo-reg-world', name: '世界地理', grade: 9, pre: ['geo-reg-china'] },
        { id: 'geo-reg-sustain', name: '乡土地理与可持续发展', grade: 10, pre: ['geo-reg-world', 'geo-nat-hazard'] },
      ] },
    ],
  },

  '道德与法治': {
    color: '#C98BE8',
    clusters: [
      { name: '心理健康与道德', points: [
        { id: 'mor-mind-self', name: '认识自我', grade: 7, pre: [] },
        { id: 'mor-mind-friend', name: '友谊与交往', grade: 7, pre: ['mor-mind-self'] },
        { id: 'mor-mind-emotion', name: '情绪管理', grade: 8, pre: ['mor-mind-self'] },
        { id: 'mor-mind-life', name: '生命与价值', grade: 9, pre: ['mor-mind-friend'] },
        { id: 'mor-mind-duty', name: '责任与担当', grade: 10, pre: ['mor-mind-life'] },
      ] },
      { name: '法治', points: [
        { id: 'mor-law-feat', name: '法律的特征', grade: 7, pre: [] },
        { id: 'mor-law-constit', name: '宪法', grade: 8, pre: ['mor-law-feat'] },
        { id: 'mor-law-right', name: '权利与义务', grade: 9, pre: ['mor-law-constit'] },
        { id: 'mor-law-spirit', name: '法治精神', grade: 10, pre: ['mor-law-right'] },
        { id: 'mor-law-crime', name: '违法与犯罪', grade: 11, pre: ['mor-law-right'] },
        { id: 'mor-law-civil', name: '民法与诉讼', grade: 11, pre: ['mor-law-crime'] },
      ] },
      { name: '国情', points: [
        { id: 'mor-state-basic', name: '基本国情', grade: 9, pre: [] },
        { id: 'mor-state-eco', name: '经济制度', grade: 10, pre: ['mor-state-basic'] },
        { id: 'mor-state-politics', name: '政治制度', grade: 10, pre: ['mor-state-basic'] },
        { id: 'mor-state-org', name: '国家机构', grade: 11, pre: ['mor-state-politics'] },
      ] },
      { name: '全球视野', points: [
        { id: 'mor-glob-pattern', name: '当代世界格局', grade: 10, pre: ['his-wd-cold'] },
        { id: 'mor-glob-community', name: '人类命运共同体', grade: 11, pre: ['mor-glob-pattern'] },
        { id: 'mor-glob-eco', name: '生态文明', grade: 10, pre: ['geo-reg-sustain'] },
      ] },
    ],
  },

  '科学': {
    color: '#A3E635',
    clusters: [
      { name: '物质科学', points: [
        { id: 'sci-mat-prop', name: '物质的性质', grade: 3, pre: [] },
        { id: 'sci-mat-force', name: '力与运动', grade: 4, pre: ['sci-mat-prop'] },
        { id: 'sci-mat-energy', name: '能量形式与转化', grade: 5, pre: ['sci-mat-force'] },
        { id: 'sci-mat-em', name: '电与磁', grade: 6, pre: ['sci-mat-energy'] },
        { id: 'sci-mat-lightheat', name: '声光热现象', grade: 5, pre: ['sci-mat-prop'] },
      ] },
      { name: '生命科学', points: [
        { id: 'sci-life-feat', name: '生物的特征', grade: 3, pre: [] },
        { id: 'sci-life-env', name: '生物与环境', grade: 4, pre: ['sci-life-feat'] },
        { id: 'sci-life-human', name: '人体与健康', grade: 5, pre: ['sci-life-feat'] },
        { id: 'sci-life-health', name: '健康生活', grade: 6, pre: ['sci-life-human'] },
      ] },
      { name: '地球与宇宙', points: [
        { id: 'sci-earth-sun', name: '太阳、地球与月球', grade: 3, pre: [] },
        { id: 'sci-earth-weather', name: '天气与气候', grade: 5, pre: ['sci-earth-sun'] },
        { id: 'sci-earth-univ', name: '地球与宇宙概览', grade: 4, pre: ['sci-earth-sun'] },
      ] },
      { name: '技术与工程', points: [
        { id: 'sci-tech-tool', name: '工具与简单机械', grade: 4, pre: ['sci-mat-force'] },
        { id: 'sci-tech-design', name: '设计与制作', grade: 5, pre: ['sci-tech-tool'] },
        { id: 'sci-tech-life', name: '技术与生活', grade: 6, pre: ['sci-tech-design'] },
      ] },
    ],
  },
};

// 其余 13 门：占位结构（基础领域簇 + 少量知识点）
export const PLACEHOLDER = {
  '体育与健康': { color: '#FB7185', clusters: [
    { name: '运动技能', points: [
      { id: 'pe-skill-ball', name: '球类运动', grade: 3, pre: [] },
      { id: 'pe-skill-track', name: '田径与体操', grade: 4, pre: [] },
      { id: 'pe-skill-swater', name: '水上与冰雪运动', grade: 7, pre: [] },
    ] },
    { name: '健康知识', points: [
      { id: 'pe-health-body', name: '身体发育与保健', grade: 3, pre: [] },
      { id: 'pe-health-safe', name: '安全与急救', grade: 6, pre: [] },
    ] },
  ] },
  '美术': { color: '#FB923C', clusters: [
    { name: '造型表现', points: [
      { id: 'art-shape-draw', name: '绘画与线描', grade: 2, pre: [] },
      { id: 'art-shape-color', name: '色彩与构图', grade: 4, pre: ['art-shape-draw'] },
    ] },
    { name: '欣赏评述', points: [
      { id: 'art-app-recog', name: '中外美术识读', grade: 5, pre: [] },
      { id: 'art-app-crit', name: '作品欣赏与评述', grade: 8, pre: ['art-app-recog'] },
    ] },
  ] },
  '艺术': { color: '#E879F9', clusters: [
    { name: '艺术表现', points: [
      { id: 'art2-perf-music', name: '音乐表现', grade: 2, pre: [] },
      { id: 'art2-perf-drama', name: '戏剧与舞蹈', grade: 5, pre: [] },
    ] },
    { name: '文化理解', points: [
      { id: 'art2-cul-scope', name: '中外艺术文化', grade: 6, pre: [] },
    ] },
  ] },
  '音乐': { color: '#8B7CF6', clusters: [
    { name: '表现', points: [
      { id: 'mus-perf-sing', name: '演唱', grade: 2, pre: [] },
      { id: 'mus-perf-inst', name: '演奏与识谱', grade: 4, pre: ['mus-perf-sing'] },
    ] },
    { name: '创造', points: [
      { id: 'mus-creat-comp', name: '编创与律动', grade: 5, pre: ['mus-perf-inst'] },
    ] },
  ] },
  '信息技术': { color: '#6366F1', clusters: [
    { name: '信息素养', points: [
      { id: 'it-lit-basic', name: '信息与计算机基础', grade: 3, pre: [] },
      { id: 'it-lit-net', name: '网络与信息安全', grade: 6, pre: ['it-lit-basic'] },
    ] },
    { name: '数字创作', points: [
      { id: 'it-creat-doc', name: '文字与多媒体处理', grade: 4, pre: ['it-lit-basic'] },
      { id: 'it-creat-code', name: '算法与程序设计', grade: 8, pre: ['it-creat-doc', 'math-na-exp'] },
    ] },
  ] },
  '通用技术': { color: '#7C83F0', clusters: [
    { name: '技术设计', points: [
      { id: 'gt-design-proc', name: '设计的一般过程', grade: 10, pre: [] },
      { id: 'gt-design-model', name: '模型与工艺', grade: 10, pre: ['gt-design-proc'] },
    ] },
    { name: '技术素养', points: [
      { id: 'gt-lit-ethic', name: '技术的价值与伦理', grade: 11, pre: ['gt-design-proc'] },
    ] },
  ] },
  '俄语': { color: '#7C8DA3', clusters: [
    { name: '语言基础', points: [
      { id: 'ru-basic-letter', name: '语音与字母', grade: 7, pre: [] },
      { id: 'ru-basic-gram', name: '基础语法', grade: 8, pre: ['ru-basic-letter'] },
    ] },
  ] },
  '日语': { color: '#94A3B8', clusters: [
    { name: '语言基础', points: [
      { id: 'jp-basic-letter', name: '假名与发音', grade: 7, pre: [] },
      { id: 'jp-basic-gram', name: '基础语法', grade: 8, pre: ['jp-basic-letter'] },
    ] },
  ] },
  '思想政治': { color: '#C067E0', clusters: [
    { name: '思想与价值', points: [
      { id: 'pol-think-phil', name: '哲学基本问题', grade: 10, pre: [] },
      { id: 'pol-think-dialect', name: '辩证唯物主义', grade: 11, pre: ['pol-think-phil'] },
    ] },
    { name: '政治生活', points: [
      { id: 'pol-life-state', name: '国家与国际政治', grade: 11, pre: ['mor-state-politics'] },
    ] },
  ] },
  '人文地理': { color: '#2DD4BF', clusters: [
    { name: '人文基础', points: [
      { id: 'hg-basic-pop', name: '人口与城市', grade: 10, pre: ['geo-hum-pop'] },
      { id: 'hg-basic-region', name: '文化区与产业区', grade: 11, pre: ['geo-hum-region'] },
    ] },
  ] },
  '地理图册': { color: '#5EEAD4', clusters: [
    { name: '图册资源', points: [
      { id: 'gatlas-read', name: '专题地图阅读', grade: 7, pre: ['geo-map-read'] },
    ] },
  ] },
  '语文·书法练习指导': { color: '#F58BB0', clusters: [
    { name: '书法', points: [
      { id: 'callig-basic', name: '笔画与结构', grade: 2, pre: ['chi-lit-char'] },
      { id: 'callig-style', name: '书体欣赏', grade: 6, pre: ['callig-basic'] },
    ] },
  ] },
  '高等数学': { color: '#38BDF8', clusters: [
    { name: '高等数学', points: [
      { id: 'hm-limit', name: '极限与连续', grade: 13, pre: ['math-na-deriv'] },
      { id: 'hm-calc', name: '微积分学', grade: 13, pre: ['hm-limit'] },
      { id: 'hm-algebra', name: '线性代数', grade: 13, pre: ['math-na-quad'] },
    ] },
  ] },
};
