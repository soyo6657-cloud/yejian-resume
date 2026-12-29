/* 页见 · 应用脚本（无外部依赖；内容保存在本机 localStorage；对外提供 window.Qingjian 接口） */
(function () {
  'use strict';

  const STORAGE_KEY = 'qingjian.doc.v1';
  const UI_KEY = 'qingjian.ui.v1';
  const HIST_KEY = 'qingjian.history.v1';
  const HIST_MAX = 5;           // 本机最多同时保留 5 份自动存档，超出后覆盖最早的
  const HIST_WINDOW = 30000;    // 同一时间窗口内的连续编辑合并到最新一版；超过后另起一版
  const A4_W = 794;
  const A4_H = 1123;
  const ZONES = ['header', 'main', 'side'];
  const ZONE_LABEL = { header: '页眉', main: '主栏', side: '侧栏' };
  const TABS = ['content', 'style', 'check', 'guide', 'agent'];
  const DEFAULT_SITE_BASE = 'https://soyo6657-cloud.github.io/yejian-resume/'; // 非 http(s) 环境（如 Node 生成文档）使用的默认站点地址

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const uid = (p) => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const txt = (v) => String(v == null ? '' : v).trim();
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const pad2 = (n) => String(n).padStart(2, '0');

  /* ---------- 国际化快捷方式：界面文案随语言切换（zh / en），简历正文里的用户内容不翻译 ---------- */
const YJ_I18N = window.YJ_I18N || null;
const YJ_FILL = (s, v) => {
  if (v == null) return String(s == null ? '' : s);
  return String(s).replace(/\{(\d+)\}/g, (m, d) => {
    const x = Array.isArray(v) ? v[Number(d)] : (v && typeof v === 'object' ? v[d] : undefined);
    return x == null ? m : String(x);
  });
};
const YJ_T = (s, v) => (YJ_I18N ? YJ_I18N.t(s, v) : YJ_FILL(s, v));
const YJ_BLOCK = (s) => (YJ_I18N ? YJ_I18N.block(s) : s);
const YJ_EN = () => !!(YJ_I18N && YJ_I18N.isEn());

  const svg = (d) => '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  const ICON = {
    grip: '<svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden="true"><circle cx="5.5" cy="3.5" r="1.2"/><circle cx="10.5" cy="3.5" r="1.2"/><circle cx="5.5" cy="8" r="1.2"/><circle cx="10.5" cy="8" r="1.2"/><circle cx="5.5" cy="12.5" r="1.2"/><circle cx="10.5" cy="12.5" r="1.2"/></svg>',
    eye: svg('<path d="M1.5 8S4 3.5 8 3.5 14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z"/><circle cx="8" cy="8" r="2"/>'),
    eyeOff: svg('<path d="M2 2l12 12"/><path d="M6.3 4.1A6.7 6.7 0 0 1 8 3.5c4 0 6.5 4.5 6.5 4.5a11.7 11.7 0 0 1-2.2 2.8M9.9 11.8a6.6 6.6 0 0 1-1.9.3C4 12 1.5 8 1.5 8a11.5 11.5 0 0 1 2.6-3"/>'),
    up: svg('<path d="M4 10l4-4 4 4"/>'),
    down: svg('<path d="M4 6l4 4 4-4"/>'),
    copy: svg('<rect x="5.5" y="5.5" width="8" height="8" rx="1.5"/><path d="M10.5 5.5v-2A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 3 11h2"/>'),
    trash: svg('<path d="M2.5 4.5h11M6 4.5v-2h4v2M4 4.5l.6 8.5h6.8l.6-8.5"/>'),
    check: svg('<path d="M3 8.5l3.2 3.2L13 5"/>'),
    edit: svg('<path d="M11.2 2.8l2 2L6 12l-2.6.6L4 10l7.2-7.2Z"/>')
  };

  /* 联系方式图标：按字段 key 取线条图标，让版面更丰富 */
  const CONTACT_ICON = {
    phone: '<path d="M3.4 2.6h2.4l1 3.1-1.5 1.1a8.8 8.8 0 0 0 3.9 3.9l1.1-1.5 3.1 1v2.4a1.1 1.1 0 0 1-1.2 1.1A11.6 11.6 0 0 1 2.3 3.8a1.1 1.1 0 0 1 1.1-1.2Z"/>',
    email: '<rect x="1.8" y="3.3" width="12.4" height="9.4" rx="1.4"/><path d="M2.2 4.3 8 8.6l5.8-4.3"/>',
    city: '<path d="M8 14s4.6-4.1 4.6-7.7A4.6 4.6 0 0 0 3.4 6.3C3.4 9.9 8 14 8 14Z"/><circle cx="8" cy="6.3" r="1.6"/>',
    birth: '<rect x="2.2" y="3.4" width="11.6" height="10.2" rx="1.4"/><path d="M2.2 6.6h11.6M5.4 2v2.6M10.6 2v2.6"/>',
    politics: '<path d="M2.6 13.4h10.8M4 13.4V7.4h8v6M2.8 7.4 8 3l5.2 4.4"/>',
    degree: '<path d="M1.8 6.2 8 3.2l6.2 3L8 9.2 1.8 6.2Z"/><path d="M4.4 7.7v3.1c0 .8 1.6 1.6 3.6 1.6s3.6-.8 3.6-1.6V7.7"/>',
    wechat: '<path d="M6.3 3.2C3.9 3.2 2 4.8 2 6.7c0 1.1.6 2 1.6 2.7L3.2 11l1.9-1a5.6 5.6 0 0 0 1.2.1"/><path d="M10.2 6.7c2 0 3.6 1.3 3.6 2.9s-1.6 2.9-3.6 2.9a4.6 4.6 0 0 1-1-.1l-1.6 1 .4-1.6c-1-.5-1.4-1.3-1.4-2.2 0-1.6 1.6-2.9 3.6-2.9Z"/>',
    github: '<path d="M6.2 12.8c-2.6.8-3.1-1.3-4.3-1.6"/><path d="M9.8 12.8v-1.8a1.5 1.5 0 0 0-.4-1.2c1.4-.2 2.9-.7 2.9-3.1a2.4 2.4 0 0 0-.6-1.7 2.2 2.2 0 0 0-.1-1.7s-.5-.2-1.7.6a5.8 5.8 0 0 0-3 0c-1.2-.8-1.7-.6-1.7-.6a2.2 2.2 0 0 0-.1 1.7 2.4 2.4 0 0 0-.6 1.7c0 2.4 1.5 2.9 2.9 3.1a1.5 1.5 0 0 0-.4 1.1v1.8"/>',
    website: '<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c1.8 1.8 2.6 3.8 2.6 6S9.8 12.2 8 14c-1.8-1.8-2.6-3.8-2.6-6S6.2 3.8 8 2Z"/>'
  };

  /* ---------- 模块定义 ---------- */

  const PERIOD = [
    { k: 'start', label: '开始时间', placeholder: '如：2025.06', role: 'period' },
    { k: 'end', label: '结束时间', placeholder: '如：2025.09', role: 'periodEnd', present: true }
  ];
  const BULLETS = (label, placeholder) => ({ k: 'bullets', label: label, type: 'bullets', placeholder: placeholder || '每行一条', role: 'bullets', wide: true });

  const TYPES = {
    profile: {
      label: '基本信息', single: true, noTitle: true, zone: 'header',
      fields: [
        { k: 'name', label: '姓名', placeholder: '如：林夏', role: 'name' },
        { k: 'headline', label: '求职意向', placeholder: '如：产品运营实习生（可实习 4 个月）', role: 'headline' },
        { k: 'phone', label: '电话', placeholder: '138 0000 0000', role: 'contact', prefix: '电话' },
        { k: 'email', label: '邮箱', placeholder: 'name@example.com', role: 'contact', prefix: '邮箱' },
        { k: 'city', label: '城市', placeholder: '如：杭州', role: 'contact', prefix: '城市' },
        { k: 'birth', label: '出生年月', placeholder: '如：2005.06', role: 'contact', prefix: '出生年月' },
        { k: 'politics', label: '政治面貌', placeholder: '如：共青团员', role: 'contact', prefix: '政治面貌' },
        { k: 'degree', label: '学历', placeholder: '如：本科在读（大三）', role: 'contact', prefix: '学历' },
        { k: 'wechat', label: '微信', placeholder: '微信号', role: 'contact', prefix: '微信' },
        { k: 'github', label: 'GitHub / 作品集', placeholder: 'github.com/name', role: 'contact', prefix: 'GitHub' },
        { k: 'website', label: '个人主页', placeholder: 'https://', role: 'contact', prefix: '个人主页' },
        { k: 'photo', label: '证件照', type: 'photo', role: 'photo', wide: true }
      ]
    },
    education: {
      label: '教育背景', entryName: '教育经历', zone: 'main',
      fields: [
        { k: 'school', label: '学校', placeholder: '如：示例大学', role: 'title' },
        { k: 'major', label: '专业', placeholder: '如：市场营销', role: 'title2' },
        PERIOD[0], PERIOD[1],
        { k: 'degree', label: '学历 / 学位', placeholder: '如：本科 · 管理学学士', role: 'sub' },
        { k: 'gpa', label: 'GPA / 排名', placeholder: '如：GPA 3.8/4.0，专业前 10%', role: 'sub2' },
        { k: 'courses', label: '主修课程', type: 'textarea', placeholder: '如：消费者行为学、市场调研与预测、数据分析基础', role: 'meta', wide: true },
        BULLETS('补充要点', '每行一条，如：\n获国家奖学金（专业前 2%）\n担任课程助教，协助 60 名同学完成课题')
      ]
    },
    internship: {
      label: '实习经历', entryName: '实习经历', zone: 'main',
      fields: [
        { k: 'company', label: '公司 / 机构', placeholder: '如：云帆科技有限公司', role: 'title' },
        { k: 'city', label: '城市', placeholder: '如：上海', role: 'title2' },
        PERIOD[0], PERIOD[1],
        { k: 'role', label: '岗位', placeholder: '如：用户运营实习生', role: 'sub' },
        { k: 'dept', label: '部门 / 团队', placeholder: '如：社区增长组', role: 'sub2' },
        BULLETS('工作内容与成果', '每行一条，建议写成「动词 + 做法 + 结果」，并尽量带上数字')
      ]
    },
    project: {
      label: '项目经历', entryName: '项目', zone: 'main',
      fields: [
        { k: 'name', label: '项目名称', placeholder: '如：校园二手书循环平台', role: 'title' },
        { k: 'role', label: '担任角色', placeholder: '如：发起人 / 产品负责人', role: 'title2' },
        PERIOD[0], PERIOD[1],
        { k: 'tech', label: '工具 / 技术栈', placeholder: '如：Figma、问卷星、Excel', role: 'sub' },
        { k: 'link', label: '成果链接', placeholder: '如：https://', role: 'sub2' },
        BULLETS('项目描述与成果', '每行一条：做了什么、怎么做的、结果如何')
      ]
    },
    campus: {
      label: '校园经历', entryName: '校园经历', zone: 'main',
      fields: [
        { k: 'org', label: '组织 / 社团', placeholder: '如：校学生会', role: 'title' },
        { k: 'role', label: '职务', placeholder: '如：宣传部部长', role: 'title2' },
        PERIOD[0], PERIOD[1],
        { k: 'dept', label: '所属部门', placeholder: '如：宣传部', role: 'sub' },
        { k: 'scale', label: '规模 / 说明', placeholder: '如：统筹 30 人团队', role: 'sub2' },
        BULLETS('主要工作与成果')
      ]
    },
    skills: {
      label: '技能证书', entryName: '技能分组', zone: 'side',
      fields: [
        { k: 'label', label: '类别', placeholder: '如：语言 / 工具 / 证书', role: 'title' },
        { k: 'detail', label: '内容', placeholder: '如：英语 CET-6（586 分），可读写英文文档', role: 'detail', wide: true },
        BULLETS('补充要点（可选）')
      ]
    },
    awards: {
      label: '荣誉奖项', entryName: '奖项', zone: 'side',
      fields: [
        { k: 'title', label: '奖项名称', placeholder: '如：国家奖学金', role: 'title' },
        { k: 'date', label: '时间', placeholder: '如：2025.11', role: 'title2' },
        { k: 'issuer', label: '颁发单位', placeholder: '如：教育部', role: 'sub' },
        { k: 'level', label: '级别 / 说明', placeholder: '如：国家级 · 专业前 2%', role: 'sub2' }
      ]
    },
    summary: {
      label: '自我评价', single: true, zone: 'main',
      fields: [{ k: 'text', label: '内容', type: 'textarea', placeholder: '用 2–3 句话概括你的优势与求职动机，避免空泛的形容词', role: 'text', wide: true }]
    },
    custom: {
      label: '自定义模块', entryName: '条目', zone: 'main', multiple: true,
      fields: [
        { k: 'title', label: '标题', placeholder: '如：科研经历', role: 'title' },
        { k: 'title2', label: '副标题', placeholder: '如：第二作者', role: 'title2' },
        PERIOD[0], PERIOD[1],
        { k: 'sub', label: '补充', placeholder: '如：实验室 / 导师', role: 'sub' },
        { k: 'sub2', label: '补充（右侧）', placeholder: '如：SCI 二区', role: 'sub2' },
        BULLETS('要点')
      ]
    }
  };

  /* ---------- 样式系统 ---------- */

  const DEFAULT_STYLE = {
    template: 'classic',
    layout: 'one',
    timelineSort: 'date',
    skillTag: 0,
    sidePos: 'left',
    sideWidth: 32,
    decos: [],
    headerStyle: 'plain',
    titleStyle: 'line',
    titleScale: 1.1,
    entryStyle: 'plain',
    bullet: 'disc',
    font: 'sans',
    accent: '#1f3a8a',
    ink: '#1b1e23',
    paperColor: '#ffffff',
    fontSize: 14,
    lineHeight: 1.6,
    nameScale: 1.9,
    marginX: 44,
    marginY: 44,
    blockGap: 16,
    entryGap: 10,
    photoShape: 'square',
    photoSize: 90,
    contactIcon: 0,
    measure: 0,
    watermark: 0,
    watermarkText: '',
    paperTexture: 'none',
    sketch: 0,
    customCss: ''
  };

  const STYLE_RANGES = {
    sideWidth: [24, 42, 1], titleScale: [1, 1.35, 0.05], fontSize: [12, 16, 1], lineHeight: [1.35, 1.9, 0.05],
    nameScale: [1.4, 2.4, 0.1], marginX: [28, 64, 2], marginY: [24, 64, 2], blockGap: [8, 28, 1], entryGap: [4, 18, 1], photoSize: [70, 130, 5],
    measure: [0, 48, 1]
  };
  const STYLE_OPTIONS = {
    template: ['classic', 'compact', 'twocol', 'serif', 'banner', 'minimal', 'editorial', 'fresh', 'business', 'academic', 'creative', 'timeline', 'cards', 'ivy', 'ats', 'tech', 'bank', 'pm', 'campus', 'gov', 'bold', 'dark', 'gutter', 'restrained', 'primary', 'grayblock', 'grain', 'sketch', 'keyword', 'origin', ''],
    layout: ['one', 'two', 'timeline', 'grid', 'free'],
    timelineSort: ['date', 'manual'],
    sidePos: ['left', 'right', 'top'],
    headerStyle: ['plain', 'split', 'center', 'banner', 'tint', 'rule', 'leftbar'],
    titleStyle: ['line', 'bar', 'box', 'band', 'tint', 'center', 'number', 'plain', 'caps', 'shade', 'dot', 'gutter'],
    entryStyle: ['plain', 'row', 'card', 'timeline'],
    bullet: ['disc', 'dash', 'square', 'check', 'chevron', 'none'],
    font: ['sans', 'serif', 'kai'],
    photoShape: ['square', 'round', 'none'],
    paperTexture: ['none', 'grain', 'laid']
  };
  /* 取值为数字的开关型样式（面板按钮回传的是字符串，这里统一转成数字） */
  const STYLE_FLAGS = { contactIcon: [0, 1, 2], watermark: [0, 1], sketch: [0, 1] };
  const STYLE_FLAG_HINT = {
    contactIcon: '联系方式图标：0 关 / 1 图标代替小标题 / 2 图标并保留小标题',
    watermark: '名字彩蛋水印：0 关 / 1 开',
    sketch: '手绘线框：0 关 / 1 开'
  };
  const NUMERIC_STYLE_KEYS = Object.keys(DEFAULT_STYLE).filter((k) => typeof DEFAULT_STYLE[k] === 'number');
  const RANGE_FMT = { measure: (v) => (Number(v) ? v + ' 字' : '不限') };
  const rangeText = (k, v, unit) => (RANGE_FMT[k] ? RANGE_FMT[k](v) : v + (unit || ''));
  const COLOR_KEYS = ['accent', 'ink', 'paperColor'];
  const MAX_CSS = 6000;
  const TITLE_LABEL = { line: '下划线', bar: '色条', box: '色块', band: '通栏色带', tint: '色带', center: '居中', number: '编号', plain: '极简', caps: '小标题', shade: '浅灰底', dot: '圆点', gutter: '左栏标题' };
  const HEADER_LABEL = { plain: '常规', split: '分栏', center: '居中', banner: '横幅', tint: '浅底', rule: '下划线', leftbar: '左侧色条' };
  const BLOCK_TITLE_STYLES = ['inherit'].concat(Object.keys(TITLE_LABEL));
  const LAYOUT_HINT = {
    one: '单栏：模块从上到下依次排列，页眉在最上方。',
    two: '双栏：把模块拖进侧栏即可分栏，在纸张上可以直接跨栏拖动；侧栏位置可选左、右或上方。',
    timeline: '时间线：日期在左、节点在右；条目默认按时间排序，在纸张上按住条目可以拖到其他模块。',
    grid: '卡片网格：两列排布；拖到卡片的左半边排到它前面，右半边排到后面，每个模块可设半宽或整宽。',
    free: '自由拖拽：像编辑 PDF 一样，在纸张上直接按住任意模块拖动位置；拖右下角控制点改宽度，方向键微调（Shift 加速），可多选一起拖。'
  };
  const FREE_MIN_W = 100;
  const FREE_MAX_Y = 6000;
  const FREE_LIMIT_X = 794;
  const ACCENTS = ['#1f3a8a', '#0f766e', '#7c2d12', '#111827', '#b91c1c', '#6d28d9', '#0369a1', '#a16207'];
  const INKS = ['#1b1e23', '#111827', '#3f3a36', '#1f2937'];
  const PAPERS = ['#ffffff', '#fbf8f1', '#f5f7fa', '#fdf6f0'];

  /* ---------- 装饰与色块 ---------- */

  const DECO_KINDS = {
    side: { label: '侧栏色块', hint: '铺满侧栏，并自动延伸到主栏内容的底部' },
    header: { label: '页眉色块', hint: '铺满页眉区域，联系方式与姓名会留在色块内' },
    band: { label: '横向色带', hint: '贴在纸张顶部或底部的通栏色带' },
    bar: { label: '页面竖条', hint: '沿纸张左侧或右侧的通栏竖条' },
    block: { label: '自由色块', hint: '按百分比定位，可以放在纸张任意位置' }
  };
  const DECO_ORDER = ['side', 'header', 'band', 'bar', 'block'];
  const DECO_LIMIT = 12;
  const DECO_RANGES = {
    alpha: [20, 100, 5, '%'], radius: [0, 20, 1, 'px'],
    height: [2, 60, 1, 'px'], width: [2, 40, 1, 'px'],
    x: [0, 100, 1, '%'], y: [0, 100, 1, '%'], w: [4, 100, 1, '%'], h: [2, 100, 1, '%']
  };

  function hexRgb(hex) {
    const n = parseInt(String(hex || '').replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function isDarkHex(hex) {
    const ch = hexRgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2] < 0.4;
  }

  function decoFill(d) {
    if (Number(d.alpha) >= 100) return d.color;
    const c = hexRgb(d.color);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (Number(d.alpha) / 100).toFixed(2) + ')';
  }

  function decoComposite(d, paperColor) {
    return mixHex(d.color, paperColor, 1 - Number(d.alpha) / 100);
  }

  function defaultDeco(kind) {
    const base = { id: uid('deco'), kind: kind, on: true, color: '#1e293b', alpha: 100, radius: 0 };
    if (kind === 'side') return Object.assign(base, { alpha: 100, radius: 4 });
    if (kind === 'header') return Object.assign(base, { alpha: 100, radius: 4 });
    if (kind === 'band') return Object.assign(base, { at: 'top', height: 12 });
    if (kind === 'bar') return Object.assign(base, { at: 'left', width: 8, radius: 0 });
    return Object.assign(base, { x: 0, y: 0, w: 100, h: 100, alpha: 20, radius: 0 });
  }

  function clampDeco(v, key) {
    const r = DECO_RANGES[key];
    const n = Number(v);
    if (!isFinite(n)) return r[0];
    return Math.round(Math.min(r[1], Math.max(r[0], n)));
  }

  function sanitizeDeco(d) {
    if (!d || typeof d !== 'object' || !DECO_KINDS[d.kind]) return null;
    const out = {
      id: txt(d.id) || uid('deco'),
      kind: d.kind,
      on: d.on !== false,
      color: /^#[0-9a-fA-F]{6}$/.test(d.color) ? d.color.toLowerCase() : '#1e293b',
      alpha: clampDeco(d.alpha == null ? 100 : d.alpha, 'alpha'),
      radius: clampDeco(d.radius == null ? 0 : d.radius, 'radius')
    };
    if (d.ink === 'light' || d.ink === 'dark') out.ink = d.ink;
    else if (/^#[0-9a-fA-F]{6}$/.test(d.ink || '')) out.ink = d.ink.toLowerCase();
    if (d.kind === 'band') {
      out.at = d.at === 'bottom' ? 'bottom' : 'top';
      out.height = clampDeco(d.height == null ? 12 : d.height, 'height');
    } else if (d.kind === 'bar') {
      out.at = d.at === 'right' ? 'right' : 'left';
      out.width = clampDeco(d.width == null ? 8 : d.width, 'width');
    } else if (d.kind === 'block') {
      out.x = clampDeco(d.x == null ? 0 : d.x, 'x');
      out.y = clampDeco(d.y == null ? 0 : d.y, 'y');
      out.w = clampDeco(d.w == null ? 100 : d.w, 'w');
      out.h = clampDeco(d.h == null ? 20 : d.h, 'h');
    }
    return out;
  }

  function sanitizeDecos(v) {
    return (Array.isArray(v) ? v : []).map(sanitizeDeco).filter(Boolean).slice(0, DECO_LIMIT);
  }

  function decoOf(kind, s) {
    return (s.decos || []).find((d) => d.on && d.kind === kind) || null;
  }

  const TEMPLATES = [
    { id: 'classic', name: '经典单栏', desc: '稳妥通用，适合大多数岗位', style: {} },
    { id: 'compact', name: '紧凑单栏', desc: '内容多也能压进一页', style: { titleStyle: 'plain', accent: '#0f766e', fontSize: 13, lineHeight: 1.5, nameScale: 1.7, marginX: 36, marginY: 32, blockGap: 10, entryGap: 6 } },
    { id: 'twocol', name: '双栏侧边', desc: '技能与奖项收进侧栏，主栏只放经历', style: { layout: 'two', sidePos: 'left', sideWidth: 30, titleStyle: 'bar', accent: '#111827', contactIcon: 1, fontSize: 13, lineHeight: 1.6, marginX: 40, marginY: 38, blockGap: 15, entryGap: 9 } },
    { id: 'serif', name: '书卷单栏', desc: '宋体气质，适合学术与文职', style: { headerStyle: 'center', titleStyle: 'box', font: 'serif', accent: '#7c2d12', lineHeight: 1.65, marginX: 46, marginY: 46 } },
    { id: 'banner', name: '墨色横幅', desc: '黑色抬头色块，克制而有分量', style: { headerStyle: 'banner', titleStyle: 'caps', accent: '#111827', ink: '#111827', nameScale: 2.0 } },
    { id: 'minimal', name: '极简留白', desc: '黑白灰，适合互联网与设计', style: { headerStyle: 'split', titleStyle: 'plain', accent: '#111827', ink: '#111827', bullet: 'dash', fontSize: 13, lineHeight: 1.7, nameScale: 2.1, marginX: 56, marginY: 52, blockGap: 20, entryGap: 12 } },
    { id: 'editorial', name: '纸纹衬线', desc: '米白横纹纸 + 编号标题，像一份刊物', style: { headerStyle: 'center', titleStyle: 'number', font: 'serif', accent: '#111827', paperColor: '#fbf8f1', paperTexture: 'laid', bullet: 'dash', marginX: 48, marginY: 46 } },
    { id: 'fresh', name: '浅底侧栏', desc: '浅灰侧栏放技能与奖项，主栏放经历', style: { layout: 'two', sidePos: 'left', sideWidth: 32, decos: [{ kind: 'side', color: '#f3f4f6', alpha: 100, radius: 4 }], headerStyle: 'plain', titleStyle: 'bar', accent: '#0f766e', contactIcon: 1, photoShape: 'square', photoSize: 92, fontSize: 13, lineHeight: 1.6, marginX: 38, marginY: 38 } },
    { id: 'business', name: '商务深色', desc: '黑色抬头 + 小标题横线，适合金融与国企', style: { headerStyle: 'banner', titleStyle: 'caps', accent: '#111827', ink: '#111827', marginX: 44, marginY: 44 } },
    { id: 'academic', name: '楷体学术', desc: '楷体居中，适合教育与科研', style: { headerStyle: 'center', titleStyle: 'center', font: 'kai', accent: '#374151', bullet: 'square', lineHeight: 1.7, marginX: 50, marginY: 48 } },
    { id: 'creative', name: '纸纹时间线', desc: '米白纸纹，经历沿时间轴展开', style: { layout: 'timeline', headerStyle: 'split', titleStyle: 'plain', accent: '#1c1917', paperColor: '#fbf8f1', paperTexture: 'grain', contactIcon: 1, bullet: 'dash' } },
    { id: 'timeline', name: '时间线', desc: '日期在左、节点在右，黑灰配色', style: { layout: 'timeline', titleStyle: 'plain', accent: '#111827', bullet: 'dash' } },
    { id: 'cards', name: '卡片网格', desc: '两列卡片，可设半宽或整宽', style: { layout: 'grid', titleStyle: 'plain', accent: '#111827', fontSize: 13, lineHeight: 1.55, marginX: 40, marginY: 40, blockGap: 14, entryGap: 8 } },
    { id: 'ivy', name: '藤校经典', desc: '居中衬线姓名，小标题加细线', style: { headerStyle: 'center', titleStyle: 'caps', font: 'serif', accent: '#111827', ink: '#111827', bullet: 'dash', photoShape: 'none', fontSize: 13, lineHeight: 1.55, nameScale: 2, marginX: 50, marginY: 48, blockGap: 15, entryGap: 9 } },
    { id: 'ats', name: '解析友好', desc: '单栏无装饰，便于网申系统解析', style: { titleStyle: 'shade', accent: '#1f2937', ink: '#1f2937', photoShape: 'none', fontSize: 13, lineHeight: 1.55, marginX: 42, marginY: 38, blockGap: 14, entryGap: 8 } },
    { id: 'tech', name: '互联网技术', desc: '紧凑单栏，技能以标签呈现', style: { headerStyle: 'rule', titleStyle: 'line', skillTag: 1, accent: '#0f172a', photoShape: 'none', fontSize: 13, lineHeight: 1.5, nameScale: 1.8, marginX: 38, marginY: 34, blockGap: 12, entryGap: 7 } },
    { id: 'bank', name: '投行咨询', desc: '衬线密排一页，标题带引导线', style: { titleStyle: 'caps', entryStyle: 'row', font: 'serif', accent: '#111111', ink: '#111111', bullet: 'dash', photoShape: 'none', fontSize: 12, lineHeight: 1.45, nameScale: 1.8, marginX: 40, marginY: 34, blockGap: 10, entryGap: 6 } },
    { id: 'pm', name: '产品运营', desc: '技能与奖项置顶，强调成果', style: { layout: 'two', sidePos: 'top', headerStyle: 'leftbar', titleStyle: 'bar', skillTag: 1, accent: '#0f172a', contactIcon: 1, fontSize: 13, lineHeight: 1.55, marginX: 40, marginY: 38, blockGap: 14, entryGap: 8 } },
    { id: 'campus', name: '校招标准', desc: '带证件照，页眉分栏，黑灰配色', style: { headerStyle: 'split', titleStyle: 'line', accent: '#111827', contactIcon: 1, photoShape: 'square', photoSize: 95, fontSize: 13, lineHeight: 1.6, nameScale: 1.9, marginX: 40, marginY: 38, blockGap: 14, entryGap: 8 } },
    { id: 'gov', name: '机关国企', desc: '宋体正式，浅底标题，附照片', style: { headerStyle: 'tint', titleStyle: 'shade', font: 'serif', accent: '#b91c1c', photoShape: 'square', photoSize: 100, fontSize: 13, lineHeight: 1.6, marginX: 42, marginY: 40, blockGap: 12, entryGap: 7 } },
    { id: 'bold', name: '醒目现代', desc: '左侧色条 + 色条标题，克制不花哨', style: { headerStyle: 'leftbar', titleStyle: 'bar', bullet: 'dash', accent: '#111827', fontSize: 13, lineHeight: 1.6, nameScale: 2, marginX: 44, marginY: 42, blockGap: 16, entryGap: 10 } },
    { id: 'dark', name: '深色侧栏', desc: '深色侧栏配浅色正文', style: { layout: 'two', sidePos: 'left', sideWidth: 33, decos: [{ kind: 'side', color: '#141414', alpha: 100, radius: 4 }], headerStyle: 'rule', titleStyle: 'caps', accent: '#141414', contactIcon: 1, fontSize: 13, lineHeight: 1.55, marginX: 40, marginY: 38, blockGap: 14, entryGap: 8 } },
    { id: 'gutter', name: '左栏标题', desc: '标题在左、内容在右的经典分栏式', style: { titleStyle: 'gutter', bullet: 'check', accent: '#0f766e', photoShape: 'none', fontSize: 13, lineHeight: 1.6, marginX: 44, marginY: 42, blockGap: 16, entryGap: 9 } },
    { id: 'restrained', name: '克制单栏', desc: '单行不超过 34 字，只有黑白灰', style: { headerStyle: 'rule', titleStyle: 'caps', accent: '#111827', ink: '#111827', bullet: 'dash', contactIcon: 1, measure: 34, photoShape: 'square', photoSize: 88, fontSize: 14, lineHeight: 1.7, marginX: 52, marginY: 46, blockGap: 18, entryGap: 11 } },
    { id: 'primary', name: '主次分栏', desc: '窄侧栏放关键信息，主栏放经历，不对半', style: { layout: 'two', sidePos: 'right', sideWidth: 28, decos: [{ kind: 'side', color: '#f3f4f6', alpha: 100, radius: 4 }], headerStyle: 'split', titleStyle: 'plain', accent: '#111827', ink: '#111827', bullet: 'dash', contactIcon: 1, fontSize: 13, lineHeight: 1.6, marginX: 40, marginY: 38, blockGap: 15, entryGap: 9 } },
    { id: 'grayblock', name: '灰阶色块', desc: '浅灰色块区分模块，只有黑白灰', style: { headerStyle: 'tint', titleStyle: 'shade', accent: '#111827', ink: '#111827', bullet: 'square', photoShape: 'square', photoSize: 90, fontSize: 13, lineHeight: 1.6, marginX: 42, marginY: 40, blockGap: 14, entryGap: 8 } },
    { id: 'grain', name: '深色纸纹', desc: '深色纸面 + 一点暖金强调，印象深刻', style: { paperColor: '#14161a', ink: '#f3f4f6', accent: '#d8a657', headerStyle: 'rule', titleStyle: 'caps', bullet: 'dash', paperTexture: 'grain', watermark: 1, contactIcon: 1, photoShape: 'square', photoSize: 88, fontSize: 13, lineHeight: 1.65, marginX: 46, marginY: 44, blockGap: 16, entryGap: 10 } },
    { id: 'sketch', name: '手绘线框', desc: '虚线框与手写感标题，适合设计类', style: { font: 'kai', headerStyle: 'plain', titleStyle: 'plain', accent: '#1f2937', ink: '#1f2937', bullet: 'dash', sketch: 1, contactIcon: 1, photoShape: 'square', photoSize: 92, fontSize: 14, lineHeight: 1.7, marginX: 46, marginY: 44, blockGap: 18, entryGap: 12 } },
    { id: 'keyword', name: '名字彩蛋', desc: '留白处用姓名首字做低对比装饰', style: { headerStyle: 'split', titleStyle: 'line', accent: '#111827', ink: '#111827', bullet: 'dash', watermark: 1, contactIcon: 1, photoShape: 'square', photoSize: 90, fontSize: 13, lineHeight: 1.65, nameScale: 2.1, marginX: 48, marginY: 46, blockGap: 18, entryGap: 11 } }
  ];

  function styleWithDefaults(partial) {
    const out = Object.assign({}, DEFAULT_STYLE, partial || {});
    out.decos = sanitizeDecos(clone(out.decos));
    return out;
  }

  const templateStyle = (t) => styleWithDefaults(Object.assign({}, t.style, { template: t.id }));

  function cleanCss(css) {
    return String(css || '')
      .replace(/@import[^;]*;?/gi, '')
      .replace(/@charset[^;]*;?/gi, '')
      .replace(/url\s*\([^)]*\)/gi, 'none')
      .trim();
  }

  function scopeCss(css, sel) {
    const clean = cleanCss(css);
    if (!clean) return '';
    const target = sel || '#paper';
    if (typeof CSSScopeRule !== 'undefined') return '@scope (' + target + ') {' + clean + '}';
    return sel ? '' : clean; // 不支持 @scope 的旧浏览器只给主纸张用未加作用域的样式
  }

  function sanitizeStyle(s) {
    const out = {};
    if (!s || typeof s !== 'object') return out;
    Object.keys(DEFAULT_STYLE).forEach((k) => {
      const v = s[k];
      if (STYLE_RANGES[k]) {
        if (typeof v !== 'number' && !(typeof v === 'string' && v !== '')) return;
        const n = Number(v);
        if (!isFinite(n)) return;
        const r = STYLE_RANGES[k];
        out[k] = Number((Math.round(Math.min(r[1], Math.max(r[0], n)) / r[2]) * r[2]).toFixed(2));
      } else if (COLOR_KEYS.indexOf(k) >= 0) {
        if (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)) out[k] = v;
      } else if (k === 'decos') {
        if (Array.isArray(v)) out[k] = sanitizeDecos(v);
      } else if (k === 'skillTag') {
        const n = Number(v);
        if (v === true || v === false) out[k] = v ? 1 : 0;
        else if ((typeof v === 'number' || typeof v === 'string') && v !== '' && isFinite(n) && Math.floor(n) === n && n >= 0 && n <= 1) out[k] = n;
      } else if (STYLE_FLAGS[k]) {
        const n = Number(v);
        if ((typeof v === 'number' || typeof v === 'string') && v !== '' && isFinite(n) && STYLE_FLAGS[k].indexOf(n) >= 0) out[k] = n;
      } else if (k === 'watermarkText') {
        if (typeof v === 'string') out[k] = txt(v).slice(0, 4);
      } else if (k === 'customCss') {
        if (typeof v === 'string') out[k] = cleanCss(v).slice(0, MAX_CSS);
      } else if (STYLE_OPTIONS[k]) {
        if (typeof v === 'string' && STYLE_OPTIONS[k].indexOf(v) >= 0) out[k] = v;
      } else if (typeof v === 'string') {
        out[k] = v;
      }
    });
    /* 旧文档兼容：把 sideTint（0 无 / 1 浅色 / 2 深色）迁移成侧栏色块 */
    if (s.sideTint != null) {
      const tint = Number(s.sideTint) >= 2 ? 2 : (Number(s.sideTint) >= 1 ? 1 : 0);
      const layout = out.layout || s.layout;
      if (tint && !out.decos && layout === 'two') {
        out.decos = [sanitizeDeco({
          kind: 'side',
          color: out.accent || DEFAULT_STYLE.accent,
          alpha: tint === 2 ? 100 : 13,
          radius: 4
        })];
      }
    }
    return out;
  }

  function defaultBlockStyle() { return { title: 'inherit', tint: 0, gapTop: 0, span: 1 }; }

  /* 自由拖拽：模块在纸张内容区内的位置（像素，原点为内容区左上角） */
  function sanitizeFree(v) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const nx = Number(v.x), ny = Number(v.y), nw = Number(v.w);
    if (!isFinite(nx) && !isFinite(ny) && !isFinite(nw)) return null;
    const w = isFinite(nw) ? Math.round(Math.min(FREE_LIMIT_X, Math.max(FREE_MIN_W, nw))) : 380;
    const x = isFinite(nx) ? Math.round(Math.min(900, Math.max(60 - w, nx))) : 0;
    const y = isFinite(ny) ? Math.round(Math.min(FREE_MAX_Y, Math.max(0, ny))) : 0;
    return { x: x, y: y, w: w };
  }

  function freeContentW(s) { return Math.max(200, A4_W - 2 * (s.marginX || 44)); }

  function freePosOf(b, s) {
    const f = sanitizeFree(b && b.free);
    if (f) return f;
    return { x: 0, y: 0, w: freeContentW(s || current().style) };
  }

  function sanitizeBlockStyle(s) {
    const out = defaultBlockStyle();
    if (!s || typeof s !== 'object') return out;
    if (BLOCK_TITLE_STYLES.indexOf(s.title) >= 0) out.title = s.title;
    out.tint = s.tint ? 1 : 0;
    const g = Number(s.gapTop);
    out.gapTop = isFinite(g) ? Math.max(0, Math.min(48, Math.round(g))) : 0;
    out.span = s.span === 2 || s.span === '2' ? 2 : 1;
    return out;
  }

  /* 基本信息里被关掉小标题的字段（只允许带 prefix 的联系方式字段） */
  function sanitizeLabelOff(v) {
    if (!Array.isArray(v)) return [];
    const allowed = TYPES.profile.fields.filter((f) => f.prefix).map((f) => f.k);
    return v.filter((k, i) => typeof k === 'string' && allowed.indexOf(k) >= 0 && v.indexOf(k) === i);
  }

  /* 自定义的小标题名字，如把「电话」改成「手机」 */
  function sanitizeLabels(v) {
    const out = {};
    if (!v || typeof v !== 'object') return out;
    TYPES.profile.fields.filter((f) => f.prefix).forEach((f) => {
      const name = txt(v[f.k]);
      if (name && name !== f.prefix) out[f.k] = name.slice(0, 12);
    });
    return out;
  }

  function profilePrefix(b, f) {
    const custom = b.labels && typeof b.labels[f.k] === 'string' ? b.labels[f.k] : '';
    return custom || f.prefix;
  }

  /* 基本信息里的附加信息（如「基本信息：」「年龄：20」）：导入 PDF 时保留头部未映射的文字 */
  function sanitizeExtras(v) {
    return (Array.isArray(v) ? v : []).map((x) => {
      if (!x || typeof x !== 'object') return null;
      const label = txt(x.label).slice(0, 8);
      const value = txt(x.value).slice(0, 60);
      if (!label && !value) return null;
      return { label: label, value: value };
    }).filter(Boolean).slice(0, 8);
  }

  /* 基本信息里的页眉小标签（如斜切的「个人简历」） */
  function sanitizeBadge(v) {
    if (!v || typeof v !== 'object') return null;
    const text = txt(v.text).slice(0, 8);
    if (!text) return null;
    return { text: text, color: /^#[0-9a-fA-F]{6}$/.test(v.color || '') ? String(v.color).toLowerCase() : '' };
  }

  function mixHex(a, b, t) {
    const pa = [1, 3, 5].map((i) => parseInt(a.substr(i, 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.substr(i, 2), 16));
    return '#' + pa.map((v, i) => ('0' + Math.round(v + (pb[i] - v) * t).toString(16)).slice(-2)).join('');
  }

  /* ---------- 数据模型 ---------- */

  let doc = { version: 2, activeId: '', resumes: [] };
  let ui = { selected: '', canvasSel: '', canvasSelIds: [], tab: 'content', zoom: 1, fit: true, mobile: 'edit', tplCat: 'all', wOutline: 268, wEditor: 420, cOutline: false, cEditor: false, fold: {}, efold: {}, sg: [], theme: '' };
  let catMovedAt = 0;
  let selIds = [];
  let selAnchor = '';
  let selMode = false;
  let histItems = [];
  let histRestoreBusy = false;

  /* 折叠状态：条目按「模块类型 + 序号」记录（模块 id 可能重建），样式分组按名称记录 */
  function foldOn(type, i) { return !!(ui.fold && ui.fold[type + ':' + i]); }
  function setFold(type, i, on) {
    if (!ui.fold) ui.fold = {};
    const k = type + ':' + i;
    if (on) ui.fold[k] = 1; else delete ui.fold[k];
    saveUi();
  }
  function sgOn(name) { return !!(ui.sg && ui.sg.indexOf(name) >= 0); }
  function setSg(name, on) {
    if (!ui.sg) ui.sg = [];
    const at = ui.sg.indexOf(name);
    if (on && at < 0) ui.sg.push(name);
    else if (!on && at >= 0) ui.sg.splice(at, 1);
    saveUi();
  }
  let undoStack = [];
  let hIndex = -1;
  let commitTimer = null;
  let saveTimer = null;
  let toastTimer = null;
  let emitTimer = null;
  let dragId = null;
  let dragZone = null;
  let photoTarget = '';
  const listeners = { change: [], switch: [] };

  function makeBlock(type) {
    const t = TYPES[type];
    return { id: uid('b'), type: type, title: '', zone: t.zone, visible: true, style: defaultBlockStyle(), entries: [{}] };
  }

  function blankResume(name) {
    return {
      id: uid('r'),
      name: name || '未命名简历',
      updatedAt: Date.now(),
      sample: false,
      style: styleWithDefaults(),
      blocks: ['profile', 'education', 'internship', 'project', 'campus', 'skills', 'awards', 'summary'].map(makeBlock)
    };
  }

  function sampleResume() {
    /* 示例内容跟随界面语言：英文界面用英文示例；用户改过任何字段后 sample 标记会被清掉，不再自动替换 */
    const E = (zh, en) => (YJ_EN() ? en : zh);
    const r = blankResume(E('示例简历', 'Sample resume'));
    r.sample = true;
    const set = (type, entries) => {
      const b = r.blocks.find((x) => x.type === type);
      if (b) b.entries = entries;
    };
    set('profile', [{
      name: E('林夏', 'Lin Xia'),
      headline: E('产品运营实习生（可实习 4 个月 · 每周 4 天）', 'Product Operations Intern (available 4 months · 4 days/week)'),
      phone: '138 0000 0000',
      email: 'linxia@example.com',
      city: E('杭州', 'Hangzhou'),
      birth: '2005.06',
      politics: E('共青团员', 'CYL Member'),
      degree: E('本科在读（大三）', 'Undergraduate (junior year)'),
      wechat: 'linxia_0606',
      github: 'github.com/linxia-demo',
      website: '',
      photo: ''
    }]);
    set('education', [{
      school: E('示例大学', 'Sample University'), major: E('市场营销', 'Marketing'), start: '2023.09', end: '2027.06',
      degree: E('本科 · 管理学学士', 'B.A. in Management'), gpa: E('GPA 3.8/4.0，专业前 10%', 'GPA 3.8/4.0, top 10%'),
      courses: E('消费者行为学、市场调研与预测、数据分析基础、品牌管理', 'Consumer Behavior, Market Research & Forecasting, Data Analysis, Brand Management'),
      bullets: E('获国家奖学金（专业前 2%）\n担任《市场调研》课程助教，协助 60 名同学完成课题', 'National Scholarship (top 2%)\nTeaching Assistant for Market Research, supported 60 students')
    }]);
    set('internship', [{
      company: E('云帆科技有限公司（示例）', 'Yunfan Technology (Sample)'), city: E('上海', 'Shanghai'), start: '2026.06', end: '2026.09',
      role: E('用户运营实习生', 'User Operations Intern'), dept: E('社区增长组', 'Community Growth'),
      bullets: E('负责 3 个校园社群的内容排期与活动通知，日均触达 1.2 万名用户\n策划「开学季打卡」活动，7 天新增活跃用户 8600 人，活动参与率提升 18%\n整理用户反馈 300 余条，输出 2 份需求文档并推动 3 项功能上线', 'Ran content calendars and event notices for 3 campus communities, reaching 12,000 users a day\nPlanned a back-to-school check-in campaign that added 8,600 active users in 7 days and lifted participation by 18%\nTriaged 300+ pieces of user feedback, wrote 2 requirement docs, and helped ship 3 features')
    }]);
    set('project', [{
      name: E('校园二手书循环平台', 'Campus Used-Book Exchange'), role: E('发起人 / 产品负责人', 'Founder / Product Lead'), start: '2025.03', end: '2025.12',
      tech: E('问卷星、Figma、Excel', 'Wenjuanxing, Figma, Excel'), link: '',
      bullets: E('调研 420 名同学的书本处理痛点，确定「按课程码匹配」的核心流程\n设计并上线小程序原型，学期内促成 1200 余本教材流转，减少浪费约 1.8 万元\n带领 5 人小组完成推广，单学期注册用户突破 3000 人', 'Surveyed 420 students on how they handle used textbooks and defined a course-code matching flow\nDesigned and launched a mini-program prototype that moved 1,200+ textbooks in one semester, cutting waste by about ¥18,000\nLed a team of 5 on promotion; sign-ups passed 3,000 in a single semester')
    }]);
    set('campus', [{
      org: E('校学生会', 'Student Union'), role: E('宣传部部长', 'Head of Publicity'), start: '2024.09', end: '2025.06',
      dept: E('宣传部', 'Publicity Department'), scale: E('统筹 30 人团队', 'Led a 30-person team'),
      bullets: E('统筹迎新晚会、歌手大赛等 6 场校级活动的宣传物料与推文排期\n改版官方公众号栏目，单篇平均阅读量由 1800 提升至 4200', 'Coordinated promo materials and post schedules for 6 university events, including the welcome gala and singing contest\nRevamped the official WeChat account columns, lifting average reads per post from 1,800 to 4,200')
    }]);
    set('skills', [
      { label: E('语言', 'Language'), detail: E('英语 CET-6（586 分），可流畅读写英文文档', 'English CET-6 (586), reads and writes technical docs fluently') },
      { label: E('工具', 'Tools'), detail: E('Excel（数据透视表）、PPT、Figma、剪映', 'Excel (pivot tables), PowerPoint, Figma, CapCut') },
      { label: E('证书', 'Certificates'), detail: E('普通话二级甲等、全国计算机二级', 'Mandarin Grade 2A, NCRE Level 2') }
    ]);
    set('awards', [
      { title: E('国家奖学金', 'National Scholarship'), date: '2025.11', issuer: E('教育部', 'Ministry of Education'), level: E('国家级 · 专业前 2%', 'National · Top 2%') },
      { title: E('「挑战杯」创业计划竞赛省级金奖', '"Challenge Cup" Business Plan Contest, Provincial Gold'), date: '2025.05', issuer: E('省教育厅', 'Provincial Education Department'), level: E('省级 · 团队负责人', 'Provincial · Team Lead') }
    ]);
    set('summary', [{
      text: E('有 1 段互联网用户运营实习和 1 个从 0 到 1 的校园项目经历，习惯用数据衡量效果；沟通推进能力强，能快速上手内容排期、活动策划与用户反馈整理。', 'One user-operations internship in tech and one campus project built from scratch; used to measuring results with data, strong at coordinating, and quick to pick up content scheduling, campaign planning, and user-feedback triage.')
    }]);
    return r;
  }

  function pickFields(t, obj) {
    const out = {};
    if (!obj || typeof obj !== 'object') return out;
    t.fields.forEach((f) => {
      const v = obj[f.k];
      if (typeof v === 'number' || typeof v === 'boolean') { out[f.k] = String(v); return; }
      if (typeof v !== 'string') return;
      if (f.type === 'photo') {
        if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(v)) out[f.k] = v;
      } else {
        out[f.k] = v;
      }
    });
    return out;
  }

  function applyBlockInput(b, val, warnings) {
    const t = TYPES[b.type];
    if (val == null) return;
    if (typeof val === 'string') {
      if (t.single) b.entries = [pickFields(t, { text: val })];
      else if (warnings) warnings.push(t.label + ' 需要数组或对象，已忽略字符串');
      return;
    }
    if (Array.isArray(val)) {
      if (t.single) {
        const joined = val.filter((x) => typeof x === 'string').join('\n');
        b.entries = [pickFields(t, { text: joined })];
      } else {
        b.entries = val.map((e) => pickFields(t, e));
        if (!b.entries.length) b.entries = [{}];
      }
      return;
    }
    if (typeof val !== 'object') return;
    if (txt(val.title)) b.title = txt(val.title);
    if (ZONES.indexOf(val.zone) >= 0) b.zone = val.zone;
    if (typeof val.visible === 'boolean') b.visible = val.visible;
    if (val.free && typeof val.free === 'object') { const f = sanitizeFree(val.free); if (f) b.free = f; }
    else if (val.free === null || val.free === false) delete b.free;
    if (val.style && typeof val.style === 'object') b.style = sanitizeBlockStyle(val.style);
    if (b.type === 'profile') {
      const lo = sanitizeLabelOff(val.labelOff);
      if (lo.length) b.labelOff = lo; else delete b.labelOff;
      const lb = sanitizeLabels(val.labels);
      if (Object.keys(lb).length) b.labels = lb; else delete b.labels;
      const ex = sanitizeExtras(val.extras);
      if (ex.length) b.extras = ex; else delete b.extras;
      const bd = sanitizeBadge(val.badge);
      if (bd) b.badge = bd; else delete b.badge;
      const hl = txt(val.headlineLabel).slice(0, 6);
      if (hl) b.headlineLabel = hl; else delete b.headlineLabel;
    }
    if (t.single) {
      b.entries = [pickFields(t, val)];
    } else if (Array.isArray(val.entries)) {
      b.entries = val.entries.map((e) => pickFields(t, e));
      if (!b.entries.length) b.entries = [{}];
    }
  }

  function blocksFromInternal(list, warnings) {
    const blocks = [];
    list.forEach((b) => {
      if (!b || !TYPES[b.type]) {
        if (b && warnings) warnings.push('忽略未知模块：' + (b && b.type));
        return;
      }
      const t = TYPES[b.type];
      const nb = {
        id: txt(b.id) || uid('b'),
        type: b.type,
        title: txt(b.title),
        zone: ZONES.indexOf(b.zone) >= 0 ? b.zone : t.zone,
        visible: b.visible !== false,
        style: sanitizeBlockStyle(b.style),
        entries: []
      };
      if (b.type === 'profile') {
        const lo = sanitizeLabelOff(b.labelOff);
        if (lo.length) nb.labelOff = lo;
        const lb = sanitizeLabels(b.labels);
        if (Object.keys(lb).length) nb.labels = lb;
        const ex = sanitizeExtras(b.extras);
        if (ex.length) nb.extras = ex;
        const bd = sanitizeBadge(b.badge);
        if (bd) nb.badge = bd;
        if (txt(b.headlineLabel)) nb.headlineLabel = txt(b.headlineLabel).slice(0, 6);
      }
      const fr = sanitizeFree(b.free);
      if (fr) nb.free = fr;
      (Array.isArray(b.entries) ? b.entries : []).forEach((e) => nb.entries.push(pickFields(t, e)));
      if (t.single) nb.entries = nb.entries.slice(0, 1);
      if (!nb.entries.length) nb.entries.push({});
      blocks.push(nb);
    });
    if (!blocks.some((b) => b.type === 'profile')) blocks.unshift(makeBlock('profile'));
    return blocks;
  }

  /* ---------- 画布元素层（PDF 版式 1:1 还原） ----------
   * 每个元素都是纸张上一个绝对定位的可编辑对象：文字 / 矩形 / 矢量路径 / 图片。
   * 坐标单位是纸张像素（A4 = 794 宽），原点在纸张左上角。
   */

  const CANVAS_EL_TYPES = { text: 1, rect: 1, path: 1, image: 1 };
  const CANVAS_LIMIT = 1200;
  const CANVAS_TEXT_MAX = 4000;
  const CANVAS_SRC_MAX = 4 * 1024 * 1024;
  const num2 = (v, d) => { const n = Number(v); return isFinite(n) ? Math.round(n * 100) / 100 : d; };

  function sanitizeCanvasEl(e) {
    if (!e || typeof e !== 'object' || !CANVAS_EL_TYPES[e.type]) return null;
    const x = num2(e.x, 0);
    const y = num2(e.y, 0);
    const w = Math.max(0, num2(e.w, 0));
    const h = Math.max(0, num2(e.h, 0));
    const out = { id: txt(e.id) || uid('ce'), type: e.type, x: x, y: y, w: w, h: h };
    // 层级：越大越靠上，缺省 0；是 0 时不写进数据，保持旧数据原样
    if (e.z != null && e.z !== '') {
      const z = Math.round(Number(e.z));
      if (isFinite(z) && z !== 0) out.z = Math.max(-999, Math.min(999, z));
    }
    if (e.type === 'text') {
      out.text = String(e.text == null ? '' : e.text).slice(0, CANVAS_TEXT_MAX);
      out.size = Math.min(200, Math.max(4, num2(e.size, 12)));
      out.color = /^#[0-9a-fA-F]{6}$/.test(e.color || '') ? String(e.color).toLowerCase() : '#222222';
      out.bold = !!e.bold;
      out.italic = !!e.italic;
      out.serif = !!e.serif;
    } else if (e.type === 'rect') {
      if (/^#[0-9a-fA-F]{6}$/.test(e.fill || '')) out.fill = String(e.fill).toLowerCase();
      if (/^#[0-9a-fA-F]{6}$/.test(e.stroke || '')) out.stroke = String(e.stroke).toLowerCase();
      if (e.stroke) out.strokeWidth = Math.min(40, Math.max(0, num2(e.strokeWidth, 1)));
      out.radius = Math.min(60, Math.max(0, num2(e.radius, 0)));
    } else if (e.type === 'path') {
      const d = String(e.d || '').replace(/[^MmLlCcZzHhVvSsQqTtAa0-9eE+\-.,\s]/g, '');
      if (!d) return null;
      out.d = d.slice(0, 20000);
      if (/^#[0-9a-fA-F]{6}$/.test(e.fill || '')) out.fill = String(e.fill).toLowerCase();
      if (/^#[0-9a-fA-F]{6}$/.test(e.stroke || '')) out.stroke = String(e.stroke).toLowerCase();
      if (e.stroke) out.strokeWidth = Math.min(40, Math.max(0, num2(e.strokeWidth, 1)));
    } else if (e.type === 'image') {
      const src = String(e.src || '');
      if (!/^data:image\/(png|jpeg|jpg|webp|gif);base64,/.test(src) || src.length > CANVAS_SRC_MAX) return null;
      out.src = src;
    }
    return out;
  }

  function sanitizeCanvas(c) {
    if (!c || typeof c !== 'object') return null;
    const list = (Array.isArray(c.elements) ? c.elements : []).map(sanitizeCanvasEl).filter(Boolean).slice(0, CANVAS_LIMIT);
    if (!list.length) return null;
    return { on: c.on !== false, elements: list };
  }

  function normalizeResume(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.blocks)) return null;
    const r = blankResume(txt(o.name) || '导入的简历');
    if (txt(o.id)) r.id = txt(o.id);
    r.updatedAt = Number(o.updatedAt) || Date.now();
    r.sample = !!o.sample;
    r.style = styleWithDefaults(sanitizeStyle(o.style));
    r.blocks = blocksFromInternal(o.blocks, []);
    const cv = sanitizeCanvas(o.canvas);
    if (cv) r.canvas = cv;
    const og = sanitizeOrigin(o.origin);
    if (og) r.origin = og;
    if (o.zoneManual) r.zoneManual = true;
    else adaptZonesForLayout(r, false);
    return r;
  }

  function toFriendly(r) {
    const out = { name: r.name, style: clone(r.style), blocks: {} };
    const custom = [];
    r.blocks.forEach((b) => {
      const t = TYPES[b.type];
      const meta = {};
      if (b.title) meta.title = b.title;
      if (b.zone !== t.zone) meta.zone = b.zone;
      if (!b.visible) meta.visible = false;
      if (b.type === 'profile' && Array.isArray(b.labelOff) && b.labelOff.length) meta.labelOff = b.labelOff.slice();
      if (b.type === 'profile' && b.labels && Object.keys(b.labels).length) meta.labels = clone(b.labels);
      if (b.type === 'profile' && Array.isArray(b.extras) && b.extras.length) meta.extras = clone(b.extras);
      if (b.type === 'profile' && b.badge && b.badge.text) meta.badge = clone(b.badge);
      if (b.type === 'profile' && txt(b.headlineLabel)) meta.headlineLabel = b.headlineLabel;
      if (b.free) meta.free = clone(b.free);
      const bs = b.style || defaultBlockStyle();
      if (bs.title !== 'inherit' || bs.tint || bs.gapTop || bs.span === 2) meta.style = clone(bs);
      const value = t.single ? Object.assign({}, meta, b.entries[0] || {}) : Object.assign({}, meta, { entries: clone(b.entries) });
      if (b.type === 'custom') custom.push(value); else out.blocks[b.type] = value;
    });
    if (custom.length) out.blocks.custom = custom;
    if (r.canvas && r.canvas.elements && r.canvas.elements.length) out.canvas = { on: r.canvas.on !== false, elements: clone(r.canvas.elements) };
    if (r.origin && r.origin.style) out.origin = { name: r.origin.name, desc: r.origin.desc, style: clone(r.origin.style) };
    return out;
  }

  function inputToResume(input) {
    if (typeof input === 'string') {
      try { input = JSON.parse(input); } catch (e) { throw new Error('JSON 解析失败：' + e.message); }
    }
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('简历数据必须是对象');
    const warnings = [];
    const r = blankResume(txt(input.name) || 'AI 生成的简历');
    if (input.origin && typeof input.origin === 'object') {
      const og = sanitizeOrigin(input.origin);
      if (og) r.origin = og;
    }
    if (input.style && typeof input.style === 'object') {
      r.style = styleWithDefaults(sanitizeStyle(input.style));
      const tplId = txt(input.style.template);
      if (tplId && !TEMPLATES.some((t) => t.id === tplId) && !(tplId === ORIGIN_ID && r.origin)) warnings.push('未知模板：' + tplId + '，已使用默认样式');
    }
    const blocksIn = input.blocks;
    if (Array.isArray(blocksIn)) {
      const list = blocksFromInternal(blocksIn, warnings);
      if (list.length) r.blocks = list;
    } else if (blocksIn && typeof blocksIn === 'object') {
      Object.keys(blocksIn).forEach((key) => {
        if (!TYPES[key]) { warnings.push('忽略未知模块：' + key); return; }
        const val = blocksIn[key];
        if (key === 'custom') {
          (Array.isArray(val) ? val : [val]).forEach((item) => {
            const b = makeBlock('custom');
            applyBlockInput(b, item, warnings);
            r.blocks.push(b);
          });
          return;
        }
        let b = r.blocks.find((x) => x.type === key);
        if (!b) { b = makeBlock(key); r.blocks.push(b); }
        applyBlockInput(b, val, warnings);
      });
    } else if (blocksIn != null) {
      throw new Error('blocks 必须是对象或数组');
    }
    if (input.canvas) {
      const cv = sanitizeCanvas(input.canvas);
      if (cv) r.canvas = cv;
      else warnings.push('画布元素无效或过大，已忽略');
    }
    return { resume: r, warnings: warnings };
  }

  /* ---------- 存取 ---------- */

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && Array.isArray(d.resumes)) {
          const list = d.resumes.map(normalizeResume).filter(Boolean);
          if (list.length) doc = { version: 2, activeId: txt(d.activeId), resumes: list };
        }
      }
    } catch (e) { /* 存储损坏时回退到示例 */ }
    try {
      const raw = localStorage.getItem(UI_KEY);
      if (raw) {
        const u = JSON.parse(raw);
        if (u && typeof u === 'object') Object.assign(ui, u);
      }
    } catch (e) { /* 忽略 */ }
    if (!doc.resumes.length) {
      const s = sampleResume();
      doc = { version: 2, activeId: s.id, resumes: [s] };
    }
    if (!doc.resumes.some((r) => r.id === doc.activeId)) doc.activeId = doc.resumes[0].id;
  }

  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
        setStatus('已自动保存到本机 ' + new Date().toLocaleTimeString('zh-CN', { hour12: false }));
      } catch (e) {
        setStatus('保存失败：浏览器存储空间不足');
        toast('保存失败，请先导出 JSON 备份');
      }
      recordSnapshot();
    }, 250);
  }

  function saveUi() {
    try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch (e) { /* 忽略 */ }
  }

  /* ---------- 自动存档：本地最多保留 5 份修改版本 ---------- */

  function loadHistory() {
    histItems = [];
    try {
      const raw = localStorage.getItem(HIST_KEY);
      if (!raw) return;
      const h = JSON.parse(raw);
      if (!h || !Array.isArray(h.items)) return;
      histItems = h.items.filter((it) => it && it.id && it.doc && Array.isArray(it.doc.resumes)).map((it) => ({
        id: txt(it.id),
        at: Number(it.at) || Date.now(),
        created: Number(it.created || it.at) || Date.now(),
        kind: it.kind === 'manual' ? 'manual' : 'auto',
        label: txt(it.label || ''),
        doc: it.doc
      })).slice(-HIST_MAX);
    } catch (e) { histItems = []; }
  }

  function writeHistory() {
    // 空间不足时从最早的存档开始丢弃，再重试，保证新存档能写进去
    for (let guard = 0; guard <= HIST_MAX; guard++) {
      try {
        localStorage.setItem(HIST_KEY, JSON.stringify({ version: 1, items: histItems }));
        return true;
      } catch (e) {
        if (!histItems.length) break;
        histItems.shift();
      }
    }
    try { localStorage.removeItem(HIST_KEY); } catch (e) { /* 忽略 */ }
    return false;
  }

  /* 写入一份快照：连续编辑在 HIST_WINDOW 内合并到最新一版，超过窗口另起一版；总数超过 HIST_MAX 覆盖最早一版 */
  function recordSnapshot(opts) {
    opts = opts || {};
    if (!doc || !Array.isArray(doc.resumes) || !doc.resumes.length) return null;
    const curJson = JSON.stringify(doc);
    if (histItems.some((it) => JSON.stringify(it.doc) === curJson)) return null;
    const now = Date.now();
    const last = histItems[histItems.length - 1];
    if (!opts.force && last && last.kind === 'auto' && !last.label && now - (last.created || last.at) < HIST_WINDOW) {
      last.doc = clone(doc);
      last.at = now;
      writeHistory();
      syncHistoryBadge();
      return last;
    }
    const item = { id: uid('h'), at: now, created: now, kind: opts.kind === 'manual' ? 'manual' : 'auto', label: txt(opts.label || ''), doc: clone(doc) };
    histItems.push(item);
    while (histItems.length > HIST_MAX) histItems.shift();
    if (!writeHistory()) return null;
    syncHistoryBadge();
    return item;
  }

  function ensureHistoryBaseline() {
    if (histItems.length) return;
    recordSnapshot({ force: true, kind: 'auto' });
  }

  function sanitizeRestoredDoc(raw) {
    try {
      if (!raw || !Array.isArray(raw.resumes)) return null;
      const list = raw.resumes.map(normalizeResume).filter(Boolean);
      if (!list.length) return null;
      let activeId = txt(raw.activeId);
      if (!list.some((r) => r.id === activeId)) activeId = list[0].id;
      return { version: 2, activeId: activeId, resumes: list };
    } catch (e) { return null; }
  }

  function activeResumeOf(d) {
    const list = (d && d.resumes) || [];
    return list.find((r) => r.id === d.activeId) || list[0] || null;
  }

  function templateNameOf(d) {
    const a = activeResumeOf(d);
    const id = a && a.style ? a.style.template : '';
    const t = TEMPLATES.find((x) => x.id === id);
    return t ? t.name : '经典单栏';
  }

  function blockNameOf(b) {
    if (!b) return YJ_T('模块');
    if (b.type === 'custom') return txt(b.title) || YJ_T('自定义模块');
    return (TYPES[b.type] && TYPES[b.type].label ? YJ_T(TYPES[b.type].label) : '') || txt(b.title) || YJ_T('模块');
  }

  /* 对比两个版本，用一句话说明改了什么 */
  function describeChange(prevDoc, curDoc) {
    if (!prevDoc) return YJ_T('当前保留的最早版本');
    const pRes = (prevDoc.resumes || []), cRes = (curDoc.resumes || []);
    const parts = [];
    if (cRes.length > pRes.length) {
      const added = cRes.filter((r) => !pRes.some((x) => x.id === r.id));
      parts.push(added.length ? YJ_T('新增简历「{0}」', [added[0].name || YJ_T('未命名')]) : YJ_T('新增简历'));
    } else if (cRes.length < pRes.length) {
      parts.push(YJ_T('删除简历'));
    }
    const pA = activeResumeOf(prevDoc), cA = activeResumeOf(curDoc);
    if (pA && cA) {
      if (pA.id !== cA.id) {
        parts.push(YJ_T('切换到「{0}」', [cA.name || YJ_T('未命名')]));
      } else {
        if ((pA.name || '') !== (cA.name || '')) parts.push(YJ_T('重命名为「{0}」', [cA.name || YJ_T('未命名')]));
        const ps = pA.style || {}, cs = cA.style || {};
        if (JSON.stringify(ps) !== JSON.stringify(cs)) {
          if (ps.template !== cs.template) parts.push(YJ_T('切换模板'));
          else if (ps.layout !== cs.layout) parts.push(YJ_T('切换版式'));
          else parts.push(YJ_T('调整样式'));
        }
        const pb = pA.blocks || [], cb = cA.blocks || [];
        const ids = pb.map((b) => b.id);
        cb.forEach((b) => { if (ids.indexOf(b.id) < 0) ids.push(b.id); });
        const changed = [];
        ids.forEach((id) => {
          const x = pb.find((b) => b.id === id), y = cb.find((b) => b.id === id);
          if (!x && y) changed.push(YJ_T('新增{0}', [blockNameOf(y)]));
          else if (x && !y) changed.push(YJ_T('移除{0}', [blockNameOf(x)]));
          else if (x && y && JSON.stringify(x) !== JSON.stringify(y)) changed.push(blockNameOf(y));
        });
        if (pb.map((b) => b.id).join(',') !== cb.map((b) => b.id).join(',')) changed.push(YJ_T('模块排序'));
        if (changed.length) {
          const list = changed.slice(0, 3).join(YJ_EN() ? ', ' : '、');
          parts.push(changed.length > 3 ? YJ_T('修改 {0} 等', [list]) : YJ_T('修改 {0}', [list]));
        }
      }
    }
    if (!parts.length) return YJ_T('更新内容');
    return parts.slice(0, 3).join(' · ');
  }

  function histTime(ts) {
    const d = new Date(ts), now = new Date();
    const hm = pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
    if (d.toDateString() === now.toDateString()) return YJ_T('今天 {0}', [hm]);
    const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return YJ_T('昨天 {0}', [hm]);
    if (YJ_EN()) {
      const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
      return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + ' ') + mon + ' ' + d.getDate() + ' ' + hm;
    }
    return (d.getFullYear() === now.getFullYear() ? '' : d.getFullYear() + '年') + (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + hm;
  }

  function histRel(ts) {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return YJ_T('刚刚');
    if (s < 3600) return YJ_T('{0} 分钟前', [Math.floor(s / 60)]);
    if (s < 86400) return YJ_T('{0} 小时前', [Math.floor(s / 3600)]);
    return YJ_T('{0} 天前', [Math.floor(s / 86400)]);
  }

  function currentHistoryId() {
    const curJson = JSON.stringify(doc);
    for (let i = histItems.length - 1; i >= 0; i--) {
      if (JSON.stringify(histItems[i].doc) === curJson) return histItems[i].id;
    }
    return '';
  }

  function renderHistoryModal() {
    if (!historyList) return;
    const curId = currentHistoryId();
    const rows = histItems.slice().reverse().map((it) => {
      const i = histItems.indexOf(it);
      const summary = describeChange(i > 0 ? histItems[i - 1].doc : null, it.doc);
      const cur = it.id === curId;
      const a = activeResumeOf(it.doc);
      const meta = [];
      if (a) meta.push(YJ_T('简历「{0}」', [a.name || YJ_T('未命名')]));
      meta.push(YJ_T('模板 {0}', [YJ_T(templateNameOf(it.doc))]));
      meta.push(YJ_T('模块 {0} 个', [(a && a.blocks) ? a.blocks.filter((b) => b.visible !== false).length : 0]));
      if ((it.doc.resumes || []).length > 1) meta.push(YJ_T('共 {0} 份简历', [it.doc.resumes.length]));
      const tags = [];
      if (cur) tags.push('<span class="hist__tag hist__tag--current">当前</span>');
      if (it.label) tags.push('<span class="hist__tag">' + esc(it.label) + '</span>');
      else if (!cur) tags.push('<span class="hist__tag">' + YJ_T(it.kind === 'manual' ? '手动保存' : '自动存档') + '</span>');
      const act = cur ? '' : '<button type="button" class="btn btn--sm hist__act" data-hist-restore="' + esc(it.id) + '" title="' + YJ_T('恢复到该版本前，会先把当前内容存为一版') + '">' + YJ_T('恢复') + '</button>';
      return '<div class="hist__item' + (cur ? ' is-current' : '') + '" data-hist-id="' + esc(it.id) + '">' +
        '<div class="hist__rail"><span class="hist__dot"></span></div>' +
        '<div class="hist__body">' +
          '<div class="hist__top"><strong>' + esc(histTime(it.at)) + '</strong><span class="hist__rel">' + esc(histRel(it.at)) + '</span>' + tags.join('') + '</div>' +
          '<p class="hist__desc">' + esc(summary) + '</p>' +
          '<div class="hist__meta">' + esc(meta.join(' · ')) + '</div>' +
        '</div>' + act + '</div>';
    }).join('');
    historyList.innerHTML = rows || '<div class="hist__empty">还没有版本记录。修改简历后会自动留存，最多保留最近 5 份；也可以点「立即存一版」手动存档。</div>';
    if (historyCount) {
      historyCount.textContent = YJ_T('已保留 {0} / {1} 份自动存档', [histItems.length, HIST_MAX]) + (histItems.length >= HIST_MAX ? YJ_T('（再存会覆盖最早的一版）') : '');
    }
    syncHistoryBadge();
  }

  function openHistoryModal() {
    if (!historyModal) return;
    renderHistoryModal();
    historyModal.hidden = false;
    if (historyClose) historyClose.focus();
  }

  function closeHistoryModal() {
    if (!historyModal || historyModal.hidden) return;
    historyModal.hidden = true;
    if (statusEl) statusEl.focus();
  }

  function syncHistoryBadge() {
    if (!historyBadge) return;
    historyBadge.textContent = histItems.length + ' / ' + HIST_MAX;
    const btn = $('#btn-history');
    if (btn) btn.title = YJ_T('自动存档 · 修改时间线（已保留 {0} / {1} 份），可回档', [histItems.length, HIST_MAX]);
  }

  function saveVersionNow(label) {
    const curJson = JSON.stringify(doc);
    const dup = histItems.find((it) => JSON.stringify(it.doc) === curJson);
    if (dup) return ok({ id: dup.id, duplicated: true, count: histItems.length, at: dup.at });
    const item = recordSnapshot({ force: true, kind: 'manual', label: label });
    if (!item) return fail('保存版本失败：浏览器存储空间不足');
    return ok({ id: item.id, duplicated: false, count: histItems.length, at: item.at });
  }

  function restoreHistoryItem(id) {
    const item = histItems.find((x) => x.id === id);
    if (!item) return fail('找不到这个版本，可能已被新存档覆盖');
    if (JSON.stringify(item.doc) === JSON.stringify(doc)) return fail('当前已经是这个版本');
    const target = sanitizeRestoredDoc(item.doc);
    if (!target) return fail('这个版本的数据已损坏，无法恢复');
    const at = item.at;
    // 恢复前先把当前内容备份成一版，避免误操作丢内容
    recordSnapshot({ force: true, kind: 'auto', label: '恢复前备份' });
    doc = target;
    ui.selected = '';
    selIds = [];
    selAnchor = '';
    selMode = false;
    ensureSelected();
    // 如果目标版本在备份时被挤出，重新把恢复后的内容记一版
    recordSnapshot({ force: true, kind: 'auto', label: '恢复的版本' });
    resetHistory();
    save();
    saveUi();
    renderAll();
    scheduleEmit();
    return ok({ id: id, at: at, label: histTime(at) });
  }

  function clearHistoryStore() {
    histItems = [];
    try { localStorage.removeItem(HIST_KEY); } catch (e) { /* 忽略 */ }
    syncHistoryBadge();
    return ok({ count: 0 });
  }

  const current = () => doc.resumes.find((r) => r.id === doc.activeId) || doc.resumes[0];
  const blockById = (id) => current().blocks.find((b) => b.id === id);

  function ensureSelected() {
    const r = current();
    if (!r.blocks.some((b) => b.id === ui.selected)) ui.selected = r.blocks.length ? r.blocks[0].id : '';
  }

  /* ---------- 撤销 / 重做 ---------- */

  function resetHistory() {
    undoStack = [JSON.stringify(current())];
    hIndex = 0;
    updateHistoryButtons();
  }

  function commit(now) {
    clearTimeout(commitTimer);
    const run = () => {
      const snap = JSON.stringify(current());
      if (undoStack[hIndex] === snap) return;
      undoStack = undoStack.slice(0, hIndex + 1);
      undoStack.push(snap);
      if (undoStack.length > 60) undoStack.shift();
      hIndex = undoStack.length - 1;
      updateHistoryButtons();
    };
    if (now) run(); else commitTimer = setTimeout(run, 400);
  }

  function stepHistory(delta) {
    clearTimeout(commitTimer);
    const j = hIndex + delta;
    if (j < 0 || j >= undoStack.length) return;
    hIndex = j;
    const snap = JSON.parse(undoStack[hIndex]);
    const i = doc.resumes.findIndex((x) => x.id === snap.id);
    if (i < 0) return;
    doc.resumes[i] = snap;
    ensureSelected();
    renderAll();
    save();
    scheduleEmit();
  }

  function updateHistoryButtons() {
    btnUndo.disabled = hIndex <= 0;
    btnRedo.disabled = hIndex >= undoStack.length - 1;
  }

  /* ---------- 变更入口 ---------- */

  function changed(structural) {
    current().updatedAt = Date.now();
    save();
    renderPreview();
    if (structural) {
      renderOutline();
      renderEditor();
      renderResumeSelect();
      if (ui.tab === 'style') renderStyle();
      if (ui.tab === 'agent') renderAgent();
    }
    if (ui.tab === 'check') renderCheck();
    commit(structural);
    scheduleEmit();
  }

  function markEdited() {
    const r = current();
    if (!r.sample) return;
    r.sample = false;
    const n = $('#sample-notice');
    if (n) n.remove();
  }

  function scheduleEmit() {
    clearTimeout(emitTimer);
    emitTimer = setTimeout(() => {
      const payload = { id: current().id, name: current().name, resume: toFriendly(current()) };
      (listeners.change || []).slice().forEach((fn) => { try { fn(payload); } catch (e) { /* 忽略监听器异常 */ } });
      try { window.postMessage(Object.assign({ source: 'qingjian', event: 'change' }, payload), '*'); } catch (e) { /* 忽略 */ }
    }, 200);
  }

  /* ---------- 渲染：简历选择、模块编排 ---------- */

  function renderResumeSelect() {
    const r = current();
    resumeSelect.innerHTML = doc.resumes.map((x) => '<option value="' + esc(x.id) + '"' + (x.id === r.id ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('');
    const nm = $('#doc-name');
    if (nm) nm.textContent = r.name;
    const cnt = $('#doc-count');
    if (cnt) cnt.textContent = doc.resumes.length;
    const list = $('#doc-list');
    if (!list) return;
    list.innerHTML = doc.resumes.map((x) => {
      const on = x.id === r.id;
      const meta = (x.blocks ? YJ_T('{0} 个模块', [x.blocks.length]) : '') + (x.updatedAt ? ' · ' + new Date(x.updatedAt).toLocaleDateString(YJ_EN() ? 'en-US' : 'zh-CN') : '');
      return '<button type="button" class="docitem' + (on ? ' is-on' : '') + '" role="option" aria-selected="' + (on ? 'true' : 'false') + '" data-doc-id="' + esc(x.id) + '">' +
        '<span class="docitem__main"><span class="docitem__name">' + esc(x.name) + '</span>' +
        '<span class="docitem__meta">' + esc(meta.replace(/^ · /, '')) + '</span></span>' +
        '<span class="docitem__tick" aria-hidden="true">' + (on ? ICON.check : '') + '</span></button>';
    }).join('');
  }

  function setDocMenu(open) {
    const pop = $('#docswitch-pop');
    const btn = $('#docswitch-btn');
    if (!pop || !btn) return;
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    const wrap = $('#docswitch');
    if (wrap) wrap.classList.toggle('is-open', open);
  }

  function renderOutline() {
    const r = current();
    const cvMode = canvasOn();
    const selected = cvMode ? [] : selectedIds();
    let html = '';
    if (cvMode) {
      const mods = moduleTitles(r);
      html += '<div class="outline-note">当前是<b>原版还原</b>：逐元素可拖动、双击改字；已识别 <b>' + mods.length + ' 个模块</b>。点任意模块或拖动排序会切到<b>模块编辑</b>，也可点顶部「模块编辑」拖模块、换模板。</div>';
    }
    ZONES.forEach((zone) => {
      const note = zone === 'side' && r.style.layout !== 'two' ? '<em>' + YJ_T('排在主栏之后') + '</em>' : '';
      html += '<div class="zone"><div class="zone__label"><span>' + YJ_T(ZONE_LABEL[zone]) + '</span>' + note + '</div><div class="zone__items" data-sort-zone="' + zone + '">';
      r.blocks.filter((b) => b.zone === zone).forEach((b) => {
        const t = TYPES[b.type];
        const name = b.title || YJ_T(t.label);
        const on = selected.indexOf(b.id) >= 0;
        html += '<div class="item' + (on ? ' is-selected' : '') + (b.visible ? '' : ' is-hidden') + (selMode ? ' is-picking' : '') + '" data-sort-id="' + esc(b.id) + '" draggable="true" title="' + esc(name) + '">' +
          '<span class="item__grip">' + ICON.grip + '</span>' +
          (selMode ? '<span class="item__check' + (on ? ' is-on' : '') + '" aria-hidden="true">' + (on ? ICON.check : '') + '</span>' : '') +
          '<span class="item__name">' + esc(name) + '</span>' +
          '<button type="button" class="ibtn" data-act="up" title="上移">' + ICON.up + '</button>' +
          '<button type="button" class="ibtn" data-act="down" title="下移">' + ICON.down + '</button>' +
          '<button type="button" class="ibtn" data-act="vis" title="' + (b.visible ? '隐藏' : '显示') + '">' + (b.visible ? ICON.eye : ICON.eyeOff) + '</button>' +
          '<button type="button" class="ibtn ibtn--danger" data-act="del" title="删除模块"' + (b.type === 'profile' ? ' disabled' : '') + '>' + ICON.trash + '</button>' +
          '</div>';
      });
      html += '</div><div class="zone__empty">把模块拖到这里</div></div>';
    });
    outline.innerHTML = html;

    const used = new Set(r.blocks.map((b) => b.type));
    addChips.innerHTML = Object.keys(TYPES)
      .filter((k) => k !== 'profile' && (TYPES[k].multiple || !used.has(k)))
      .map((k) => '<button type="button" class="chip" data-add="' + k + '">+ ' + YJ_T(TYPES[k].label) + '</button>')
      .join('');
    updateSelbar();
  }

  /* ---------- 渲染：内容编辑 ---------- */

  function fieldHtml(f, e, i, b) {
    const v = e[f.k] == null ? '' : e[f.k];
    const wide = f.wide || f.type === 'textarea' || f.type === 'bullets' || f.type === 'photo';
    const cls = 'field' + (wide ? ' field--wide' : '');
    const off = !!(f.prefix && b && Array.isArray(b.labelOff) && b.labelOff.indexOf(f.k) >= 0);
    const prefix = f.prefix && b ? profilePrefix(b, f) : '';
    const tag = prefix && prefix !== f.prefix ? '<span class="field__tag" title="简历里显示的自定义小标题">' + esc(prefix) + '</span>' : '';
    const prefixT = YJ_T(prefix);
    const eye = f.prefix
      ? '<button type="button" class="ibtn field__eye' + (off ? ' is-off' : '') + '" data-act="label-toggle" data-key="' + f.k + '"' +
        ' aria-pressed="' + (off ? 'false' : 'true') + '" title="' + esc(off ? YJ_T('在简历中显示「{0}：」', [prefixT]) : YJ_T('在简历中隐藏「{0}：」', [prefixT])) + '">' +
        (off ? ICON.eyeOff : ICON.eye) + '</button>'
      : '';
    const pen = f.prefix
      ? '<button type="button" class="ibtn field__act" data-act="label-edit" data-key="' + f.k + '" title="' + esc(YJ_T('修改简历里的小标题（如把「{0}」改成「{1}」）', [prefixT, YJ_T('手机')])) + '">' + ICON.edit + '</button>'
      : '';
    const head = '<span class="field__label"><span class="field__label-text">' + esc(f.label) + '</span>' + tag + eye + pen + '</span>';
    if (f.type === 'photo') {
      const size = Number(current().style.photoSize) || 90;
      return '<div class="' + cls + '">' + head +
        '<div class="photo"><div class="photo__prev">' + (v ? '<img src="' + esc(v) + '" alt="证件照预览">' : '<span>无照片</span>') + '</div>' +
        '<div class="photo__acts"><button type="button" class="btn btn--sm" data-act="photo-upload">上传照片</button>' +
        '<button type="button" class="btn btn--sm" data-act="photo-remove"' + (v ? '' : ' disabled') + '>移除</button></div></div>' +
        '<div class="photo__size"><span>照片尺寸</span>' +
        '<input type="range" min="70" max="130" step="5" value="' + size + '" data-photo-size aria-label="照片尺寸">' +
        '<output data-photo-out>' + size + 'px</output></div>' +
        '<p class="hint">拖滑块调整照片在简历里的宽度；照片只保存在本机浏览器，不会上传，建议用一寸或二寸证件照。</p></div>';
    }
    if (f.type === 'textarea' || f.type === 'bullets') {
      return '<label class="' + cls + '">' + head + '<textarea rows="' + (f.type === 'bullets' ? 4 : 3) + '" data-key="' + f.k + '" data-entry="' + i + '" placeholder="' + esc(f.placeholder || '') + '">' + esc(v) + '</textarea></label>';
    }
    const present = f.present ? '<button type="button" class="chip chip--mini" data-act="fill-present" data-key="' + f.k + '" data-entry="' + i + '">至今</button>' : '';
    return '<label class="' + cls + '">' + head + '<span class="field__ctl"><input type="text" data-key="' + f.k + '" data-entry="' + i + '" value="' + esc(v) + '" placeholder="' + esc(f.placeholder || '') + '">' + present + '</span></label>';
  }

  function fieldsHtml(b, e, i) {
    return '<div class="fields">' + TYPES[b.type].fields.map((f) => fieldHtml(f, e, i, b)).join('') + '</div>';
  }

  function entryTitle(t, e) {
    return t.fields.filter((f) => f.role === 'title').map((f) => txt(e[f.k])).filter(Boolean)[0] || YJ_T('未填写');
  }

  function entryCardHtml(b, e, i) {
    const t = TYPES[b.type];
    const folded = foldOn(b.type, i);
    return '<div class="card' + (folded ? ' is-folded' : '') + '" data-sort-id="' + i + '">' +
      '<div class="card__head" draggable="true" title="拖动可调整顺序，点标题收起">' +
      '<span class="card__grip" aria-hidden="true">' + ICON.grip + '</span>' +
      '<span class="card__no">' + pad2(i + 1) + '</span>' +
      '<span class="card__name" data-act="entry-fold" role="button" tabindex="0" aria-expanded="' + (folded ? 'false' : 'true') + '">' + esc(entryTitle(t, e)) + '</span>' +
      '<span class="card__chev" aria-hidden="true"></span>' +
      '<span class="card__acts">' +
      '<button type="button" class="ibtn" data-act="entry-up" title="上移">' + ICON.up + '</button>' +
      '<button type="button" class="ibtn" data-act="entry-down" title="下移">' + ICON.down + '</button>' +
      '<button type="button" class="ibtn" data-act="entry-dup" title="复制">' + ICON.copy + '</button>' +
      '<button type="button" class="ibtn ibtn--danger" data-act="entry-del" title="删除">' + ICON.trash + '</button>' +
      '</span></div>' +
      '<div class="card__body">' + fieldsHtml(b, e, i) + '</div></div>';
  }

  function renderEditor() {
    const r = current();
    if (canvasOn()) { renderCanvasInspector(); return; }
    const b = blockById(ui.selected);
    if (!b) {
      paneContent.innerHTML = '<div class="empty"><strong>选择一个模块开始编辑</strong>在最左侧点选模块，或先添加一个新模块。</div>';
      return;
    }
    const t = TYPES[b.type];
    const bs = b.style || (b.style = defaultBlockStyle());
    const picked = selectedIds();
    let html = '';
    if (picked.length > 1) {
      html += '<div class="notice"><span>' + YJ_T('已选择 {0} 个模块：拖动任意一个即可整体移动，也可一起删除', [picked.length]) + '</span>' +
        '<span class="notice__acts"><button type="button" class="btn btn--sm" data-act="sel-clear">取消选择</button>' +
        '<button type="button" class="btn btn--sm btn--danger" data-act="sel-del">删除所选</button></span></div>';
    }
    if (r.sample) {
      html += '<div class="notice" id="sample-notice"><span>当前是示例内容，仅用于演示效果。</span><button type="button" class="btn btn--sm" data-act="clear-all">清空内容</button></div>';
    }
    const ef = !!(ui.efold && ui.efold[b.type]);
    html += '<div class="ehead' + (ef ? ' is-folded' : '') + '"><div class="ehead__top">' +
      '<button type="button" class="ehead__title" data-act="efold" aria-expanded="' + (ef ? 'false' : 'true') + '" title="' + YJ_T('点击收起 / 展开模块设置') + '">' + esc(b.title || YJ_T(t.label)) + '</button>' +
      '<span class="ehead__type">' + esc(YJ_T(t.label)) + '</span><span class="ehead__chev" aria-hidden="true"></span></div><div class="fields">';
    html += '<label class="field"><span class="field__label">模块标题</span><input type="text" data-block-title value="' + esc(b.title) + '" placeholder="' + esc(YJ_T(t.label)) + '"' + (t.noTitle ? ' disabled' : '') + '></label>';
    if (r.style.layout === 'grid') {
      html += '<div class="field"><span class="field__label">卡片宽度</span><div class="seg"><button type="button" class="seg__btn' + (bs.span === 2 ? '' : ' is-on') + '" data-act="span-1">半宽</button><button type="button" class="seg__btn' + (bs.span === 2 ? ' is-on' : '') + '" data-act="span-2">整宽</button></div></div>';
    } else if (r.style.layout !== 'timeline') {
      html += '<label class="field"><span class="field__label">所在位置</span><select data-block-zone>' + ZONES.map((z) => '<option value="' + z + '"' + (b.zone === z ? ' selected' : '') + '>' + YJ_T(ZONE_LABEL[z]) + '</option>').join('') + '</select></label>';
    }
    html += '<div class="field field--wide"><span class="field__label">显示</span><div class="seg"><button type="button" class="seg__btn' + (b.visible ? ' is-on' : '') + '" data-act="show">显示</button><button type="button" class="seg__btn' + (b.visible ? '' : ' is-on') + '" data-act="hide">隐藏</button></div></div>';
    if (!t.noTitle) {
      html += '<label class="field"><span class="field__label">标题样式</span><select data-block-style="title">' + BLOCK_TITLE_STYLES.map((v) => '<option value="' + v + '"' + (bs.title === v ? ' selected' : '') + '>' + (v === 'inherit' ? YJ_T('跟随全局') : YJ_T(TITLE_LABEL[v])) + '</option>').join('') + '</select></label>';
    }
    html += '<label class="field"><span class="field__label">上方间距</span><input type="range" min="0" max="32" step="2" value="' + bs.gapTop + '" data-block-style="gapTop"></label>';
    html += '<div class="field field--wide"><span class="field__label">模块底色</span><div class="seg"><button type="button" class="seg__btn' + (bs.tint ? '' : ' is-on') + '" data-act="tint-off">无</button><button type="button" class="seg__btn' + (bs.tint ? ' is-on' : '') + '" data-act="tint-on">浅色底</button></div></div>';
    html += '</div></div>';
    if (r.style.layout === 'timeline' && !t.single) {
      html += '<p class="hint hint--line">时间线版式：在右侧纸张上按住任意条目即可拖到其他模块；条目排序方式在「样式」页调整。</p>';
    }

    if (t.single) {
      if (!b.entries[0]) b.entries[0] = {};
      html += '<div class="card"><div class="card__body">' + fieldsHtml(b, b.entries[0], 0) + '</div></div>';
      if (b.type === 'profile') {
        const exLines = sanitizeExtras(b.extras).map((x) => x.label + (x.value ? '：' + x.value : (x.label ? '：' : ''))).join('\n');
        html += '<div class="group"><h3>页眉标签与附加信息</h3><div class="fields">' +
          '<label class="field field--wide"><span class="field__label">页眉标签（如「个人简历」，留空不显示）</span><span class="field__ctl"><input type="text" maxlength="8" data-profile-badge value="' + esc(b.badge ? b.badge.text : '') + '" placeholder="如：个人简历"></span></label>' +
          '<label class="field field--wide"><span class="field__label">求职意向标签（如「求职意向」，留空不显示）</span><span class="field__ctl"><input type="text" maxlength="6" data-profile-headline-label value="' + esc(b.headlineLabel || '') + '" placeholder="如：求职意向"></span></label>' +
          '<label class="field field--wide"><span class="field__label">附加信息（每行一条，如「年龄：20」）</span><textarea rows="3" data-profile-extras placeholder="如：\n基本信息：\n年龄：20">' + esc(exLines) + '</textarea></label>' +
          '</div><p class="hint">导入 PDF 时，年龄、性别等没进固定字段的头部信息会保留在这里；删掉对应行即可移除。</p></div>';
      }
    } else {
      html += '<div class="entries-bar"><span>' + esc(YJ_T('{0} 个{1}', [b.entries.length, YJ_T(t.entryName || '条目')])) + '</span>' +
        '<span class="entries-bar__acts"><button type="button" class="chip chip--mini" data-act="fold-all">全部收起</button>' +
        '<button type="button" class="chip chip--mini" data-act="unfold-all">全部展开</button></span></div>';
      html += '<div class="entries" data-sort-zone="entries:' + esc(b.id) + '">';
      b.entries.forEach((e, i) => { html += entryCardHtml(b, e, i); });
      html += '</div>';
      html += '<button type="button" class="btn btn--block" data-act="add-entry">' + esc(YJ_T('+ 添加{0}', [YJ_T(t.entryName || '条目')])) + '</button>';
    }
    if (b.type === 'profile') {
      html += '<p class="hint hint--line">字段右侧的眼睛控制简历里是否显示「电话：」这类小标题；姓名、求职意向和照片不加小标题。</p>';
    }
    html += '<div class="efoot"><button type="button" class="btn btn--sm" data-act="clear-all">清空全部内容</button>' +
      (b.type === 'profile' ? '' : '<button type="button" class="btn btn--sm btn--danger" data-act="delete-block">删除该模块</button>') + '</div>';
    paneContent.innerHTML = html;
  }

  /* ---------- 渲染：样式 ---------- */

  function structureOf(st) {
    if (st.layout === 'two') return st.sidePos === 'top' ? { label: '顶栏', cat: 'top' } : { label: '侧栏', cat: 'side' };
    if (st.layout === 'timeline') return { label: '时间线', cat: 'timeline' };
    if (st.layout === 'grid') return { label: '网格', cat: 'grid' };
    if (st.layout === 'free') return { label: '自由', cat: 'one' };
    return { label: '单栏', cat: 'one' };
  }

  const TPL_CATS = [['all', '全部'], ['one', '单栏'], ['side', '侧栏'], ['top', '顶栏'], ['timeline', '时间线'], ['grid', '网格']];
  const TPL_CAT_IDS = TPL_CATS.map((c) => c[0]);

  function updateCatHint() {
    const bar = $('.tpl-cats', paneStyle);
    if (!bar) return;
    bar.classList.toggle('is-right', bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 2);
  }

  function applyGroups() {
    [paneStyle, paneAgent, paneContent].forEach((pane) => {
      if (!pane) return;
      $$('.group', pane).forEach((g) => {
        const h = $('h3', g);
        if (!h) return;
        const name = txt(h.textContent);
        if (!name) return;
        g.dataset.sg = name;
        const folded = sgOn(name);
        g.classList.toggle('is-folded', folded);
        h.setAttribute('role', 'button');
        h.tabIndex = 0;
        h.setAttribute('aria-expanded', folded ? 'false' : 'true');
        h.title = folded ? '点击展开' : '点击收起';
      });
    });
  }

  function toggleGroup(h) {
    const g = h.closest('.group');
    if (!g || !g.dataset.sg) return;
    const on = !g.classList.contains('is-folded');
    g.classList.toggle('is-folded', on);
    setSg(g.dataset.sg, on);
    h.setAttribute('aria-expanded', on ? 'false' : 'true');
    h.title = on ? '点击展开' : '点击收起';
  }

  /* 拖动排序时的自动滚动 */
  let scrollRaf = 0;
  let scrollEl = null;
  let scrollDy = 0;

  function scrollParentOf(el) {
    let n = el;
    while (n && n !== document.body && n !== document.documentElement) {
      const cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 2) return n;
      n = n.parentElement;
    }
    return null;
  }

  function autoScrollTick() {
    scrollRaf = 0;
    if (!scrollEl || !scrollDy) return;
    scrollEl.scrollTop += scrollDy;
    scrollRaf = requestAnimationFrame(autoScrollTick);
  }

  function setAutoScroll(el, dy) {
    scrollEl = el;
    scrollDy = dy;
    if (dy && !scrollRaf) scrollRaf = requestAnimationFrame(autoScrollTick);
  }

  function stopAutoScroll() {
    scrollEl = null;
    scrollDy = 0;
    if (scrollRaf) { cancelAnimationFrame(scrollRaf); scrollRaf = 0; }
  }

  function dragEdgeScroll(e) {
    const sc = scrollParentOf(e.target instanceof Element ? e.target : null);
    if (!sc) { stopAutoScroll(); return; }
    const box = sc.getBoundingClientRect();
    const edge = 60;
    let dy = 0;
    if (e.clientY < box.top + edge) dy = -Math.max(2, Math.round((box.top + edge - e.clientY) / 4));
    else if (e.clientY > box.bottom - edge) dy = Math.max(2, Math.round((e.clientY - (box.bottom - edge)) / 4));
    setAutoScroll(sc, dy);
  }

  function sideTintOf(st) {
    const d = (st.decos || []).find((x) => x.on !== false && x.kind === 'side');
    if (!d) return 0;
    return isDarkHex(decoComposite(sanitizeDeco(d), st.paperColor || '#ffffff')) ? 2 : 1;
  }

  function thumbHtml(st) {
    const shape = structureOf(st);
    return '<span class="tpl__thumb" style="--c:' + st.accent + ';--cs:' + mixHex(st.accent, '#ffffff', 0.86) + ';--pc:' + st.paperColor + '" data-h="' + st.headerStyle + '" data-l="' + st.layout + '" data-st="' + sideTintOf(st) + '" data-sp="' + st.sidePos + '">' +
      '<b class="tpl__badge" data-cat="' + shape.cat + '">' + shape.label + '</b><i class="t-h"></i><i class="t-b"><i class="t-s"></i><i class="t-m"></i></i></span>';
  }

  function renderStyle() {
    const s = current().style;
    const seg = (k, label, opts) => '<div class="field field--wide"><span class="field__label">' + label + '</span><div class="seg">' +
      opts.map((o) => '<button type="button" class="seg__btn' + (String(s[k]) === String(o[0]) ? ' is-on' : '') + '" data-style-set="' + k + '" data-value="' + o[0] + '">' + o[1] + '</button>').join('') + '</div></div>';
    const range = (k, label, unit) => {
      const r = STYLE_RANGES[k];
      return '<label class="field field--wide"><span class="field__label">' + label + '<output data-out="' + k + '">' + rangeText(k, s[k], unit) + '</output></span>' +
        '<input type="range" min="' + r[0] + '" max="' + r[1] + '" step="' + r[2] + '" value="' + s[k] + '" data-style="' + k + '" data-unit="' + (unit || '') + '"></label>';
    };
    const colors = (k, label, presets) => {
      const lab = YJ_T(label);
      return '<div class="field field--wide"><span class="field__label">' + esc(lab) + '</span><div class="swatches">' +
        presets.map((c) => '<button type="button" class="swatch' + (String(s[k]).toLowerCase() === c ? ' is-on' : '') + '" style="background:' + c + '" data-color-key="' + k + '" data-color="' + c + '" aria-label="' + esc(lab + ' ' + c) + '"></button>').join('') +
        '<input type="color" value="' + esc(s[k]) + '" data-style="' + k + '" aria-label="' + esc(lab) + '"></div></div>';
    };
    const pairs = (obj) => Object.keys(obj).map((k) => [k, obj[k]]);
    const decoRange = (d, key, label) => {
      const r = DECO_RANGES[key];
      return '<label class="deco__field"><span class="deco__k">' + label + '<output data-deco-out="' + esc(d.id) + ':' + key + '">' + d[key] + r[3] + '</output></span>' +
        '<input type="range" min="' + r[0] + '" max="' + r[1] + '" step="' + r[2] + '" value="' + d[key] + '" data-deco="' + esc(d.id) + '" data-deco-key="' + key + '" data-unit="' + r[3] + '"></label>';
    };
    const decoSeg = (d, key, label, opts) => '<div class="deco__field deco__field--wide"><span class="deco__k">' + label + '</span><div class="seg seg--sm">' +
      opts.map((o) => '<button type="button" class="seg__btn' + (String(d[key]) === String(o[0]) ? ' is-on' : '') + '" data-deco="' + esc(d.id) + '" data-deco-act="set" data-deco-key="' + key + '" data-value="' + o[0] + '">' + o[1] + '</button>').join('') + '</div></div>';
    const decoSummary = (d) => {
      const bits = [];
      if (d.kind === 'band') bits.push(YJ_T(d.at === 'bottom' ? '底部' : '顶部'), d.height + 'px');
      else if (d.kind === 'bar') bits.push(YJ_T(d.at === 'right' ? '右侧' : '左侧'), d.width + 'px');
      else if (d.kind === 'block') bits.push(d.w + '%×' + d.h + '%');
      else if (d.kind === 'side') bits.push(YJ_T('自动到底'));
      else if (d.kind === 'header') bits.push(YJ_T('铺满页眉'));
      bits.push(YJ_T('不透明 {0}%', [d.alpha]), YJ_T('圆角 {0}px', [d.radius]));
      return bits.join(' · ');
    };
    const decoInkRow = (d) => '<div class="deco__field deco__field--wide"><span class="deco__k">文字颜色</span>' +
      '<div class="seg seg--sm">' + [['', '自动'], ['light', '浅色'], ['dark', '深色']].map((o) => '<button type="button" class="seg__btn' + ((d.ink || '') === o[0] ? ' is-on' : '') + '" data-deco="' + esc(d.id) + '" data-deco-act="set" data-deco-key="ink" data-value="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>' +
      '<div class="swatches swatches--sm"><input type="color" value="' + esc(/^#[0-9a-fA-F]{6}$/.test(d.ink || '') ? d.ink : '#ffffff') + '" data-deco="' + esc(d.id) + '" data-deco-key="ink" aria-label="自定义文字颜色"></div></div>';
    const decoCard = (d) => {
      const meta = DECO_KINDS[d.kind];
      const open = ui.decoOpen === d.id;
      let extra = '';
      if (d.kind === 'band') extra = decoSeg(d, 'at', '位置', [['top', '顶部'], ['bottom', '底部']]) + decoRange(d, 'height', '高度');
      else if (d.kind === 'bar') extra = decoSeg(d, 'at', '位置', [['left', '左侧'], ['right', '右侧']]) + decoRange(d, 'width', '宽度');
      else if (d.kind === 'block') extra = decoRange(d, 'x', '横向位置') + decoRange(d, 'y', '纵向位置') + decoRange(d, 'w', '宽度') + decoRange(d, 'h', '高度');
      const hint = d.kind === 'side' ? '宽度跟随「侧栏宽度」，高度自动延伸到主栏内容底部；文字颜色默认为自动反色。' : (d.kind === 'header' ? '铺满页眉区域，文字颜色默认为自动反色。' : meta.hint);
      return '<div class="dx' + (d.on ? '' : ' is-off') + (open ? ' is-open' : '') + '" data-deco="' + esc(d.id) + '">' +
        '<div class="dx__row" data-deco-open="' + esc(d.id) + '" role="button" tabindex="0" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<i class="dx__chip" style="background:' + esc(d.color) + '"></i>' +
        '<b class="dx__name">' + YJ_T(meta.label) + '</b>' +
        '<span class="dx__sum">' + decoSummary(d) + '</span>' +
        '<button type="button" class="deco__btn" data-deco-act="on" aria-pressed="' + (d.on ? 'true' : 'false') + '" title="' + (d.on ? '隐藏这个装饰' : '显示这个装饰') + '">' + (d.on ? ICON.eye : ICON.eyeOff) + '</button>' +
        '<button type="button" class="deco__btn deco__btn--del" data-deco-act="del" title="' + YJ_T('删除这个装饰') + '">' + ICON.trash + '</button>' +
        '<i class="dx__chev" aria-hidden="true"></i>' +
        '</div>' +
        (open ? '<div class="dx__panel">' +
          '<div class="deco__field deco__field--wide"><span class="deco__k">颜色</span><div class="swatches swatches--sm">' +
          ACCENTS.map((c) => '<button type="button" class="swatch swatch--sm' + (d.color.toLowerCase() === c ? ' is-on' : '') + '" style="background:' + c + '" data-deco-color="' + c + '" aria-label="' + esc(YJ_T('色块颜色 {0}', [c])) + '"></button>').join('') +
          '<input type="color" value="' + esc(d.color) + '" data-deco="' + esc(d.id) + '" data-deco-key="color" aria-label="' + YJ_T('自定义色块颜色') + '"></div></div>' +
          '<div class="deco__grid">' + decoRange(d, 'alpha', '不透明度') + decoRange(d, 'radius', '圆角') + extra + '</div>' +
          ((d.kind === 'side' || d.kind === 'header') ? decoInkRow(d) : '') +
          '<p class="deco__hint">' + hint + '</p>' +
          '</div>' : '') +
        '</div>';
    };
    const decoGroup = '<div class="group"><h3>色块与装饰</h3>' +
      '<p class="hint hint--line">点一行展开调整颜色、尺寸与文字颜色；右侧图标可隐藏或删除。侧栏 / 页眉色块会自动反白文字，避免看不清。</p>' +
      ((s.decos || []).length ? '<div class="decos">' + s.decos.map(decoCard).join('') + '</div>' : '<div class="deco__empty">还没有装饰。需要底色或色带时从下面添加。</div>') +
      '<div class="deco__add"><span class="deco__add-label">添加装饰</span><div class="chips">' +
      DECO_ORDER.map((k) => '<button type="button" class="chip chip--mini" data-deco-add="' + k + '">＋ ' + YJ_T(DECO_KINDS[k].label) + '</button>').join('') +
      '</div></div></div>';

    const sp = ui.sp === 'element' ? 'element' : 'layout';
    const subnav = '<div class="subnav" role="tablist" aria-label="' + YJ_T('样式分类') + '">' +
      [['layout', '版型'], ['element', '元素排布']].map((o) => '<button type="button" class="subnav__btn' + (sp === o[0] ? ' is-on' : '') + '" role="tab" aria-selected="' + (sp === o[0] ? 'true' : 'false') + '" data-sp="' + o[0] + '">' + o[1] + '</button>').join('') + '</div>';

    const og = originOf(current());
    const ogStyle = og ? styleWithDefaults(Object.assign({}, og.style, { template: ORIGIN_ID })) : null;
    const tplCat = ui.tplCat || 'all';
    const showOg = !!og && (tplCat === 'all' || structureOf(ogStyle).cat === tplCat);
    const ogCard = showOg
      ? '<button type="button" class="tpl tpl--origin' + (s.template === ORIGIN_ID ? ' is-on' : '') + '" data-tpl="origin" title="导入时识别出的原版式，随时可以切回来">' + thumbHtml(ogStyle) + '<strong>' + esc(og.name) + '</strong><small>' + esc(og.desc) + '</small></button>'
      : '';
    const ogNote = og && s.template !== ORIGIN_ID
      ? '<p class="tpl-origin-note">' + YJ_T('已保留导入时的原版式（{0}）。', [esc(og.desc)]) + '<button type="button" data-tpl="origin">切回原简历模板</button></p>'
      : '';
    const tplGroup = '<div class="group"><h3>模板</h3>' +
      '<div class="tpl-cats" role="tablist" aria-label="' + YJ_T('按结构筛选模板') + '">' + TPL_CATS.map((c) => {
        const n = TEMPLATES.filter((t) => c[0] === 'all' || structureOf(templateStyle(t)).cat === c[0]).length + (og && (c[0] === 'all' || structureOf(ogStyle).cat === c[0]) ? 1 : 0);
        const on = tplCat === c[0];
        return '<button type="button" class="tpl-cat' + (on ? ' is-on' : '') + '" role="tab" aria-selected="' + (on ? 'true' : 'false') + '" data-tpl-cat="' + c[0] + '">' + c[1] + '<i>' + n + '</i></button>';
      }).join('') + '</div>' + ogNote +
      '<div class="tpl-grid">' + ogCard +
      TEMPLATES.filter((t) => tplCat === 'all' || structureOf(templateStyle(t)).cat === tplCat).map((t) => '<button type="button" class="tpl' + (s.template === t.id ? ' is-on' : '') + '" data-tpl="' + t.id + '">' + thumbHtml(templateStyle(t)) + '<strong>' + esc(YJ_T(t.name)) + '</strong><small>' + esc(YJ_T(t.desc)) + '</small></button>').join('') +
      '</div>' + '</div>';

    const layoutGroup = '<div class="group"><h3>版式</h3><div class="fields">' +
      seg('layout', '版式', [['one', '单栏'], ['two', '双栏'], ['timeline', '时间线'], ['grid', '卡片网格'], ['free', '自由拖拽']]) +
      '<p class="hint hint--line field--wide">' + LAYOUT_HINT[s.layout] + '</p>' +
      (s.layout === 'free'
        ? '<div class="row field--wide"><button type="button" class="btn btn--sm" data-free-act="arrange">自动整理位置</button><span class="hint">也可以点预览区顶部「自由拖拽」切换；退出时位置会记住。</span></div>'
        : '<p class="hint field--wide">切到「自由拖拽」时，会按当前排版自动取好每个模块的位置，随后可在纸上任意拖动。</p>') +
      (s.layout === 'two' ? seg('sidePos', '侧栏位置', [['left', '左侧'], ['right', '右侧'], ['top', '上方']]) + (s.sidePos === 'top' ? '' : range('sideWidth', '侧栏宽度', '%')) : '') +
      (s.layout === 'timeline' ? seg('timelineSort', '条目排序', [['date', '按时间（新的在前）'], ['manual', '手动']]) : '') +
      '</div></div>';

    const typeGroup = '<div class="group"><h3>字体与颜色</h3><div class="fields">' +
      seg('font', '字体', [['sans', '黑体'], ['serif', '宋体'], ['kai', '楷体']]) +
      colors('accent', '主题色', ACCENTS) +
      colors('ink', '正文颜色', INKS) +
      colors('paperColor', '纸张底色', PAPERS) +
      '</div></div>';

    const texGroup = '<div class="group"><h3>纸面质感</h3><div class="fields">' +
      seg('paperTexture', '纸张纹理', [['none', '无'], ['grain', '细颗粒'], ['laid', '横纹']]) +
      seg('sketch', '手绘线框', [[0, '关'], [1, '开']]) +
      '<p class="hint hint--line field--wide">纹理与线框只改变观感，不影响内容；深色纸面会自动把正文换成浅色。打印时请勾选「背景图形」。</p>' +
      '</div></div>';

    const spaceGroup = '<div class="group"><h3>字号与间距</h3><div class="fields">' +
      range('fontSize', '正文字号', 'px') +
      range('lineHeight', '行距') +
      range('nameScale', '姓名大小倍率') +
      range('measure', '单行字数上限') +
      range('marginX', '左右边距', 'px') +
      range('marginY', '上下边距', 'px') +
      range('blockGap', '模块间距', 'px') +
      range('entryGap', '条目间距', 'px') +
      '</div></div>';

    const cssGroup = '<div class="group"><h3>自定义 CSS</h3>' +
      '<textarea rows="6" spellcheck="false" data-style="customCss" placeholder="作用于简历纸张，例如：\n.r-name { letter-spacing: .3em; }\n.r-entry__date { color: #888; }">' + esc(s.customCss) + '</textarea>' +
      '<p class="hint">样式只作用在简历纸张上（#paper 内），不会影响编辑界面。为安全起见，@import 与 url() 会被忽略。' +
      (typeof CSSScopeRule !== 'undefined' ? '' : '当前浏览器不支持 @scope，自定义 CSS 将在整个页面生效。') + '</p></div>' +
      '<div class="group"><h3>导出</h3><p class="hint">点击顶栏「导出 PDF」打开导出窗口：左侧可改文件名、切换彩色 / 黑白灰度，右侧实时预览导出效果；再点「打开打印窗口」，在打印窗口把目标打印机改为「另存为 PDF」，取消勾选「页眉和页脚」、勾选「背景图形」。导出的文件只有简历本身，没有任何平台标识或水印。</p></div>';

    const headGroup = '<div class="group"><h3>页眉与证件照</h3><div class="fields">' +
      seg('headerStyle', '页眉样式', pairs(HEADER_LABEL)) +
      seg('photoShape', '照片形状', [['square', '直角'], ['round', '圆形'], ['none', '不显示']]) +
      range('photoSize', '照片宽度', 'px') +
      seg('contactIcon', '联系方式图标', [[0, '关'], [1, '图标'], [2, '图标 + 小标题']]) +
      seg('watermark', '名字彩蛋', [[0, '关'], [1, '开']]) +
      (s.watermark ? '<label class="field field--wide"><span class="field__label">彩蛋文字（留空取姓名首字，最多 4 字）</span>' +
        '<input type="text" maxlength="4" data-style="watermarkText" value="' + esc(s.watermarkText) + '" placeholder="如：夏"></label>' : '') +
      '</div></div>';

    const titleGroup = '<div class="group"><h3>模块标题</h3><div class="fields">' +
      seg('titleStyle', '标题样式', pairs(TITLE_LABEL)) +
      range('titleScale', '标题字号倍率') +
      '</div></div>';

    const entryGroup = '<div class="group"><h3>条目与列表</h3><div class="fields">' +
      seg('entryStyle', '条目样式', [['plain', '常规'], ['row', '引导线'], ['card', '浅框'], ['timeline', '时间线']]) +
      seg('bullet', '项目符号', [['disc', '圆点'], ['dash', '短横'], ['square', '方块'], ['check', '对勾'], ['chevron', '箭头'], ['none', '无']]) +
      seg('skillTag', '技能展示', [[0, '常规'], [1, '标签']]) +
      '</div></div>';

    const modsForStyle = moduleTitles(current());
    const ogForNote = originOf(current());
    const modeNote = canvasOn()
      ? '<div class="style-mode-note">' + YJ_T('当前是<b>原版还原</b>（{0} 个元素）。', [current().canvas.elements.length]) +
        (ogForNote ? YJ_T('已按导入版式识别出<b>「{0}」</b>（{1}），切到模块编辑会先按它呈现，之后换任何模板都能随时切回。', [esc(ogForNote.name), esc(ogForNote.desc)]) : YJ_T('改版式、模板或颜色会自动切到<b>模块编辑</b>，把识别出的 {0} 个模块套用新样式，内容保持不变。', [modsForStyle.length])) +
        '<br><button type="button" class="btn btn--sm btn--primary" data-style-to-blocks="1">' + YJ_T('切到模块编辑') + '</button></div>'
      : '';
    paneStyle.innerHTML = modeNote + subnav + (sp === 'layout'
      ? tplGroup + layoutGroup + typeGroup + texGroup + spaceGroup + cssGroup
      : decoGroup + headGroup + titleGroup + entryGroup);
    updateCatHint();
    applyGroups();
  }

  /* ---------- 渲染：检查 ---------- */

  function hasContent(b, e) {
    return TYPES[b.type].fields.some((f) => f.type !== 'photo' && txt(e[f.k]));
  }

  function allText(r) {
    const out = [];
    r.blocks.forEach((b) => b.entries.forEach((e) => TYPES[b.type].fields.forEach((f) => {
      if (f.type !== 'photo') out.push(txt(e[f.k]));
    })));
    return out.join('\n');
  }

  function wordCount(t) {
    const cjk = (t.match(/[\u4e00-\u9fa5]/g) || []).length;
    const words = (t.replace(/[\u4e00-\u9fa5]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
    return cjk + words;
  }

  function lines(s) {
    return String(s || '').split(/\r?\n/).map((l) => l.replace(/^\s*[-•·*]\s*/, '').trim()).filter(Boolean);
  }

  function runCheck(r) {
    const items = [];
    const add = (label, state, blockId, tip) => items.push({ label: label, state: state, blockId: blockId || '', tip: tip || '' });
    const get = (type) => r.blocks.find((b) => b.type === type && b.visible);
    const pb = r.blocks.find((b) => b.type === 'profile');
    const pid = pb ? pb.id : '';
    const p = pb ? (pb.entries[0] || {}) : {};

    add('填写姓名', txt(p.name) ? 'ok' : 'bad', pid, '姓名是简历的第一信息');
    add('写明求职意向', txt(p.headline) ? 'ok' : 'warn', pid, '建议写清目标岗位与可到岗时间');
    add('电话与邮箱', txt(p.phone) && txt(p.email) ? 'ok' : (txt(p.phone) || txt(p.email) ? 'warn' : 'bad'), pid, '缺少联系方式会直接失去面试机会');
    add('邮箱格式', !txt(p.email) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(txt(p.email)) ? 'ok' : 'warn', pid, '建议使用姓名拼音或数字组合的邮箱');

    const edu = get('education');
    const eduEntries = edu ? edu.entries.filter((e) => txt(e.school)) : [];
    add('教育背景', eduEntries.length ? 'ok' : 'bad', edu ? edu.id : pid, '至少填写学校、专业与起止时间');
    if (eduEntries.length) add('教育经历起止时间', eduEntries.every((e) => txt(e.start)) ? 'ok' : 'warn', edu.id, '时间线完整更可信');

    const expBlocks = ['internship', 'project', 'campus'].map(get).filter(Boolean);
    const expEntries = expBlocks.reduce((a, b) => a.concat(b.entries.filter((e) => hasContent(b, e))), []);
    add('至少一段实习或项目经历', expEntries.length ? 'ok' : 'warn', (expBlocks[0] || edu || pb || {}).id, '没有实习时，课程项目、社团经历也可以');

    const thin = expBlocks.filter((b) => b.entries.some((e) => hasContent(b, e) && lines(e.bullets).length < 2));
    add('每段经历至少 2 条要点', thin.length ? 'warn' : 'ok', (thin[0] || expBlocks[0] || pb || {}).id, '要点太少会显得单薄');

    const allBullets = [];
    r.blocks.forEach((b) => b.entries.forEach((e) => lines(e.bullets).forEach((l) => allBullets.push(l))));
    const quant = allBullets.filter((l) => /\d/.test(l)).length;
    add('要点中有量化结果', quant >= Math.max(1, Math.ceil(allBullets.length / 3)) ? 'ok' : 'warn', '', '用数字说明规模、提升或节省的成本');
    add('要点避免第一人称「我」', allBullets.some((l) => /(^|[^A-Za-z])我/.test(l)) ? 'warn' : 'ok', '', '简历通常省略主语，直接以动词开头');

    const sk = get('skills');
    add('技能与证书', sk && sk.entries.some((e) => txt(e.label) || txt(e.detail)) ? 'ok' : 'warn', sk ? sk.id : pid, '写清工具、语言与证书名称');

    const n = wordCount(allText(r));
    add('篇幅在 350–900 字', n >= 350 && n <= 900 ? 'ok' : 'warn', '', YJ_T('当前约 {0} 字；一页简历通常 400–800 字', [n]));

    const score = Math.round(items.filter((i) => i.state === 'ok').length / items.length * 100);
    const summary = score >= 90 ? '可以放心投递了。' : score >= 70 ? '基础完整，再补几处会更稳。' : '还有不少关键信息没填完。';
    return { items: items, score: score, summary: summary };
  }

  function renderCheck() {
    const res = runCheck(current());
    const mark = { ok: '✓', warn: '!', bad: '×' };
    paneCheck.innerHTML =
      '<div class="score"><div class="score__num">' + res.score + '<small>分</small></div>' +
      '<div class="score__body"><div class="score__bar"><i style="width:' + res.score + '%"></i></div><p>' + res.summary + '</p></div></div>' +
      '<ul class="checks">' + res.items.map((it) =>
        '<li class="check check--' + it.state + '"><span class="check__dot">' + mark[it.state] + '</span>' +
        '<div class="check__body"><strong>' + esc(it.label) + '</strong>' + (it.tip ? '<span>' + esc(it.tip) + '</span>' : '') + '</div>' +
        (it.blockId ? '<button type="button" class="btn btn--sm" data-goto="' + esc(it.blockId) + '">去修改</button>' : '') + '</li>'
      ).join('') + '</ul>';
  }

  /* ---------- 渲染：纸张预览 ---------- */

  function dateKey(e) {
    const m = /^(\d{4})\D*(\d{1,2})?/.exec(txt(e.start));
    return m ? Number(m[1]) * 100 + (Number(m[2]) || 0) : -1;
  }

  function entryOrder(b, mode, s) {
    const idx = b.entries.map((e, i) => i);
    if (mode.tl && s.timelineSort === 'date') {
      idx.sort((a, c) => dateKey(b.entries[c]) - dateKey(b.entries[a]) || a - c);
    }
    return idx;
  }

  function renderEntry(t, e, mode, index) {
    const v = (k) => txt(e[k]);
    const endText = (x) => (x === '至今' ? YJ_T('至今') : x);
    const byRole = (role) => t.fields.filter((f) => f.role === role);
    const tl = mode.tl;
    let title = byRole('title').map((f) => v(f.k)).filter(Boolean).join('');
    if (mode.dropTitle) title = '';
    const title2 = byRole('title2').filter((f) => !(tl && f.k === 'date')).map((f) => v(f.k)).filter(Boolean).join(' · ');
    const period = [v('start'), endText(v('end'))].filter(Boolean).join(' – ');
    const sub = byRole('sub').concat(byRole('detail')).map((f) => v(f.k)).filter(Boolean).join(' · ');
    const sub2 = byRole('sub2').map((f) => v(f.k)).filter(Boolean).join(' · ');
    const meta = byRole('meta').map((f) => (v(f.k) ? '<div class="r-meta"><span>' + esc(YJ_T(f.label)) + (YJ_EN() ? ': ' : '：') + '</span>' + esc(v(f.k)) + '</div>' : '')).join('');
    const text = byRole('text').map((f) => (v(f.k) ? '<p class="r-text">' + esc(v(f.k)) + '</p>' : '')).join('');
    const bullets = lines(e.bullets);
    const dateOnly = tl ? byRole('title2').filter((f) => f.k === 'date').map((f) => v(f.k)).filter(Boolean).join('') : '';
    if (!title && !title2 && !period && !sub && !sub2 && !meta && !text && !bullets.length && !dateOnly) return '';

    if (mode.tag) {
      let skill = '<div class="r-entry r-skill"' + (index == null ? '' : ' data-entry="' + index + '"') + '>' +
        (title ? '<span class="r-tag">' + esc(title) + '</span>' : '') +
        (sub ? '<span class="r-skill__text">' + esc(sub) + '</span>' : '');
      if (bullets.length) skill += '<ul class="r-bullets">' + bullets.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>';
      return skill + '</div>';
    }

    let html = '<div class="r-entry' + (tl ? ' r-tl' : '') + '"' + (index == null ? '' : ' data-entry="' + index + '"') + '>';
    if (tl) {
      const start = v('start');
      const end = endText(v('end'));
      const date = period
        ? (start ? '<span>' + esc(start) + '</span>' : '') + (end ? '<span>– ' + esc(end) + '</span>' : '')
        : (dateOnly ? '<span>' + esc(dateOnly) + '</span>' : '');
      html += '<div class="r-tl__date">' + date + '</div>' +
        (index == null ? '' : '<span class="r-tl__dot" data-drag="entry" title="按住可把这个条目拖到其他模块"></span>');
    }
    if (title || title2 || (period && !tl)) {
      html += '<div class="r-entry__head"><div class="r-entry__title">' +
        (title ? '<strong>' + esc(title) + '</strong>' : '') +
        (title2 ? '<span>' + esc(title2) + '</span>' : '') +
        '</div>' + (period && !tl ? '<div class="r-entry__date">' + esc(period) + '</div>' : '') + '</div>';
    }
    if (sub || sub2) html += '<div class="r-entry__sub"><span>' + esc(sub) + '</span>' + (sub2 ? '<span>' + esc(sub2) + '</span>' : '') + '</div>';
    html += meta + text;
    if (bullets.length) html += '<ul class="r-bullets">' + bullets.map((l) => '<li>' + esc(l) + '</li>').join('') + '</ul>';
    return html + '</div>';
  }

  function renderProfile(b, s) {
    const e = b.entries[0] || {};
    const off = Array.isArray(b.labelOff) ? b.labelOff : [];
    const iconMode = Number(s.contactIcon) || 0;
    const contacts = TYPES.profile.fields
      .filter((f) => f.role === 'contact')
      .map((f) => ({ f: f, v: txt(e[f.k]) }))
      .filter((c) => c.v)
      .map((c) => {
        const icon = iconMode && CONTACT_ICON[c.f.k] ? '<i class="r-contact__i">' + svg(CONTACT_ICON[c.f.k]) + '</i>' : '';
        const label = c.f.prefix && off.indexOf(c.f.k) < 0 && iconMode !== 1 ? '<em class="r-contact__k">' + esc(YJ_T(profilePrefix(b, c.f))) + (YJ_EN() ? ': ' : '：') + '</em>' : '';
        return '<span>' + icon + label + esc(c.v) + '</span>';
      });
    /* 头部附加信息（基本信息 / 年龄 / 性别 …）排在联系方式前面，保证导入时这些文字不丢。
     * 原简历模板按原文保留「基本信息：」这类纯标签项（作为下一条的前缀）；
     * 换到站内模板后旧版式的标签与分组全部丢掉，只保留有实际内容的文字（如「年龄：20」）。 */
    const isOriginTpl = s.template === ORIGIN_ID;
    const exRows = [];
    if (isOriginTpl) {
      let exLead = '';
      sanitizeExtras(b.extras).forEach((x) => {
        if (!x.value) { exLead += (x.label ? x.label + '：' : ''); return; }
        exRows.push({ label: exLead + (x.label ? x.label + '：' : ''), value: x.value });
        exLead = '';
      });
      if (exLead) exRows.push({ label: exLead, value: '', lead: true });
    } else {
      sanitizeExtras(b.extras).forEach((x) => { if (x.value) exRows.push({ label: x.label ? x.label + '：' : '', value: x.value }); });
    }
    const extras = exRows.map((x) => '<span' + (x.lead ? ' class="r-contact__lead"' : '') + '>' + (x.label ? '<em class="r-contact__k">' + esc(x.label) + '</em>' : '') + esc(x.value) + '</span>');
    if (!txt(e.name) && !txt(e.headline) && !contacts.length && !extras.length) return '';
    const photo = txt(e.photo) && s.photoShape !== 'none' ? '<img class="r-photo" src="' + esc(e.photo) + '" alt="">' : '';
    const rows = extras.concat(contacts);
    const contactHtml = rows.length ? '<div class="r-contacts">' + rows.join('') + '</div>' : '';
    /* 页眉「个人简历」斜切小标签是原简历的版式元素：只在原简历模板里显示；
     * 换到站内模板时连同原来的色块一起丢掉，页眉只保留姓名、求职意向与联系方式，由新模板自己的页眉样式来排版 */
    const bd = isOriginTpl ? sanitizeBadge(b.badge) : null;
    const badge = bd ? '<span class="r-badge"' + (bd.color ? ' style="background:' + esc(bd.color) + '"' : '') + '>' + esc(bd.text) + '</span>' : '';
    const hlLabel = txt(b.headlineLabel);
    const text = badge + (txt(e.name) ? '<h1 class="r-name">' + esc(e.name) + '</h1>' : '') +
      (txt(e.headline) ? '<div class="r-headline">' + (hlLabel ? '<em class="r-headline__k">' + esc(hlLabel) + '：</em>' : '') + esc(e.headline) + '</div>' : '');
    if (s.headerStyle === 'split') {
      return '<div class="r-profile r-profile--split"><div class="r-profile__text">' + text + '</div>' + contactHtml + photo + '</div>';
    }
    return '<div class="r-profile r-profile--' + s.headerStyle + '"><div class="r-profile__text">' + text + contactHtml + '</div>' + photo + '</div>';
  }

  function renderBlock(b, s) {
    const t = TYPES[b.type];
    const mode = { tl: s.layout === 'timeline', tag: s.skillTag === 1 && b.type === 'skills' };
    if (s.template !== ORIGIN_ID && b.type === 'skills' && b.entries.length >= 2) {
      // 换到站内模板后：如果每条技能的类别名完全一样（如导入时每条都叫「技能」），这个重复标签没有信息量，
      // 交给模板只展示技能内容（原简历模板仍按原文保留）
      const labels = b.entries.map((e) => txt(e && e.label)).filter(Boolean);
      if (labels.length === b.entries.length && labels.every((x) => x === labels[0]) && b.entries.every((e) => txt(e && e.detail))) mode.dropTitle = true;
    }
    let body;
    let count = 1;
    if (t.single) {
      body = b.type === 'profile' ? renderProfile(b, s) : renderEntry(t, b.entries[0] || {}, mode, null);
    } else {
      const parts = [];
      entryOrder(b, mode, s).forEach((i) => { const h = renderEntry(t, b.entries[i], mode, i); if (h) parts.push(h); });
      count = parts.length;
      body = parts.join('');
    }
    const empty = !body;
    if (empty) body = '<div class="r-empty">' + esc(YJ_T('点击填写「{0}」', [b.title || YJ_T(t.label)])) + '</div>';
    const bs = b.style || defaultBlockStyle();
    const name = b.title || YJ_T(t.label);
    const freeMode = s.layout === 'free';
    const fp = freeMode ? sanitizeFree(b.free) : null;
    const cls = 'r-block r-block--' + b.type + (bs.tint ? ' r-block--tint' : '') + (count >= 2 ? ' is-timeline' : '') + (empty ? ' is-empty' : '') + (freeMode ? ' is-free' : '');
    const freeStyle = fp
      ? 'left:' + fp.x + 'px;top:' + fp.y + 'px;width:' + fp.w + 'px'
      : 'left:0;top:0;width:' + Math.round(freeContentW(s) * 0.56) + 'px;visibility:hidden';
    const attr = (bs.title && bs.title !== 'inherit' ? ' data-title="' + bs.title + '"' : '') +
      (s.layout === 'grid' ? ' data-span="' + (bs.span === 2 ? 2 : 1) + '"' : '') +
      (freeMode ? ' data-free="1"' + (fp ? '' : ' data-free-missing="1"') + ' style="' + freeStyle + '"' : (bs.gapTop ? ' style="margin-top:' + Number(bs.gapTop) + 'px"' : '')) +
      (t.single ? ' data-single="1"' : '');
    return '<section class="' + cls + '" data-block-id="' + esc(b.id) + '"' + attr + '>' +
      '<span class="r-check" aria-hidden="true">' + ICON.check + '</span>' +
      '<span class="r-handle" data-drag="block" title="' + (freeMode ? '按住拖动模块位置' : '按住拖动这个模块') + '">' + ICON.grip + '<b>' + esc(name) + '</b></span>' +
      (freeMode ? '<span class="r-resize" data-resize="block" title="拖动调整宽度（Shift 微调）"></span>' : '') +
      (t.noTitle ? '' : '<h2 class="r-title">' + esc(name) + '</h2>') +
      '<div class="r-block__body">' + body + '</div></section>';
  }

  function applyStyle(s) {
    const p = paper.style;
    p.setProperty('--accent', s.accent);
    p.setProperty('--accent-soft', mixHex(s.accent, s.paperColor, 0.87));
    p.setProperty('--ink', s.ink);
    p.setProperty('--paper-color', s.paperColor);
    p.setProperty('--fs', s.fontSize + 'px');
    p.setProperty('--lh', String(s.lineHeight));
    p.setProperty('--margin-x', s.marginX + 'px');
    p.setProperty('--margin-y', s.marginY + 'px');
    p.setProperty('--gap', s.blockGap + 'px');
    p.setProperty('--entry-gap', s.entryGap + 'px');
    p.setProperty('--side-w', s.sideWidth + '%');
    p.setProperty('--title-scale', String(s.titleScale));
    p.setProperty('--name-scale', String(s.nameScale));
    p.setProperty('--photo-w', s.photoSize + 'px');
    p.setProperty('--measure', s.measure ? s.measure + 'em' : 'none');
    paper.dataset.font = s.font;
    paper.dataset.layout = s.layout;
    paper.dataset.title = s.titleStyle;
    paper.dataset.photo = s.photoShape;
    paper.dataset.side = s.sidePos;
    paper.dataset.entry = s.entryStyle;
    paper.dataset.bullet = s.bullet;
    paper.dataset.icons = s.contactIcon ? '1' : '0';
    paper.dataset.tex = s.paperTexture;
    paper.dataset.sketch = s.sketch ? '1' : '0';
    paper.dataset.measure = s.measure ? '1' : '0';
    paper.dataset.dark = isDarkHex(s.paperColor) ? '1' : '0';
    printStyle.textContent = '@page { size: A4; margin: ' + (s.marginY * 25.4 / 96).toFixed(1) + 'mm ' + (s.marginX * 25.4 / 96).toFixed(1) + 'mm; }';
    customCssEl.textContent = scopeCss(s.customCss);
    const fb = $('#btn-free');
    if (fb) {
      const on = s.layout === 'free';
      fb.classList.toggle('is-on', on);
      fb.setAttribute('aria-pressed', on ? 'true' : 'false');
      fb.textContent = on ? '退出自由拖拽' : '自由拖拽';
    }
    const rm = $('#resume-mode');
    if (rm) {
      const rNow = current();
      const hasCv = !!(rNow.canvas && rNow.canvas.elements && rNow.canvas.elements.length);
      rm.hidden = !hasCv;
      const m = hasCv && rNow.canvas.on !== false ? 'canvas' : 'blocks';
      $$('[data-mode]', rm).forEach((b) => {
        const on = b.dataset.mode === m;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  }

  /* 名字彩蛋：留白处用姓名里的字做低对比装饰 */
  function watermarkHtml(r, s) {
    if (!s.watermark) return '';
    const pb = r.blocks.find((b) => b.type === 'profile');
    const name = pb ? txt((pb.entries[0] || {}).name) : '';
    const mark = txt(s.watermarkText).slice(0, 4) || name.slice(0, 1);
    return mark ? '<div class="r-wm" aria-hidden="true">' + esc(mark) + '</div>' : '';
  }

  function zoneInk(d, s) {
    if (!d) return { force: false, ink: s.ink, muted: mixHex(s.ink, s.paperColor, 0.3), dark: false };
    let ink = '';
    if (d.ink === 'light') ink = '#ffffff';
    else if (d.ink === 'dark') ink = s.ink;
    else if (/^#[0-9a-fA-F]{6}$/.test(d.ink || '')) ink = d.ink.toLowerCase();
    else ink = isDarkHex(decoComposite(d, s.paperColor)) ? '#ffffff' : s.ink;
    const inkLight = !isDarkHex(ink);
    // 自动模式只在底色偏暗时强制反白；手动指定文字色则始终按指定色覆盖
    const force = d.ink ? true : inkLight;
    return {
      force: force,
      ink: ink,
      muted: ink === '#ffffff' ? 'rgba(255, 255, 255, .82)' : mixHex(ink, s.paperColor, 0.32),
      dark: inkLight
    };
  }

  function zoneDecoAttr(zone, s) {
    const d = decoOf(zone, s);
    if (!d) return '';
    const pad = zone === 'side' ? (s.sidePos === 'top' ? 'padding:12px 14px;' : 'padding:16px 14px 12px;') : 'padding:12px 14px;';
    const k = zoneInk(d, s);
    const vars = k.force ? '--zi:' + k.ink + ';--zm:' + k.muted + ';color:' + k.ink + ';' : '';
    return ' data-ink="' + (k.force ? 'force' : 'auto') + '" data-inkdark="' + (k.force && k.dark ? '1' : '0') + '"' +
      ' style="background:' + decoFill(d) + ';border-radius:' + d.radius + 'px;' + vars + pad + '"';
  }

  function decoLayer(s) {
    const items = (s.decos || []).filter((d) => d.on && (d.kind === 'band' || d.kind === 'bar' || d.kind === 'block'));
    if (!items.length) return '';
    return '<div class="r-decos" aria-hidden="true">' + items.map((d) => {
      let box;
      if (d.kind === 'band') box = 'left:0;right:0;' + (d.at === 'bottom' ? 'bottom:0;' : 'top:0;') + 'height:' + d.height + 'px;';
      else if (d.kind === 'bar') box = 'top:0;bottom:0;' + (d.at === 'right' ? 'right:0;' : 'left:0;') + 'width:' + d.width + 'px;';
      else box = 'left:' + d.x + '%;top:' + d.y + '%;width:' + d.w + '%;height:' + d.h + '%;';
      return '<i class="r-deco" style="' + box + 'background:' + decoFill(d) + ';border-radius:' + d.radius + 'px"></i>';
    }).join('') + '</div>';
  }

  function zoneHtml(zone, label, html) {
    return '<div class="r-zone r-zone--' + zone + (html ? '' : ' is-empty') + '" data-zone="' + zone + '"' + zoneDecoAttr(zone, current().style) + '>' +
      '<span class="r-zone__label">' + label + '</span>' + html + '<div class="r-zone__hint">把模块拖到这里</div></div>';
  }

  /* ---------- 画布元素层渲染 ---------- */

  const canvasFont = (e) => 'var(' + (e.serif ? '--font-serif' : '--font-ui') + ')';

  /* 文字按「基线」定位：PDF 给的是基线坐标，而 CSS 的 top 是行框顶。
   * 不同字体、不同行高下，基线离行框顶的距离不一样，写死系数会整体偏移。
   * 这里在运行时实测一次（按字体族缓存），让基线严格落在 PDF 的位置上。 */
  const CV_LINE_HEIGHT = 1.2;
  const CV_TOP_RATIO = 0.86;   // 提取器写入 y 时用的估算系数：y = base - size * CV_TOP_RATIO
  const baselineCache = {};

  function measureBaselineRatio(serif) {
    const key = serif ? 'serif' : 'sans';
    if (baselineCache[key] != null) return baselineCache[key];
    let ratio = 0.86;
    try {
      const d = document.createElement('div');
      d.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden;white-space:pre;' +
        'font-family:' + (serif ? 'var(--font-serif)' : 'var(--font-ui)') + ';font-size:100px;line-height:' + CV_LINE_HEIGHT;
      d.textContent = '国Hg';
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      d.appendChild(probe);
      document.body.appendChild(d);
      const dr = d.getBoundingClientRect();
      const br = probe.getBoundingClientRect();
      const r = (br.top - dr.top) / 100;
      if (isFinite(r) && r > 0.3 && r < 1.6) ratio = r;
      d.remove();
    } catch (e) { /* 测量失败时退回估算系数 */ }
    baselineCache[key] = ratio;
    return ratio;
  }

  /* 模型里的 y 是按 CV_TOP_RATIO 估算出来的行框顶；这里换算成实测基线对应的 top */
  function canvasTextTop(e) {
    const base = e.y + e.size * CV_TOP_RATIO;
    return Math.round((base - e.size * measureBaselineRatio(e.serif)) * 100) / 100;
  }

  /* 按层级（z，缺省 0）稳定排序；同层保持 PDF 内容流顺序（图形在下、文字在上） */
  function canvasOrdered(elements) {
    return (elements || []).map((e, i) => ({ e: e, i: i }))
      .sort((a, b) => ((Number(a.e.z) || 0) - (Number(b.e.z) || 0)) || (a.i - b.i))
      .map((x) => x.e);
  }

  /* path 的 d 是 PDF 页面绝对坐标，e.x/e.y 是包围盒左上角；拖动或改 X/Y 后偏移了，
   * 渲染时用差值平移整页 SVG（刚导入时差值为 0，与原版完全一致） */
  function canvasPathBase(e) {
    const toks = String(e.d || '').match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g) || [];
    let cmd = '', minX = Infinity, minY = Infinity, i = 0, n = 0, ok = true;
    while (i < toks.length) {
      const t = toks[i];
      if (/^[A-Za-z]$/.test(t)) {
        cmd = t; i++;
        if (cmd === 'Z' || cmd === 'z') continue;
        if (cmd !== 'M' && cmd !== 'L' && cmd !== 'C') { ok = false; break; }
        continue;
      }
      if (cmd !== 'M' && cmd !== 'L' && cmd !== 'C') { ok = false; break; }
      const pairs = cmd === 'C' ? 3 : 1;
      if (i + pairs * 2 > toks.length) { ok = false; break; }
      for (let k = 0; k < pairs; k++) {
        const x = Number(toks[i]), y = Number(toks[i + 1]); i += 2;
        if (!isFinite(x) || !isFinite(y)) { ok = false; break; }
        minX = Math.min(minX, x); minY = Math.min(minY, y); n++;
      }
      if (!ok) break;
    }
    return ok && n ? { x: minX, y: minY } : { x: Number(e.x) || 0, y: Number(e.y) || 0 };
  }

  function canvasElHtml(e, sel) {
    const top = e.type === 'text' ? canvasTextTop(e) : e.y;
    const box = 'left:' + e.x + 'px;top:' + top + 'px;';
    const common = ' data-ce-id="' + esc(e.id) + '" data-ce-type="' + e.type + '"' + (sel ? ' data-ce-sel="1"' : '') +
      ' style="' + box;
    if (e.type === 'text') {
      // 字号、颜色、字重全部按 PDF 原样；宽度留足，避免文字被挤换行破坏版式
      return '<div class="cv-el cv-text"' + common + 'width:' + Math.max(e.w + 8, 20) + 'px;font-size:' + e.size + 'px;line-height:' + CV_LINE_HEIGHT + ';color:' + e.color +
        ';font-family:' + canvasFont(e) + ';font-weight:' + (e.bold ? 700 : 400) + ';font-style:' + (e.italic ? 'italic' : 'normal') + '">' +
        esc(e.text) + '</div>';
    }
    if (e.type === 'rect') {
      return '<div class="cv-el cv-rect"' + common + 'width:' + e.w + 'px;height:' + e.h + 'px;' +
        (e.fill ? 'background:' + e.fill + ';' : '') +
        (e.stroke ? 'outline:' + e.strokeWidth + 'px solid ' + e.stroke + ';outline-offset:-' + e.strokeWidth + 'px;' : '') +
        'border-radius:' + (e.radius || 0) + 'px"></div>';
    }
    if (e.type === 'path') {
      // 路径坐标是纸张绝对像素，这里用整页 SVG 承载，元素本身只是选中热区；拖动后按差值平移
      const pb = canvasPathBase(e);
      const tx = Math.round(((Number(e.x) || 0) - pb.x) * 100) / 100;
      const ty = Math.round(((Number(e.y) || 0) - pb.y) * 100) / 100;
      return '<svg class="cv-el cv-path" data-ce-id="' + esc(e.id) + '" data-ce-type="path"' + (sel ? ' data-ce-sel="1"' : '') +
        ' style="left:' + tx + 'px;top:' + ty + 'px;width:794px;height:1123px" viewBox="0 0 794 1123"><path d="' + esc(e.d) + '"' +
        (e.fill ? ' fill="' + e.fill + '"' : ' fill="none"') +
        (e.stroke ? ' stroke="' + e.stroke + '" stroke-width="' + e.strokeWidth + '" stroke-linecap="round" stroke-linejoin="round"' : '') +
        ' pointer-events="stroke"/></svg>';
    }
    return '<img class="cv-el cv-img" alt=""' + common + 'width:' + e.w + 'px;height:' + e.h + 'px" src="' + esc(e.src) + '">';
  }

  function canvasLayerHtml(r) {
    if (!r.canvas || r.canvas.on === false || !r.canvas.elements.length) return '';
    const ids = Array.isArray(ui.canvasSelIds) && ui.canvasSelIds.length ? ui.canvasSelIds : (ui.canvasSel ? [ui.canvasSel] : []);
    // 先按层级 z 排序（同层保持 PDF 内容流顺序：图形在下、文字在上）
    return '<div class="cv-layer" data-canvas="1">' + canvasOrdered(r.canvas.elements).map((e) => canvasElHtml(e, ids.indexOf(e.id) >= 0)).join('') + '</div>';
  }

  function renderPreview() {
    const r = current();
    const s = r.style;
    applyStyle(s);
    const cv = r.canvas && r.canvas.on !== false && r.canvas.elements.length ? r.canvas : null;
    if (cv) {
      // 画布模式：纸张上只有 1:1 还原的元素，语义模块不参与渲染
      const selIds0 = Array.isArray(ui.canvasSelIds) && ui.canvasSelIds.length ? ui.canvasSelIds : (ui.canvasSel ? [ui.canvasSel] : []);
      paper.innerHTML = '<div class="cv-layer" data-canvas="1">' + canvasOrdered(cv.elements).map((e) => canvasElHtml(e, selIds0.indexOf(e.id) >= 0)).join('') + '</div>';
      layoutCanvasPaper(cv);
      paintSelection();
      paintCanvasSelection();
      layoutSheet();
      return;
    }
    const groups = { header: [], main: [], side: [] };
    paper.classList.remove('is-canvas');
    paper.style.minHeight = '';
    r.blocks.forEach((b) => { if (b.visible && groups[b.zone]) groups[b.zone].push(renderBlock(b, s)); });
    const head = groups.header.join('');
    let html;
    if (s.layout === 'free') {
      const flat = [];
      r.blocks.forEach((b) => { if (b.visible) flat.push(renderBlock(b, s)); });
      html = '<div class="r-body r-body--free" data-zone="body">' + flat.join('') + '</div>';
    } else if (s.layout === 'two') {
      const top = s.sidePos === 'top';
      html = zoneHtml('header', '页眉', head) +
        '<div class="r-body r-body--two' + (top ? ' r-body--two--top' : '') + '">' + zoneHtml('side', top ? '顶部栏' : '侧栏', groups.side.join('')) + zoneHtml('main', '主栏', groups.main.join('')) + '</div>';
    } else if (s.layout === 'timeline' || s.layout === 'grid') {
      html = zoneHtml('header', '页眉', head) +
        '<div class="r-body r-body--' + s.layout + '">' + zoneHtml('body', s.layout === 'timeline' ? '时间轴' : '卡片区', groups.main.concat(groups.side).join('')) + '</div>';
    } else {
      html = zoneHtml('header', '页眉', head) +
        '<div class="r-body r-body--one">' + zoneHtml('main', '主栏', groups.main.join('')) + zoneHtml('side', '侧栏', groups.side.join('')) + '</div>';
    }
    if (!r.blocks.some((b) => b.visible)) {
      html = '<div class="paper-empty"><p>所有模块都被隐藏了</p><p>在左侧点眼睛图标重新显示，或添加一个新模块。</p></div>';
    }
    paper.innerHTML = decoLayer(s) + watermarkHtml(r, s) + html;
    if (s.layout === 'free') layoutFreePaper();
    paintSelection();
    layoutSheet();
  }

  /* ---------- 画布元素：选中 / 拖动 / 原地改字 ---------- */

  function canvasOn() { const r = current(); return !!(r.canvas && r.canvas.on !== false && r.canvas.elements.length); }
  function canvasEl(id) { const r = current(); return (r.canvas && r.canvas.elements.find((e) => e.id === id)) || null; }

  /* ---------- PDF 导入后的模块识别与双模式（原版还原 / 模块编辑） ---------- */

  function blockHasContent(b) {
    if (!b) return false;
    if (b.type === 'profile') {
      const p = (b.entries && b.entries[0]) || {};
      return TYPES.profile.fields.some((f) => f.type !== 'photo' && txt(p[f.k]));
    }
    return (b.entries || []).some((e) => entryHasContent(b.type, e));
  }

  function meaningfulBlocks(r) {
    return (((r || current()).blocks) || []).filter(blockHasContent);
  }

  function moduleTitles(r) {
    return meaningfulBlocks(r).map((b) => b.title || TYPES[b.type].label);
  }

  /* 删掉与基本信息重复的「自定义模块」（很多 PDF 会把姓名 / 年龄 / 电话整段当成一节） */
  function stripJunkCustomBlocks(r) {
    if (!r || !Array.isArray(r.blocks)) return;
    const prof = ((r.blocks.find((x) => x.type === 'profile') || { entries: [{}] }).entries[0]) || {};
    const pname = txt(prof.name);
    r.blocks = r.blocks.filter((b) => {
      if (b.type !== 'custom') return true;
      const all = b.entries.map((e) => Object.keys(e).map((k) => txt(e[k])).join(' ')).join(' ');
      if (!txt(all)) return false;
      const contact = /(电话|手机|邮箱|求职意向|年龄|微信)/.test(all);
      if (contact && pname && (txt(b.title) === pname || all.indexOf(pname) >= 0)) return false;
      return true;
    });
  }

  /* ---------- 原简历模板（origin）：把 PDF 导入的版式识别成一套可套用的样式 ---------- */

  const ORIGIN_ID = 'origin';
  const ORIGIN_NAME = '原简历模板';

  function sanitizeOrigin(o) {
    if (!o || typeof o !== 'object') return null;
    const st = sanitizeStyle(o.style || {});
    return {
      name: txt(o.name).slice(0, 16) || ORIGIN_NAME,
      desc: txt(o.desc).slice(0, 48) || '按导入 PDF 识别的原版式',
      style: styleWithDefaults(Object.assign({}, st, { template: ORIGIN_ID }))
    };
  }

  function originOf(r) {
    r = r || current();
    return r && r.origin && r.origin.style ? r.origin : null;
  }

  /* 模板样式解析：站内模板 + 当前简历的「原简历模板」 */
  function templateStyleFor(id, r) {
    r = r || current();
    if (id === ORIGIN_ID) {
      const o = originOf(r);
      return o ? styleWithDefaults(Object.assign({}, o.style, { template: ORIGIN_ID })) : null;
    }
    const t = TEMPLATES.find((x) => x.id === id);
    return t ? templateStyle(t) : null;
  }

  /* 从画布元素与解析结果推断原简历的版式，转成站点样式字段：
   * 版式（单栏 / 双栏 + 侧栏位置与宽度 / 时间线）、页眉、标题（通栏色带 / 下划线 / 极简）、字体、主题色、正文色、
   * 字号、行距、姓名倍率、边距、照片尺寸、侧栏底色；识别不到的字段回退到默认值。 */
  function inferOriginTemplate(r, elements, parsed) {
    const els = (Array.isArray(elements) ? elements : []).filter(Boolean);
    const texts = els.filter((e) => e.type === 'text' && txt(e.text));
    const pageW = 794;
    const pageH = 1123;
    const st = (r && r.style) || {};
    const det = (parsed && parsed.detection) || null;
    const topKey = (o) => Object.keys(o).sort((a, b) => o[b] - o[a])[0];
    const sat = (hex) => { const c = hexRgb(hex); return Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]); };
    const weightOf = (t) => Math.min(24, Math.max(1, txt(t).length));

    // 正文尺寸：按文字长度加权的众数（四舍五入到 1px，避免 14.3 这类小数抬高字号）
    const sizeW = {};
    texts.forEach((e) => {
      const k = Math.round((Number(e.size) || 0));
      if (k < 8) return;
      sizeW[k] = (sizeW[k] || 0) + weightOf(e.text);
    });
    const bodySize = Number(topKey(sizeW)) || 14;
    const fontSize = Math.round(Math.min(16, Math.max(12, bodySize)));
    const isBody = (e) => Math.abs((Number(e.size) || 0) - bodySize) <= 1.6;

    // 纸张底色：覆盖整页的大矩形
    let paperColor = '#ffffff';
    els.forEach((e) => {
      if (e.type === 'rect' && e.fill && e.w >= pageW * 0.8 && e.h >= pageH * 0.55) paperColor = e.fill;
    });
    const darkPaper = isDarkHex(paperColor);

    // 正文颜色：正文尺寸里出现最多的深色（深色纸取浅色）
    const inkW = {};
    texts.forEach((e) => {
      if (!isBody(e) || !e.color) return;
      if (darkPaper ? isDarkHex(e.color) : !isDarkHex(e.color)) return;
      inkW[e.color] = (inkW[e.color] || 0) + weightOf(e.text);
    });
    const ink = topKey(inkW) || (darkPaper ? '#f3f4f6' : '#222222');

    // 主题色：高饱和度的文字 / 色块，按文字长度与色块面积加权
    const accW = {};
    const addAcc = (hex, w) => {
      if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) return;
      const c = hex.toLowerCase();
      if (c === paperColor || sat(c) < 28) return;
      accW[c] = (accW[c] || 0) + w;
    };
    texts.forEach((e) => { if (e.color && sat(e.color) >= 28) addAcc(e.color, weightOf(e.text) * 0.6); });
    els.forEach((e) => {
      if (e.type === 'rect') {
        const area = Math.max(0, e.w) * Math.max(0, e.h);
        if (area >= 900 && area < pageW * pageH * 0.55) addAcc(e.fill, Math.sqrt(area) / 22);
      } else if (e.type === 'path') addAcc(e.fill, 0.2);
    });
    const accent = topKey(accW) || ink;

    // 字体：正文里衬线占比过半即宋体
    const bodyTexts = texts.filter(isBody);
    const serifN = bodyTexts.filter((e) => e.serif).length;
    const font = bodyTexts.length && serifN / bodyTexts.length > 0.5 ? 'serif' : 'sans';

    // 边距：内容元素（忽略整页底色）的最小 x / y，落到 2px 栅格
    const pageBg = (e) => e.type === 'rect' && e.w >= pageW * 0.88 && e.h >= pageH * 0.5;
    const contentEls = els.filter((e) => !pageBg(e));
    const grid2 = (v) => Math.round(v / 2) * 2;
    const minX = contentEls.length ? Math.min.apply(null, contentEls.map((e) => Number(e.x) || 0)) : 44;
    const minY = contentEls.length ? Math.min.apply(null, contentEls.map((e) => Number(e.y) || 0)) : 44;
    const marginX = Math.min(64, Math.max(28, grid2(minX)));
    const marginY = Math.min(64, Math.max(24, grid2(minY)));

    // 姓名倍率
    const bigSize = texts.reduce((m, e) => Math.max(m, Number(e.size) || 0), 0);
    const nameScale = Math.min(2.4, Math.max(1.4, Math.round((Math.max(bigSize, bodySize * 1.4) / bodySize) * 10) / 10));

    // 行距：同一左边、相邻两行的间距 / 字号，取中位数
    const rows = bodyTexts.slice().sort((a, b) => ((Number(a.x) || 0) - (Number(b.x) || 0)) || ((Number(a.y) || 0) - (Number(b.y) || 0)));
    const ratios = [];
    for (let i = 1; i < rows.length; i++) {
      const p = rows[i - 1], q = rows[i];
      if (Math.abs((Number(p.x) || 0) - (Number(q.x) || 0)) > 6) continue;
      const dy = (Number(q.y) || 0) - (Number(p.y) || 0);
      const ratio = dy / Math.max(8, bodySize);
      if (ratio >= 1.15 && ratio <= 2.3) ratios.push(ratio);
    }
    ratios.sort((a, b) => a - b);
    const lhRaw = ratios.length ? ratios[Math.floor(ratios.length / 2)] : 1.6;
    const lineHeight = Math.min(1.9, Math.max(1.35, Math.round(lhRaw * 20) / 20));

    // 页眉样式：居中 → 居中；顶部有通栏深色带 → 横幅；右上有照片 → 分栏
    let headerStyle = 'plain';
    if (det && det.headerStyle === 'center') headerStyle = 'center';
    else {
      const topBand = els.some((e) => e.type === 'rect' && !pageBg(e) && e.fill && (Number(e.y) || 0) <= 60 && e.w >= pageW * 0.55 && e.h >= 18 && e.h <= 180);
      const photo = els.some((e) => e.type === 'image' && (Number(e.y) || 0) <= pageH * 0.24 && ((Number(e.x) || 0) + (Number(e.w) || 0)) >= pageW * 0.6);
      if (topBand) headerStyle = 'banner';
      else if (photo) headerStyle = 'split';
    }

    // 标题样式：多处通栏色带 → 通栏色带；多处细下划线 → 下划线；否则极简
    const bands = els.filter((e) => e.type === 'rect' && !pageBg(e) && e.fill && e.w >= pageW * 0.42 && e.h >= 16 && e.h <= 64);
    const rules = els.filter((e) => e.type === 'rect' && e.fill && e.h > 0 && e.h <= 4 && e.w >= 24 && e.w <= pageW * 0.42);
    const titleStyle = bands.length >= 2 ? 'band' : (rules.length >= 2 ? 'line' : 'plain');

    // 逐角色字号 / 颜色：尽量贴近原 PDF；写进原模板的 customCss（切到别的模板时自动让位）
    const nameText = texts.slice().sort((a, b) => Number(b.size) - Number(a.size))[0];
    const nameSize = nameText ? Math.round(Number(nameText.size) * 10) / 10 : Math.round(bodySize * 2.2);
    const pb0 = (r.blocks || []).find((b) => b.type === 'profile');
    const headline = txt(((pb0 && pb0.entries && pb0.entries[0]) || {}).headline);
    const headlineText = headline ? texts.find((e) => txt(e.text).indexOf(headline) >= 0) : null;
    const headlineSize = headlineText ? Math.round(Number(headlineText.size) * 10) / 10 : 0;
    const titleSizes = [];
    bands.forEach((band) => {
      texts.forEach((t) => {
        const cx = Number(t.x) + Number(t.w || 0) / 2;
        const cy = Number(t.y) + Number(t.h || 0) / 2;
        if (cx >= Number(band.x) && cx <= Number(band.x) + Number(band.w) && cy >= Number(band.y) && cy <= Number(band.y) + Number(band.h)) titleSizes.push(Number(t.size));
      });
    });
    titleSizes.sort((a, b) => a - b);
    const titleSize = titleSizes.length ? Math.round(titleSizes[Math.floor(titleSizes.length / 2)] * 10) / 10 : 0;
    const colorW = {};
    texts.forEach((e) => { if (e.color) colorW[e.color] = (colorW[e.color] || 0) + weightOf(e.text); });
    const muted = Object.keys(colorW).filter((c) => c.toLowerCase() !== ink.toLowerCase() && c.toLowerCase() !== accent.toLowerCase() && isDarkHex(c) && sat(c) < 40).sort((a, b) => colorW[b] - colorW[a])[0] || '';
    const mutedSizes = texts.filter((e) => muted && e.color === muted).map((e) => Number(e.size)).sort((a, b) => a - b);
    const metaSize = mutedSizes.length ? Math.round(mutedSizes[Math.floor(mutedSizes.length / 2)] * 10) / 10 : 0;
    let cap = null;
    bands.forEach((band) => {
      if (cap) return;
      cap = els.find((e) => e.type === 'rect' && e !== band && e.fill && e.fill !== band.fill && Math.abs(Number(e.h) - Number(band.h)) <= 8 && Number(e.w) >= 12 && Number(e.w) <= 60 && Math.abs((Number(e.x) + Number(e.w)) - (Number(band.x) + Number(band.w))) <= 10 && Math.abs(Number(e.y) - Number(band.y)) <= 6) || null;
    });
    const bodyVals = texts.filter((e) => Math.round(Number(e.size)) === Math.round(bodySize)).map((e) => Number(e.size)).sort((a, b) => a - b);
    const bodyPx = bodyVals.length ? Math.round(bodyVals[Math.floor(bodyVals.length / 2)] * 10) / 10 : Math.round(bodySize * 10) / 10;
    const css = [];
    css.push('.r-name{font-size:' + nameSize + 'px;letter-spacing:0}');
    if (headlineSize) css.push('.r-headline{font-size:' + headlineSize + 'px}');
    css.push('.r-block__body{font-size:' + bodyPx + 'px;line-height:' + Math.min(1.9, Math.max(1.15, ratios.length ? lhRaw : 1.26)) + '}');
    if (titleSize) css.push(':scope[data-title="band"] .r-title{font-size:' + titleSize + 'px;padding:6px 10px;position:relative' + (cap ? ';padding-right:' + (Math.round(Number(cap.w)) + 14) + 'px' : '') + '}');
    if (cap && titleSize) css.push(':scope[data-title="band"] .r-title::after{content:"";position:absolute;top:0;right:0;bottom:0;width:' + Math.round(Number(cap.w)) + 'px;background:' + cap.fill + '}');
    if (metaSize) css.push('.r-entry__date,.r-entry__sub,.r-entry__title span,.r-meta{font-size:' + metaSize + 'px}');
    if (muted) css.push('.r-entry__date,.r-entry__sub,.r-entry__title span,.r-meta,.r-contacts{color:' + muted + '}');

    // 版式：优先解析结果，其次沿用当前样式
    let layout = 'one', sidePos = 'left', sideWidth = 32;
    if (det && det.layout === 'two') {
      layout = 'two';
      sidePos = det.columns && det.columns.side === 'right' ? 'right' : 'left';
      const pw = (det.pages && det.pages[0] && Number(det.pages[0].width)) || 595;
      const split = (det.columns && Number(det.columns.split)) || pw * 0.32;
      sideWidth = Math.min(42, Math.max(24, Math.round(split / pw * 100)));
    } else if (st.layout === 'two') {
      layout = 'two';
      sidePos = st.sidePos === 'right' ? 'right' : 'left';
      sideWidth = Math.min(42, Math.max(24, Math.round(Number(st.sideWidth) || 32)));
    } else if ((det && det.layout === 'timeline') || st.layout === 'timeline') {
      layout = 'timeline';
    }

    // 照片
    const img = els.filter((e) => e.type === 'image' && (Number(e.y) || 0) <= pageH * 0.4).sort((a, b) => b.w - a.w)[0];
    const photoSize = img ? Math.min(130, Math.max(70, Math.round((Number(img.w) || 85) / 5) * 5)) : 90;
    const photoShape = !img ? 'none' : (Math.abs(img.w - img.h) <= Math.max(img.w, img.h) * 0.12 ? 'round' : 'square');

    // 侧栏底色：双栏且侧栏一侧有一整块底色 → 侧栏色块
    const decos = [];
    if (layout === 'two' && sidePos !== 'top') {
      const bg = els.filter((e) => e.type === 'rect' && e.fill && e.fill !== paperColor && e.h >= pageH * 0.35 && e.w >= pageW * 0.16 && e.w <= pageW * 0.45 && ((sidePos === 'left' && (Number(e.x) || 0) <= 40) || (sidePos === 'right' && ((Number(e.x) || 0) + e.w) >= pageW - 40)))[0];
      if (bg) decos.push(sanitizeDeco({ kind: 'side', color: bg.fill, alpha: 100, radius: 0 }));
    }

    const style = styleWithDefaults(sanitizeStyle({
      template: ORIGIN_ID,
      layout: layout,
      sidePos: sidePos,
      sideWidth: sideWidth,
      headerStyle: headerStyle,
      titleStyle: titleStyle,
      titleScale: 1,
      font: font,
      accent: accent,
      ink: ink,
      paperColor: paperColor,
      fontSize: fontSize,
      lineHeight: lineHeight,
      nameScale: nameScale,
      marginX: marginX,
      marginY: marginY,
      photoShape: photoShape,
      photoSize: photoSize,
      decos: decos,
      customCss: css.join('\n')
    }));
    const headText = { plain: '常规页眉', split: '分栏页眉', center: '居中页眉', banner: '横幅页眉', tint: '浅底页眉', rule: '下划线页眉', leftbar: '左条页眉' }[style.headerStyle] || '常规页眉';
    const titleText = { band: '通栏色带标题', line: '下划线标题', bar: '色条标题', box: '色块标题', tint: '浅底色带', plain: '极简标题', caps: '小标题', shade: '浅灰底', center: '居中标题', number: '编号标题', dot: '圆点标题', gutter: '左栏标题' }[style.titleStyle] || '极简标题';
    const bits = [structureOf(style).label + (style.layout === 'two' && style.sidePos !== 'top' ? (style.sidePos === 'right' ? '·右侧栏' : '·左侧栏') : ''), headText, titleText];
    if (style.font === 'serif') bits.push('宋体');
    bits.push(style.accent.toUpperCase());
    return { name: ORIGIN_NAME, desc: bits.join(' · ').slice(0, 48), style: style };
  }

  /* 按画布文字的位置，把语义模块的分区（主栏 / 侧栏）与顺序对齐回原文 */
  function applyOriginLayout(r, elements) {
    if (!r || !Array.isArray(r.blocks)) return;
    const els = (Array.isArray(elements) ? elements : []).filter((e) => e && e.type === 'text' && txt(e.text));
    if (!els.length) return;
    const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();
    const pool = els.map((e) => ({ x: Number(e.x) || 0, y: Number(e.y) || 0, t: norm(e.text) })).filter((p) => p.t.length >= 3);
    if (!pool.length) return;
    const geo = {};
    r.blocks.forEach((b) => {
      if (b.type === 'profile') return;
      const t = TYPES[b.type];
      const sn = [];
      (b.entries || []).forEach((en) => {
        t.fields.forEach((f) => {
          if (f.type === 'photo') return;
          txt(en[f.k]).split(/\n+/).forEach((seg) => {
            const s = norm(seg).replace(/^[•·\-–—*]+/, '');
            if (s.length >= 3) sn.push(s);
          });
        });
      });
      if (!sn.length) return;
      const hits = [];
      pool.forEach((p) => {
        if (sn.some((s) => p.t.indexOf(s) >= 0 || (s.length >= 6 && s.indexOf(p.t) >= 0 && p.t.length >= 4))) hits.push(p);
      });
      if (!hits.length) return;
      const ys = hits.map((h) => h.y).sort((a, b) => a - b);
      const xs = hits.map((h) => h.x).sort((a, b) => a - b);
      geo[b.id] = { y: ys[0], x: xs[Math.floor(xs.length / 2)] };
    });
    const s = r.style || {};
    if (s.layout === 'two') {
      const splitPx = 794 * (Number(s.sideWidth) || 32) / 100;
      const sideLeft = s.sidePos !== 'right';
      r.blocks.forEach((b) => {
        if (b.type === 'profile') { b.zone = 'header'; return; }
        const g = geo[b.id];
        if (!g) return;
        b.zone = (sideLeft ? g.x < splitPx : g.x >= splitPx) ? 'side' : 'main';
      });
    } else if (s.layout === 'one' || s.layout === 'timeline') {
      r.blocks.forEach((b) => { if (b.type !== 'profile') b.zone = 'main'; });
    }
    // 稳定重排：只对测到位置的模块按 y 排序，其余留在原位
    const slots = r.blocks.map((b, i) => ({ b: b, i: i }));
    const idxs = [];
    slots.forEach((x, i) => { if (geo[x.b.id]) idxs.push(i); });
    if (idxs.length < 2) return;
    const matched = idxs.map((i) => slots[i]).sort((a, b) => (geo[a.b.id].y - geo[b.b.id].y) || (a.i - b.i));
    const out = slots.slice();
    idxs.forEach((slot, k) => { out[slot] = matched[k]; });
    r.blocks = out.map((x) => x.b);
  }

  /* 模块按版式自动归位：双栏时把适合侧栏的模块放进侧栏（侧栏空着时），单栏切换时把侧栏模块收回主栏 */
  function adaptZonesForLayout(r, flattenOne) {
    if (!r || !Array.isArray(r.blocks)) return false;
    const s = r.style || {};
    let changed = false;
    const body = r.blocks.filter((b) => b.type !== 'profile' && TYPES[b.type]);
    r.blocks.forEach((b) => {
      if (TYPES[b.type] && b.type === 'profile' && b.zone !== 'header') { b.zone = 'header'; changed = true; }
    });
    if (s.layout === 'one' && flattenOne) {
      body.forEach((b) => { if (b.zone === 'side') { b.zone = 'main'; changed = true; } });
      return changed;
    }
    if (s.layout !== 'two') return changed;
    const filled = body.filter((b) => blockHasContent(b));
    if (filled.length < 2) return changed;
    const main = filled.filter((b) => b.zone === 'main');
    const side = filled.filter((b) => b.zone === 'side');
    if (side.length && main.length) return changed;
    if (!side.length) {
      let cands = filled.filter((b) => TYPES[b.type].zone === 'side');
      if (!cands.length) cands = filled.filter((b) => b.type === 'summary' || b.type === 'custom');
      if (!cands.length) {
        const weight = (b) => JSON.stringify(b.entries || []).length;
        cands = [filled.slice().sort((a, b) => weight(a) - weight(b))[0]];
      }
      cands = cands.filter(Boolean);
      cands.forEach((b) => { if (b.zone !== 'side') { b.zone = 'side'; changed = true; } });
      if (!filled.some((b) => b.zone === 'main')) {
        const back = cands.find((b) => TYPES[b.type].zone === 'main') || cands[cands.length - 1];
        if (back) { back.zone = 'main'; changed = true; }
      }
    } else if (!main.length) {
      const back = side.find((b) => TYPES[b.type].zone === 'main') || side[side.length - 1];
      if (back) { back.zone = 'main'; changed = true; }
    }
    return changed;
  }

  /* 旧版「只有画布没有模块」的简历：用画布里的文字按行重排，临时重建语义模块 */
  function blocksFromCanvasText(r) {
    const texts = ((r.canvas && r.canvas.elements) || []).filter((e) => e.type === 'text' && txt(e.text));
    if (!texts.length) return null;
    texts.sort((a, b) => (a.y - b.y) || (a.x - b.x));
    const lines = [];
    let cur = [];
    let curY = null;
    let curH = 0;
    texts.forEach((e) => {
      const h = Math.max(e.size || 10, e.h || 0);
      const breakLine = curY !== null && Math.abs(e.y - curY) > Math.max(3, Math.min(curH, h) * 0.42);
      if (breakLine) {
        if (cur.length) lines.push(cur.sort((a, b) => a.x - b.x).map((z) => txt(z.text)).join(' '));
        cur = [];
        curY = e.y;
        curH = h;
      } else if (curY === null) {
        curY = e.y;
        curH = h;
      }
      cur.push(e);
    });
    if (cur.length) lines.push(cur.sort((a, b) => a.x - b.x).map((z) => txt(z.text)).join(' '));
    try {
      const parsed = parseTextWithModule(lines.join('\n'), { source: 'pdf' });
      const res = inputToResume(parsed.resume);
      let blocks = res.resume.blocks.filter((b) => b.type === 'profile' || b.entries.some((e) => entryHasContent(b.type, e)));
      if (!blocks.length) return null;
      const tmp = { blocks: blocks };
      stripJunkCustomBlocks(tmp);
      blocks = tmp.blocks;
      return blocks.length ? { blocks: blocks, parsed: parsed } : null;
    } catch (e) { return null; }
  }

  /* 画布里有证件照、语义模块里没有时，把照片带进基本信息模块，模块化后仍保留照片 */
  function adoptCanvasPhoto(r, elements) {
    if (!r || !r.origin || !r.origin.style || r.origin.style.photoShape === 'none') return;
    const pb = r.blocks.find((b) => b.type === 'profile');
    if (!pb || !pb.entries[0] || txt(pb.entries[0].photo)) return;
    const img = (elements || []).filter((e) => e && e.type === 'image' && /^data:image\//.test(e.src || '') && (Number(e.y) || 0) <= 1123 * 0.35 && e.w >= 40 && e.h >= 40).sort((a, b) => (b.w * b.h) - (a.w * a.h))[0];
    if (!img) return;
    pb.entries[0].photo = img.src;
  }

  /* 画布顶部斜切标签（如「个人简历」）：文字落在深色形状里时，作为基本信息模块的页眉标签 */
  function adoptHeaderBits(r, elements) {
    if (!r) return;
    const pb = r.blocks.find((b) => b.type === 'profile');
    if (!pb) return;
    const els = Array.isArray(elements) ? elements : [];
    const texts = els.filter((e) => e.type === 'text' && txt(e.text));
    if (texts.length < 2) return;
    const nameE = texts.reduce((m, e) => (Number(e.size) > Number(m.size) ? e : m), texts[0]);
    if (!nameE) return;
    if (!(pb.badge && pb.badge.text)) {
      const shapes = els.filter((e) => (e.type === 'rect' || e.type === 'path') && e.fill);
      const cand = texts.filter((e) => e !== nameE && txt(e.text).length >= 2 && txt(e.text).length <= 8 && (Number(e.y) + Number(e.h || 0)) <= (Number(nameE.y) + 4)).sort((a, b) => Number(a.y) - Number(b.y))[0];
      if (cand) {
        const bx = Number(cand.x), by = Number(cand.y), bw = Number(cand.w || 0), bh = Number(cand.h || 0);
        const shape = shapes.find((s) => bx >= Number(s.x) - 4 && bx + bw <= Number(s.x) + Number(s.w) + 8 && by >= Number(s.y) - 4 && by + bh <= Number(s.y) + Number(s.h) + 8);
        if (shape) pb.badge = sanitizeBadge({ text: txt(cand.text), color: shape.fill });
      }
    }
    /* 求职意向标签：原 PDF 常写成「求职意向：ui设计师」，把前缀保留为标签 */
    const head = txt((pb.entries[0] || {}).headline);
    if (head && !txt(pb.headlineLabel)) {
      const line = texts.find((e) => txt(e.text).indexOf(head) >= 0 && /^[^：:]{2,6}[：:]/.test(txt(e.text)));
      const m = line ? /^([^：:]{2,6})[：:]/.exec(txt(line.text)) : null;
      if (m) pb.headlineLabel = m[1];
    }
  }

  /* 导入的简历还没有「原简历模板」时补一份（旧版导入的简历在第一次进入模块编辑时触发） */
  function ensureOriginFor(r) {
    r = r || current();
    if (!r || !r.canvas || !r.canvas.elements || !r.canvas.elements.length) return null;
    if (originOf(r)) { adoptCanvasPhoto(r, r.canvas.elements); adoptHeaderBits(r, r.canvas.elements); return r.origin; }
    const og = sanitizeOrigin(inferOriginTemplate(r, r.canvas.elements, null));
    if (!og) return null;
    r.origin = og;
    applyOriginLayout(r, r.canvas.elements);
    adoptCanvasPhoto(r, r.canvas.elements);
    adoptHeaderBits(r, r.canvas.elements);
    return og;
  }

  /* 保证简历有一份可编辑的模块；成功返回 true（不会自动关掉画布，由调用方决定） */
  function ensureBlocksForModular(r) {
    r = r || current();
    if (!r || !r.canvas || !r.canvas.elements.length) return false;
    if (hasMeaningfulBlocks(r)) {
      r.blocks.forEach((b) => { b.visible = true; });
      ensureOriginFor(r);
      return true;
    }
    const built = blocksFromCanvasText(r);
    if (!built) return false;
    const titles = (built.parsed && built.parsed.detection && built.parsed.detection.sectionTitles) || {};
    Object.keys(titles).forEach((type) => {
      const t = txt(titles[type]).replace(/\s*[:：]\s*$/, '');
      if (!t || t.length > 16) return;
      const b = built.blocks.find((x) => x.type === type);
      if (b) b.title = t;
    });
    built.blocks.forEach((b) => { b.visible = true; if (ZONES.indexOf(b.zone) < 0) b.zone = TYPES[b.type].zone; });
    r.blocks = built.blocks;
    ui.selected = '';
    clearCanvasSel();
    selIds = [];
    selAnchor = '';
    ensureSelected();
    ensureOriginFor(r);
    return true;
  }

  function hasMeaningfulBlocks(r) {
    return meaningfulBlocks(r).length > 0;
  }

  /* 退出原版还原，进入模块编辑（不重绘；返回 false 表示识别不出模块） */
  function exitCanvasMode() {
    const r = current();
    if (!r.canvas || r.canvas.on === false) return true;
    if (!ensureBlocksForModular(r)) return false;
    r.canvas.on = false;
    clearCanvasSel();
    ensureSelected();
    return true;
  }

  /* 切换模式并重绘；用于顶部切换按钮与 API */
  function switchResumeMode(mode, opts) {
    const r = current();
    if (!r.canvas || !r.canvas.elements.length) return false;
    if (mode === 'canvas') {
      if (r.canvas.on === false) {
        r.canvas.on = true;
        clearCanvasSel();
        markEdited();
        if (!(opts && opts.silent)) changed(true);
      }
      return true;
    }
    if (!exitCanvasMode()) return false;
    markEdited();
    if (!(opts && opts.silent)) changed(true);
    return true;
  }

  /* API 修改模块 / 样式前调用：如果在原版还原则自动切到模块编辑 */
  function leaveCanvasForBlockEdit() {
    const r = current();
    if (!r.canvas || r.canvas.on === false) return true;
    if (!exitCanvasMode()) return false;
    markEdited();
    return true;
  }

  /* 样式输入（滑块 / 颜色）触发时离开画布：不重绘样式面板，避免打断拖动 */
  function leaveCanvasForStyleInput() {
    if (!canvasOn()) return false;
    if (!exitCanvasMode()) return false;
    markEdited();
    renderPreview();
    renderOutline();
    renderEditor();
    paintSelection();
    const note = $('.style-mode-note', paneStyle);
    if (note) note.remove();
    return true;
  }

  /* 选中的画布元素 id 列表（ui.canvasSel 是主选中，ui.canvasSelIds 记录多选） */
  function canvasSelList() {
    const r = current();
    const els = (r.canvas && r.canvas.elements) || [];
    const has = (id) => els.some((e) => e.id === id);
    let ids = Array.isArray(ui.canvasSelIds) ? ui.canvasSelIds.filter((id) => has(id)) : [];
    if (!ids.length && ui.canvasSel && has(ui.canvasSel)) ids = [ui.canvasSel];
    ui.canvasSelIds = ids;
    if (ids.indexOf(ui.canvasSel) < 0) ui.canvasSel = ids[ids.length - 1] || '';
    return ids;
  }

  function clearCanvasSel() {
    ui.canvasSel = '';
    ui.canvasSelIds = [];
  }

  /* opts.toggle：Shift/Ctrl 点击增减选中；opts.add：追加 */
  function selectCanvas(id, opts) {
    opts = opts || {};
    const cur = canvasSelList();
    let ids;
    if (!id) ids = [];
    else if (opts.toggle) ids = cur.indexOf(id) >= 0 ? cur.filter((x) => x !== id) : cur.concat([id]);
    else if (opts.add) ids = cur.indexOf(id) >= 0 ? cur.slice() : cur.concat([id]);
    else ids = [id];
    const primary = id && ids.indexOf(id) >= 0 ? id : (ids[ids.length - 1] || '');
    const same = ui.canvasSel === primary && ids.length === cur.length && ids.every((x, i) => x === cur[i]);
    if (same) return;
    ui.canvasSel = primary;
    ui.canvasSelIds = ids;
    paintCanvasSelection();
    renderCanvasInspector();
  }

  function paintCanvasSelection() {
    const ids = canvasSelList();
    $$('.cv-el', paper).forEach((el) => {
      if (el.dataset.ceSel) el.removeAttribute('data-ce-sel');
      if (ids.indexOf(el.dataset.ceId) >= 0) el.setAttribute('data-ce-sel', '1');
    });
    paintCanvasHandles(ids);
  }

  /* 单选时在元素右下角画一个缩放手柄（图形 path 不支持缩放，不画） */
  function paintCanvasHandles(ids) {
    const layer = $('.cv-layer', paper);
    if (!layer) return;
    $$('.cv-handle', layer).forEach((h) => h.remove());
    if (!ids || ids.length !== 1) return;
    const ce = canvasEl(ids[0]);
    if (!ce || ce.type === 'path') return;
    const dom = layer.querySelector('.cv-el[data-ce-id="' + ce.id + '"]');
    if (!dom) return;
    const pr = paper.getBoundingClientRect();
    const dr = dom.getBoundingClientRect();
    const z = pr.width / A4_W || 1;
    if (!z || !dr.width) return;
    const h = document.createElement('i');
    h.className = 'cv-handle';
    h.dataset.ceHandle = '1';
    h.title = ce.type === 'text' ? '拖动改字号（按住 Shift 等比）' : '拖动改大小（按住 Shift 等比）';
    h.style.left = Math.round(((dr.right - pr.left) / z + 2) * 100) / 100 + 'px';
    h.style.top = Math.round(((dr.bottom - pr.top) / z + 2) * 100) / 100 + 'px';
    layer.appendChild(h);
  }

  function canvasGuideHost() {
    const layer = $('.cv-layer', paper);
    if (!layer) return null;
    let g = $('.cv-guides', layer);
    if (!g) { g = document.createElement('div'); g.className = 'cv-guides'; g.setAttribute('aria-hidden', 'true'); layer.appendChild(g); }
    return g;
  }

  function paintCanvasGuides(xs, ys) {
    const g = canvasGuideHost();
    if (!g) return;
    g.innerHTML = (xs || []).map((x) => '<i class="r-guide r-guide--v" style="left:' + x + 'px"></i>').join('') +
      (ys || []).map((y) => '<i class="r-guide r-guide--h" style="top:' + y + 'px"></i>').join('');
  }

  function clearCanvasGuides() {
    $$('.cv-guides', paper).forEach((g) => g.remove());
  }

  /* 拖动单个元素时的吸附：纸张左 / 中 / 右边 + 其他元素的边缘与中线，阈值 6px */
  function canvasSnapBox(x, y, bw, bh, exclude) {
    const xs = [0, A4_W / 2, A4_W];
    const ys = [0];
    const layer = $('.cv-layer', paper);
    const pr = paper.getBoundingClientRect();
    const z = pr.width / A4_W || 1;
    if (layer && z) {
      $$('.cv-el', layer).forEach((el) => {
        if (exclude.indexOf(el.dataset.ceId) >= 0 || el.classList.contains('cv-path')) return;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return;
        const ox = (r.left - pr.left) / z, oy = (r.top - pr.top) / z, ow = r.width / z, oh = r.height / z;
        xs.push(ox, ox + ow / 2, ox + ow);
        ys.push(oy, oy + oh / 2, oy + oh);
      });
    }
    const thresh = 6;
    let bx = null, by = null;
    [x, x + bw / 2, x + bw].forEach((ed) => xs.forEach((tg) => {
      const d = tg - ed;
      if (Math.abs(d) <= thresh && (!bx || Math.abs(d) < Math.abs(bx.d))) bx = { d: d, at: Math.round(tg) };
    }));
    [y, y + bh / 2, y + bh].forEach((ed) => ys.forEach((tg) => {
      const d = tg - ed;
      if (Math.abs(d) <= thresh && (!by || Math.abs(d) < Math.abs(by.d))) by = { d: d, at: Math.round(tg) };
    }));
    return { dx: bx ? bx.d : 0, dy: by ? by.d : 0, gx: bx ? [bx.at] : [], gy: by ? [by.at] : [] };
  }

  /* 移动 / 缩放画布元素：按纸张缩放比换算像素位移，DOM 直接在原地更新，松手后再统一落盘重绘 */
  let cvDrag = null;

  function onCanvasPointerDown(e) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    const layer = $('.cv-layer', paper);
    if (!layer) return;
    const z = paper.getBoundingClientRect().width / A4_W || 1;

    // 右下角缩放手柄
    const handle = t.closest('.cv-handle');
    if (handle) {
      const id = ui.canvasSel;
      const ce = canvasEl(id);
      const dom = ce ? layer.querySelector('.cv-el[data-ce-id="' + ce.id + '"]') : null;
      if (!ce || !dom) return;
      cvDrag = {
        mode: 'resize', pid: e.pointerId, x0: e.clientX, y0: e.clientY, z: z, moved: false,
        items: [{ id: id, el: dom, ce: ce, ox: ce.x, oy: ce.y, ow: ce.w, oh: ce.h, osize: ce.size }]
      };
      try { dom.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    const el = t.closest('.cv-el');
    if (!el) { selectCanvas(''); return; }
    const id = el.dataset.ceId;
    const ce = canvasEl(id);
    if (!ce) return;
    const cur = canvasSelList();
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      // Shift / Ctrl / Cmd 点击：增减选中（不拖动）
      selectCanvas(id, { toggle: true });
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    // 多选状态下点中其中一个：先按整组拖；如果只是点了一下没拖动，松手时收拢成只选它
    const collapse = cur.length > 1 && cur.indexOf(id) >= 0 ? id : '';
    if (cur.indexOf(id) < 0) selectCanvas(id);
    if (ce.type === 'text' && el.getAttribute('contenteditable') === 'true') return; // 正在编辑，不拦截
    const ids = canvasSelList();
    const pr = paper.getBoundingClientRect();
    const items = [];
    ids.forEach((sid) => {
      const item = canvasEl(sid);
      const dom = layer.querySelector('.cv-el[data-ce-id="' + sid + '"]');
      if (!item || !dom) return;
      const dr = dom.getBoundingClientRect();
      items.push({
        id: sid, el: dom, ce: item, ox: item.x, oy: item.y,
        l0: parseFloat(dom.style.left) || 0, t0: parseFloat(dom.style.top) || 0,
        bw: item.type === 'path' ? item.w : dr.width / z, bh: item.type === 'path' ? item.h : dr.height / z
      });
    });
    const primary = items.find((it) => it.id === id) || items[0];
    if (!primary) return;
    cvDrag = { mode: 'move', pid: e.pointerId, x0: e.clientX, y0: e.clientY, z: z, moved: false, items: items, primary: primary, collapse: collapse };
    try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    e.preventDefault();
    e.stopPropagation();
  }

  function canvasResizeMove(d, dx, dy, shift) {
    const it = d.items[0];
    if (!it) return;
    const ce = it.ce;
    if (ce.type === 'text') {
      // 文字拖右下角 = 按高度比例改字号，宽度同比放大
      const os = it.osize || ce.size || 14;
      const oh = it.oh || os * CV_LINE_HEIGHT || 1;
      const f = Math.min(8, Math.max(0.25, (oh + dy) / oh));
      const ns = Math.round(Math.min(200, Math.max(4, os * f)) * 10) / 10;
      const nw = Math.round(it.ow * (ns / os) * 100) / 100;
      ce.size = ns;
      ce.w = nw;
      ce.h = Math.round(ns * CV_LINE_HEIGHT * 100) / 100;
      it.el.style.fontSize = ns + 'px';
      it.el.style.width = Math.max(nw + 8, 20) + 'px';
      // 字号变了，按基线换算重算 top，松手后位置才不会跳
      it.el.style.top = canvasTextTop(ce) + 'px';
    } else {
      let nw = Math.max(2, it.ow + dx);
      let nh = Math.max(2, it.oh + dy);
      if (shift && it.ow > 0 && it.oh > 0) {
        const s = Math.max(nw / it.ow, nh / it.oh);
        nw = it.ow * s; nh = it.oh * s;
      }
      nw = Math.round(Math.min(2000, nw) * 100) / 100;
      nh = Math.round(Math.min(3000, nh) * 100) / 100;
      ce.w = nw; ce.h = nh;
      it.el.style.width = nw + 'px';
      it.el.style.height = nh + 'px';
    }
    paintCanvasHandles([it.id]);
  }

  function onCanvasPointerMove(e) {
    const d = cvDrag;
    if (!d || e.pointerId !== d.pid) return;
    const dx = (e.clientX - d.x0) / (d.z || 1);
    const dy = (e.clientY - d.y0) / (d.z || 1);
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 2) return;
    d.moved = true;
    if (d.mode === 'resize') { canvasResizeMove(d, dx, dy, e.shiftKey); return; }
    const it = d.primary;
    let ex = dx, ey = dy, gx = [], gy = [];
    if (d.items.length === 1) {
      // 单选拖动吸附纸张中线与其他元素边缘；多选整组移动不做吸附
      const sn = canvasSnapBox(it.ox + dx, it.oy + dy, it.bw, it.bh, [it.id]);
      ex += sn.dx; ey += sn.dy; gx = sn.gx; gy = sn.gy;
    }
    d.items.forEach((item) => {
      const ce = item.ce;
      ce.x = Math.round((item.ox + ex) * 100) / 100;
      ce.y = Math.round((item.oy + ey) * 100) / 100;
      // 用拖动开始时的 DOM 偏移量叠加位移：文字、图形 path、色块、图片都适用
      item.el.style.left = Math.round((item.l0 + ex) * 100) / 100 + 'px';
      item.el.style.top = Math.round((item.t0 + ey) * 100) / 100 + 'px';
    });
    paintCanvasGuides(gx, gy);
    if (d.items.length === 1) paintCanvasHandles([it.id]);
  }

  function onCanvasPointerUp(e) {
    if (!cvDrag || e.pointerId !== cvDrag.pid) return;
    const d = cvDrag;
    cvDrag = null;
    clearCanvasGuides();
    try { (d.items[0] && d.items[0].el).releasePointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
    if (d.moved) { markEdited(); changed(false); renderCanvasInspector(); }
    else if (d.collapse) selectCanvas(d.collapse);
  }

  /* 双击文字进入原地编辑 */
  function onCanvasDblClick(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const el = t.closest('.cv-text');
    if (!el) return;
    const ce = canvasEl(el.dataset.ceId);
    if (!ce) return;
    selectCanvas(ce.id);
    el.setAttribute('contenteditable', 'true');
    el.focus();
    // 光标放到末尾
    try {
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      const s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
    } catch (err) { /* 忽略 */ }
    e.preventDefault();
    e.stopPropagation();
  }

  function onCanvasKeyDown(e) {
    const t = e.target;
    if (!(t instanceof Element) || !t.classList.contains('cv-text') || t.getAttribute('contenteditable') !== 'true') return;
    if (e.key === 'Escape') { t.blur(); e.preventDefault(); return; }
    // 单行文字：回车结束编辑，不插入换行（版式按 PDF 原样是单行）
    if (e.key === 'Enter' && !e.shiftKey) { t.blur(); e.preventDefault(); }
    e.stopPropagation();
  }

  function onCanvasFocusOut(e) {
    const t = e.target;
    if (!(t instanceof Element) || !t.classList.contains('cv-text')) return;
    if (t.getAttribute('contenteditable') !== 'true') return;
    t.removeAttribute('contenteditable');
    const ce = canvasEl(t.dataset.ceId);
    if (!ce) return;
    const next = t.textContent || '';
    if (next === ce.text) return;
    ce.text = next.slice(0, CANVAS_TEXT_MAX);
    markEdited();
    changed(false);
  }

  /* 把元素在层级里上移 / 下移一层（dir: -1 下移，+1 上移），并重排所有人的 z */
  function canvasMoveLayer(id, dir) {
    const r = current();
    const list = canvasOrdered(r.canvas.elements);
    const i = list.findIndex((e) => e.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return false;
    const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    list.forEach((e, idx) => { if (idx) e.z = idx; else delete e.z; });
    return true;
  }

  function canvasMaxZ() {
    return ((current().canvas && current().canvas.elements) || []).reduce((m, e) => Math.max(m, Number(e.z) || 0), 0);
  }

  /* 画布元素检查器：改文字 / 字号 / 颜色 / 位置 / 尺寸 / 层级 / 多选 */
  function renderCanvasInspector() {
    const host = $('#pane-content');
    if (!host) return;
    if (!canvasOn()) return;
    const ids = canvasSelList();
    if (!ids.length) {
      const r0 = current();
      const mods = moduleTitles(r0);
      const modHtml = mods.length
        ? '<br><br>' + YJ_T('已自动识别 {0} 个模块', ['<b>' + mods.length + '</b>']) + '：<div class="cv-insp__mods">' + mods.map((n) => '<span>' + esc(n) + '</span>').join('') + '</div>' +
          '点左侧任意模块、顶部「模块编辑」或下面按钮，即可像原生简历一样拖动排序，并到「样式」页一键换模板（内容保持不变）。<br><br>' +
          '<button type="button" class="btn btn--sm btn--primary cv-insp__switch" data-mode-switch="blocks">切到模块编辑</button>'
        : '<br><br>没能从这份 PDF 的文字里识别出模块，可继续逐元素编辑；也可以把文字复制出来用「导入 TXT」生成模块化简历。';
      host.innerHTML = '<div class="cv-insp"><div class="cv-insp__empty">' +
        YJ_T('这份简历按原 PDF 版式还原，共 {0} 个可编辑元素。', [r0.canvas.elements.length]) + '<br><br>' +
        '<b>单击</b>选中并拖动，<b>双击文字</b>直接改内容，<b>拖右下角手柄</b>缩放（按住 Shift 等比）。<br><br>' +
        '<b>Shift / Ctrl 点击</b>可选中多个元素一起拖动、复制或删除；拖动时会吸附到纸张中线与其他元素的边缘。<br><br>' +
        '选中后在这里可以精调字号、颜色、坐标和层级。' + modHtml + '</div></div>';
      return;
    }
    const typeName = { text: '文字', rect: '色块', path: '图形', image: '图片' };
    if (ids.length > 1) {
      const counts = {};
      ids.forEach((id) => { const e = canvasEl(id); if (e) counts[e.type] = (counts[e.type] || 0) + 1; });
      const summary = Object.keys(counts).map((k) => YJ_T(typeName[k] || k) + ' ' + counts[k]).join(' · ');
      host.innerHTML = '<div class="cv-insp"><div class="cv-insp__row"><span>' + YJ_T('已选') + '</span><b>' + YJ_T('{0} 个元素', [ids.length]) + '</b></div>' +
        '<div class="cv-insp__multi">' + esc(summary) + '<br>拖动任意一个可整组移动；按住 Shift / Ctrl 点击可增减选中。</div>' +
        '<div class="cv-insp__acts"><button type="button" class="btn btn--sm" data-cv-act="dup-sel">复制所选</button>' +
        '<button type="button" class="btn btn--sm" data-cv-act="del-sel">删除所选</button>' +
        '<button type="button" class="btn btn--sm" data-cv-act="clear-sel">取消选择</button></div></div>';
      return;
    }
    const ce = canvasEl(ids[0]);
    if (!ce) return;
    const numRow = (label, key, min, max, step) =>
      '<label class="cv-insp__row"><span>' + label + '</span><input type="number" data-cv-num="' + key + '" value="' + ce[key] + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '"></label>';
    const colorRow = (label, key) =>
      '<label class="cv-insp__row"><span>' + label + '</span><input type="color" data-cv-color="' + key + '" value="' + (ce[key] || '#000000') + '"></label>';
    let rows = '';
    if (ce.type === 'text') {
      rows += '<label class="cv-insp__row"><span>内容</span><textarea data-cv-text rows="3">' + esc(ce.text) + '</textarea></label>';
      rows += numRow('字号', 'size', 4, 200, 0.5);
      rows += colorRow('颜色', 'color');
      rows += '<label class="cv-insp__row"><span>字重</span><select data-cv-flag="bold"><option value="0"' + (ce.bold ? '' : ' selected') + '>常规</option><option value="1"' + (ce.bold ? ' selected' : '') + '>加粗</option></select></label>';
      rows += '<label class="cv-insp__row"><span>字体</span><select data-cv-flag="serif"><option value="0"' + (ce.serif ? '' : ' selected') + '>黑体</option><option value="1"' + (ce.serif ? ' selected' : '') + '>宋体</option></select></label>';
    } else if (ce.type === 'rect') {
      rows += colorRow('填充', 'fill');
      rows += numRow('圆角', 'radius', 0, 60, 1);
      rows += numRow('宽', 'w', 0, 1200, 1);
      rows += numRow('高', 'h', 0, 1600, 1);
    } else if (ce.type === 'path') {
      if (ce.fill) rows += colorRow('填充', 'fill');
      if (ce.stroke) rows += colorRow('描边', 'stroke');
      if (ce.stroke) rows += numRow('线宽', 'strokeWidth', 0, 40, 0.5);
    } else if (ce.type === 'image') {
      rows += numRow('宽', 'w', 2, 2000, 1);
      rows += numRow('高', 'h', 2, 3000, 1);
    }
    rows += numRow('X', 'x', -400, 1400, 1);
    rows += numRow('Y', 'y', -400, 3000, 1);
    rows += '<div class="cv-insp__row"><span>层级</span><div class="cv-insp__acts"><button type="button" class="btn btn--sm" data-cv-act="up">上移一层</button>' +
      '<button type="button" class="btn btn--sm" data-cv-act="down">下移一层</button></div></div>';
    host.innerHTML = '<div class="cv-insp"><div class="cv-insp__row"><span>类型</span><b>' + YJ_T(typeName[ce.type] || '元素') + '</b></div>' + rows +
      '<div class="cv-insp__acts"><button type="button" class="btn btn--sm" data-cv-act="dup">复制一份</button>' +
      '<button type="button" class="btn btn--sm" data-cv-act="del">删除</button></div></div>';
  }

  function onCanvasInspectorInput(e) {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const act = t.dataset.cvAct || '';
    const ids0 = canvasSelList();
    if (act === 'clear-sel') {
      clearCanvasSel();
      paintCanvasSelection();
      renderCanvasInspector();
      return;
    }
    if (act === 'del-sel') {
      if (ids0.length < 1) return;
      const r0 = current();
      r0.canvas.elements = r0.canvas.elements.filter((x) => ids0.indexOf(x.id) < 0);
      clearCanvasSel();
      markEdited(); changed(true); return;
    }
    if (act === 'dup-sel') {
      if (ids0.length < 1) return;
      const r0 = current();
      let z = canvasMaxZ();
      const copies = [];
      canvasOrdered(r0.canvas.elements).forEach((x) => {
        if (ids0.indexOf(x.id) < 0) return;
        z += 1;
        const copy = sanitizeCanvasEl(Object.assign({}, x, { id: '', x: x.x + 12, y: x.y + 12, z: z }));
        if (copy) { r0.canvas.elements.push(copy); copies.push(copy.id); }
      });
      if (!copies.length) return;
      ui.canvasSelIds = copies;
      ui.canvasSel = copies[copies.length - 1];
      markEdited(); changed(true); return;
    }
    const ce = canvasEl(ui.canvasSel || ids0[0]);
    if (!ce) return;
    if (act === 'del') {
      const r = current();
      r.canvas.elements = r.canvas.elements.filter((x) => x.id !== ce.id);
      clearCanvasSel();
      markEdited(); changed(true); return;
    }
    if (act === 'dup') {
      const copy = sanitizeCanvasEl(Object.assign({}, ce, { id: '', x: ce.x + 12, y: ce.y + 12, z: canvasMaxZ() + 1 }));
      if (!copy) return;
      current().canvas.elements.push(copy);
      ui.canvasSel = copy.id;
      ui.canvasSelIds = [copy.id];
      markEdited(); changed(true); return;
    }
    if (act === 'up' || act === 'down') {
      if (!canvasMoveLayer(ce.id, act === 'up' ? 1 : -1)) return;
      markEdited(); changed(true); return;
    }
    if (t.dataset.cvText !== undefined) {
      ce.text = String(t.value || '').slice(0, CANVAS_TEXT_MAX);
      markEdited(); changed(false); return;
    }
    if (t.dataset.cvNum) {
      const k = t.dataset.cvNum;
      const v = Number(t.value);
      if (!isFinite(v)) return;
      ce[k] = Math.round(v * 100) / 100;
      markEdited(); changed(false); return;
    }
    if (t.dataset.cvColor) {
      const k = t.dataset.cvColor;
      if (/^#[0-9a-fA-F]{6}$/.test(t.value)) { ce[k] = t.value.toLowerCase(); markEdited(); changed(false); }
      return;
    }
    if (t.dataset.cvFlag) {
      ce[t.dataset.cvFlag] = t.value === '1';
      markEdited(); changed(false); return;
    }
  }

  /* 画布模式：把纸张内边距清零，让元素坐标严格等于纸张像素坐标（A4 宽 794） */
  function layoutCanvasPaper(cv) {
    const layer = $('.cv-layer', paper);
    if (!layer) return;
    paper.classList.add('is-canvas');
    let bottom = 0;
    cv.elements.forEach((e) => { bottom = Math.max(bottom, e.y + (e.h || 0)); });
    paper.style.minHeight = Math.max(A4_H, Math.ceil(bottom) + 24) + 'px';
  }

  /* 自由拖拽版式：补齐缺失坐标（自动两列排布）并撑开纸张高度 */
  function layoutFreePaper() {
    const r = current();
    const s = r.style;
    if (s.layout !== 'free') return;
    const body = $('.r-body--free', paper);
    if (!body) return;
    const els = $$('.r-block', body);
    const contentW = freeContentW(s);
    const gap = Math.max(8, s.gap || 16);
    const colGap = Math.round(contentW * 0.045);
    const sideW = Math.round(contentW * 0.34);
    const mainW = contentW - sideW - colGap;
    const missing = els.filter((el) => el.dataset.freeMissing === '1');
    let assigned = false;
    if (missing.length) {
      let maxBottom = 0;
      els.forEach((el) => {
        if (el.dataset.freeMissing === '1') return;
        const b = blockById(el.dataset.blockId);
        if (b && b.free) maxBottom = Math.max(maxBottom, b.free.y + el.offsetHeight);
      });
      let yMain = maxBottom ? maxBottom + gap : 0;
      let ySide = yMain;
      missing.forEach((el) => {
        const b = blockById(el.dataset.blockId);
        if (!b) return;
        let w, x;
        if (b.type === 'profile' && !maxBottom) { w = contentW; x = 0; }
        else if (b.zone === 'side') { w = sideW; x = mainW + colGap; }
        else { w = mainW; x = 0; }
        el.style.width = w + 'px';
        const h = el.offsetHeight;
        let y = 0;
        if (b.type === 'profile' && !maxBottom && yMain === 0) {
          y = 0;
          yMain = h + gap;
          ySide = Math.max(ySide, yMain);
        } else if (b.zone === 'side') {
          y = ySide;
          ySide += h + gap;
        } else {
          y = yMain;
          yMain += h + gap;
        }
        b.free = sanitizeFree({ x: x, y: Math.round(y), w: w });
        el.dataset.free = '1';
        el.style.left = b.free.x + 'px';
        el.style.top = b.free.y + 'px';
        el.style.width = b.free.w + 'px';
        el.style.visibility = '';
        el.removeAttribute('data-free-missing');
        assigned = true;
      });
    }
    let bottom = 0;
    els.forEach((el) => {
      const t = parseFloat(el.style.top) || 0;
      bottom = Math.max(bottom, t + el.offsetHeight);
    });
    body.style.minHeight = Math.ceil(bottom) + 'px';
    if (assigned) { save(); commit(false); }
  }

  /* 把当前排版（单栏 / 双栏 / 时间线 / 网格）的视觉位置固定下来，切换到自由拖拽 */
  function convertToFree() {
    const r = current();
    const s = r.style;
    if (s.layout === 'free') return;
    const pr = paper.getBoundingClientRect();
    const scale = paper.offsetWidth ? pr.width / paper.offsetWidth : 1;
    const contentLeft = pr.left + (s.marginX || 0) * scale;
    const contentTop = pr.top + (s.marginY || 0) * scale;
    $$('.r-block', paper).forEach((el) => {
      const b = blockById(el.dataset.blockId);
      if (!b) return;
      const rc = el.getBoundingClientRect();
      const f = sanitizeFree({
        x: Math.round((rc.left - contentLeft) / scale),
        y: Math.round((rc.top - contentTop) / scale),
        w: Math.round(rc.width / scale)
      });
      if (f) b.free = f;
    });
  }

  /* 自动整理：清空手动位置，按模块顺序重新排成「页眉通栏 + 两列瀑布流」 */
  function autoArrangeFree() {
    const r = current();
    if (r.style.layout !== 'free') return false;
    r.blocks.forEach((b) => { delete b.free; });
    markEdited();
    changed(true);
    return true;
  }

  function layoutSheet() {
    const s = current().style;
    const m = s.marginY;
    const pageH = A4_H - 2 * m;
    sheetWrap.style.setProperty('--page-h', pageH + 'px');
    breaks.style.top = m + 'px';
    breaks.style.bottom = m + 'px';
    const cs = getComputedStyle(canvas);
    const avail = canvas.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 4;
    const z = ui.fit ? Math.max(0.35, Math.min(1.25, avail / A4_W)) : ui.zoom;
    paper.style.transform = 'scale(' + z + ')';
    sheetWrap.style.width = Math.round(A4_W * z) + 'px';
    sheetWrap.style.height = Math.round(paper.offsetHeight * z) + 'px';
    zoomLabel.textContent = Math.round(z * 100) + '%';
    const pages = Math.max(1, Math.ceil((paper.offsetHeight - 2 * m) / pageH - 0.001));
    pageInfo.textContent = pages === 1 ? YJ_T('约 1 页') : YJ_T('约 {0} 页', [pages]);
    if (breaks.childElementCount !== pages - 1) {
      breaks.innerHTML = '';
      for (let i = 1; i < pages; i++) {
        const line = document.createElement('i');
        line.className = 'breaks__line';
        const tag = document.createElement('span');
        tag.className = 'breaks__tag';
        tag.textContent = YJ_T('分页');
        breaks.appendChild(line);
        breaks.appendChild(tag);
      }
    }
    Array.prototype.forEach.call(breaks.children, (el, i) => {
      el.style.top = (Math.floor(i / 2) + 1) * pageH + 'px';
      el.style.background = s.paperColor;
    });
  }

  function renderAll() {
    ensureSelected();
    renderResumeSelect();
    renderOutline();
    renderEditor();
    if (ui.tab === 'style') renderStyle();
    if (ui.tab === 'check') renderCheck();
    if (ui.tab === 'agent') renderAgent();
    renderPreview();
    updateHistoryButtons();
  }

  /* ---------- Agent 接入：一键接入指令、实时状态、旧简历适配指令 ---------- */

  const AGENT_LOG_MAX = 10;
  let agentSession = null;   // { name, at }：当前已接入的 Agent（只在内存里，刷新即失效）
  const agentLog = [];       // 接入后通过 window.Qingjian.* / postMessage 调过的接口：{ name, ok, at, agentName, edits:[具体改动] }

  function agentNote(name, okFlag, edits) {
    if (!agentSession) return;
    agentLog.push({ name: name, ok: okFlag !== false, at: Date.now(), agentName: agentSession.name, edits: Array.isArray(edits) ? edits : [] });
    if (agentLog.length > AGENT_LOG_MAX) agentLog.shift();
    renderAgentStatus();
  }

  function apiConnect(info) {
    const name = (txt(info && info.name) || 'Agent').slice(0, 24);
    agentSession = { name: name, at: Date.now() };
    agentLog.length = 0;
    agentLog.push({ name: 'connect', ok: true, at: Date.now() });
    renderAgentStatus();
    toast('Agent 已接入：' + name);
    return ok({ connected: true, name: name, state: apiGetState() });
  }

  function apiDisconnect() {
    if (!agentSession) return ok({ connected: false });
    const nm = agentSession.name;
    agentSession = null;
    renderAgentStatus();
    toast('Agent 已断开：' + nm);
    return ok({ connected: false });
  }

  function apiGetSiteInfo() {
    const urls = agentUrlInfo();
    return ok({
      version: api.version,
      appUrl: urls.app, homeUrl: urls.home, skillUrl: urls.skill, llmsUrl: urls.llms, schemaUrl: urls.schema,
      templates: TEMPLATES.map((t) => ({ id: t.id, name: t.name })),
      layouts: ['one', 'two', 'timeline', 'grid', 'free'],
      exportPapers: EXPORT_PAPERS.map((p) => p.label),
      connected: agentSession ? agentSession.name : ''
    });
  }

  function agentUrlInfo() {
    const base = pageBaseUrl();
    return { base: base, home: base, app: base + 'app.html', skill: apiGetSkillUrl(), llms: base + 'llms.txt', schema: base + 'resume.schema.json' };
  }

  /* 离线快照：友好 JSON，但去掉照片 base64（太大）与原版画布元素（太大），只留画布统计与原简历模板摘要 */
  function agentSnapshot() {
    const r = current();
    const fr = toFriendly(r);
    const snap = {
      name: fr.name,
      style: fr.style,
      blocks: JSON.parse(JSON.stringify(fr.blocks, (k, v) => (k === 'photo' ? undefined : v)))
    };
    if (snap.style) delete snap.style.customCss;
    if (fr.canvas && fr.canvas.elements && fr.canvas.elements.length) {
      const kinds = {};
      fr.canvas.elements.forEach((e) => { kinds[e.type] = (kinds[e.type] || 0) + 1; });
      snap.canvasInfo = { elements: fr.canvas.elements.length, kinds: kinds, on: fr.canvas.on !== false };
    }
    if (fr.origin) snap.origin = { name: fr.origin.name, desc: fr.origin.desc };
    return snap;
  }

  function agentOriginLine() {
    const st = apiGetState();
    return st.hasOrigin ? '\n' + YJ_T('- 旧简历信息：这份简历由 PDF 导入，带「原简历模板」（{0}：{1}）。套用站内模板后原模板仍保留，可用 applyTemplate("origin") 切回。', [st.originName, st.originDesc]) : '';
  }

  /* 一键接入指令：复制后粘贴给任何 Agent，它就知道站点、接口、当前简历与离线快照，并能实时接管编辑器 */
  function buildAgentPrompt() {
    const urls = agentUrlInfo();
    const st = apiGetState();
    const snap = agentSnapshot();
    const mods = (st.modules || []).map((m) => m.title).join(YJ_EN() ? ', ' : '、') || YJ_T('（暂无）');
    const tplNames = TEMPLATES.map((t) => t.id + ' ' + YJ_T(t.name)).join(YJ_EN() ? ', ' : '、');
    const L = [];
    L.push('你是我的「页见简历」编排助手，已经接入我的在线简历编辑器。请读完本指令直接开始工作，不需要再问我要网址、接口或简历内容。');
    L.push('');
    L.push('一、站点与文档');
    L.push(YJ_T('- 编辑器：{0}', [urls.app]));
    L.push(YJ_T('- 首页：{0}', [urls.home]));
    L.push(YJ_T('- Skill 完整手册：{0}', [urls.skill]));
    L.push(YJ_T('- 接口说明（llms.txt）：{0}', [urls.llms]));
    L.push(YJ_T('- JSON Schema：{0}', [urls.schema]));
    L.push('');
    L.push('二、第一步：接入（能操作浏览器的 Agent 必做）');
    L.push('1. 在我的浏览器里打开编辑器（如果我已打开本页，直接在当前标签页操作），等 `window.Qingjian && window.Qingjian.ready === true`。');
    L.push('2. 调用 `Qingjian.connect({ name: "你的名字" })`；页面预览栏会出现「Agent 已接入」。');
    L.push(YJ_T('3. 调用 `Qingjian.getState()` 和 `Qingjian.getResume()` 读取我当前的简历（名字应为「{0}」）；之后每次修改都直接调用接口，页面和我的编辑界面会实时刷新。', [st.name]));
    L.push('   - 也可用 postMessage：`{ source: "qingjian-agent", id: "1", action: "getState", payload: [] }`，页面回复 `{ source: "qingjian", id, ok, ... }`。');
    L.push('   - ' + YJ_T('如果你打开的是隔离的浏览器、看不到名为「{0}」的简历：用第五节离线快照 `Qingjian.setResume(快照)` 载入后再编辑，完成后按第六节把结果交回给我。', [st.name]));
    L.push('4. 如果你不能操作浏览器：走「离线模式」——用第五节的离线快照工作，把修改结果写成 `Qingjian.patch({...})` 或 `Qingjian.applyOps([...])` 形式的 JSON 代码块（或完整友好 JSON）交给我，我会粘贴回本站「接口」页点「应用修改」。');
    L.push('');
    L.push('三、站点能力与数据结构（必须遵守）');
    L.push('- 一份简历 = { name, style, blocks, canvas?, origin? }；友好 JSON 里 blocks 是对象（按模块类型作键）：profile（基本信息：姓名 name、求职意向 headline、电话 phone、邮箱 email、照片 photo、附加信息 extras、页眉标签 badge、求职意向标签 headlineLabel…）、education、internship、project、campus、skills、awards、summary、custom（自定义模块数组）。多条目模块用 entries: [{...}]；要点写在 bullets，每行一条；日期写「2025.06」「至今」。');
    L.push('- style 常用字段：template（模板 id）、layout（one | two | timeline | grid | free）、headerStyle、titleStyle、accent（主色 #rrggbb）、ink（正文色）、font（sans | serif | kai | mono）、fontSize（12–16）、lineHeight（1.35–1.9）、marginX（28–64）、marginY（24–64）、blockGap（8–28）、entryGap（4–18）、bullet、entryStyle、skillTag、watermark、deco 等；未知字段会被忽略并给出 warnings。');
    L.push(YJ_T('- 模板（applyTemplate 的 id，共 {0} 套）：{1}。PDF 导入的旧简历另有 "origin"（原简历模板）。', [TEMPLATES.length, tplNames]));
    L.push('- 常用接口：getState、getResume、getFriendly、setResume、patch、setStyle、applyTemplate(id)、setBlock、addBlock、removeBlock、moveBlock、addEntry、setEntry、removeEntry、moveEntry、applyOps([...])、undo、redo、setMode("canvas"|"blocks")、importText、importPdf、shareLink、saveVersion、getHistory、getSiteInfo、connect、disconnect。完整说明见 llms.txt 或 `Qingjian.getSpec()`。');
    L.push('- 旧简历适配规则（PDF 导入的简历）：默认先进「原版还原」画布（resume.canvas 逐元素，可逐元素改字、拖动），`setMode("blocks")` 切到模块编辑；套用任意站内模板时只保留旧简历的文字与模块，旧版元素与色块（「个人简历」标签、无值分组前缀、原 customCss、原标题色带）全部丢弃并按新模板重排，同名重复技能标签去重，超过一页会自动压缩间距 / 字号保持一页；切回 applyTemplate("origin") 才恢复原版式。');
    L.push('- 导出：我点顶栏「导出 PDF」在导出窗口里选纸张（A4 / Letter / 16开 / B5 / A3）与彩色 / 灰度后另存 PDF；你改完后提醒我导出即可。');
    L.push('- 写作与排版原则：一页 A4 优先；要点动词开头、带数字结果（STAR）；不要编造经历，缺信息先问我；默认模块顺序 基本信息 → 教育背景 → 项目 / 实习 → 技能 → 校园 / 荣誉 → 自我评价。');
    L.push('');
    L.push('四、当前简历概况（实时以 getState() / getResume() 为准）');
    L.push(YJ_T('- 简历名：{0}；模板：{1}；版式：{2}；模式：{3}；页数：{4}；共 {5} 份简历', [st.name, st.template, st.layout, st.mode, st.pages, st.resumes]));
    L.push(YJ_T('- 模块（{0} 个）：{1}', [(st.modules || []).length, mods]) + YJ_BLOCK(agentOriginLine()));
    L.push('');
    L.push('五、离线快照（不含照片 base64 与原版画布元素；供离线模式 / 隔离浏览器载入用）');
    L.push('```json');
    L.push(JSON.stringify(snap, null, 1));
    L.push('```');
    L.push('（快照里的照片已省略；把修改结果交回时缺照片没关系，本站应用时会自动保留我原来的照片、原简历模板与原版还原画布。）');
    L.push('');
    L.push('六、工作方式与交回方式');
    L.push('- 先读取并告诉我你看到了什么（简历名、模板、模块），然后等我的第一句要求；每次改完用一句话说明改了什么。');
    L.push('- 大改前先 `Qingjian.saveVersion("改前备份")`；只改当前简历，不删我的其他简历；数据只在本机浏览器，不要上传外传。');
    L.push('- 交回给我的 JSON 可以是完整友好 JSON，也可以是 patch / applyOps；我会粘贴到「接口」页应用。');
    L.push('- 接入成功后请先告诉我「已接入页见简历编辑器」，并报出当前简历名与模板名。');
    return YJ_BLOCK(L.join('\n'));
  }

  /* DeepSeek Harness 专用免下载待命指令：用 Harness 自带的电脑 / 浏览器控制直接接管当前页面，
   * 不下载、不运行本地交托助手，也不走 127.0.0.1:17898 通道。 */
  function buildHarnessPrompt() {
    const urls = agentUrlInfo();
    const st = apiGetState();
    const snap = agentSnapshot();
    const mods = (st.modules || []).map((m) => m.title).join(YJ_EN() ? ', ' : '、') || YJ_T('（暂无）');
    const tplNames = TEMPLATES.map((t) => t.id + ' ' + YJ_T(t.name)).join(YJ_EN() ? ', ' : '、');
    const L = [];
    L.push('你是我的「页见简历」编排助手（DeepSeek Harness）。你已经准备好，现在处于【待命状态】。');
    L.push('');
    L.push('⚠️ 现在只做准备、待命：在我说出第一句具体修改要求之前，不要修改简历、不要调用任何写操作（setStyle / applyTemplate / patch / setResume 等）、不要写任何文件。可以先读取当前状态并向我汇报。');
    L.push('');
    L.push('【DeepSeek Harness 专用交托 · 免下载直连】');
    L.push('- 不要下载或运行 handoff/start-handoff.bat、handoff/yejian-handoff.mjs，不要使用 127.0.0.1:17898 的本地交托通道，也不要要求我下载任何文件。请直接用 DeepSeek Harness 自带的电脑控制（CUA / cua_run_code）与浏览器控制来操作我已打开的 Chrome 窗口。');
    L.push(YJ_T('- 我当前打开的页见编辑器：{0}（简历「{1}」· 模板 {2} · 模式 {3} · 约 {4} 页 · 模块：{5}）。', [urls.app, st.name, st.template, st.mode, st.pages, mods]));
    L.push('- 接入步骤：1) 用你的电脑 / 浏览器控制找到我 Chrome 里已打开的页见编辑器标签页（不要关闭或刷新它，不要打开隔离浏览器来代替）；2) 在页面里等 `window.Qingjian && window.Qingjian.ready === true`；3) 在当前标签页调用 `Qingjian.connect({ name: "DeepSeek Harness" })`，预览栏会亮起「Agent 已接入」；4) 调用 `Qingjian.getState()` 和 `Qingjian.getFriendly()`（或 getResume()）读取当前简历；5) 先只读汇报简历名、模板、模块、页数，然后待命。');
    L.push('- 如果你的浏览器控制工具能直接执行页面 JS，就在当前标签页执行上面的调用。如果只能操作桌面界面：用 CUA 观察 Chrome 当前窗口，在地址栏打开 DevTools 控制台或在页面内执行同一段 JS；也可以先用下面的离线快照了解当前简历。不要要求我下载任何文件。');
    L.push(YJ_T('- 如果 CUA / 浏览器控制不可用，只能打开隔离浏览器而看不到「{0}」：退回离线模式——用下面的离线快照工作，把修改结果写成 `Qingjian.patch({...})`、`Qingjian.applyOps([...])` 或完整友好 JSON 交给我粘贴；不要直接改我的其他简历。', [st.name]));
    L.push('');
    L.push('【站点与文档】');
    L.push(YJ_T('- 编辑器：{0} ｜ 首页：{1}', [urls.app, urls.home]));
    L.push(YJ_T('- Skill 完整手册：{0} ｜ 接口说明 llms.txt：{1} ｜ JSON Schema：{2}', [urls.skill, urls.llms, urls.schema]));
    L.push('- 完整接口说明也可以在页面里调 `Qingjian.getSpec()` 读取，或直接看 llms.txt。');
    L.push('');
    L.push('【站点能力速览（必须遵守）】');
    L.push('- 一份简历 = { name, style, blocks, canvas?, origin? }；友好 JSON 里 blocks 是对象（按模块类型作键）：profile（基本信息：姓名 name、求职意向 headline、电话 phone、邮箱 email、照片 photo、附加信息 extras、页眉标签 badge、求职意向标签 headlineLabel…）、education、internship、project、campus、skills、awards、summary、custom（自定义模块数组）。多条目模块用 entries: [{...}]；要点写在 bullets，每行一条；日期写「2025.06」「至今」。');
    L.push('- style 常用字段：template（模板 id）、layout（one | two | timeline | grid | free）、headerStyle、titleStyle、accent（主色 #rrggbb）、ink（正文色）、font（sans | serif | kai | mono）、fontSize（12–16）、lineHeight（1.35–1.9）、marginX（28–64）、marginY（24–64）、blockGap（8–28）、entryGap（4–18）、bullet、entryStyle、skillTag、watermark、deco 等；未知字段会被忽略并给出 warnings。');
    L.push(YJ_T('- 模板（applyTemplate 的 id，共 {0} 套）：{1}。PDF 导入的旧简历另有 "origin"（原简历模板）。', [TEMPLATES.length, tplNames]));
    L.push('- 常用接口：getState、getResume、getFriendly、setResume、patch、setStyle、applyTemplate(id)、setBlock、addBlock、removeBlock、moveBlock、addEntry、setEntry、removeEntry、moveEntry、applyOps([...])、undo、redo、setMode("canvas"|"blocks")、importText、importPdf、shareLink、saveVersion、getHistory、getSiteInfo、connect、disconnect。完整说明见 llms.txt 或 `Qingjian.getSpec()`。');
    L.push('- 旧简历适配规则（PDF 导入的简历）：默认先进「原版还原」画布（resume.canvas 逐元素，可逐元素改字、拖动），`setMode("blocks")` 切到模块编辑；套用任意站内模板时只保留旧简历的文字与模块，旧版元素与色块（「个人简历」标签、无值分组前缀、原 customCss、原标题色带）全部丢弃并按新模板重排，同名重复技能标签去重，超过一页会自动压缩间距 / 字号保持一页；切回 applyTemplate("origin") 才恢复原版式。');
    L.push('- 导出：我点顶栏「导出 PDF」在导出窗口里选纸张（A4 / Letter / 16开 / B5 / A3）与彩色 / 灰度后另存 PDF；你改完后提醒我导出即可。');
    L.push('- 写作与排版原则：一页 A4 优先；要点动词开头、带数字结果（STAR）；不要编造经历，缺信息先问我；默认模块顺序 基本信息 → 教育背景 → 项目 / 实习 → 技能 → 校园 / 荣誉 → 自我评价。');
    L.push('');
    L.push('【当前简历概况（离线快照，不含照片 base64 与画布元素；实时数据用 getState() / getResume() 读取）】');
    L.push(YJ_T('- 简历名：{0}；模板：{1}；版式：{2}；模式：{3}；页数：{4}；共 {5} 份简历', [st.name, st.template, st.layout, st.mode, st.pages, st.resumes]));
    L.push(YJ_T('- 模块（{0} 个）：{1}', [(st.modules || []).length, mods]) + YJ_BLOCK(agentOriginLine()));
    L.push('```json');
    L.push(JSON.stringify(snap, null, 1));
    L.push('```');
    L.push('');
    L.push('【工作方式】');
    L.push('- 第一步（只读）：接管当前页面并读取状态确认连接，回复我「已就绪」并概述你看到的简历（简历名、模板、模块、页数），然后待命，不要做任何修改。');
    L.push('- 等我在对话里给出第一句要求后再开始修改；每次改完用一句话说明改了什么；大改前先 `Qingjian.saveVersion("改前备份")`；只改当前简历，不删我的其他简历；数据只在本机，不要外传。');
    return YJ_BLOCK(L.join('\n'));
  }

  /* Codex 专用免下载待命指令：用 Codex 自带的浏览器 / 电脑控制（browser / chrome / computer-use 插件）
   * 直接接管我已打开的页见标签页；不下载、不运行本地交托助手，也不走 127.0.0.1:17898 通道。 */
  function buildCodexPrompt() {
    const urls = agentUrlInfo();
    const st = apiGetState();
    const snap = agentSnapshot();
    const mods = (st.modules || []).map((m) => m.title).join(YJ_EN() ? ', ' : '、') || YJ_T('（暂无）');
    const tplNames = TEMPLATES.map((t) => t.id + ' ' + YJ_T(t.name)).join(YJ_EN() ? ', ' : '、');
    const L = [];
    L.push('你是我的「页见简历」编排助手（Codex）。你已经准备好，现在处于【待命状态】。');
    L.push('');
    L.push('⚠️ 现在只做准备、待命：在我说出第一句具体修改要求之前，不要修改简历、不要调用任何写操作（setStyle / applyTemplate / patch / setResume 等）、不要写任何文件。可以先读取当前状态并向我汇报。');
    L.push('');
    L.push('【Codex 专用交托 · 免下载直连】');
    L.push('- 不要下载或运行 handoff/start-handoff.bat、handoff/yejian-handoff.mjs，不要使用 127.0.0.1:17898 的本地交托通道，也不要要求我下载任何文件。请直接用 Codex 自带的浏览器控制（browser / chrome 插件）或电脑控制（computer-use 插件）来操作我已打开的 Chrome 窗口。');
    L.push(YJ_T('- 我当前打开的页见编辑器：{0}（简历「{1}」· 模板 {2} · 模式 {3} · 约 {4} 页 · 模块：{5}）。', [urls.app, st.name, st.template, st.mode, st.pages, mods]));
    L.push(YJ_T('接入步骤：1) 先用你的浏览器工具列出现有标签页（如 browser 插件的 openTabs / 列出用户标签页），找到 URL 以「{0}」开头、或标题里带「页见」的那个标签页；2) 认领 / 接管这个已打开的标签页（如 browser.user.claimTab(tab)），不要新开窗口、不要关闭或刷新它、不要改用隔离浏览器；3) 在页面里等 `window.Qingjian && window.Qingjian.ready === true`；4) 在当前标签页执行 `Qingjian.connect({ name: "Codex" })`，预览栏会亮起「Agent 已接入」；5) 执行 `Qingjian.getState()` 和 `Qingjian.getFriendly()`（或 getResume()）读取当前简历；6) 先只读汇报简历名、模板、模块、页数，然后待命。', [urls.app]).replace(/^/, '- '));
    L.push('- 如果你的浏览器工具能直接执行页面 JS，就在认领后的当前标签页执行上面的调用。如果只能操作桌面界面：用电脑控制观察 Chrome 当前窗口，在地址栏打开 DevTools 控制台或在页面内执行同一段 JS；也可以先用下面的离线快照了解当前简历。不要要求我下载任何文件。');
    L.push(YJ_T('- 如果你当前是只读沙箱 / 没有浏览器或电脑控制工具（例如命令行 codex exec 的默认沙箱）而看不到「{0}」：退回离线模式——用下面的离线快照工作，把修改结果写成 `Qingjian.patch({...})`、`Qingjian.applyOps([...])` 或完整友好 JSON 交给我粘贴；不要直接改我的其他简历。', [st.name]));
    L.push('');
    L.push('【站点与文档】');
    L.push(YJ_T('- 编辑器：{0} ｜ 首页：{1}', [urls.app, urls.home]));
    L.push(YJ_T('- Skill 完整手册：{0} ｜ 接口说明 llms.txt：{1} ｜ JSON Schema：{2}', [urls.skill, urls.llms, urls.schema]));
    L.push('- 完整接口说明也可以在页面里调 `Qingjian.getSpec()` 读取，或直接看 llms.txt。');
    L.push('');
    L.push('【站点能力速览（必须遵守）】');
    L.push('- 一份简历 = { name, style, blocks, canvas?, origin? }；友好 JSON 里 blocks 是对象（按模块类型作键）：profile（基本信息：姓名 name、求职意向 headline、电话 phone、邮箱 email、照片 photo、附加信息 extras、页眉标签 badge、求职意向标签 headlineLabel…）、education、internship、project、campus、skills、awards、summary、custom（自定义模块数组）。多条目模块用 entries: [{...}]；要点写在 bullets，每行一条；日期写「2025.06」「至今」。');
    L.push('- style 常用字段：template（模板 id）、layout（one | two | timeline | grid | free）、headerStyle、titleStyle、accent（主色 #rrggbb）、ink（正文色）、font（sans | serif | kai | mono）、fontSize（12–16）、lineHeight（1.35–1.9）、marginX（28–64）、marginY（24–64）、blockGap（8–28）、entryGap（4–18）、bullet、entryStyle、skillTag、watermark、deco 等；未知字段会被忽略并给出 warnings。');
    L.push(YJ_T('- 模板（applyTemplate 的 id，共 {0} 套）：{1}。PDF 导入的旧简历另有 "origin"（原简历模板）。', [TEMPLATES.length, tplNames]));
    L.push('- 常用接口：getState、getResume、getFriendly、setResume、patch、setStyle、applyTemplate(id)、setBlock、addBlock、removeBlock、moveBlock、addEntry、setEntry、removeEntry、moveEntry、applyOps([...])、undo、redo、setMode("canvas"|"blocks")、importText、importPdf、shareLink、saveVersion、getHistory、getSiteInfo、connect、disconnect。完整说明见 llms.txt 或 `Qingjian.getSpec()`。');
    L.push('- 旧简历适配规则（PDF 导入的简历）：默认先进「原版还原」画布（resume.canvas 逐元素，可逐元素改字、拖动），`setMode("blocks")` 切到模块编辑；套用任意站内模板时只保留旧简历的文字与模块，旧版元素与色块（「个人简历」标签、无值分组前缀、原 customCss、原标题色带）全部丢弃并按新模板重排，同名重复技能标签去重，超过一页会自动压缩间距 / 字号保持一页；切回 applyTemplate("origin") 才恢复原版式。');
    L.push('- 导出：我点顶栏「导出 PDF」在导出窗口里选纸张（A4 / Letter / 16开 / B5 / A3）与彩色 / 灰度后另存 PDF；你改完后提醒我导出即可。');
    L.push('- 写作与排版原则：一页 A4 优先；要点动词开头、带数字结果（STAR）；不要编造经历，缺信息先问我；默认模块顺序 基本信息 → 教育背景 → 项目 / 实习 → 技能 → 校园 / 荣誉 → 自我评价。');
    L.push('');
    L.push('【当前简历概况（离线快照，不含照片 base64 与画布元素；实时数据用 getState() / getResume() 读取）】');
    L.push(YJ_T('- 简历名：{0}；模板：{1}；版式：{2}；模式：{3}；页数：{4}；共 {5} 份简历', [st.name, st.template, st.layout, st.mode, st.pages, st.resumes]));
    L.push(YJ_T('- 模块（{0} 个）：{1}', [(st.modules || []).length, mods]) + YJ_BLOCK(agentOriginLine()));
    L.push('```json');
    L.push(JSON.stringify(snap, null, 1));
    L.push('```');
    L.push('');
    L.push('【工作方式】');
    L.push('- 第一步（只读）：认领当前标签页并读取状态确认连接，回复我「已就绪」并概述你看到的简历（简历名、模板、模块、页数），然后待命，不要做任何修改。');
    L.push('- 等我在对话里给出第一句要求后再开始修改；每次改完用一句话说明改了什么；大改前先 `Qingjian.saveVersion("改前备份")`；只改当前简历，不删我的其他简历；数据只在本机，不要外传。');
    return YJ_BLOCK(L.join('\n'));
  }

  /* 旧简历适配指令：实时导入旧简历后复制，让 Agent 校对模块、改写要点、选模板并压到一页 */
  function buildImportAdaptPrompt() {
    const urls = agentUrlInfo();
    const st = apiGetState();
    const r = current();
    const snap = agentSnapshot();
    const mods = (st.modules || []).map((m) => m.title).join(YJ_EN() ? ', ' : '、') || YJ_T('（未识别出模块）');
    const els = (r.canvas && r.canvas.elements) || [];
    const kinds = { text: 0, rect: 0, path: 0, image: 0 };
    els.forEach((e) => { if (e.type in kinds) kinds[e.type]++; });
    const tplNames = TEMPLATES.map((t) => t.id + ' ' + YJ_T(t.name)).join(YJ_EN() ? ', ' : '、');
    const L = [];
    L.push('你是我的「页见简历」旧简历适配助手。我刚把旧简历 PDF 导入页见，请帮我把自动识别结果校对、改写并适配成一份更好的简历。');
    L.push('');
    L.push('一、接入方式');
    L.push(YJ_T('- 编辑器：{0}；Skill：{1}；接口说明：{2}；Schema：{3}', [urls.app, urls.skill, urls.llms, urls.schema]));
    L.push(YJ_T('- 能操作浏览器：打开编辑器 → 等 `window.Qingjian && window.Qingjian.ready` → 调用 `Qingjian.connect({ name: "你的名字" })` → `Qingjian.getState()` / `Qingjian.getResume()` 读取我的当前简历（名字应为「{0}」；看不到时用第四节离线快照 `Qingjian.setResume(快照)` 载入）。之后直接用接口修改，页面实时刷新。', [st.name]));
    L.push('- 只能聊天（不能操作浏览器）：按第四节离线快照工作，把结果写成 `Qingjian.patch({...})` / `Qingjian.applyOps([...])` 或完整友好 JSON 代码块交给我，我粘贴回「接口」页应用（缺失的照片、原简历模板与原版画布会自动保留）。');
    L.push('');
    L.push('二、这次导入的现状');
    L.push(YJ_T('- 简历名：{0}；当前模板：{1}；模式：{2}；页数：{3}', [st.name, st.template, st.mode, st.pages]));
    L.push('- ' + YJ_T('原简历模板：{0}', [st.hasOrigin ? st.originName + '（' + st.originDesc + '）' : YJ_T('无')]));
    L.push(YJ_T('- 自动识别出的模块（{0} 个）：{1}', [(st.modules || []).length, mods]));
    if (els.length) L.push(YJ_T('- 原版还原画布：{0} 个元素（文字 {1} · 色块 {2} · 图形 {3} · 图片 {4}）；原始文字按 y、x 排序可从 `Qingjian.getResume().canvas.elements`（type=text）里读到。', [els.length, kinds.text, kinds.rect, kinds.path, kinds.image]));
    L.push('');
    L.push('三、请你依次完成');
    L.push('1. 校对模块：检查自动识别的模块、标题、条目有没有归错类或拆错（例如把项目写进实习、技能写进自我评价、要点混进标题）；用 setEntry / addEntry / removeEntry / moveBlock / setBlock / patch 修正结构，缺的字段先留空或问我，不要编造。');
    L.push('2. 改写文字：把口语化、堆砌的描述改成 STAR 量化要点（动词开头、带数字或结果）；没有数据的地方保留原意并标出来让我补。');
    L.push(YJ_T('3. 选模板：从以下站内模板挑一套适合这份简历、能放进一页的（applyTemplate(id)：套用时会只保留文字与模块、丢弃旧版元素与色块并按新模板重排，内容过长会自动压缩间距 / 字号保持一页；想保留原版式就用 applyTemplate("origin") 切回）：{0}。', [tplNames]));
    L.push('4. 收尾：切到模块编辑 setMode("blocks")（或保留原版式 canvas），确认页数不超过 1 页，然后用一句话总结你改了哪些模块、选了哪套模板、当前几页。');
    L.push('- 规则：数据只在本机浏览器；不删我的其它简历；大改前先 `Qingjian.saveVersion("改前备份")`；每次修改我都会在页面上实时看到。');
    L.push('');
    L.push('四、离线快照（不含照片 base64 与原版画布元素）');
    L.push('```json');
    L.push(JSON.stringify(snap, null, 1));
    L.push('```');
    return YJ_BLOCK(L.join('\n'));
  }

  function renderAgentSummary() {
    const host = $('#agent-sum');
    if (!host) return;
    const r = current();
    const st = apiGetState();
    const t = TEMPLATES.find((x) => x.id === st.template);
    const tplName = st.template === ORIGIN_ID
      ? (YJ_T(ORIGIN_NAME) + (st.originName && st.originName !== ORIGIN_NAME ? '（' + st.originName + '）' : ''))
      : ((t ? YJ_T(t.name) : st.template) + ' · ' + st.template);
    const els = (r.canvas && r.canvas.elements) || [];
    const kinds = { text: 0, rect: 0, path: 0, image: 0, other: 0 };
    els.forEach((e) => { kinds[e.type in kinds ? e.type : 'other']++; });
    const mods = (st.modules || []).map((m) => '<span>' + esc(m.title) + '</span>').join('') || '<span>' + YJ_T('暂无模块') + '</span>';
    const modeText = st.mode === 'canvas' ? YJ_T('原版还原') : YJ_T('模块编辑');
    let rows = '';
    rows += '<div class="agentsum__row"><span>' + YJ_T('简历') + '</span><span><b>' + esc(st.name) + '</b>' + YJ_T('（共 {0} 份 · {1}）', [st.resumes, modeText]) + '</span></div>';
    rows += '<div class="agentsum__row"><span>' + YJ_T('模板') + '</span><span><b>' + esc(tplName) + '</b> · ' + YJ_T('版式 {0} · 约 {1} 页', [esc(st.layout), st.pages]) + '</span></div>';
    rows += '<div class="agentsum__row"><span>' + YJ_T('模块') + '</span><span class="agentsum__mods">' + mods + '</span></div>';
    if (st.hasOrigin) {
      rows += '<div class="agentsum__row"><span>' + YJ_T('旧简历') + '</span><span>' + YJ_T('原简历模板「{0}」：{1}', [esc(st.originName || ''), esc(st.originDesc || '')]) + '</span></div>';
      if (els.length) rows += '<div class="agentsum__row"><span>' + YJ_T('原版画布') + '</span><span>' + YJ_T('{0} 个元素（文字 {1} · 色块 {2} · 图形 {3} · 图片 {4}）{5}', [els.length, kinds.text, kinds.rect, kinds.path, kinds.image, st.mode === 'canvas' ? YJ_T('，当前处于原版还原') : YJ_T('，已保留可随时切回')]) + '</span></div>';
    } else {
      rows += '<div class="agentsum__row"><span>' + YJ_T('旧简历') + '</span><span>' + YJ_T('—（普通简历，不是 PDF 导入的旧简历）') + '</span></div>';
    }
    host.innerHTML = rows;
  }

  function renderAgentStatus() {
    const pill = $('#agent-pill'), ptext = $('#agent-pill-text');
    if (pill) {
      pill.hidden = !agentSession;
      if (agentSession && ptext) ptext.textContent = YJ_T('Agent 已接入：{0}', [agentSession.name]);
    }
    const box = $('#agent-state'), stEl = $('#agent-state-text'), logEl = $('#agent-log');
    if (box) box.classList.toggle('is-on', !!agentSession);
    if (stEl) {
      if (agentSession) {
        const last = agentLog[agentLog.length - 1];
        stEl.textContent = YJ_T('已接入：{0}（{1} 接入，已操作 {2} 步{3}）', [agentSession.name, new Date(agentSession.at).toTimeString().slice(0, 8), Math.max(0, agentLog.length - 1), last && last.name !== 'connect' ? YJ_T('，最近 {0}', [last.name]) : '']);
      } else {
        stEl.textContent = YJ_T('等待 Agent 接入…') + (agentLog.length ? YJ_T('（上次会话共 {0} 步）', [Math.max(0, agentLog.length - 1)]) : '');
      }
    }
    if (logEl) {
      const names = agentLog.slice(-8).map((x) => x.name + (x.ok ? '' : '✗'));
      if (agentSession && names.length) {
        logEl.hidden = false;
        editlogShown = [];
        const recent = [];
        agentLog.slice().reverse().forEach((en) => { (en.edits || []).forEach((ed) => { recent.push({ ed: ed, entry: en }); }); });
        const show = recent.slice(0, 12);
        let html = '<b>' + YJ_T('操作记录') + '</b>：' + esc(names.join(' → '));
        if (show.length) {
          html += '<div class="elog"><div class="elog__title">' + YJ_T('这次改了什么') + '<small>' + YJ_T('点一下看具体改动的文字 / 排版') + '</small></div>';
          show.forEach((row, i) => {
            editlogShown.push(row);
            const k = row.ed.kind || 'edit';
            html += '<button type="button" class="elog__item" data-elog="' + i + '" title="' + YJ_T('点击查看具体改动') + '"><span class="elog__tag elog__tag--' + esc(k) + '">' + esc(YJ_T(editTagOf(k))) + '</span><span class="elog__text">' + esc(row.ed.text || '') + '</span></button>';
          });
          html += '</div>';
        }
        logEl.innerHTML = html;
      } else {
        logEl.hidden = true;
        logEl.innerHTML = '';
        editlogShown = [];
      }
    }
    renderAgentSummary();
  }

  /* ---------- 渲染：Agent 接口页 ---------- */

  function renderAgent() {
    agentJson.value = apiToFriendlyJSON(true);
    agentSpec.textContent = buildSpec();
    agentMsg.textContent = '';
    if (agentSkillUrl) agentSkillUrl.value = apiGetSkillUrl();
    renderAgentStatus();
  }

  /* ---------- 一键交托给 AI：本地交托助手（handoff/yejian-handoff.mjs）+ 页面桥 ----------
   * 页面不能自己去枚举进程或启动程序，所以由本机 127.0.0.1 上的小助手负责：
   *   - 检测本机正在运行 / 已安装的 Agent（QwenWork、Codex、Claude Code、DeepSeek Harness…）；
   *   - 生成「待命指令」并复制到剪贴板（CLI Agent 顺便打开终端）；
   *   - 当 Agent 用 HTTP 调 /api/agent/eval 时，把代码转给当前打开的页见页面执行并回传结果。
   * 本文件只负责弹窗、登记页面、轮询执行与回传——全部走本地环回地址，数据不出本机。 */
  /* 默认依次探测 17898 / 17899 / 17900；测试或多实例时可用 ?ho=17899 指定只探测的端口（本地交托助手默认 17898） */
  const HO_PORTS = (function () {
    const search = (typeof location !== 'undefined' && location && location.search) ? String(location.search) : '';
    const m = /[?&]ho=([0-9,\s]+)/.exec(search);
    const list = m ? m[1].split(',').map((x) => Number(x)).filter((n) => n >= 1024 && n <= 65535) : [];
    return list.length ? list : [17898, 17899, 17900];
  })();
  let hoBase = '';
  let hoToken = '';
  let hoTimer = null;
  let hoKeep = false;       // 交托成功后保持轮询，Agent 随时可以接管当前页面
  let hoPolling = false;
  let hoBusy = false;
  let hoFails = 0;
  let hoSelected = '';
  let hoLastBrief = '';
  let hoAgents = [];

  /* 免下载直连（Direct）Agent：DeepSeek Harness 与 Codex 都自带浏览器 / 电脑控制，不依赖本地交托助手 / 本地通道。
   * 检测到对应 Agent（本地助手 Agent 列表里 native=true 或当前已接入会话）时高亮并切换这套逻辑。 */
  function directKindOf(a) {
    if (!a) return '';
    const id = String(a.id || '');
    const name = String(a.name || '');
    if (id === 'dsh' || /deepseek\s*harness|\bdsh\b/i.test(name)) return 'dsh';
    if (id === 'codex' || /^codex\b|openai\s*codex/i.test(name)) return 'codex';
    if (a.native === true) return 'dsh'; // 旧版本地助手只把 dsh 标为 native
    return '';
  }
  function isHarnessAgent(a) { return directKindOf(a) === 'dsh'; }
  function isCodexAgent(a) { return directKindOf(a) === 'codex'; }
  function isHarnessSession() {
    return !!(agentSession && /deepseek\s*harness|harness|^dsh\b/i.test(String(agentSession.name || '')));
  }
  function isCodexSession() {
    return !!(agentSession && /^codex\b|openai\s*codex/i.test(String(agentSession.name || '')));
  }
  function hoSyncDirectCard(which, detected) {
    const isCx = which === 'codex';
    const box = $(isCx ? '#ho-codex' : '#ho-harness'), note = $(isCx ? '#ho-codex-note' : '#ho-harness-note');
    if (!box || !note) return;
    const nm = isCx ? 'Codex' : 'DeepSeek Harness';
    const active = isCx ? isCodexSession() : isHarnessSession();
    const detectedNow = !!detected || active;
    box.classList.toggle('is-detected', detectedNow);
    if (active) note.textContent = nm + ' 已接入并直接控制中：不需要本地交托助手，也不用下载任何文件。';
    else if (detected) note.textContent = '已检测到本机 ' + nm + '：已切换为免下载直连——用自带的浏览器 / 电脑控制直接接管当前页面，不需要本地通道、终端或下载文件。';
    else if (isCx) note.textContent = '不需要下载或运行任何文件；点上方按钮复制 Codex 专用待命指令，粘贴到 Codex 对话框即可。下方的本地交托助手只用于其他 Agent。';
    else note.textContent = '不需要下载或运行任何文件；点上方按钮复制 Harness 专用待命指令，粘贴到 DeepSeek Harness 对话框即可。下方的本地交托助手只用于其他 Agent。';
  }
  function hoSyncHarness(detectedByHelper) { hoSyncDirectCard('dsh', detectedByHelper); }
  function hoSyncCodex(detectedByHelper) { hoSyncDirectCard('codex', detectedByHelper); }

  async function hoFetch(url, opts, ms) {
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctl ? setTimeout(() => ctl.abort(), ms || 1500) : null;
    try {
      const r = await fetch(url, Object.assign({ cache: 'no-store' }, opts || {}, ctl ? { signal: ctl.signal } : {}));
      return await r.json();
    } catch (e) { return null; } finally { if (timer) clearTimeout(timer); }
  }

  async function hoProbe() {
    for (const port of HO_PORTS) {
      const base = 'http://127.0.0.1:' + port;
      const j = await hoFetch(base + '/api/status', null, 900);
      if (j && j.ok && j.app === 'yejian-handoff') { hoBase = base; return j; }
    }
    hoBase = '';
    return null;
  }

  /* 把当前页面登记到本地助手：站点地址、当前简历概况、模板清单、离线快照 —— Agent 通过它读取页面 */
  async function hoHello() {
    if (!hoBase) return null;
    const st = apiGetState();
    const urls = agentUrlInfo();
    const j = await hoFetch(hoBase + '/api/page/hello', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        siteUrl: (location.href || '').split('#')[0],
        urls: { app: urls.app, home: urls.home, skill: urls.skill, llms: urls.llms, schema: urls.schema },
        templates: TEMPLATES.map((t) => t.id + ' ' + t.name).join('、'),
        info: { name: st.name, template: st.template, mode: st.mode, pages: st.pages, modules: (st.modules || []).map((m) => m.title), hasOrigin: st.hasOrigin, originName: st.originName, originDesc: st.originDesc, resumes: st.resumes },
        snapshot: agentSnapshot()
      })
    }, 1800);
    if (j && j.ok && j.token) { hoToken = j.token; hoStartPoll(); hoRenderPageReady(); }
    return j;
  }

  function hoStartPoll() {
    if (hoTimer) return;
    hoFails = 0;
    hoTimer = setInterval(hoPollOnce, 650);
  }

  function hoStopPoll() {
    if (hoTimer) { clearInterval(hoTimer); hoTimer = null; }
    hoToken = '';
  }

  /* 轮询本地助手：领取 Agent 发来的代码 → 在当前页面执行（作用域里有 Qingjian）→ 回传结果。
   * 第一次收到某个 Agent 的代码时自动 Qingjian.connect()，预览栏亮起「Agent 已接入：名字」。 */
  async function hoPollOnce() {
    if (hoPolling || !hoToken || !hoBase) return;
    hoPolling = true;
    try {
      const j = await hoFetch(hoBase + '/api/page/poll?token=' + encodeURIComponent(hoToken), null, 1200);
      if (!j || !j.ok) { hoFails++; if (hoFails >= 12) hoStopPoll(); return; }
      hoFails = 0;
      const cmds = j.cmds || [];
      for (const cmd of cmds) {
        if (cmd.agentName && !agentSession) { try { apiConnect({ name: cmd.agentName }); } catch (e) { /* 忽略 */ } }
        let out;
        try {
          const code = String(cmd.code || '');
          let fn = null;
          // 先按「表达式」执行（Qingjian.getState() 直接就是返回值）；不是表达式再按「语句块」执行（多语句需要自己 return）
          try { fn = new Function('Qingjian', '"use strict"; return (async () => (' + code + '\n))();'); } catch (e0) { fn = null; }
          if (!fn) fn = new Function('Qingjian', '"use strict"; return (async () => {\n' + code + '\n})();');
          const data = await fn(api);
          out = { ok: true, data: data === undefined ? null : data };
        } catch (e) { out = { ok: false, data: null, error: e && e.message ? e.message : String(e) }; }
        let payload;
        try { payload = JSON.stringify({ token: hoToken, id: cmd.id, ok: out.ok, data: out.data, error: out.error || '' }); }
        catch (e2) { payload = JSON.stringify({ token: hoToken, id: cmd.id, ok: false, data: null, error: '结果无法序列化' }); }
        try { await fetch(hoBase + '/api/page/result', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload }); } catch (e3) { /* 忽略 */ }
      }
    } finally { hoPolling = false; }
  }

  function hoRenderPageReady() {
    const pt = $('#ho-page-text');
    if (!pt) return;
    const st = apiGetState();
    pt.textContent = '已就绪，可被 Agent 直接接管：' + st.name + '（' + st.template + ' · 约 ' + st.pages + ' 页）';
    pt.className = 'ho__val is-ok';
  }

  function hoRenderAgents(agents) {
    const wrap = $('#ho-agents-wrap'), host = $('#ho-agents'), go = $('#ho-go');
    if (!wrap || !host) return;
    hoAgents = Array.isArray(agents) ? agents : [];
    hoSyncHarness(hoAgents.some(isHarnessAgent));
    hoSyncCodex(hoAgents.some(isCodexAgent));
    wrap.hidden = false;
    if (!hoAgents.length) {
      host.innerHTML = '<div class="ho__empty">没有检测到本机正在运行或已安装的 Agent。DeepSeek Harness 与 Codex 都可直接用上方的免下载直连按钮；其他 AI 可先用「复制接入指令」。</div>';
      if (go) go.disabled = true;
      return;
    }
    if (!hoAgents.some((a) => a.id === hoSelected)) hoSelected = hoAgents[0].id;
    const isWin = /win/i.test((navigator.platform || '') + ' ' + (navigator.userAgent || ''));
    host.innerHTML = hoAgents.map((a) => {
      const on = a.id === hoSelected;
      const harness = isHarnessAgent(a);
      const codex = isCodexAgent(a);
      const direct = harness || codex;
      const badges = [];
      if (a.running) badges.push('<span class="ho__badge ho__badge--on">正在运行</span>');
      if (direct) badges.push('<span class="ho__badge ho__badge--on">免下载直连</span>');
      else if (a.installed) badges.push('<span class="ho__badge">已安装 CLI</span>');
      const how = harness
        ? '已识别为 DeepSeek Harness：用自带的电脑 / 浏览器控制直接接管，不需要本地通道、终端或下载；点「交托并待命」会复制 Harness 专用待命指令'
        : (codex
          ? '已识别为 Codex：用自带的浏览器 / 电脑控制直接接管当前页面，不需要本地通道、终端或下载；点「交托并待命」会复制 Codex 专用待命指令'
          : (a.kind === 'cli'
            ? '交托后：待命指令复制到剪贴板' + (a.launchable && isWin ? '，并打开终端等待粘贴' : '')
            : '交托后：待命指令复制到剪贴板，粘贴到它的对话框发送'));
      return '<button type="button" class="ho__agent' + (on ? ' is-on' : '') + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-ho-agent="' + esc(a.id) + '">' +
        '<span class="ho__radio"></span><span class="ho__agent-main"><b>' + esc(a.name) + '</b>' + badges.join('') + '<em>' + esc(how) + '</em></span></button>';
    }).join('');
    if (go) go.disabled = !hoToken;
  }

  function hoResetUI(probing) {
    const show = (sel, on) => { const el = $(sel); if (el) el.hidden = !on; };
    show('#ho-helper-area', true); show('#ho-setup', false); show('#ho-agents-wrap', false); show('#ho-done', false); show('#ho-harness-done', false); show('#ho-codex-done', false); show('#ho-foot', true);
    const lt = $('#ho-local-text'); if (lt) { lt.textContent = probing ? '正在检测…' : ''; lt.className = 'ho__val'; }
    const pt = $('#ho-page-text'); if (pt) { pt.textContent = '等待本地助手…'; pt.className = 'ho__val'; }
    const go = $('#ho-go'); if (go) go.disabled = true;
  }

  async function hoRefresh() {
    const lt = $('#ho-local-text'), pt = $('#ho-page-text');
    if (lt) { lt.textContent = '正在检测…'; lt.className = 'ho__val'; }
    const setup = $('#ho-setup'), wrap = $('#ho-agents-wrap'), done = $('#ho-done'), foot = $('#ho-foot');
    if (setup) setup.hidden = true; if (wrap) wrap.hidden = true; if (done) done.hidden = true; if (foot) foot.hidden = false;
    const st = await hoProbe();
    if (!st) {
      hoStopPoll();
      if (lt) { lt.textContent = '未检测到（需要先启动本地交托助手）'; lt.className = 'ho__val is-bad'; }
      if (pt) { pt.textContent = '等待本地助手…'; pt.className = 'ho__val'; }
      if (setup) setup.hidden = false;
      hoSyncHarness(false);
      hoSyncCodex(false);
      return;
    }
    if (lt) { lt.textContent = '已连接 · 端口 ' + (st.port || ''); lt.className = 'ho__val is-ok'; }
    if (setup) setup.hidden = true;
    await hoHello();
    if (!hoToken && pt) { pt.textContent = '页面登记失败，请点「重新检测」'; pt.className = 'ho__val is-bad'; }
    const st2 = await hoFetch(hoBase + '/api/status', null, 1500);
    hoRenderAgents((st2 && st2.agents) || st.agents || []);
  }

  function hoRenderDone(j) {
    const done = $('#ho-done'), wrap = $('#ho-agents-wrap'), foot = $('#ho-foot');
    if (wrap) wrap.hidden = true;
    if (foot) foot.hidden = true;
    if (done) done.hidden = false;
    const name = j.agent.name;
    const title = $('#ho-done-title'); if (title) title.innerHTML = '已交托给 <b>' + esc(name) + '</b> · 待命中（尚未修改任何内容）';
    const steps = [];
    steps.push(j.copied ? '待命指令已复制到剪贴板' : '待命指令已生成：点下方「复制待命指令」（并可被 Agent 从 ' + hoBase + '/api/agent/brief 读取）');
    if (j.launched) steps.push('已为它打开终端窗口：在终端里粘贴（Ctrl+V 或右键）并回车');
    else if (j.agent.kind === 'cli') steps.push('在终端运行 ' + (j.agent.launchCmd || '该 CLI') + ' 后粘贴并回车');
    else steps.push('把待命指令粘贴到「' + name + '」的对话框发送');
    steps.push('Agent 第一次执行时会自动读取本页面，预览栏出现「Agent 已接入：' + name + '」');
    steps.push('它只做准备并回复「已就绪」；之后你在 Agent 对话框里输入修改要求即可，本页实时生效');
    const host = $('#ho-done-steps'); if (host) host.innerHTML = steps.map((x) => '<li>' + esc(x) + '</li>').join('');
  }

  function hoRenderHarnessDone(copied) {
    const helper = $('#ho-helper-area'), done = $('#ho-harness-done'), foot = $('#ho-foot');
    if (helper) helper.hidden = true;
    if (foot) foot.hidden = true;
    const helperDone = $('#ho-done'); if (helperDone) helperDone.hidden = true;
    if (!done) return;
    done.hidden = false;
    const title = $('#ho-harness-done-title');
    if (title) title.innerHTML = (copied ? '已复制 ' : '已生成 ') + '<b>DeepSeek Harness</b> 专用待命指令 · 待命中（尚未修改任何内容）';
    const steps = [];
    steps.push(copied ? 'Harness 专用待命指令已复制到剪贴板（不需要下载任何文件）' : '待命指令已生成：点下方「复制 Harness 待命指令」（不需要下载任何文件）');
    steps.push('把指令粘贴到当前 DeepSeek Harness 对话框并发送');
    steps.push('Harness 会用它自带的电脑 / 浏览器控制观察你已打开的 Chrome 页见编辑器，不需要本地交托助手或 127.0.0.1 通道');
    steps.push('第一次读取时本页会自动亮起「Agent 已接入：DeepSeek Harness」；它只做准备并回复「已就绪」后待命');
    steps.push('之后你在 DeepSeek Harness 里输入修改要求即可，本页实时生效');
    const host = $('#ho-harness-done-steps'); if (host) host.innerHTML = steps.map((x) => '<li>' + esc(x) + '</li>').join('');
  }

  async function hoHarnessHandoff() {
    if (hoBusy) return;
    hoBusy = true;
    try {
      const prompt = buildHarnessPrompt();
      hoLastBrief = prompt;
      const copied = await copyText(prompt);
      hoStopPoll(); // Harness 用自己页面里的电脑 / 浏览器控制，不再依赖本地交托通道
      hoRenderHarnessDone(copied);
      toast(copied ? '已复制 DeepSeek Harness 免下载待命指令' : 'Harness 待命指令已生成，请点「复制 Harness 待命指令」');
    } finally {
      hoBusy = false;
    }
  }

  function hoRenderCodexDone(copied) {
    const helper = $('#ho-helper-area'), done = $('#ho-codex-done'), foot = $('#ho-foot');
    if (helper) helper.hidden = true;
    if (foot) foot.hidden = true;
    const helperDone = $('#ho-done'); if (helperDone) helperDone.hidden = true;
    if (!done) return;
    done.hidden = false;
    const title = $('#ho-codex-done-title');
    if (title) title.innerHTML = (copied ? '已复制 ' : '已生成 ') + '<b>Codex</b> 专用待命指令 · 待命中（尚未修改任何内容）';
    const steps = [];
    steps.push(copied ? 'Codex 专用待命指令已复制到剪贴板（不需要下载任何文件）' : '待命指令已生成：点下方「复制 Codex 待命指令」（不需要下载任何文件）');
    steps.push('把指令粘贴到当前 Codex 对话框并发送（桌面端或 CLI 都可以）');
    steps.push('Codex 会用它自带的浏览器 / 电脑控制接管你已打开的 Chrome 页见编辑器（必要时先认领当前标签页），不需要本地交托助手或 127.0.0.1 通道');
    steps.push('第一次读取时本页会自动亮起「Agent 已接入：Codex」；它只做准备并回复「已就绪」后待命');
    steps.push('之后你在 Codex 里输入修改要求即可，本页实时生效');
    const host = $('#ho-codex-done-steps'); if (host) host.innerHTML = steps.map((x) => '<li>' + esc(x) + '</li>').join('');
  }

  async function hoCodexHandoff() {
    if (hoBusy) return;
    hoBusy = true;
    try {
      const prompt = buildCodexPrompt();
      hoLastBrief = prompt;
      const copied = await copyText(prompt);
      hoStopPoll(); // Codex 用自带的浏览器 / 电脑控制，不再依赖本地交托通道
      hoRenderCodexDone(copied);
      toast(copied ? '已复制 Codex 免下载待命指令' : 'Codex 待命指令已生成，请点「复制 Codex 待命指令」');
    } finally {
      hoBusy = false;
    }
  }

  function hoOpen() {
    const m = $('#handoff-modal'); if (!m) return;
    hoSelected = '';
    hoAgents = [];
    m.hidden = false;
    hoResetUI(true);
    hoSyncHarness(false);
    hoSyncCodex(false);
    hoRefresh();
    const c = $('#handoff-close'); if (c) c.focus();
  }

  function hoClose() {
    const m = $('#handoff-modal'); if (!m || m.hidden) return;
    m.hidden = true;
    if (!hoKeep) hoStopPoll(); // 还没交托就关掉：断开页面登记；交托成功后保持通道待命
    const b = $('#agent-handoff-btn'); if (b) b.focus();
  }

  async function hoGo() {
    if (hoBusy) return;
    const sel = (hoAgents || []).find((a) => a.id === hoSelected);
    if (isHarnessAgent(sel)) { await hoHarnessHandoff(); return; }
    if (isCodexAgent(sel)) { await hoCodexHandoff(); return; }
    if (!hoBase || !hoSelected) return;
    hoBusy = true;
    const go = $('#ho-go'); if (go) go.disabled = true;
    try {
      if (!hoToken) await hoHello();
      const j = await hoFetch(hoBase + '/api/handoff', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ agentId: hoSelected, token: hoToken }) }, 4000);
      if (!j || !j.ok) { toast((j && j.error) || '交托失败：请点「重新检测」后再试'); return; }
      hoLastBrief = j.briefing || '';
      hoKeep = true;
      hoRenderDone(j);
      toast('已交托给 ' + j.agent.name + '：待命中，尚未修改任何内容');
    } finally {
      hoBusy = false;
      const g = $('#ho-go'); if (g) g.disabled = false;
    }
  }

  /* ---------- 交互：通用 ---------- */

  function setStatus(text) { statusEl.textContent = text; }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2200);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch (e) { done = false; }
    ta.remove();
    return done;
  }

  function downloadText(name, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function openModal(opts) {
    return new Promise((resolve) => {
      modalTitle.textContent = opts.title || '';
      modalMsg.textContent = opts.message || '';
      modalMsg.hidden = !opts.message;
      modalInput.hidden = !opts.input;
      modalInput.value = opts.value || '';
      modalInput.placeholder = opts.placeholder || '';
      modalOk.textContent = opts.okText || '确定';
      modalCancel.textContent = opts.cancelText || '取消';
      modal.hidden = false;
      (opts.input ? modalInput : modalOk).focus();
      if (opts.input) modalInput.select();
      const done = (val) => {
        modal.hidden = true;
        modalOk.onclick = null;
        modalCancel.onclick = null;
        modal.onkeydown = null;
        resolve(val);
      };
      modalOk.onclick = () => done(opts.input ? modalInput.value.trim() : true);
      modalCancel.onclick = () => done(null);
      modal.onkeydown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); modalOk.click(); }
        else if (e.key === 'Escape') { e.preventDefault(); modalCancel.click(); }
      };
    });
  }

  function setTab(v) {
    ui.tab = v;
    $$('.tab').forEach((b) => {
      const on = b.dataset.tab === v;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.tab-body').forEach((p) => { p.hidden = p.dataset.pane !== v; });
    if (v === 'style') renderStyle();
    if (v === 'check') renderCheck();
    if (v === 'agent') renderAgent();
    saveUi();
  }

  function setMobile(v) {
    ui.mobile = v;
    document.body.dataset.mobile = v;
    $$('[data-mobile-tab]').forEach((b) => b.classList.toggle('is-on', b.dataset.mobileTab === v));
    saveUi();
    requestAnimationFrame(layoutSheet);
  }

  /* 多选：selIds 记录选中的模块，ui.selected 是主选中（编辑面板展示它） */
  function selectedIds() {
    const r = current();
    const alive = selIds.filter((id) => r.blocks.some((b) => b.id === id));
    if (alive.length && ui.selected && alive.indexOf(ui.selected) < 0) return (selIds = [ui.selected]);
    selIds = alive;
    if (!alive.length) return ui.selected && r.blocks.some((b) => b.id === ui.selected) ? [ui.selected] : [];
    return alive;
  }

  function displayIds() {
    const r = current();
    const out = [];
    ZONES.forEach((z) => r.blocks.forEach((b) => { if (b.zone === z) out.push(b.id); }));
    return out;
  }

  function paintSelection() {
    const ids = selectedIds();
    paper.dataset.multi = selMode ? '1' : '';
    $$('.r-block', paper).forEach((el) => el.classList.toggle('is-selected', ids.indexOf(el.dataset.blockId) >= 0));
  }

  function updateSelbar() {
    const ids = selectedIds();
    const bar = $('#selbar');
    const btn = $('#btn-multi');
    if (btn) {
      btn.classList.toggle('is-on', selMode);
      btn.setAttribute('aria-pressed', selMode ? 'true' : 'false');
      btn.textContent = selMode ? '完成' : '多选';
    }
    if (!bar) return;
    bar.hidden = !(selMode || ids.length > 1);
    const n = $('.selbar__count b', bar);
    if (n) n.textContent = ids.length;
    const all = $('[data-sel="all"]', bar);
    if (all) all.disabled = ids.length >= current().blocks.filter((b) => b.type !== 'profile').length;
  }

  function select(id, focus, mod) {
    const m = mod || {};
    const multi = m.ctrl || m.shift || m.mode;
    if (id && multi) {
      if (m.shift && selAnchor && displayIds().indexOf(selAnchor) >= 0) {
        const order = displayIds();
        const a = order.indexOf(selAnchor);
        const z = order.indexOf(id);
        selIds = order.slice(Math.min(a, z), Math.max(a, z) + 1);
      } else {
        const base = selIds.length ? selIds.slice() : (ui.selected ? [ui.selected] : []);
        const i = base.indexOf(id);
        if (i >= 0) base.splice(i, 1); else base.push(id);
        selIds = base;
      }
      selAnchor = id;
      ui.selected = selIds.indexOf(id) >= 0 ? id : (selIds[selIds.length - 1] || '');
    } else {
      selIds = id ? [id] : [];
      selAnchor = id || '';
      ui.selected = id || '';
    }
    renderOutline();
    renderEditor();
    paintSelection();
    if (focus) {
      setTab('content');
      paneContent.scrollTop = 0;
      if (window.matchMedia('(max-width: 900px)').matches) setMobile('edit');
    }
    saveUi();
  }

  function selectMany(ids, append) {
    const uniq = [];
    ids.forEach((id) => { if (uniq.indexOf(id) < 0) uniq.push(id); });
    const base = append ? selectedIds().slice() : [];
    uniq.forEach((id) => { if (base.indexOf(id) < 0) base.push(id); });
    selIds = base;
    selAnchor = uniq[uniq.length - 1] || selAnchor;
    if (base.indexOf(ui.selected) < 0) ui.selected = base[0] || '';
    renderOutline();
    renderEditor();
    paintSelection();
    saveUi();
  }

  function deleteSelected() {
    const ids = selectedIds();
    const r = current();
    const targets = r.blocks.filter((x) => ids.indexOf(x.id) >= 0 && x.type !== 'profile');
    if (!targets.length) { toast('基本信息模块不能删除'); return; }
    const names = targets.map((x) => x.title || TYPES[x.type].label);
    const list = names.slice(0, 4).join('、') + (names.length > 4 ? ' 等' : '');
    const skipped = ids.length - targets.length;
    openModal({
      title: '删除所选模块',
      message: '确定删除所选的 ' + targets.length + ' 个模块（' + list + '）及其中的内容吗？可以用「撤销」恢复。' + (skipped ? ' 基本信息模块会保留。' : ''),
      okText: '删除'
    }).then((v) => {
      if (!v) return;
      r.blocks = r.blocks.filter((x) => targets.indexOf(x) < 0);
      selIds = [];
      selMode = false;
      if (!r.blocks.some((x) => x.id === ui.selected)) ui.selected = r.blocks.length ? r.blocks[0].id : '';
      markEdited();
      changed(true);
      toast('已删除 ' + targets.length + ' 个模块');
    });
  }

  function clearMulti() {
    selIds = [];
    selMode = false;
    selAnchor = '';
    renderOutline();
    renderEditor();
    paintSelection();
  }

  function switchResume(id) {
    doc.activeId = id;
    ui.selected = '';
    selIds = [];
    selAnchor = '';
    selMode = false;
    save();
    saveUi();
    resetHistory();
    renderAll();
    scheduleEmit();
    (listeners.switch || []).slice().forEach((fn) => { try { fn({ id: id }); } catch (e) { /* 忽略 */ } });
  }

  function newResume() {
    const n = doc.resumes.length + 1;
    openModal({ title: '新建简历', message: '给新简历起个名字，例如「产品运营岗」。', input: true, value: '简历 ' + n, okText: '创建' }).then((name) => {
      if (name == null) return;
      const r = blankResume(name || '简历 ' + n);
      doc.resumes.push(r);
      switchResume(r.id);
      toast('已新建简历');
    });
  }

  function dupResume() {
    const src = current();
    const copy = clone(src);
    copy.id = uid('r');
    copy.name = src.name + ' 副本';
    copy.updatedAt = Date.now();
    copy.blocks.forEach((b) => { b.id = uid('b'); });
    doc.resumes.push(copy);
    switchResume(copy.id);
    toast('已复制简历');
  }

  function renameResume() {
    const r = current();
    openModal({ title: '重命名简历', input: true, value: r.name, okText: '保存' }).then((name) => {
      if (name == null) return;
      r.name = name || r.name;
      r.updatedAt = Date.now();
      save();
      renderResumeSelect();
    });
  }

  function delResume() {
    if (doc.resumes.length <= 1) { toast('至少保留一份简历'); return; }
    const r = current();
    openModal({ title: '删除简历', message: '确定删除「' + r.name + '」吗？删除后无法恢复。', okText: '删除' }).then((v) => {
      if (!v) return;
      doc.resumes = doc.resumes.filter((x) => x.id !== r.id);
      switchResume(doc.resumes[0].id);
      toast('已删除简历');
    });
  }

  /* ---------- 交互：模块编排 ---------- */

  function moveInZone(b, dir) {
    const r = current();
    const zoneBlocks = r.blocks.filter((x) => x.zone === b.zone);
    const j = zoneBlocks.indexOf(b) + dir;
    if (j < 0 || j >= zoneBlocks.length) return;
    const a = r.blocks.indexOf(b);
    const c = r.blocks.indexOf(zoneBlocks[j]);
    r.blocks[a] = zoneBlocks[j];
    r.blocks[c] = b;
    markEdited();
    changed(true);
  }

  function insertBlock(b) {
    const r = current();
    let pos = -1;
    r.blocks.forEach((x, i) => { if (x.zone === b.zone) pos = i; });
    if (pos >= 0) r.blocks.splice(pos + 1, 0, b); else r.blocks.push(b);
  }

  function addBlock(type) {
    const b = makeBlock(type);
    insertBlock(b);
    ui.selected = b.id;
    markEdited();
    changed(true);
    setTab('content');
    paneContent.scrollTop = 0;
    toast(YJ_T('已添加「{0}」', [YJ_T(TYPES[type].label)]));
  }

  function afterElement(zone, y) {
    let closest = null;
    let closestOffset = Number.NEGATIVE_INFINITY;
    $$('[data-sort-id]:not(.is-dragging)', zone).forEach((el) => {
      const box = el.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closestOffset) { closestOffset = offset; closest = el; }
    });
    return closest;
  }

  function commitDrop(zoneEl) {
    const z = zoneEl.dataset.sortZone;
    const ids = $$('[data-sort-id]', zoneEl).map((el) => el.dataset.sortId);
    const r = current();
    if (z.indexOf('entries:') !== 0 && canvasOn()) {
      // 原版还原模式下拖动左侧模块排序：先切到模块编辑，再完成这次排序
      const ready = hasMeaningfulBlocks(r);
      if (!exitCanvasMode()) return;
      markEdited();
      if (!ready) { changed(true); return; }
    }
    if (z.indexOf('entries:') === 0) {
      const b = blockById(z.slice(8));
      if (!b) return;
      const next = ids.map((i) => b.entries[Number(i)]).filter(Boolean);
      if (next.length !== b.entries.length) return;
      b.entries = next;
      markEdited();
      changed(true);
      return;
    }
    if (ZONES.indexOf(z) < 0) return;
    const moved = ids.map((id) => r.blocks.find((b) => b.id === id)).filter(Boolean);
    let cross = false;
    moved.forEach((b) => { if (b.zone !== z) cross = true; b.zone = z; });
    if (cross) r.zoneManual = true;
    const rest = r.blocks.filter((b) => ids.indexOf(b.id) < 0);
    r.blocks = ZONES.reduce((acc, zone) => acc.concat(moved.filter((b) => b.zone === zone)), []).concat(rest);
    markEdited();
    changed(true);
  }

  /* ---------- 交互：列表（模块 / 条目）拖动排序 ---------- */

  let listPending = null;
  let listDrag = null;
  let listRaf = 0;
  let listDragEndAt = 0;

  function listItemFrom(t) {
    if (!(t instanceof Element)) return null;
    if (t.closest('button, input, textarea, select, a')) return null;
    const head = t.closest('.card__head');
    if (head) return head.closest('.card');
    return t.closest('.item');
  }

  function moveListGhost() {
    listDrag.ghost.style.transform = 'translate(' + Math.round(listDrag.x - listDrag.ox) + 'px,' + Math.round(listDrag.y - listDrag.oy) + 'px)';
  }

  function listSortRef(kids, y) {
    let best = null;
    let bestOffset = Number.NEGATIVE_INFINITY;
    kids.forEach((el) => {
      const box = el.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > bestOffset) { bestOffset = offset; best = el; }
    });
    return best;
  }

  function zoneAtPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return null;
    const direct = el.closest('[data-sort-zone]');
    if (direct) return direct;
    const zbox = el.closest('.zone');
    return zbox ? $('[data-sort-zone]', zbox) : null;
  }

  function clearListOver() {
    $$('.zone__items.is-over, .entries.is-over').forEach((el) => el.classList.remove('is-over'));
    $$('.zone.is-over').forEach((el) => el.classList.remove('is-over'));
  }

  function canMoveListTo(targetZone) {
    const d = listDrag;
    if (!targetZone) return false;
    if (targetZone === d.zone) return true;
    const from = d.originName;
    const to = targetZone.dataset.sortZone;
    if (from.indexOf('entries:') === 0) return false;
    if (ZONES.indexOf(from) < 0 || ZONES.indexOf(to) < 0) return false;
    const b = blockById(d.el.dataset.sortId);
    if (b && b.type === 'profile') return false;
    return true;
  }

  function updateListDrop() {
    const d = listDrag;
    const tz = zoneAtPoint(d.x, d.y);
    if (tz && tz !== d.zone && canMoveListTo(tz)) {
      d.zone = tz;
      tz.appendChild(d.el);
      clearListOver();
    }
    if (d.zone) {
      d.zone.classList.add('is-over');
      const zb = d.zone.closest('.zone');
      if (zb) zb.classList.add('is-over');
    }
    const zone = d.zone;
    const kids = $$('[data-sort-id]', zone).filter((k) => k !== d.el);
    const ref = listSortRef(kids, d.y);
    if (ref) {
      if (d.el.nextElementSibling !== ref) zone.insertBefore(d.el, ref);
    } else if (zone.lastElementChild !== d.el) {
      zone.appendChild(d.el);
    }
  }

  function listScrollStep() {
    const sc = scrollParentOf(listDrag.zone);
    if (!sc) return false;
    const box = sc.getBoundingClientRect();
    const edge = 52;
    if (listDrag.y < box.top + edge && sc.scrollTop > 0) {
      sc.scrollTop -= Math.min(18, (box.top + edge - listDrag.y) / 2.5);
      return true;
    }
    if (listDrag.y > box.bottom - edge && sc.scrollTop < sc.scrollHeight - sc.clientHeight) {
      sc.scrollTop += Math.min(18, (listDrag.y - box.bottom + edge) / 2.5);
      return true;
    }
    return false;
  }

  function listAutoScroll() {
    if (!listDrag) return;
    if (listScrollStep()) updateListDrop();
    listRaf = requestAnimationFrame(listAutoScroll);
  }

  function beginListDrag() {
    const p = listPending;
    const el = p.el;
    const box = el.getBoundingClientRect();
    const ghost = el.cloneNode(true);
    ghost.classList.add('list-drag-ghost');
    ghost.classList.remove('is-dragging', 'is-selected');
    ghost.style.width = box.width + 'px';
    ghost.style.height = box.height + 'px';
    document.body.appendChild(ghost);
    listDrag = {
      el: el,
      zone: p.zone,
      originZoneEl: p.zone,
      originName: p.zone.dataset.sortZone,
      originNext: el.nextElementSibling,
      pid: p.pid,
      ox: p.x - box.left,
      oy: p.y - box.top,
      x: p.x,
      y: p.y,
      ghost: ghost
    };
    listPending = null;
    if (el.hasAttribute('draggable')) { el.dataset.wasDraggable = '1'; el.removeAttribute('draggable'); }
    el.classList.add('is-dragging');
    document.body.classList.add('is-sorting');
    moveListGhost();
    listRaf = requestAnimationFrame(listAutoScroll);
  }

  function endListDrag(commit) {
    const d = listDrag;
    if (!d) return;
    cancelAnimationFrame(listRaf);
    d.ghost.remove();
    d.el.classList.remove('is-dragging');
    if (d.el.dataset.wasDraggable) { d.el.setAttribute('draggable', 'true'); delete d.el.dataset.wasDraggable; }
    clearListOver();
    document.body.classList.remove('is-sorting');
    if (!commit && d.el.parentElement !== d.originZoneEl) {
      if (d.originNext && d.originNext.parentElement === d.originZoneEl) d.originZoneEl.insertBefore(d.el, d.originNext);
      else d.originZoneEl.appendChild(d.el);
    }
    listDrag = null;
    listDragEndAt = Date.now();
    if (commit) commitDrop(d.zone);
  }

  function onListPointerDown(e) {
    if (drag || listDrag) return;
    if (e.pointerType === 'touch') return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const el = listItemFrom(e.target);
    if (!el) return;
    const zone = el.closest('[data-sort-zone]');
    if (!zone) return;
    listPending = { el: el, zone: zone, x: e.clientX, y: e.clientY, pid: e.pointerId };
    e.preventDefault();
  }

  function onListPointerMove(e) {
    if (listDrag) {
      if (e.pointerId !== listDrag.pid) return;
      listDrag.x = e.clientX;
      listDrag.y = e.clientY;
      moveListGhost();
      updateListDrop();
      if (listScrollStep()) updateListDrop();
      return;
    }
    if (!listPending || e.pointerId !== listPending.pid) return;
    if (Math.abs(e.clientX - listPending.x) + Math.abs(e.clientY - listPending.y) < 5) return;
    beginListDrag();
  }

  function onListPointerUp(e) {
    if (listPending && e.pointerId === listPending.pid) listPending = null;
    if (listDrag && e.pointerId === listDrag.pid) endListDrag(true);
  }

  function onListPointerCancel(e) {
    if (listPending && e.pointerId === listPending.pid) listPending = null;
    if (listDrag && e.pointerId === listDrag.pid) endListDrag(false);
  }

  function blockListClick(e) {
    if (!listDragEndAt || Date.now() - listDragEndAt > 260) return;
    e.stopPropagation();
    e.preventDefault();
  }

  /* ---------- 交互：在纸张上直接拖动 ---------- */

  let pending = null;
  let drag = null;
  let freeDrag = null;
  let dragRaf = 0;
  let suppressClick = false;
  let marquee = null;
  let marqueeEl = null;

  /* 纸张上框选：在空白处按住拖出一个虚线框，框到的模块一起选中 */
  function ensureMarqueeEl() {
    if (marqueeEl) return marqueeEl;
    marqueeEl = document.createElement('div');
    marqueeEl.className = 'marquee';
    marqueeEl.hidden = true;
    document.body.appendChild(marqueeEl);
    return marqueeEl;
  }

  function marqueeRect(m) {
    return {
      left: Math.min(m.x0, m.x),
      top: Math.min(m.y0, m.y),
      right: Math.max(m.x0, m.x),
      bottom: Math.max(m.y0, m.y)
    };
  }

  function marqueeIds(m) {
    const r = marqueeRect(m);
    const out = [];
    $$('.r-block', paper).forEach((el) => {
      const b = el.getBoundingClientRect();
      if (b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top) out.push(el.dataset.blockId);
    });
    return out;
  }

  function paintMarquee() {
    if (!marquee) return;
    const el = ensureMarqueeEl();
    const r = marqueeRect(marquee);
    el.hidden = false;
    el.style.left = r.left + 'px';
    el.style.top = r.top + 'px';
    el.style.width = (r.right - r.left) + 'px';
    el.style.height = (r.bottom - r.top) + 'px';
    const ids = marqueeIds(marquee);
    $$('.r-block', paper).forEach((b) => b.classList.toggle('is-marquee', ids.indexOf(b.dataset.blockId) >= 0));
  }

  function endMarquee(commit, mod) {
    if (!marquee) return;
    const active = marquee.active;
    const ids = active ? marqueeIds(marquee) : [];
    const append = !!(mod && (mod.ctrlKey || mod.metaKey || mod.shiftKey));
    marquee = null;
    if (marqueeEl) marqueeEl.hidden = true;
    $$('.r-block', paper).forEach((b) => b.classList.remove('is-marquee'));
    if (!active) return;
    suppressClick = true;
    if (!commit) return;
    if (ids.length) selectMany(ids, append);
    else if (!append) { selIds = []; ui.selected = ''; selAnchor = ''; renderOutline(); renderEditor(); paintSelection(); saveUi(); }
  }

  function verticalRef(kids, y) {
    let best = null;
    let bestOffset = Number.NEGATIVE_INFINITY;
    kids.forEach((el) => {
      const box = el.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > bestOffset) { bestOffset = offset; best = el; }
    });
    return best;
  }

  function gridRef(kids, x, y) {
    const row = kids.filter((el) => {
      const box = el.getBoundingClientRect();
      return y >= box.top - 6 && y <= box.bottom + 6;
    });
    if (!row.length) return verticalRef(kids, y);
    let best = null;
    let bestOffset = Number.NEGATIVE_INFINITY;
    row.forEach((el) => {
      const box = el.getBoundingClientRect();
      const offset = x - box.left - box.width / 2;
      if (offset < 0 && offset > bestOffset) { bestOffset = offset; best = el; }
    });
    if (best) return best;
    return kids[kids.indexOf(row[row.length - 1]) + 1] || null;
  }

  function placeIn(parent, el, ref, kind) {
    const next = el.nextElementSibling;
    if (ref) {
      if (next !== ref) parent.insertBefore(el, ref);
    } else if (el.parentElement !== parent || (next && next.classList.contains(kind))) {
      parent.appendChild(el);
    }
  }

  function markOver(el) {
    $$('.is-over', paper).forEach((x) => { if (x !== el) x.classList.remove('is-over'); });
    if (el) el.classList.add('is-over');
  }

  function copyPaperLook(node) {
    for (let i = 0; i < paper.style.length; i++) {
      const k = paper.style[i];
      if (k.indexOf('--') === 0) node.style.setProperty(k, paper.style.getPropertyValue(k));
    }
    Object.keys(paper.dataset).forEach((k) => { node.dataset[k] = paper.dataset[k]; });
  }

  function moveGhost() {
    drag.ghost.style.transform = 'translate(' + (drag.x - drag.ox * drag.scale) + 'px,' + (drag.y - drag.oy * drag.scale) + 'px) scale(' + drag.scale + ') rotate(-1deg)';
  }

  function groupElsOf(blockId) {
    if (!selIds || selIds.length < 2) return null;
    if (selIds.indexOf(blockId) < 0) return null;
    const els = $$('.r-block', paper).filter((el) => selIds.indexOf(el.dataset.blockId) >= 0);
    return els.length > 1 ? els : null;
  }

  function beginDrag(e) {
    const el = pending.el;
    const box = el.getBoundingClientRect();
    const scale = el.offsetWidth ? box.width / el.offsetWidth : 1;
    const ghost = document.createElement('div');
    ghost.className = 'paper drag-ghost';
    copyPaperLook(ghost);
    const copy = el.cloneNode(true);
    copy.classList.remove('is-selected', 'is-placeholder');
    ghost.appendChild(copy);
    ghost.style.width = el.offsetWidth + 'px';
    const blockId = (el.closest('.r-block') || el).dataset.blockId;
    const groupEls = pending.mode === 'block' ? groupElsOf(blockId) : null;
    if (groupEls) {
      const badge = document.createElement('b');
      badge.className = 'drag-ghost__count';
      badge.textContent = groupEls.length + ' 个模块';
      ghost.appendChild(badge);
    }
    document.body.appendChild(ghost);
    drag = {
      mode: pending.mode,
      pid: pending.pid,
      el: el,
      ghost: ghost,
      scale: scale,
      ox: (pending.x - box.left) / scale,
      oy: (pending.y - box.top) / scale,
      x: pending.x,
      y: pending.y,
      blockId: blockId,
      groupEls: groupEls,
      entry: el.dataset.entry == null ? -1 : Number(el.dataset.entry)
    };
    pending = null;
    el.classList.add('is-placeholder');
    paper.classList.add('is-dragging');
    document.body.classList.add('is-dragging-module');
    try { paper.setPointerCapture(drag.pid); } catch (err) { /* 忽略 */ }
    moveGhost();
    updateDrop();
    dragRaf = requestAnimationFrame(autoScroll);
  }

  function updateDrop() {
    const under = document.elementFromPoint(drag.x, drag.y);
    if (!under || !paper.contains(under)) return;
    if (drag.mode === 'block') {
      const zone = under.closest('[data-zone]');
      if (!zone) return;
      const group = drag.groupEls;
      const kids = $$('.r-block', zone).filter((k) => k !== drag.el && (!group || group.indexOf(k) < 0));
      const grid = zone.dataset.zone === 'body' && current().style.layout === 'grid';
      const ref = grid ? gridRef(kids, drag.x, drag.y) : verticalRef(kids, drag.y);
      if (group) {
        /* 多选整体移动：按原顺序一起插到目标位置 */
        group.forEach((el) => { if (ref) zone.insertBefore(el, ref); else zone.appendChild(el); });
        group.forEach((el) => { if (el !== drag.el) el.classList.add('is-placeholder'); });
      } else {
        placeIn(zone, drag.el, ref, 'r-block');
      }
      markOver(zone);
    } else {
      const host = under.closest('.r-block');
      if (!host || host.dataset.single) return;
      const body = $('.r-block__body', host);
      if (!body) return;
      const inside = under.closest('.r-block__body') === body;
      const kids = $$('.r-entry', body).filter((k) => k !== drag.el);
      placeIn(body, drag.el, inside ? verticalRef(kids, drag.y) : null, 'r-entry');
      markOver(host);
    }
  }

  function autoScroll() {
    if (!drag) return;
    const box = canvas.getBoundingClientRect();
    const edge = 56;
    let moved = false;
    if (drag.y < box.top + edge && canvas.scrollTop > 0) { canvas.scrollTop -= Math.min(20, (box.top + edge - drag.y) / 3); moved = true; }
    else if (drag.y > box.bottom - edge && canvas.scrollTop < canvas.scrollHeight - canvas.clientHeight) { canvas.scrollTop += Math.min(20, (drag.y - box.bottom + edge) / 3); moved = true; }
    if (drag.x < box.left + edge && canvas.scrollLeft > 0) { canvas.scrollLeft -= Math.min(20, (box.left + edge - drag.x) / 3); moved = true; }
    else if (drag.x > box.right - edge && canvas.scrollLeft < canvas.scrollWidth - canvas.clientWidth) { canvas.scrollLeft += Math.min(20, (drag.x - box.right + edge) / 3); moved = true; }
    if (moved) updateDrop();
    dragRaf = requestAnimationFrame(autoScroll);
  }

  function commitBlockDrop() {
    const r = current();
    const seen = [];
    $$('[data-zone]', paper).forEach((zone) => {
      const z = zone.dataset.zone === 'body' ? 'main' : zone.dataset.zone;
      $$('.r-block', zone).forEach((el) => {
        const b = blockById(el.dataset.blockId);
        if (b) { b.zone = z; seen.push(b); }
      });
    });
    if (!seen.length) return false;
    const before = JSON.stringify(r.blocks);
    r.blocks = seen.concat(r.blocks.filter((b) => seen.indexOf(b) < 0));
    const changedOrder = JSON.stringify(r.blocks) !== before;
    if (changedOrder) r.zoneManual = true;
    return changedOrder;
  }

  function commitEntryDrop() {
    const host = drag.el.closest('.r-block');
    const src = blockById(drag.blockId);
    const dst = host ? blockById(host.dataset.blockId) : null;
    if (!src || !dst || drag.entry < 0 || !src.entries[drag.entry]) return false;
    const body = $('.r-block__body', host);
    const at = $$('.r-entry', body).indexOf(drag.el);
    const moved = src.entries.splice(drag.entry, 1)[0];
    if (!src.entries.length) src.entries.push({});
    dst.entries.splice(Math.max(0, Math.min(at, dst.entries.length)), 0, moved);
    if (src !== dst) {
      toast(YJ_T('已移到「{0}」{1}', [YJ_T(dst.title || TYPES[dst.type].label), current().style.timelineSort === 'date' ? YJ_T('，位置按时间自动排列') : '']));
    }
    return true;
  }

  function endDrag(commit) {
    const d = drag;
    if (!d) return;
    cancelAnimationFrame(dragRaf);
    d.ghost.remove();
    d.el.classList.remove('is-placeholder');
    paper.classList.remove('is-dragging');
    document.body.classList.remove('is-dragging-module');
    markOver(null);
    suppressClick = true;
    let did = false;
    if (commit) did = d.mode === 'block' ? commitBlockDrop() : commitEntryDrop();
    drag = null;
    if (did) { markEdited(); changed(true); } else renderPreview();
  }

  /* ---------- 交互：自由拖拽（类似 PDF 编辑器摆放元素） ---------- */

  function freeGuidesHost() {
    const body = $('.r-body--free', paper);
    if (!body) return null;
    let g = $('.r-guides', body);
    if (!g) { g = document.createElement('div'); g.className = 'r-guides'; g.setAttribute('aria-hidden', 'true'); body.appendChild(g); }
    return g;
  }

  function paintFreeGuides(xs, ys, host) {
    const g = host || freeGuidesHost();
    if (!g) return;
    g.innerHTML = (xs || []).map((x) => '<i class="r-guide r-guide--v" style="left:' + x + 'px"></i>').join('') +
      (ys || []).map((y) => '<i class="r-guide r-guide--h" style="top:' + y + 'px"></i>').join('');
  }

  function clearFreeGuides() {
    $$('.r-guides', paper).forEach((g) => g.remove());
  }

  function freeUpdateHeight() {
    const body = $('.r-body--free', paper);
    if (!body) return;
    let bottom = 0;
    $$('.r-block', body).forEach((el) => { bottom = Math.max(bottom, (parseFloat(el.style.top) || 0) + el.offsetHeight); });
    body.style.minHeight = Math.ceil(bottom) + 'px';
  }

  function onFreePointerDown(e, blockEl, t) {
    if (freeDrag) return;
    const s = current().style;
    const id = blockEl.dataset.blockId;
    if (!id || !blockById(id)) return;
    const resize = t.closest('[data-resize]');
    const allowMulti = e.ctrlKey || e.metaKey || e.shiftKey || selMode;
    let ids = selectedIds();
    if (!resize && !allowMulti && ids.indexOf(id) < 0) { select(id, false); ids = [id]; }
    const group = resize ? [id] : (ids.indexOf(id) >= 0 ? ids.slice() : [id]);
    if (group.indexOf(id) < 0) group.push(id);
    const orig = {};
    group.forEach((gid) => {
      const b = blockById(gid);
      if (!b) return;
      const f = freePosOf(b, s);
      orig[gid] = { x: f.x, y: f.y, w: f.w };
    });
    if (!orig[id]) return;
    const scale = paper.offsetWidth ? paper.getBoundingClientRect().width / paper.offsetWidth : 1;
    freeDrag = {
      mode: resize ? 'resize' : 'move', pid: e.pointerId,
      startX: e.clientX, startY: e.clientY, scale: scale,
      id: id, ids: Object.keys(orig), orig: orig,
      dx: 0, dy: 0, dxEff: 0, dyEff: 0, wNew: orig[id].w, active: false
    };
    if (e.pointerType === 'mouse') e.preventDefault();
  }

  function freeSnap(x, y, w, h) {
    const s = current().style;
    const contentW = freeContentW(s);
    const xs = [0, contentW / 2, contentW];
    const ys = [0];
    $$('.r-block', paper).forEach((el) => {
      if (freeDrag.ids.indexOf(el.dataset.blockId) >= 0) return;
      const ox = parseFloat(el.style.left) || 0;
      const ow = parseFloat(el.style.width) || el.offsetWidth;
      const oy = parseFloat(el.style.top) || 0;
      const oh = el.offsetHeight;
      xs.push(ox, ox + ow / 2, ox + ow);
      ys.push(oy, oy + oh / 2, oy + oh);
    });
    const thresh = 5;
    let bx = null, by = null;
    [x, x + w / 2, x + w].forEach((ed) => xs.forEach((tg) => {
      const d = tg - ed;
      if (Math.abs(d) <= thresh && (!bx || Math.abs(d) < Math.abs(bx.d))) bx = { d: d, at: Math.round(tg) };
    }));
    [y, y + h / 2, y + h].forEach((ed) => ys.forEach((tg) => {
      const d = tg - ed;
      if (Math.abs(d) <= thresh && (!by || Math.abs(d) < Math.abs(by.d))) by = { d: d, at: Math.round(tg) };
    }));
    return { x: bx ? x + bx.d : x, y: by ? y + by.d : y, gx: bx ? [bx.at] : [], gy: by ? [by.at] : [] };
  }

  function updateFreeMove() {
    const d = freeDrag;
    const s = current().style;
    const contentW = freeContentW(s);
    const el = $('.r-block[data-block-id="' + d.id + '"]', paper);
    if (!el) return;
    const primary = d.orig[d.id];
    const w = primary.w;
    const h = el.offsetHeight;
    const snap = freeSnap(primary.x + d.dx, primary.y + d.dy, w, h);
    let nx = Math.min(contentW - 60, Math.max(60 - w, snap.x));
    let ny = Math.min(FREE_MAX_Y, Math.max(0, snap.y));
    const dx = nx - primary.x;
    const dy = ny - primary.y;
    d.dxEff = dx; d.dyEff = dy;
    d.ids.forEach((bid) => {
      const o = d.orig[bid];
      const be = $('.r-block[data-block-id="' + bid + '"]', paper);
      if (!o || !be) return;
      be.style.left = Math.round(o.x + dx) + 'px';
      be.style.top = Math.round(o.y + dy) + 'px';
    });
    freeUpdateHeight();
    paintFreeGuides(snap.gx, snap.gy);
  }

  function updateFreeResize() {
    const d = freeDrag;
    const s = current().style;
    const contentW = freeContentW(s);
    const el = $('.r-block[data-block-id="' + d.id + '"]', paper);
    const o = d.orig[d.id];
    if (!el || !o) return;
    let maxW = o.x < 0 ? contentW - o.x : contentW - o.x;
    let w = Math.round(Math.min(Math.max(FREE_MIN_W, maxW), Math.max(FREE_MIN_W, o.w + d.dx)));
    d.wNew = w;
    el.style.width = w + 'px';
    freeUpdateHeight();
  }

  function onFreePointerMove(e) {
    const d = freeDrag;
    if (!d || e.pointerId !== d.pid) return true;
    if (e.pointerType === 'mouse' && !(e.buttons & 1)) { endFreeDrag(true); return true; }
    const rdx = e.clientX - d.startX;
    const rdy = e.clientY - d.startY;
    if (!d.active) {
      if (Math.abs(rdx) + Math.abs(rdy) < 3) return true;
      d.active = true;
      markEdited();
      paper.classList.add('is-free-dragging');
      document.body.classList.add('is-free-dragging');
    }
    d.dx = rdx / (d.scale || 1);
    d.dy = rdy / (d.scale || 1);
    if (d.mode === 'resize') updateFreeResize(); else updateFreeMove();
    return true;
  }

  function endFreeDrag(commit) {
    const d = freeDrag;
    if (!d) return;
    freeDrag = null;
    clearFreeGuides();
    paper.classList.remove('is-free-dragging');
    document.body.classList.remove('is-free-dragging');
    if (!d.active) return;
    suppressClick = true;
    if (!commit) { renderPreview(); return; }
    if (d.mode === 'resize') {
      const b = blockById(d.id);
      const o = d.orig[d.id];
      if (b && o) b.free = sanitizeFree({ x: o.x, y: o.y, w: d.wNew });
    } else {
      d.ids.forEach((bid) => {
        const b = blockById(bid);
        const o = d.orig[bid];
        if (!b || !o) return;
        b.free = sanitizeFree({ x: o.x + d.dxEff, y: o.y + d.dyEff, w: o.w });
      });
    }
    changed(true);
  }

  function onPaperPointerDown(e) {
    suppressClick = false;
    if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const t = e.target;
    if (!(t instanceof Element)) return;
    const blockEl = t.closest('.r-block');
    if (!blockEl) {
      if (e.pointerType === 'mouse' && e.button === 0) {
        marquee = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, pid: e.pointerId, active: false };
        e.preventDefault();
      }
      return;
    }
    if (current().style.layout === 'free') { onFreePointerDown(e, blockEl, t); return; }
    const handle = t.closest('[data-drag]');
    let mode = 'block';
    let el = blockEl;
    if (handle && handle.dataset.drag === 'entry') {
      mode = 'entry';
      el = handle.closest('.r-entry');
    } else if (!handle && current().style.layout === 'timeline') {
      const ent = t.closest('.r-entry[data-entry]');
      if (ent) { mode = 'entry'; el = ent; }
    }
    if (!el) return;
    if (e.pointerType !== 'mouse' && !handle) return;
    pending = { x: e.clientX, y: e.clientY, el: el, mode: mode, pid: e.pointerId };
    if (e.pointerType === 'mouse') e.preventDefault();
  }

  function onPointerMove(e) {
    if (freeDrag) { onFreePointerMove(e); return; }
    if (marquee && e.pointerId === marquee.pid) {
      marquee.x = e.clientX;
      marquee.y = e.clientY;
      if (!marquee.active && Math.abs(marquee.x - marquee.x0) + Math.abs(marquee.y - marquee.y0) >= 6) marquee.active = true;
      if (marquee.active) paintMarquee();
      return;
    }
    if (drag) {
      if (e.pointerId !== drag.pid) return;
      drag.x = e.clientX;
      drag.y = e.clientY;
      moveGhost();
      updateDrop();
      return;
    }
    if (!pending || e.pointerId !== pending.pid) return;
    const reach = e.pointerType === 'mouse' ? 4 : 8;
    if (Math.abs(e.clientX - pending.x) + Math.abs(e.clientY - pending.y) < reach) return;
    beginDrag();
  }

  function onPointerUp(e) {
    if (freeDrag && e.pointerId === freeDrag.pid) { endFreeDrag(true); return; }
    if (marquee && e.pointerId === marquee.pid) { endMarquee(true, e); return; }
    if (pending && e.pointerId === pending.pid) pending = null;
    if (drag && e.pointerId === drag.pid) endDrag(true);
  }

  function onPointerCancel(e) {
    if (freeDrag && e.pointerId === freeDrag.pid) { endFreeDrag(false); return; }
    if (marquee && e.pointerId === marquee.pid) { endMarquee(false); return; }
    if (pending && e.pointerId === pending.pid) pending = null;
    if (drag && e.pointerId === drag.pid) endDrag(false);
  }

  /* ---------- 交互：内容编辑 ---------- */

  function editorAct(act, el) {
    const b = blockById(ui.selected);
    if (!b) return;
    const card = el.closest('.card');
    const idx = card ? Number(card.dataset.sortId) : 0;
    const bs = b.style || (b.style = defaultBlockStyle());

    if (act === 'sel-del') { deleteSelected(); return; }
    if (act === 'sel-clear') { clearMulti(); return; }

    if (act === 'show' || act === 'hide') {
      b.visible = act === 'show';
    } else if (act === 'entry-fold') {
      const cur = foldOn(b.type, idx);
      setFold(b.type, idx, !cur);
      if (card) {
        card.classList.toggle('is-folded', !cur);
        const nm = $('.card__name', card);
        if (nm) nm.setAttribute('aria-expanded', cur ? 'true' : 'false');
      }
      return;
    } else if (act === 'efold') {
      const on = !(ui.efold && ui.efold[b.type]);
      if (!ui.efold) ui.efold = {};
      if (on) ui.efold[b.type] = 1; else delete ui.efold[b.type];
      saveUi();
      const head = el.closest('.ehead');
      if (head) {
        head.classList.toggle('is-folded', on);
        el.setAttribute('aria-expanded', on ? 'false' : 'true');
      }
      return;
    } else if (act === 'fold-all' || act === 'unfold-all') {
      const on = act === 'fold-all';
      if (!ui.fold) ui.fold = {};
      b.entries.forEach((x, i) => { if (on) ui.fold[b.type + ':' + i] = 1; else delete ui.fold[b.type + ':' + i]; });
      saveUi();
      renderEditor();
      return;
    } else if (act === 'span-1' || act === 'span-2') {
      bs.span = act === 'span-2' ? 2 : 1;
    } else if (act === 'tint-on' || act === 'tint-off') {
      bs.tint = act === 'tint-on' ? 1 : 0;
    } else if (act === 'add-entry') {
      b.entries.push({});
    } else if (act === 'entry-up' || act === 'entry-down') {
      const j = idx + (act === 'entry-up' ? -1 : 1);
      if (j < 0 || j >= b.entries.length) return;
      const tmp = b.entries[idx];
      b.entries[idx] = b.entries[j];
      b.entries[j] = tmp;
    } else if (act === 'entry-dup') {
      b.entries.splice(idx + 1, 0, clone(b.entries[idx]));
    } else if (act === 'entry-del') {
      if (b.entries.length <= 1) {
        b.entries[0] = {};
        toast('已清空该条目');
      } else {
        b.entries.splice(idx, 1);
      }
    } else if (act === 'fill-present') {
      const entry = b.entries[Number(el.dataset.entry)];
      if (!entry) return;
      entry[el.dataset.key] = '至今';
    } else if (act === 'label-toggle') {
      const k = el.dataset.key;
      if (!k) return;
      if (!Array.isArray(b.labelOff)) b.labelOff = [];
      const j = b.labelOff.indexOf(k);
      if (j >= 0) b.labelOff.splice(j, 1); else b.labelOff.push(k);
    } else if (act === 'label-edit') {
      const k = el.dataset.key;
      const f = TYPES[b.type].fields.filter((x) => x.k === k)[0];
      if (!f || !f.prefix) return;
      const cur = profilePrefix(b, f);
      openModal({
        title: '自定义小标题',
        message: '这个字段在简历里会显示成「' + cur + '：内容」。留空则恢复默认的「' + f.prefix + '」。',
        input: true,
        value: cur,
        placeholder: '如：手机',
        okText: '保存'
      }).then((v) => {
        if (v == null) return;
        const name = txt(v).slice(0, 12);
        if (!b.labels || typeof b.labels !== 'object') b.labels = {};
        if (!name || name === f.prefix) delete b.labels[k]; else b.labels[k] = name;
        markEdited();
        changed(true);
      });
    } else if (act === 'photo-upload') {
      photoTarget = b.id;
      filePhoto.click();
      return;
    } else if (act === 'photo-remove') {
      if (b.entries[0]) b.entries[0].photo = '';
    } else if (act === 'delete-block') {
      openModal({ title: '删除模块', message: '确定删除「' + (b.title || TYPES[b.type].label) + '」及其中的内容吗？', okText: '删除' }).then((v) => {
        if (!v) return;
        const cur = current();
        cur.blocks = cur.blocks.filter((x) => x.id !== b.id);
        ui.selected = '';
        markEdited();
        changed(true);
      });
      return;
    } else if (act === 'clear-all') {
      openModal({ title: '清空全部内容', message: '将清空当前简历所有模块里填写的内容（样式与模块结构保留），此操作可用「撤销」恢复。', okText: '清空' }).then((v) => {
        if (!v) return;
        const cur = current();
        cur.blocks.forEach((x) => { x.entries = [{}]; });
        cur.sample = false;
        changed(true);
        toast('已清空内容');
      });
      return;
    }
    markEdited();
    changed(true);
  }

  /* ---------- 交互：文件 ---------- */

  function exportJson() {
    const r = current();
    downloadText((r.name || YJ_T('简历')).replace(/[\\/:*?"<>|]/g, '_') + '.json', JSON.stringify(r, null, 2), 'application/json');
    toast('已导出 JSON 备份');
  }

  function importJson(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let res;
      try { res = inputToResume(String(reader.result)); } catch (e) { toast(YJ_T('导入失败：{0}', [YJ_T(e.message)])); return; }
      const r = res.resume;
      r.name = r.name + '（导入）';
      r.sample = false;
      doc.resumes.push(r);
      doc.activeId = r.id;
      ui.selected = '';
      save();
      resetHistory();
      renderAll();
      toast('已导入「' + r.name + '」');
    };
    reader.onerror = () => toast('读取文件失败');
    reader.readAsText(file);
  }

  /* ---------- 导入：PDF / 纯文本 / Markdown 自动识别 ---------- */

  function pageBaseUrl() {
    try {
      if (typeof location !== 'undefined' && location && location.href && /^https?:/i.test(location.href)) {
        return location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '');
      }
    } catch (e) { /* Node 等非浏览器环境走默认地址 */ }
    const custom = typeof globalThis !== 'undefined' && globalThis.YEJIAN_SITE_BASE ? String(globalThis.YEJIAN_SITE_BASE) : '';
    return (custom || DEFAULT_SITE_BASE).replace(/\/?$/, '/');
  }

  function apiGetSkillUrl() {
    return pageBaseUrl() + 'skill/SKILL.md';
  }

  function entryHasContent(type, e) {
    if (!e || typeof e !== 'object') return false;
    const t = TYPES[type];
    return t.fields.some((f) => f.type === 'photo' ? false : txt(e[f.k]) !== '');
  }

  function detectionSummary(det, r) {
    const bits = [];
    const st = (det && det.stats) || {};
    const add = (n, label) => { if (n) bits.push(YJ_T(label) + ' ' + n); };
    add(st.education, '教育经历');
    add(st.internship, '实习/工作');
    add(st.project, '项目');
    add(st.campus, '校园经历');
    add(st.skills, '技能分组');
    add(st.awards, '奖项');
    if (det && det.layout === 'two') bits.push(YJ_T('识别为{0}双栏', [YJ_T(det.columns && det.columns.side === 'right' ? '右侧栏' : '左侧栏')]));
    else if (det && det.layout === 'timeline') bits.push(YJ_T('识别为时间线版式'));
    else bits.push(YJ_T('识别为单栏版式'));
    const contact = ['phone', 'email', 'wechat', 'city', 'github', 'website'].filter((k) => r && r.blocks && r.blocks.profile && txt(r.blocks.profile[k])).length;
    if (contact) bits.push(YJ_T('联系方式 {0} 项', [contact]));
    return bits.join(YJ_EN() ? ' · ' : ' · ') || YJ_T('已按文本内容结构化');
  }

  function addImportedResume(parsed, name) {
    const res = inputToResume(parsed.resume);
    const r = res.resume;
    const kept = r.blocks.filter((b) => b.type === 'profile' || b.entries.some((e) => entryHasContent(b.type, e)));
    if (kept.length) r.blocks = kept;
    // 用 PDF 里这一节原本的标题（如「专业技能」而不是默认的「技能证书」）
    const titles = (parsed.detection && parsed.detection.sectionTitles) || {};
    Object.keys(titles).forEach((type) => {
      const t = txt(titles[type]).replace(/\s*[:：]\s*$/, '');
      if (!t || t.length > 16) return;
      const b = r.blocks.find((x) => x.type === type);
      if (b) b.title = t;
    });
    stripJunkCustomBlocks(r);
    const autoName = parsed.profile && txt(parsed.profile.name) ? txt(parsed.profile.name) + ' - 简历' : '导入的简历';
    r.name = txt(name) || autoName;
    r.sample = false;
    doc.resumes.push(r);
    doc.activeId = r.id;
    ui.selected = '';
    selIds = [];
    ui.tab = 'content';
    save();
    resetHistory();
    setTab('content');
    renderAll();
    return r;
  }

  /* PDF 导入：同时保留 1:1 画布层（逐元素可编辑）与自动识别的语义模块（可拖拽排序 / 换模板）
   * 默认停在「原版还原」；切到「模块编辑」或在样式页换模板即可使用原生模块化编辑 */
  function addPdfResume(canvas, parsed, name) {
    let r = null;
    if (parsed && parsed.resume) {
      try { r = inputToResume(parsed.resume).resume; } catch (e) { r = null; }
    }
    if (!r) {
      r = blankResume(txt(name) || '导入的简历');
      r.blocks.forEach((b) => { b.visible = false; });
    } else {
      const kept = r.blocks.filter((b) => b.type === 'profile' || b.entries.some((e) => entryHasContent(b.type, e)));
      if (kept.length) r.blocks = kept;
      const titles = (parsed.detection && parsed.detection.sectionTitles) || {};
      Object.keys(titles).forEach((type) => {
        const t = txt(titles[type]).replace(/\s*[:：]\s*$/, '');
        if (!t || t.length > 16) return;
        const b = r.blocks.find((x) => x.type === type);
        if (b) b.title = t;
      });
      stripJunkCustomBlocks(r);
      r.blocks.forEach((b) => { b.visible = true; if (ZONES.indexOf(b.zone) < 0) b.zone = TYPES[b.type].zone; });
      const autoName = parsed.profile && txt(parsed.profile.name) ? txt(parsed.profile.name) + ' - 简历' : '导入的简历';
      r.name = txt(name) || autoName;
    }
    r.sample = false;
    // 过一遍 sanitize：补齐元素 id（导入器只给坐标和样式，不给 id），并过滤非法值
    const cv = sanitizeCanvas({ on: true, elements: canvas.elements });
    if (!cv) throw new Error('没有可还原的版式元素');
    r.canvas = cv;
    // 适配：按 PDF 原版式生成「原简历模板」，并让模块的分区与顺序贴近原文；之后可随时切回这套原模板
    r.origin = sanitizeOrigin(inferOriginTemplate(r, cv.elements, parsed));
    if (r.origin) {
      r.style = styleWithDefaults(Object.assign({}, r.origin.style, { template: ORIGIN_ID }));
      applyOriginLayout(r, cv.elements);
      adoptCanvasPhoto(r, cv.elements);
    }
    adoptHeaderBits(r, cv.elements);
    doc.resumes.push(r);
    doc.activeId = r.id;
    ui.selected = '';
    clearCanvasSel();
    selIds = [];
    selAnchor = '';
    ui.tab = 'content';
    save();
    resetHistory();
    setTab('content');
    renderAll();
    return r;
  }

  /* 从解析结果创建一份新简历；返回值给 API 用 */
  function importParsedResume(parsed, name) {
    const r = addImportedResume(parsed, name);
    const summary = detectionSummary(parsed.detection, toFriendly(r));
    return ok({
      id: r.id,
      name: r.name,
      summary: summary,
      detection: parsed.detection,
      resume: toFriendly(r),
      warnings: parsed.warnings || []
    });
  }

  function parseTextWithModule(text, opts) {
    const Imp = (typeof YejianImport !== 'undefined' ? YejianImport : window.YejianImport);
    if (!Imp) throw new Error('导入解析模块未加载');
    return Imp.parseResumeText(text, opts || { source: 'text' });
  }

  function importTextFile(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseTextWithModule(String(reader.result || ''), { source: 'text' });
        const res = importParsedResume(parsed, (file.name || '').replace(/\.(txt|md|markdown)$/i, ''));
        if (res.ok) toast(YJ_T('已导入「{0}」：{1}', [res.name, res.summary]));
      } catch (e) { toast(YJ_T('导入失败：{0}', [YJ_T(e && e.message ? e.message : String(e))])); }
    };
    reader.onerror = () => toast('读取文件失败');
    reader.readAsText(file);
  }

  async function apiImportPdf(data, name, opts) {
    try {
      const Imp = (typeof YejianImport !== 'undefined' ? YejianImport : window.YejianImport);
      if (!Imp) return fail('导入解析模块未加载');
      let bytes;
      if (data instanceof ArrayBuffer) bytes = new Uint8Array(data);
      else if (data instanceof Uint8Array) bytes = data;
      else if (typeof data === 'string') {
        let s = data.trim();
        if (/^data:/i.test(s)) s = s.slice(s.indexOf(',') + 1);
        try { bytes = Imp.bytesFromBase64(s); } catch (e) { return fail('PDF 数据不是有效的 base64'); }
      } else {
        return fail('importPdf 需要 ArrayBuffer、Uint8Array 或 base64 字符串');
      }
      if (!bytes || bytes.length < 20) return fail('PDF 文件为空');
      setStatus('正在解析 PDF…');
      // 默认走版式还原（1:1 保留位置、字号、颜色、图形、图片）；opts.layout === 'semantic' 时才做结构化识别
      const wantSemantic = opts && opts.layout === 'semantic';
      if (!wantSemantic && typeof Imp.extractCanvas === 'function') {
        try {
          const cv = await Imp.extractCanvas(bytes);
          const first = cv.pages && cv.pages[0];
          if (first && first.elements && first.elements.length) {
            const kinds = {};
            first.elements.forEach((e) => { kinds[e.type] = (kinds[e.type] || 0) + 1; });
            if (!kinds.text) {
              // 只有图片、没有文字层：扫描件 / 图片版 PDF。纯本机解析不做 OCR，明确报错而不是生成一份不可编辑的图片简历
              setStatus('已自动保存到本机');
              return fail('这份 PDF 没有可提取的文字层，是扫描件或图片版（暂不支持 OCR 识别）；请从原始文档导出文字版 PDF，或把简历文字复制出来用「导入 TXT」');
            }
            // 同一份 PDF 顺带跑一次语义识别：给「模块编辑」和换模板准备原生模块（失败不影响画布还原）
            let parsed = null;
            try {
              const ext0 = await Imp.extractPdf(bytes);
              if (ext0 && !ext0.encrypted) {
                const tl = (ext0.text || '').replace(/\s+/g, '').length;
                if (tl >= 8) parsed = parseTextWithModule(ext0, { source: 'pdf' });
              }
            } catch (e) { parsed = null; }
            const r = addPdfResume({ elements: first.elements }, parsed, txt(name));
            setStatus('已自动保存到本机');
            const n = first.elements.length;
            const mods = moduleTitles(r);
            const og = originOf(r);
            const modNote = mods.length
              ? YJ_T('，并识别出 {0} 个模块（{1}）', [mods.length, mods.slice(0, 6).join(YJ_EN() ? ', ' : '、') + (mods.length > 6 ? (YJ_EN() ? ', etc.' : ' 等') : '')]) + (og ? YJ_T('，已按原版式生成「{0}」（{1}）', [YJ_T(og.name), YJ_T(og.desc)]) : '') + YJ_T('；切到「模块编辑」即按原模板呈现，可拖动排序、随意换模板，也能随时切回原模板')
              : '';
            return ok({
              id: r.id,
              name: r.name,
              summary: YJ_T('已按原版式还原 {0} 个可编辑元素（文字 {1} · 图形 {2} · 图片 {3}）', [n, kinds.text || 0, (kinds.rect || 0) + (kinds.path || 0), kinds.image || 0]) + modNote,
              detection: { layout: 'canvas', elements: n, kinds: kinds, pages: cv.pageCount, modules: mods, moduleCount: mods.length, origin: og ? { name: og.name, desc: og.desc, template: ORIGIN_ID } : null },
              resume: toFriendly(r),
              warnings: cv.pageCount > 1 ? [YJ_T('PDF 有 {0} 页，已还原第 1 页', [cv.pageCount])] : []
            });
          }
        } catch (e) { /* 版式还原失败则回退到结构化识别 */ }
      }
      const ext = await Imp.extractPdf(bytes);
      if (ext.encrypted) {
        setStatus('已自动保存到本机');
        return fail('这份 PDF 已加密（带密码或权限保护），请先用 PDF 工具解除保护并另存为未加密版本后再导入');
      }
      const textLen = (ext.text || '').replace(/\s+/g, '').length;
      if (textLen < 8) {
        setStatus('已自动保存到本机');
        return fail('这份 PDF 没有可提取的文字层，是扫描件或图片版（暂不支持 OCR 识别）；请从原始文档导出文字版 PDF，或把简历文字复制出来用「导入 TXT」');
      }
      const parsed = parseTextWithModule(ext, { source: 'pdf' });
      const res = importParsedResume(parsed, txt(name));
      setStatus('已自动保存到本机');
      return res;
    } catch (e) {
      setStatus('已自动保存到本机');
      return fail(e && e.message ? e.message : String(e));
    }
  }

  function apiImportText(text, name) {
    try {
      if (typeof text !== 'string' || !txt(text)) return fail('importText 需要非空文本');
      const parsed = parseTextWithModule(text, { source: 'text' });
      return importParsedResume(parsed, txt(name));
    } catch (e) { return fail(e && e.message ? e.message : String(e)); }
  }

  async function importPdfFile(file) {
    try {
      setStatus('正在解析 PDF…');
      const buf = await file.arrayBuffer();
      const res = await apiImportPdf(buf, (file.name || '').replace(/\.pdf$/i, ''));
      if (!res.ok) { toast(YJ_T('导入失败：{0}', [YJ_T(res.error)])); return; }
      toast(YJ_T('已导入「{0}」：{1}', [res.name, res.summary]));
    } catch (e) {
      setStatus('已自动保存到本机');
      toast(YJ_T('导入失败：{0}', [YJ_T(e && e.message ? e.message : String(e))]));
    }
  }

  function importFile(file) {
    const nm = (file.name || '').toLowerCase();
    const isPdf = /\.pdf$/.test(nm) || file.type === 'application/pdf';
    const isText = /\.(txt|md|markdown)$/.test(nm) || (/^text\//.test(file.type || '') && !/json/.test(nm + (file.type || '')));
    if (isPdf) { importPdfFile(file); return; }
    if (isText) { importTextFile(file); return; }
    importJson(file);
  }

  function uploadPhoto(file) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const ratio = 3 / 4;
        let sw = img.width;
        let sh = img.height;
        let sx = 0;
        let sy = 0;
        if (sw / sh > ratio) { const nw = sh * ratio; sx = (sw - nw) / 2; sw = nw; }
        else { const nh = sw / ratio; sy = (sh - nh) / 2; sh = nh; }
        const c = document.createElement('canvas');
        c.width = 240;
        c.height = 320;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
        const b = blockById(photoTarget);
        if (!b || !b.entries[0]) return;
        b.entries[0].photo = c.toDataURL('image/jpeg', 0.85);
        markEdited();
        changed(true);
        toast('照片已添加');
      };
      img.onerror = () => toast('无法读取该图片');
      img.src = String(reader.result);
    };
    reader.onerror = () => toast('读取文件失败');
    reader.readAsDataURL(file);
  }

  /* ---------- Agent 接口：数据、Schema、说明 ---------- */

  const ok = (extra) => Object.assign({ ok: true }, extra || {});
  const fail = (error) => ({ ok: false, error: String(error) });

  function encodeBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeBase64Url(s) {
    const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function parseHash(hash) {
    const m = /^(?:r|resume)=([^&]*)/.exec(String(hash || '').replace(/^#/, ''));
    if (!m || !m[1]) return '';
    if (m[1].charAt(0) === '{') {
      try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
    }
    try { return decodeBase64Url(m[1]); } catch (e) { return ''; }
  }

  function importFromHash() {
    const text = parseHash(location.hash);
    if (!text) return null;
    try {
      const r = inputToResume(JSON.parse(text)).resume;
      r.sample = false;
      doc.resumes.push(r);
      doc.activeId = r.id;
      ui.selected = '';
      try { window.history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 忽略 */ }
      return r;
    } catch (e) {
      toast(YJ_T('链接中的简历数据无效：{0}', [YJ_T(e && e.message ? e.message : String(e))]));
      return null;
    }
  }

  function targetBlock(target) {
    if (typeof target !== 'string') return null;
    const r = current();
    return r.blocks.find((b) => b.id === target) || r.blocks.find((b) => b.type === target) || null;
  }

  function buildSchema() {
    const defs = {};
    const meta = {
      title: { type: 'string', description: '模块标题（留空使用默认名称）' },
      zone: { enum: ZONES, description: '所在位置：header 页眉 / main 主栏 / side 侧栏' },
      visible: { type: 'boolean', description: '是否显示，默认 true' },
      free: {
        type: 'object',
        description: '自由拖拽版式（layout=free）下的位置：x/y 为相对纸张内容区左上角的像素，w 为模块宽度像素；不填会自动排布',
        properties: {
          x: { type: 'number', minimum: -734, maximum: 900 },
          y: { type: 'number', minimum: 0, maximum: 6000 },
          w: { type: 'number', minimum: 100, maximum: 794 }
        },
        additionalProperties: false
      },
      style: { $ref: '#/$defs/blockStyle' },
      extras: {
        type: 'array',
        description: '（仅基本信息模块）头部附加信息，如「年龄：20」「基本信息：」；导入 PDF 时自动保留未映射到固定字段的头部文字',
        maxItems: 8,
        items: { type: 'object', properties: { label: { type: 'string', maxLength: 8 }, value: { type: 'string', maxLength: 60 } }, additionalProperties: false }
      },
      badge: {
        type: 'object',
        description: '（仅基本信息模块）页眉斜切小标签，如「个人简历」',
        properties: {
          text: { type: 'string', maxLength: 8 },
          color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' }
        },
        additionalProperties: false
      },
      headlineLabel: { type: 'string', maxLength: 6, description: '（仅基本信息模块）求职意向前面的标签，如「求职意向」；留空不显示' }
    };
    Object.keys(TYPES).forEach((type) => {
      const t = TYPES[type];
      const props = {};
      t.fields.forEach((f) => {
        if (f.type === 'photo') return;
        props[f.k] = { type: 'string', title: f.label, description: (f.placeholder || '') + (f.type === 'bullets' ? '（每行一条要点）' : '') };
      });
      if (t.single) {
        defs[type] = { type: 'object', title: t.label, properties: Object.assign({}, meta, props), additionalProperties: false };
      } else {
        const entry = { type: 'object', title: t.label + '条目', properties: props, additionalProperties: false };
        defs[type] = {
          title: t.label,
          oneOf: [
            { type: 'array', items: entry },
            { type: 'object', properties: Object.assign({}, meta, { entries: { type: 'array', items: entry } }), required: ['entries'], additionalProperties: false }
          ]
        };
      }
    });
    defs.summary = { title: '自我评价', oneOf: [{ type: 'string' }, defs.summary] };

    const styleProps = {};
    Object.keys(DEFAULT_STYLE).forEach((k) => {
      const d = DEFAULT_STYLE[k];
      if (STYLE_RANGES[k]) styleProps[k] = { type: 'number', minimum: STYLE_RANGES[k][0], maximum: STYLE_RANGES[k][1], default: d };
      else if (COLOR_KEYS.indexOf(k) >= 0) styleProps[k] = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', default: d };
      else if (k === 'decos') styleProps[k] = {
        type: 'array',
        description: '装饰与色块：kind=side 侧栏色块 / header 页眉色块 / band 横向色带 / bar 页面竖条 / block 自由色块；color #rrggbb，alpha 20–100，radius 0–20',
        maxItems: DECO_LIMIT,
        default: [],
        items: {
          type: 'object',
          properties: {
            kind: { enum: DECO_ORDER },
            on: { type: 'boolean', default: true },
            color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' },
            alpha: { type: 'number', minimum: 20, maximum: 100 },
            radius: { type: 'number', minimum: 0, maximum: 20 },
            at: { enum: ['top', 'bottom', 'left', 'right'] },
            ink: { type: 'string', description: "色块上的文字颜色：空字符串为自动反色，light 浅色，dark 深色，也可以写 #rrggbb" },
            height: { type: 'number', minimum: 2, maximum: 60, description: '横向色带高度 px' },
            width: { type: 'number', minimum: 2, maximum: 40, description: '页面竖条宽度 px' },
            x: { type: 'number', minimum: 0, maximum: 100 }, y: { type: 'number', minimum: 0, maximum: 100 },
            w: { type: 'number', minimum: 4, maximum: 100 }, h: { type: 'number', minimum: 2, maximum: 100 }
          },
          required: ['kind'],
          additionalProperties: false
        }
      };
      else if (k === 'customCss') styleProps[k] = { type: 'string', description: '作用于简历纸张的自定义 CSS（@import 与 url() 会被忽略）', maxLength: MAX_CSS };
      else if (k === 'skillTag') styleProps[k] = { enum: [0, 1], default: d, description: '技能展示：0 常规 / 1 标签' };
      else if (STYLE_FLAGS[k]) styleProps[k] = { enum: STYLE_FLAGS[k], default: d, description: STYLE_FLAG_HINT[k] };
      else if (k === 'watermarkText') styleProps[k] = { type: 'string', maxLength: 4, default: '', description: '名字彩蛋的文字，留空取姓名首字' };
      else styleProps[k] = { enum: STYLE_OPTIONS[k], default: d };
    });
    defs.style = { type: 'object', title: '样式', properties: styleProps, additionalProperties: false };
    defs.blockStyle = {
      type: 'object',
      properties: {
        title: { enum: BLOCK_TITLE_STYLES, default: 'inherit' },
        tint: { enum: [0, 1], default: 0 },
        gapTop: { type: 'number', minimum: 0, maximum: 48, default: 0 },
        span: { enum: [1, 2], default: 1, description: '卡片网格版式下的宽度：1 半宽 / 2 整宽' }
      },
      additionalProperties: false
    };
    defs.canvasEl = {
      type: 'object',
      title: '画布元素',
      description: 'PDF 原版还原的绝对定位元素：x/y/w/h 为纸张像素（原点在纸张左上角，A4 宽 794）；按 type 取用对应字段，其余可省略',
      required: ['type'],
      properties: {
        id: { type: 'string', description: '元素 id，不填自动生成' },
        type: { enum: ['text', 'rect', 'path', 'image'] },
        x: { type: 'number', description: '左上角 x（纸张像素）' },
        y: { type: 'number', description: '左上角 y（纸张像素）' },
        w: { type: 'number', minimum: 0 },
        h: { type: 'number', minimum: 0 },
        z: { type: 'integer', minimum: -999, maximum: 999, description: '层级：越大越靠上，默认 0；相同时保持原顺序' },
        text: { type: 'string', maxLength: CANVAS_TEXT_MAX, description: 'text：文字内容' },
        size: { type: 'number', minimum: 4, maximum: 200, description: 'text：字号' },
        color: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'text：文字颜色' },
        bold: { type: 'boolean', description: 'text：是否加粗' },
        italic: { type: 'boolean', description: 'text：是否斜体' },
        serif: { type: 'boolean', description: 'text：是否衬线（宋体）' },
        fill: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'rect / path：填充色' },
        stroke: { type: 'string', pattern: '^#[0-9a-fA-F]{6}$', description: 'rect / path：描边色' },
        strokeWidth: { type: 'number', minimum: 0, maximum: 40, description: 'rect / path：描边宽度' },
        radius: { type: 'number', minimum: 0, maximum: 60, description: 'rect：圆角' },
        d: { type: 'string', maxLength: 20000, description: 'path：SVG 路径数据（页面绝对坐标）' },
        src: { type: 'string', pattern: '^data:image/(png|jpeg|jpg|webp|gif);base64,', maxLength: CANVAS_SRC_MAX, description: 'image：dataURL 图片' }
      },
      additionalProperties: false
    };

    const blockProps = {};
    Object.keys(TYPES).forEach((type) => {
      blockProps[type] = type === 'custom' ? { type: 'array', items: { $ref: '#/$defs/custom' } } : { $ref: '#/$defs/' + type };
    });
    return {
      $schema: 'https://json-schema.org/draft/2020-12/schema',
      $id: 'resume.schema.json',
      title: '页见 · 简历数据（友好格式）',
      type: 'object',
      properties: {
        name: { type: 'string', description: '简历名称' },
        style: { $ref: '#/$defs/style' },
        origin: {
          type: 'object',
          description: '原简历模板：PDF 导入时按原版式自动识别（style.template="origin" 时套用）；普通简历不需要填',
          properties: {
            name: { type: 'string', maxLength: 16 },
            desc: { type: 'string', maxLength: 48 },
            style: { $ref: '#/$defs/style' }
          },
          additionalProperties: false
        },
        canvas: {
          type: 'object',
          description: '画布层（原版还原）：PDF 导入时按原版式 1:1 提取的绝对定位元素；on=true 时只渲染元素、不渲染模块。普通简历不需要填；toFriendly() 会原样带出，可直接 setResume / validate 往返',
          properties: {
            on: { type: 'boolean', default: true, description: 'true 原版还原（只渲染元素）/ false 模块编辑（元素保留，可随时切回）' },
            elements: { type: 'array', maxItems: CANVAS_LIMIT, items: { $ref: '#/$defs/canvasEl' } }
          },
          additionalProperties: false
        },
        blocks: { type: 'object', properties: blockProps, additionalProperties: false }
      },
      required: ['blocks'],
      $defs: defs
    };
  }

  function buildSpec() {
    const typeLines = Object.keys(TYPES).map((type) => {
      const t = TYPES[type];
      const fields = t.fields.filter((f) => f.type !== 'photo').map((f) => f.k).join(', ');
      const shape = YJ_T(type === 'custom' ? '数组，每项 {title, zone?, entries:[...]}' : (t.single ? '对象' : '条目数组'));
      return '- ' + type + (YJ_EN() ? ' (' + YJ_T(t.label) + ', ' + shape + '): ' : '（' + t.label + '，' + shape + '）：') + fields;
    }).join('\n');
    const styleLines = Object.keys(DEFAULT_STYLE).map((k) => {
      const d = DEFAULT_STYLE[k];
      if (k === 'measure') return '  measure: 数值 0–48（正文单行字数上限，0 为不限；建议 30–36）';
      if (STYLE_RANGES[k]) return '  ' + YJ_T('{0}: 数值 {1}–{2}（默认 {3}）', [k, STYLE_RANGES[k][0], STYLE_RANGES[k][1], d]);
      if (COLOR_KEYS.indexOf(k) >= 0) return '  ' + YJ_T('{0}: 颜色 #rrggbb（默认 {1}）', [k, d]);
      if (k === 'decos') return '  decos: 装饰与色块数组，每项 {kind, color #rrggbb, alpha 20-100, radius 0-20, on, ink}；kind 可为 side 侧栏色块 / header 页眉色块 / band 横向色带（at top|bottom, height px）/ bar 页面竖条（at left|right, width px）/ block 自由色块（x,y,w,h 百分比）；ink 为色块上的文字颜色，留空自动反色，light 浅色，dark 深色，或 #rrggbb';
      if (k === 'skillTag') return '  skillTag: 0 | 1（技能展示：0 常规 / 1 标签）';
      if (STYLE_FLAGS[k]) return '  ' + k + ': ' + STYLE_FLAGS[k].join(' | ') + YJ_T('（{0}）', [YJ_T(STYLE_FLAG_HINT[k])]);
      if (k === 'watermarkText') return '  watermarkText: 字符串（最多 4 字，留空取姓名首字）';
      if (k === 'customCss') return '  customCss: 字符串，作用于简历纸张的 CSS';
      return '  ' + k + ': ' + STYLE_OPTIONS[k].filter(Boolean).join(' | ') + YJ_T('（默认 {0}）', [d]);
    }).join('\n');
    const tplLines = TEMPLATES.map((t) => '- ' + t.id + (YJ_EN() ? ': ' + YJ_T(t.name) + ' (' + YJ_T(t.desc) + ')' : '：' + t.name + '（' + t.desc + '）')).join('\n');

    return YJ_BLOCK([
      '# 页见（Yejian Resume）',
      '',
      '> 面向大学生的免费简历编排工具。纯静态单页应用，简历数据只保存在浏览器本地。',
      '> 本说明面向 AI / Agent：如何用 JSON 直接生成或修改简历。',
      '',
      '## 一、数据格式（友好格式）',
      '',
      '```json',
      '{',
      '  "name": "简历名称",',
      '  "style": { "template": "classic", "accent": "#1f3a8a" },',
      '  "blocks": {',
      '    "profile": { "name": "林夏", "headline": "产品运营实习生", "phone": "138 0000 0000", "email": "linxia@example.com", "city": "杭州" },',
      '    "education": [ { "school": "示例大学", "major": "市场营销", "start": "2023.09", "end": "2027.06", "degree": "本科", "gpa": "GPA 3.8/4.0", "bullets": "每行一条要点\\n第二条要点" } ],',
      '    "summary": "自我评价文本"',
      '  }',
      '}',
      '```',
      '',
      '模块与字段：',
      typeLines,
      '',
      '- 多条目模块可写成条目数组，也可写成 { "title", "zone": "header|main|side", "visible", "style", "free", "entries": [...] }。',
      '- 模块级样式 style: { "title": 模块标题样式, "tint": 0|1 浅色底, "gapTop": 上方间距, "span": 1 半宽 | 2 整宽（卡片网格用） }。',
      '- 自由拖拽坐标 free: { "x": 0, "y": 0, "w": 380 }（像素，x/y 相对纸张内容区左上角，w 为模块宽度；只在 layout=free 时生效，不填会自动排布）。',
      '- 基本信息模块可带 extras: [{ "label": "年龄", "value": "20" }]（头部附加信息，如「基本信息：」「年龄：20」；导入 PDF 时自动保留未映射到固定字段的头部文字）、badge: { "text": "个人简历", "color": "#1e3a5f" }（页眉斜切小标签）与 headlineLabel: "求职意向"（求职意向前面的标签，留空不显示）。',
      '- 字段都是字符串；要点字段 bullets 每行一条；时间写成 "2025.06"，结束时间可写 "至今"。',
      '- 缺失的模块会保留为空白模块，页面不会报错。完整 JSON Schema 见 /resume.schema.json。',
      '',
      '## 二、样式字段（style，可选）',
      '',
      styleLines,
      '',
      '模板（style.template）：',
      tplLines,
      '- origin：原简历模板（仅 PDF 导入的简历自动生成；按导入版式推断版式、页眉、标题、主色、字号、边距与照片，可随时用 applyTemplate("origin") 切回）',
      '',
      '版式（style.layout）：',
      '- one 单栏：模块自上而下排列。',
      '- two 双栏：zone 为 side 的模块进入侧栏，配合 sidePos / sideWidth / decos（侧栏色块会自动延伸到主栏底部）。',
      '- timeline 时间线：日期在左、节点在右，条目按 timelineSort 排列（date 按开始时间新的在前 / manual 手动）。',
      '- grid 卡片网格：两列排布，每个模块的 span 决定半宽（1）或整宽（2）。',
      '- free 自由拖拽：每个模块用自身 free: {x, y, w} 绝对定位，像 PDF 编辑器一样摆放；可配合 setFree / autoArrange 使用。',
      '',
      '## 三、PDF 导入与原版还原（canvas）',
      '',
      '- 入口：Qingjian.importPdf(data, name?, opts?)（异步，返回 Promise）；data 可为 ArrayBuffer / Uint8Array / base64 字符串；opts.layout = "canvas"（默认，原版还原）| "semantic"（跳过画布，只做结构化识别）。成功返回 { ok, id, name, summary, detection, resume, warnings }。',
      '- detection：{ layout: "canvas", elements: 元素数, kinds: { text, rect, path, image }, pages: 页数, modules: [模块标题], moduleCount, origin: { name, desc, template: "origin" } }。',
      '- 画布层 resume.canvas = { on: true|false, elements: [...] }：on=true 时只渲染元素（原版还原），on=false 时走模块编辑且元素保留；用 Qingjian.setMode("canvas" | "blocks") 来回切换，getState() 返回 mode / hasCanvas / canvasElements / modules。',
      '- 元素通用字段：{ id, type, x, y, w, h, z? }；x/y/w/h 为纸张像素（原点在纸张左上角，A4 宽 794）；z 为层级（越大越靠上，默认 0）。按 type 附带：',
      '  - text：text 文字、size 字号（4–200）、color #rrggbb、bold / italic / serif 布尔。',
      '  - rect：fill / stroke #rrggbb、strokeWidth、radius（圆角）。',
      '  - path：d 为 SVG 路径（页面绝对坐标）、fill / stroke / strokeWidth。',
      '  - image：src 为 data:image/...;base64 图片（dataURL）。',
      '- 友好 JSON 里同样可以带 canvas 与 origin（toFriendly() 会原样输出），可直接 setResume / validate 往返；canvas.on 默认为 true。',
      '- 页面内编辑：单击选中并拖动；拖右下角手柄缩放（矩形 / 图片改宽高，文字改字号，按住 Shift 等比）；Shift / Ctrl 点选多个元素一起拖动、复制或删除；拖动时吸附到纸张中线与其他元素边缘并显示参考线；检查器里可改文字、字号、颜色、坐标、宽高，并用「上移一层 / 下移一层」调整层级（写入 z）。',
      '- 旧简历（带 origin 的 PDF 导入简历）套用站内模板时的适配：只保留旧简历的文字与模块，完全换成模板的版式 / 页眉 / 标题样式 / 主色 / 字体 / 联系图标 / 技能标签等设计；原版的 customCss、页眉「个人简历」小标签色块、附加信息里没有值的分组标签（如「基本信息：」）等旧版元素与色块全部丢弃不渲染，只保留有内容的文字（如「年龄：20」）、求职意向与证件照；同名重复的技能类别标签（如每条都叫「技能」）不再重复；内容太长时会自动压缩间距 / 行高 / 页边距 / 字号（只降不升、在合法范围内）保持一页，applyTemplate 返回里的 fitted 会标出压缩级别（spacing / font / measure）；切回 origin 恢复原模板原样（含标签与分组前缀）。',
      '',
      '## 四、交付方式（任选其一）',
      '',
      '1. 直达链接：把 JSON 按 UTF-8 做 base64url 编码（+→-，/→_，去掉末尾 =），拼成 页面地址#r=<编码结果>。用户打开即载入一份新简历。',
      '2. 页面内调用：Qingjian.setResume(json) 替换当前简历；Qingjian.patch({blocks:{...}}) 只改指定模块；Qingjian.applyOps([...]) 一次批量执行多步操作。',
      '3. postMessage：向页面发送 { "source": "qingjian-agent", "id": "1", "action": "setResume", "payload": json }，页面回复 { "source": "qingjian", "id": "1", "ok": true }。',
      '4. 手动粘贴：让用户打开页面「接口」页，把 JSON 粘贴进文本框并点「应用修改」。',
      '5. 导入现有简历：Qingjian.importText(纯文本, 名称?) 或 await Qingjian.importPdf(PDF 的 ArrayBuffer / Uint8Array / base64, 名称?, { layout? })，自动识别版式与字段并新增一份简历（opts.layout 见第三节）。',
      '   PDF 默认同时生成「原版还原」画布层（逐元素可编辑）、自动识别的语义模块，以及按原版式推断的「原简历模板」（style.template = "origin"：识别单栏/双栏/时间线、侧栏位置与宽度、页眉样式、标题样式（通栏色带 / 下划线 / 极简）、字体、主色、正文色、字号、行距、边距、照片尺寸，并按原文位置排好模块分区与顺序）。导入后默认在 canvas 模式；调用 Qingjian.setMode("blocks")（或在页面上点「模块编辑」/点模板）即切到原生模块编辑，此时默认按「原简历模板」呈现，可拖模块排序、随意换模板；applyTemplate("origin") 可随时切回原模板；applyTemplate 会自动切到模块编辑且保持内容不变。传 { layout: "semantic" } 可跳过画布只做结构化识别。',
      '6. 导出 PDF：在页面顶栏点「导出 PDF」（或按 Ctrl+P）打开导出窗口——左侧可改文件名（默认「姓名-求职意向-简历」）、选择纸张（A4 / Letter / 16 开 / B5 / A3，默认 A4，换纸张后内容按新尺寸重排并更新页数）、查看页数、切换「原样彩色 / 黑白灰度」，右侧实时预览导出缩略图；点「打开打印窗口」后在打印窗口选「另存为 PDF」即可。导出文件只包含简历本身：没有平台水印、标识、链接或多余页眉页脚，文档标题与默认文件名设为简历文件名而不是站点名，@page 纸张与所选一致。',
      '',
      YJ_T('## 五、页面 JS API（window.Qingjian，版本 {0}）', [api.version]),
      '',
      '读取：getResume()、getFriendly()、exportJSON()、toFriendlyJSON()、listResumes()、getTemplates()、getSchema()、getSpec()、getState()、getSkillUrl()、shareLink(resume?)',
      '校验：validate(json) 只检查并规范化数据，不修改页面，返回 { ok, resume, friendly, warnings }',
      '整体：setResume(json)、importJSON(text)、patch({name?, style?, blocks?, order?})、newResume(name)、switchResume(id)、deleteResume(id)',
      '样式：setStyle({...})、applyTemplate(id)（id 可为站内模板，或 "origin" 切回 PDF 导入时识别的原简历模板；PDF 导入的旧简历套用站内模板时会自动适配并压进一页，返回结果带 fitted: { level, before, after }）',
      '模板列表：getTemplates() 返回站内 29 套；PDF 导入的简历会在最前面多出 { id: "origin", origin: true }（原简历模板，随简历保存，切换其他模板后不会丢失）。',
      '模块：setBlock(typeOrId, {...})、addBlock(type, {...})、removeBlock(typeOrId)、moveBlock(typeOrId, zone, index?)',
      '条目：addEntry(typeOrId, entry, index?)、setEntry(typeOrId, index, {...})、removeEntry(typeOrId, index)、moveEntry(typeOrId, index, toTypeOrId, toIndex?)',
      '自由拖拽：convertToFree()、setFree(typeOrId, {x, y, w} | null)、autoArrange()、undo()、redo()',
      '模式切换：setMode("canvas" | "blocks")（PDF 导入简历：canvas=原版还原逐元素编辑，blocks=模块编辑可拖模块/换模板，默认按原简历模板呈现）；getState() 会返回 mode、hasCanvas、canvasElements、modules、template、hasOrigin、originName、originDesc。',
      '导入与批量：importText(text, name?)、importPdf(data, name?, opts?)（异步返回 Promise；opts.layout = "canvas" 默认原版还原 | "semantic" 只做结构化识别）、applyOps([{ op, args }, ...])、openTab(tab)',
      '版本存档：getHistory()（返回最近版本列表，max=5）、saveVersion(label?) 立即存一版、restoreVersion(id) 恢复旧版本、clearHistory() 清空记录；自动存档保存在 localStorage 的 qingjian.history.v1，最多同时保留 5 份，超出后覆盖最早的一版。',
      '事件：on("change", fn)、off("change", fn)',
      '接入与站点信息：connect({ name })（标记「Agent 已接入」，页面预览栏出现状态胶囊、接口页显示操作记录并返回当前 getState()）、disconnect()、getSiteInfo()（返回 appUrl / homeUrl / skillUrl / llmsUrl / schemaUrl / version / templates / layouts / exportPapers / connected）',
      '',
      '所有写操作返回 { ok: true, ...结果字段 } 或 { ok: false, error: "..." }，不会抛出异常。importText / importPdf 成功时返回 { ok, id, name, summary, detection, resume, warnings }。',
      '',
      '## 六、给 Agent 的建议',
      '',
      '- 先向用户收集真实信息（姓名、联系方式、教育、实习/项目、技能），不要编造经历与数字。',
      '- 要点用「动词 + 做法 + 结果」书写，尽量量化；每段经历 2–4 条。',
      '- 内容较多时用 style.template = "compact" 或 "twocol"，并把 skills、awards 放到 zone: "side"。',
      '- 想突出时间顺序用 layout: "timeline"；想紧凑分块用 layout: "grid"（教育背景可设 span: 2）。',
      '- 先删多余信息（年龄、身高、民族、政治面貌、详细地址）；单行控制在 30 字以内；黑灰为主，只留一个强调色。',
      '- 生成后提醒用户：内容只保存在本机浏览器；导出时点顶栏「导出 PDF」打开导出窗口（可改文件名、选彩色或黑白灰度，右侧预览），再点「打开打印窗口」选择「另存为 PDF」并取消勾选「页眉和页脚」。导出的文件只有简历本身。',
      '',
      '## 七、Agent Skill 接入与一键接入指令',
      '',
      '- 最省事的方式：用户打开工具页「接口」页点「复制接入指令」，把整段内容粘贴给任何 Agent。指令里已经带好站点地址、Skill / llms / Schema 链接、接口与数据结构速查、当前简历概况与一份「离线快照」（友好 JSON，去掉照片 base64 与画布元素）。能操作浏览器的 Agent 会打开编辑器、调用 Qingjian.connect({ name }) 接入并用 window.Qingjian.* 或 postMessage 实时修改（预览栏出现「Agent 已接入」）；只能聊天的 Agent 用离线快照工作并把 patch / applyOps / 友好 JSON 交回，用户粘贴到「接口」页点「应用修改」即可（同名简历缺失的照片、原简历模板与原版画布会自动保留）。',
      '- 刚导入旧简历后：「接口」页还有「复制旧简历适配指令」——让 Agent 校对自动识别的模块、把口语化描述改写成 STAR 量化要点、套用合适模板并压到一页；同时会自动出现原简历模板与原版画布统计。',
      '- 如果用户用的是 DeepSeek Harness 或 Codex（两者都自带浏览器 / 电脑控制，可免下载直连）：工具页「接口」页点「一键交托给 AI」，点对应按钮——「交给 DeepSeek Harness（免下载）」或「交给 Codex（免下载）」，把复制的 Harness 专用待命指令 / Codex 专用待命指令粘贴到对应 Agent 的对话框即可。页面检测到本机对应 Agent（本地助手 Agent 列表里 native=true，或当前已接入会话就是它）时会高亮提示并切换到这套专用逻辑。DeepSeek Harness 用自带的电脑控制（CUA）与浏览器控制（cua_run_code）；Codex 用自带的 browser / chrome 插件列出并认领（claimTab）已打开的页见标签页，或用 computer-use 插件操作桌面；两者都直接操作当前 Chrome 里已打开的页见页面：等 `window.Qingjian && window.Qingjian.ready === true` → `Qingjian.connect({ name: "DeepSeek Harness" })` 或 `Qingjian.connect({ name: "Codex" })` → `Qingjian.getState()` / `getFriendly()`；不需要下载或运行 handoff/start-handoff.bat / handoff/yejian-handoff.mjs，不使用 127.0.0.1:17898 本地通道，只做准备、不修改简历、不写任何文件。注意 Codex 桌面端的 CLI 内置于 %LOCALAPPDATA%\\OpenAI\\Codex\\bin\\<build>\\codex.exe（不在 PATH 里），本地交托助手会专门查找；Codex 的命令行只读沙箱里没有浏览器工具时按离线模式交回 patch / applyOps / 友好 JSON。',
      '- 一键交托给 AI（其他 Agent 可用本地交托助手）：工具页「接口」页点「一键交托给 AI」会检测本机 127.0.0.1:17898 上的「本地交托助手」（handoff/start-handoff.bat 一键启动，源码 handoff/yejian-handoff.mjs，Node 18+ 无依赖），列出本机正在运行 / 已安装的 Agent（QwenWork、Codex、Claude Code、DeepSeek Harness、Cursor…）。选定并交托后：待命指令复制到剪贴板（非 DeepSeek Harness / Codex 的 CLI Agent 还会打开终端），只做准备、不修改简历、不写任何文件；Agent 通过本地通道 `POST http://127.0.0.1:17898/api/agent/eval {"code":"Qingjian.getState()"}` 直接在用户当前打开的页见页面里执行 JS 并拿回 JSON（GET /api/agent/state 看连接状态，GET /api/agent/brief 读待命说明），首次执行时页面自动 `Qingjian.connect({ name })` 亮起「Agent 已接入」，不需要自己找浏览器。',
      '- 操作记录的「改动明细」：接入后「接口」页的「操作记录」下面会自动列出每一步人看得懂的编辑事项（如「删减了「校园经历」」「增加了「项目经历」中的「校园二手书循环平台」」「修改了「自我评价」」「调整了主题色：#1f3a8a → #b91c1c」「把模板换成了「卡片网格」」），用户点开任意一条就会弹出窗口看具体改动——改前 / 改后的文字，或排版项的旧值 → 新值。它由页面在每次最外层接口调用前后自动对比简历得出（文本类只显示真正变动的内容，要点按行对比），接口名后面不需要你自己写说明；applyOps 内部的多个操作合并成一步，只读接口（getState / getResume / validate…）不产生条目。请把修改拆成有意义的调用、一次只动一类内容（例如先删减、再增加、最后调排版），并保留合适的操作名称，用户才能在操作记录里一条条看清你改了什么。',
      YJ_T('- Skill 地址：{0}（把网址发给支持导入 Skill 的 Agent，或下载 SKILL.md 放进技能目录）。', [apiGetSkillUrl()]),
      YJ_T('- 工具页面：{0}app.html（首页在站点根目录，只做功能介绍；API、直达链接与面板参数都在工具页面）。', [pageBaseUrl()]),
      '- 机器可读说明：llms.txt；JSON Schema：resume.schema.json；三者都随站点一起部署，地址可替换为实际部署地址。'
    ].join('\n'));
  }

  /* ---------- Agent 接口：方法 ---------- */

  function apiGetResume() { return clone(current()); }
  function apiGetFriendly() { return toFriendly(current()); }
  function apiExportJSON(pretty) { return JSON.stringify(current(), null, pretty === false ? 0 : 2); }
  function apiToFriendlyJSON(pretty) { return JSON.stringify(toFriendly(current()), null, pretty === false ? 0 : 2); }
  function apiListResumes() { return doc.resumes.map((r) => ({ id: r.id, name: r.name, updatedAt: r.updatedAt, active: r.id === doc.activeId })); }
  function apiGetTemplates() {
    const list = TEMPLATES.map((t) => ({ id: t.id, name: t.name, desc: t.desc, style: templateStyle(t) }));
    const og = originOf(current());
    if (og) list.unshift({ id: ORIGIN_ID, name: og.name, desc: og.desc, style: styleWithDefaults(Object.assign({}, og.style, { template: ORIGIN_ID })), origin: true });
    return list;
  }
  function apiGetSchema() { return buildSchema(); }
  function apiGetSpec() { return buildSpec(); }

  function apiNewResume(name) {
    const r = blankResume(txt(name) || 'AI 生成的简历');
    doc.resumes.push(r);
    switchResume(r.id);
    return ok({ id: r.id });
  }

  function apiSwitchResume(id) {
    if (!doc.resumes.some((r) => r.id === id)) return fail('找不到该简历：' + id);
    switchResume(id);
    return ok({ id: id });
  }

  function apiDeleteResume(id) {
    const target = id == null ? current() : doc.resumes.find((r) => r.id === id);
    if (!target) return fail('找不到该简历：' + id);
    if (doc.resumes.length <= 1) return fail('至少保留一份简历');
    doc.resumes = doc.resumes.filter((r) => r.id !== target.id);
    switchResume(doc.resumes[0].id);
    return ok();
  }

  function replaceCurrent(res) {
    const r = current();
    const keepId = r.id;
    Object.assign(r, res.resume, { id: keepId, sample: false });
    ui.selected = '';
    changed(true);
    return ok({ warnings: res.warnings });
  }

  function apiSetResume(input) {
    try { return replaceCurrent(inputToResume(input)); } catch (e) { return fail(e.message); }
  }

  /* 粘贴 Agent 返回的 JSON（来自离线快照，本来就不含照片、原版画布与原简历模板）时：
   * 同名简历如果省略了照片 / 原简历模板 / 原版还原画布，自动沿用当前简历上的，避免粘贴一次就弄丢；
   * 缺失的照片、origin 在进 inputToResume 校验之前补齐，所以不会出现「未知模板 origin」之类的警告 */
  function carryOverInput(input, prev) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || !prev) return input;
    const pp = prev.blocks.find((b) => b.type === 'profile');
    const pe = pp && pp.entries && pp.entries[0];
    if (!pe) return input;
    const out = clone(input);
    let ie = null;
    if (out.blocks && typeof out.blocks === 'object' && !Array.isArray(out.blocks)) {
      const p = out.blocks.profile;
      ie = Array.isArray(p) ? p[0] : (p && typeof p === 'object' ? p : null);
    } else if (Array.isArray(out.blocks)) {
      const p = out.blocks.find((b) => b && b.type === 'profile');
      ie = p && Array.isArray(p.entries) ? p.entries[0] : p;
    }
    if (ie && txt(ie.name) && txt(ie.name) === txt(pe.name)) {
      if (!txt(ie.photo) && txt(pe.photo)) ie.photo = pe.photo;
      if (!out.origin && prev.origin) out.origin = clone(prev.origin);
      if (!out.canvas && prev.canvas && prev.canvas.elements && prev.canvas.elements.length) out.canvas = Object.assign(clone(prev.canvas), { on: false });
    }
    return out;
  }

  function apiImportJSON(text) {
    try {
      let input = text;
      if (typeof input === 'string') {
        try { input = JSON.parse(input); } catch (e1) { return fail('JSON 解析失败：' + e1.message); }
      }
      input = carryOverInput(input, current());
      return replaceCurrent(inputToResume(input));
    } catch (e) { return fail(e.message); }
  }

  function apiPatch(p) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) return fail('patch 需要对象');
    const r = current();
    const warnings = [];
    if ((p.blocks != null || p.style || Array.isArray(p.order)) && r.canvas && r.canvas.on !== false) {
      if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块，无法修改模块 / 样式');
    }
    if (p.name != null && txt(p.name)) r.name = txt(p.name);
    if (p.style && typeof p.style === 'object') r.style = Object.assign({}, r.style, sanitizeStyle(p.style));
    if (p.blocks != null) {
      if (Array.isArray(p.blocks)) {
        const list = blocksFromInternal(p.blocks, warnings);
        if (list.length) r.blocks = list;
      } else if (typeof p.blocks === 'object') {
        Object.keys(p.blocks).forEach((key) => {
          if (!TYPES[key]) { warnings.push('忽略未知模块：' + key); return; }
          const val = p.blocks[key];
          if (key === 'custom') {
            r.blocks = r.blocks.filter((b) => b.type !== 'custom');
            (Array.isArray(val) ? val : [val]).forEach((item) => {
              const b = makeBlock('custom');
              applyBlockInput(b, item, warnings);
              r.blocks.push(b);
            });
            return;
          }
          let b = r.blocks.find((x) => x.type === key);
          if (!b) { b = makeBlock(key); r.blocks.push(b); }
          applyBlockInput(b, val, warnings);
        });
      } else {
        return fail('blocks 必须是对象或数组');
      }
    }
    if (Array.isArray(p.order)) {
      const rank = (b) => { const i = p.order.indexOf(b.type); return i < 0 ? p.order.length : i; };
      r.blocks = r.blocks.map((b, i) => ({ b: b, i: i })).sort((x, y) => rank(x.b) - rank(y.b) || x.i - y.i).map((x) => x.b);
    }
    r.sample = false;
    changed(true);
    return ok({ warnings: warnings });
  }

  function apiSetStyle(style) {
    if (!style || typeof style !== 'object' || Array.isArray(style)) return fail('style 需要对象');
    const r = current();
    const switched = !!(r.canvas && r.canvas.on !== false);
    if (switched && !leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块，无法应用样式');
    const prevLayout = r.style.layout;
    r.style = Object.assign({}, r.style, sanitizeStyle(style));
    if (style.layout && r.style.layout !== prevLayout) {
      r.zoneManual = false;
      adaptZonesForLayout(r, true);
    }
    r.sample = false;
    changed(true);
    return switched ? ok({ mode: 'blocks', switched: true }) : ok();
  }

  /* ---------- 旧简历套用站内模板：自动压进一页 ---------- */

  const FIT_KEYS_1 = ['blockGap', 'entryGap', 'lineHeight', 'marginY', 'marginX', 'titleScale'];

  /* 导入的旧简历（带 origin）套用到站内模板后，如果内容超过一页，就按「间距 / 行高 / 页边距 / 标题倍率 → 字号与姓名倍率 → 单行字数」
   * 的优先级逐步压缩（只降不升、不越过样式滑杆的合法范围，不改模板的版式 / 页眉 / 标题样式 / 主色 / 字体），让内容回到一页以内。
   * 返回 { level, before, after } 或 null（本来就在一页内 / 不是导入的简历 / 压缩到下限仍放不下）。 */
  function autoFitTemplate(r) {
    if (!r || !r.origin || r.style.template === ORIGIN_ID || r.style.layout === 'free') return null;
    const base = Object.assign({}, r.style);
    const fitRender = (st) => { r.style = st; renderPreview(); return paper.offsetHeight; };
    const before = fitRender(base);
    if (before <= A4_H) return null;
    const minOf = (k) => (STYLE_RANGES[k] ? STYLE_RANGES[k][0] : 0);
    const stepOf = (k) => (STYLE_RANGES[k] ? STYLE_RANGES[k][2] : 1);
    const at = (k, t) => {
      const top = Number(base[k]) || 0;
      const v = top - (top - minOf(k)) * t;
      return Number((Math.round(v / stepOf(k)) * stepOf(k)).toFixed(2));
    };
    const trial = (keys, t) => { const o = Object.assign({}, base); keys.forEach((k) => { o[k] = at(k, t); }); return o; };
    const pick = (keys) => {
      const atMin = trial(keys, 1);
      if (fitRender(atMin) > A4_H) return null;
      let lo = 0, hi = 1;
      for (let i = 0; i < 9; i++) {
        const mid = (lo + hi) / 2;
        if (fitRender(trial(keys, mid)) <= A4_H) hi = mid; else lo = mid;
      }
      const out = trial(keys, hi);
      return fitRender(out) <= A4_H ? out : atMin;
    };
    let fitted = pick(FIT_KEYS_1);
    let level = fitted ? 'spacing' : '';
    if (!fitted) { fitted = pick(FIT_KEYS_1.concat(['fontSize', 'nameScale'])); if (fitted) level = 'font'; }
    if (!fitted && Number(base.measure) > 0) { fitted = pick(FIT_KEYS_1.concat(['fontSize', 'nameScale', 'measure'])); if (fitted) level = 'measure'; }
    if (!fitted) { fitRender(base); return null; }
    const after = fitRender(fitted);
    r.style = fitted;
    return { level: level, before: before, after: after };
  }

  function apiApplyTemplate(id) {
    const style = templateStyleFor(id);
    if (!style) {
      if (id === ORIGIN_ID) return fail('当前简历没有原简历模板（只有 PDF 导入的简历才有）');
      return fail('未知模板：' + id + '，可选：' + TEMPLATES.map((x) => x.id).join(', ') + '，或 origin（PDF 导入简历的原模板）');
    }
    const r = current();
    const switched = !!(r.canvas && r.canvas.on !== false);
    if (switched && !leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块，无法套用模板');
    r.style = styleWithDefaults(style);
    r.zoneManual = false;
    if (id === ORIGIN_ID && r.canvas && r.canvas.elements && r.canvas.elements.length) applyOriginLayout(r, r.canvas.elements);
    else adaptZonesForLayout(r, true);
    r.sample = false;
    // 旧简历（PDF 导入、带原简历模板）换站内模板时自动压缩到一页；原简历模板本身保持原样
    const fit = id !== ORIGIN_ID ? autoFitTemplate(r) : null;
    changed(true);
    const res = { template: id };
    if (fit) res.fitted = fit;
    return switched ? ok(Object.assign({ mode: 'blocks', switched: true }, res)) : ok(res);
  }

  function apiSetBlock(target, partial) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    applyBlockInput(b, partial, []);
    current().sample = false;
    changed(true);
    return ok({ blockId: b.id });
  }

  function apiAddBlock(type, partial) {
    if (!TYPES[type]) return fail('未知模块类型：' + type + '，可选：' + Object.keys(TYPES).join(', '));
    if (type === 'profile') return fail('基本信息模块已存在，请用 setBlock 修改');
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = makeBlock(type);
    applyBlockInput(b, partial, []);
    insertBlock(b);
    current().sample = false;
    changed(true);
    return ok({ blockId: b.id });
  }

  function apiRemoveBlock(target) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    if (b.type === 'profile') return fail('基本信息模块不能删除，可设置 visible:false 隐藏');
    current().blocks = current().blocks.filter((x) => x.id !== b.id);
    if (ui.selected === b.id) ui.selected = '';
    current().sample = false;
    changed(true);
    return ok();
  }

  function apiMoveBlock(target, zone, index) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    if (ZONES.indexOf(zone) < 0) return fail('zone 必须是 header / main / side');
    const r = current();
    r.blocks = r.blocks.filter((x) => x.id !== b.id);
    b.zone = zone;
    const zoneBlocks = r.blocks.filter((x) => x.zone === zone);
    const i = typeof index === 'number' && index >= 0 && index <= zoneBlocks.length ? index : zoneBlocks.length;
    const at = i < zoneBlocks.length ? r.blocks.indexOf(zoneBlocks[i]) : (zoneBlocks.length ? r.blocks.indexOf(zoneBlocks[zoneBlocks.length - 1]) + 1 : r.blocks.length);
    r.blocks.splice(at, 0, b);
    r.sample = false;
    changed(true);
    return ok({ blockId: b.id });
  }

  function apiAddEntry(target, entry, index) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    if (TYPES[b.type].single) return fail('该模块只有一个条目，请用 setBlock 传入字段');
    const e = pickFields(TYPES[b.type], entry);
    const i = typeof index === 'number' && index >= 0 && index <= b.entries.length ? index : b.entries.length;
    b.entries.splice(i, 0, e);
    current().sample = false;
    changed(true);
    return ok({ index: i });
  }

  function apiSetEntry(target, index, partial) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    const e = b.entries[index];
    if (!e) return fail('条目序号不存在：' + index);
    Object.assign(e, pickFields(TYPES[b.type], partial));
    current().sample = false;
    changed(true);
    return ok();
  }

  function apiRemoveEntry(target, index) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    if (!b.entries[index]) return fail('条目序号不存在：' + index);
    if (b.entries.length <= 1) b.entries[0] = {}; else b.entries.splice(index, 1);
    current().sample = false;
    changed(true);
    return ok();
  }

  function apiMoveEntry(target, index, toTarget, toIndex) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const src = targetBlock(target);
    const dst = targetBlock(toTarget);
    if (!src) return fail('找不到模块：' + target);
    if (!dst) return fail('找不到模块：' + toTarget);
    if (TYPES[src.type].single || TYPES[dst.type].single) return fail('只有一个条目的模块不能移动条目');
    if (!src.entries[index]) return fail('条目序号不存在：' + index);
    const moved = src.entries.splice(index, 1)[0];
    if (!src.entries.length) src.entries.push({});
    const i = typeof toIndex === 'number' && toIndex >= 0 && toIndex <= dst.entries.length ? toIndex : dst.entries.length;
    dst.entries.splice(i, 0, moved);
    current().sample = false;
    changed(true);
    return ok({ index: i });
  }

  function apiShareLink(resume) {
    let friendly;
    if (resume == null) {
      friendly = toFriendly(current());
    } else {
      const obj = typeof resume === 'string' ? JSON.parse(resume) : resume;
      friendly = obj && !Array.isArray(obj) && obj.blocks && !Array.isArray(obj.blocks) ? obj : toFriendly(inputToResume(obj).resume);
    }
    return location.href.split('#')[0] + '#r=' + encodeBase64Url(JSON.stringify(friendly));
  }

  function apiOn(event, fn) {
    if (!listeners[event] || typeof fn !== 'function') return fail('未知事件：' + event);
    listeners[event].push(fn);
    return ok();
  }

  function apiOff(event, fn) {
    if (!listeners[event]) return fail('未知事件：' + event);
    listeners[event] = listeners[event].filter((x) => x !== fn);
    return ok();
  }

  function apiValidate(input) {
    try {
      const res = inputToResume(input);
      return ok({ resume: res.resume, friendly: toFriendly(res.resume), warnings: res.warnings });
    } catch (e) {
      return fail(e.message);
    }
  }

  function apiGetState() {
    const r = current();
    const s = r.style;
    const pageH = A4_H - 2 * s.marginY;
    const hasCv = !!(r.canvas && r.canvas.elements && r.canvas.elements.length);
    return {
      id: r.id,
      name: r.name,
      template: s.template,
      layout: s.layout,
      mode: hasCv ? (r.canvas.on !== false ? 'canvas' : 'blocks') : 'blocks',
      hasCanvas: hasCv,
      canvasElements: hasCv ? r.canvas.elements.length : 0,
      hasOrigin: !!originOf(r),
      originName: originOf(r) ? r.origin.name : '',
      originDesc: originOf(r) ? r.origin.desc : '',
      modules: meaningfulBlocks(r).map((b) => ({ id: b.id, type: b.type, title: b.title || TYPES[b.type].label, zone: b.zone })),
      pages: Math.max(1, Math.ceil((paper.offsetHeight - 2 * s.marginY) / pageH - 0.001)),
      selected: ui.selected,
      selectedIds: selectedIds(),
      resumes: doc.resumes.length,
      blocks: r.blocks.map((b) => ({ id: b.id, type: b.type, title: b.title, zone: b.zone, visible: b.visible, free: b.free ? clone(b.free) : null }))
    };
  }

  /* 切换 PDF 导入简历的编辑模式：'canvas' 原版还原（逐元素） / 'blocks' 模块编辑（拖模块 + 换模板） */
  function apiSetMode(mode) {
    const r = current();
    if (!(r.canvas && r.canvas.elements && r.canvas.elements.length)) return fail('当前简历没有原版还原层（仅 PDF 导入的简历支持切换模式）');
    const m = mode === 'canvas' || mode === 'original' ? 'canvas' : (mode === 'blocks' || mode === 'modules' || mode === 'module' ? 'blocks' : '');
    if (!m) return fail('mode 只能是 canvas（原版还原）或 blocks（模块编辑）');
    if (m === 'canvas') {
      if (r.canvas.on === false) { r.canvas.on = true; clearCanvasSel(); markEdited(); changed(true); }
      return ok({ mode: 'canvas' });
    }
    if (!exitCanvasMode()) return fail('这份简历没有识别出可编辑模块，无法切到模块编辑');
    markEdited();
    changed(true);
    return ok({ mode: 'blocks', modules: moduleTitles(r) });
  }

  function apiUndo() { stepHistory(-1); return ok({ index: hIndex }); }
  function apiRedo() { stepHistory(1); return ok({ index: hIndex }); }

  function apiSetFree(target, pos) {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    if (current().style.layout !== 'free') renderPreview();
    const b = targetBlock(target);
    if (!b) return fail('找不到模块：' + target);
    const s = current().style;
    if (s.layout !== 'free') { convertToFree(); s.layout = 'free'; }
    if (pos === null || pos === false) { delete b.free; }
    else {
      const f = sanitizeFree(pos);
      if (!f) return fail('free 需要 { x, y, w }（单位像素，x/y 相对纸张内容区左上角）');
      b.free = f;
    }
    current().sample = false;
    changed(true);
    return ok({ blockId: b.id, free: b.free ? clone(b.free) : null });
  }

  function apiConvertToFree() {
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    const s = current().style;
    if (s.layout !== 'free') {
      renderPreview();
      convertToFree();
      s.layout = 'free';
      current().sample = false;
      changed(true);
    }
    return ok({
      layout: 'free',
      blocks: current().blocks.map((b) => ({ id: b.id, type: b.type, free: b.free ? clone(b.free) : null }))
    });
  }

  function apiAutoArrange() {
    if (current().style.layout !== 'free') return fail('当前不是自由拖拽版式，请先调用 convertToFree() 或 setStyle({ layout: "free" })');
    if (!leaveCanvasForBlockEdit()) return fail('这份简历没有识别出可编辑模块');
    autoArrangeFree();
    return ok({
      blocks: current().blocks.map((b) => ({ id: b.id, type: b.type, free: b.free ? clone(b.free) : null }))
    });
  }

  function apiApplyOps(ops, opts) {
    if (!Array.isArray(ops)) return fail('applyOps 需要操作数组，每项形如 { op: "setStyle", args: {...} }');
    const ALLOW = ['setStyle', 'applyTemplate', 'patch', 'setBlock', 'addBlock', 'removeBlock', 'moveBlock', 'addEntry', 'setEntry', 'removeEntry', 'moveEntry', 'setFree', 'convertToFree', 'autoArrange', 'setMode', 'importText', 'newResume', 'switchResume', 'deleteResume'];
    const results = [];
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i] || {};
      const name = typeof op === 'string' ? op : (op.op || op.action);
      if (ALLOW.indexOf(name) < 0) return fail('第 ' + (i + 1) + ' 项操作不支持：' + name + '，支持：' + ALLOW.join(', '));
      let rawArgs = op.args != null ? op.args : op.payload;
      let args;
      if (rawArgs === undefined) args = [];
      else if (op.args != null && !Array.isArray(rawArgs)) args = [rawArgs];
      else args = Array.isArray(rawArgs) ? rawArgs : [rawArgs];
      let res;
      try {
        const fn = api[name];
        res = fn.apply(null, args);
      } catch (e) { res = fail(e && e.message ? e.message : String(e)); }
      if (!res || res.ok === false) return fail('第 ' + (i + 1) + ' 项「' + name + '」失败：' + (res && res.error ? res.error : '未知错误') + '；已完成 ' + results.length + ' 项');
      results.push({ op: name, ok: true });
    }
    return ok({ results: results, count: results.length });
  }

  function apiOpenTab(tab) {
    if (TABS.indexOf(tab) < 0) return fail('未知面板：' + tab + '，可选：' + TABS.join(', '));
    setTab(tab);
    return ok();
  }

  function apiGetHistory() {
    const curId = currentHistoryId();
    const items = histItems.map((it, i) => ({
      id: it.id,
      at: it.at,
      kind: it.kind,
      label: it.label || '',
      summary: describeChange(i > 0 ? histItems[i - 1].doc : null, it.doc),
      current: it.id === curId,
      resume: (activeResumeOf(it.doc) || {}).name || '',
      template: templateNameOf(it.doc),
      resumes: (it.doc.resumes || []).length
    }));
    return ok({ max: HIST_MAX, count: histItems.length, items: items });
  }

  function apiSaveVersion(label) { return saveVersionNow(txt(label || '')); }
  function apiRestoreVersion(id) { return restoreHistoryItem(txt(id)); }
  function apiClearHistory() { return clearHistoryStore(); }

  const api = {
    version: '3.2',
    ready: false,
    validate: apiValidate,
    getResume: apiGetResume,
    getFriendly: apiGetFriendly,
    exportJSON: apiExportJSON,
    toFriendlyJSON: apiToFriendlyJSON,
    listResumes: apiListResumes,
    getTemplates: apiGetTemplates,
    getSchema: apiGetSchema,
    getSpec: apiGetSpec,
    newResume: apiNewResume,
    switchResume: apiSwitchResume,
    deleteResume: apiDeleteResume,
    setResume: apiSetResume,
    importJSON: apiImportJSON,
    patch: apiPatch,
    setStyle: apiSetStyle,
    applyTemplate: apiApplyTemplate,
    setBlock: apiSetBlock,
    addBlock: apiAddBlock,
    removeBlock: apiRemoveBlock,
    moveBlock: apiMoveBlock,
    addEntry: apiAddEntry,
    setEntry: apiSetEntry,
    removeEntry: apiRemoveEntry,
    moveEntry: apiMoveEntry,
    shareLink: apiShareLink,
    getState: apiGetState,
    undo: apiUndo,
    redo: apiRedo,
    setFree: apiSetFree,
    convertToFree: apiConvertToFree,
    autoArrange: apiAutoArrange,
    setMode: apiSetMode,
    applyOps: apiApplyOps,
    importText: apiImportText,
    importPdf: apiImportPdf,
    getSkillUrl: apiGetSkillUrl,
    openTab: apiOpenTab,
    getHistory: apiGetHistory,
    saveVersion: apiSaveVersion,
    restoreVersion: apiRestoreVersion,
    clearHistory: apiClearHistory,
    connect: apiConnect,
    disconnect: apiDisconnect,
    getSiteInfo: apiGetSiteInfo,
    on: apiOn,
    off: apiOff
  };

  /* ---------- Agent 操作记录的「具体改动」：对比接口调用前后的简历，把差异翻成人看得懂的编辑事项 ----------
   * 每一步（最外层接口调用）生成若干条 { kind, text, details }：
   *   text    —— 操作记录下面那行简短说明（如「删减了「实习经历」」「增加了「项目经历」中的「校园二手书循环平台」」），不带「模块」二字；
   *   details —— 点开简短说明后弹窗里展示的具体改动：改前 / 改后的文字（text）或排版属性旧值 → 新值（prop）。 */

  const STYLE_LABEL = {
    template: '模板', layout: '版式', timelineSort: '条目排序', skillTag: '技能展示', sidePos: '侧栏位置', sideWidth: '侧栏宽度',
    decos: '装饰色块', headerStyle: '页眉样式', titleStyle: '标题样式', titleScale: '标题字号倍率', entryStyle: '条目样式',
    bullet: '项目符号', font: '字体', accent: '主题色', ink: '正文颜色', paperColor: '纸张底色', fontSize: '正文字号',
    lineHeight: '行距', nameScale: '姓名大小倍率', marginX: '左右边距', marginY: '上下边距', blockGap: '各部分间距',
    entryGap: '条目间距', photoShape: '照片形状', photoSize: '照片宽度', contactIcon: '联系方式图标', measure: '单行字数上限',
    watermark: '名字彩蛋', watermarkText: '彩蛋文字', paperTexture: '纸张纹理', sketch: '手绘线框', customCss: '自定义 CSS'
  };
  const STYLE_VALUE_LABEL = {
    layout: { one: '单栏', two: '双栏', timeline: '时间线', grid: '卡片网格', free: '自由拖拽' },
    font: { sans: '黑体', serif: '宋体', kai: '楷体' },
    headerStyle: HEADER_LABEL, titleStyle: TITLE_LABEL,
    entryStyle: { plain: '常规', row: '引导线', card: '浅框', timeline: '时间线' },
    bullet: { disc: '圆点', dash: '短横', square: '方块', check: '对勾', chevron: '箭头', none: '无' },
    sidePos: { left: '左侧', right: '右侧', top: '上方' },
    timelineSort: { date: '按时间（新的在前）', manual: '手动' },
    photoShape: { square: '直角', round: '圆形', none: '不显示' },
    contactIcon: { 0: '关', 1: '图标', 2: '图标 + 小标题' },
    skillTag: { 0: '常规', 1: '标签' },
    watermark: { 0: '关', 1: '开' }, sketch: { 0: '关', 1: '开' },
    paperTexture: { none: '无', grain: '细颗粒', laid: '横纹' }
  };
  const STYLE_UNIT = { sideWidth: '%', fontSize: 'px', marginX: 'px', marginY: 'px', blockGap: 'px', entryGap: 'px', photoSize: 'px' };
  const ENTRY_KEY_FIELDS = { education: ['school', 'major'], internship: ['company', 'role'], project: ['name', 'role'], campus: ['org', 'role'], skills: ['label'], awards: ['title'], custom: ['title', 'title2'] };
  const EDIT_KIND_TAG = { add: '增加', del: '删减', edit: '修改', layout: '排版', move: '移动' };

  let editlogModal = null, editlogBody = null;
  let editlogShown = [];

  function editTagOf(kind) { return EDIT_KIND_TAG[kind] || '修改'; }
  const sameJson = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  function editCut(s, n) {
    s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    return s.length > n ? s.slice(0, n) + '…' : s;
  }
  function editBlockName(b) {
    if (!b) return '内容';
    if (b.type === 'custom') return txt(b.title) || '自定义内容';
    if (b.type === 'profile') return '基本信息';
    return txt(b.title) || (TYPES[b.type] && TYPES[b.type].label) || '内容';
  }
  function editTemplateName(id) {
    if (id === ORIGIN_ID) return '原简历模板';
    const t = TEMPLATES.find((x) => x.id === id);
    return t ? t.name : String(id || '');
  }
  function editDecosText(list) {
    const on = (Array.isArray(list) ? list : []).filter((d) => d && d.on !== false);
    if (!on.length) return '无';
    return on.map((d) => (DECO_KINDS[d.kind] ? DECO_KINDS[d.kind].label : d.kind)).join('、');
  }
  function editStyleValue(k, v) {
    if (k === 'template') return editTemplateName(v);
    const map = STYLE_VALUE_LABEL[k];
    if (map && map[v] != null) return map[v];
    if (k === 'decos') return editDecosText(v);
    if (k === 'customCss') return txt(v) || '（空）';
    if (k === 'measure') return Number(v) ? v + ' 字' : '不限';
    if (STYLE_UNIT[k]) return v + STYLE_UNIT[k];
    if (k === 'watermarkText') return txt(v) || '（空）';
    return String(v == null ? '' : v);
  }
  function editEntryName(b, e, idx) {
    const t = (b && TYPES[b.type]) || null;
    const g = (k) => txt(e && e[k]);
    let s = '';
    if (b) {
      switch (b.type) {
        case 'education': s = g('school') || g('major'); break;
        case 'internship': s = g('company') || g('role'); break;
        case 'project': s = g('name') || g('role'); break;
        case 'campus': s = g('org') || g('role'); break;
        case 'skills': s = g('label') || g('detail'); break;
        case 'awards': s = g('title'); break;
        case 'custom': s = g('title') || g('title2'); break;
        default: s = '';
      }
      if (!s && t) {
        for (let i = 0; i < t.fields.length; i++) {
          const f = t.fields[i];
          if (f.type !== 'photo' && f.k !== 'bullets' && g(f.k)) { s = g(f.k); break; }
        }
      }
    }
    return editCut(s, 18) || ('第 ' + (idx + 1) + ' 条');
  }
  function editEntryHasContent(b, e) {
    const t = TYPES[b.type];
    return t.fields.some((f) => f.type !== 'photo' && txt(e && e[f.k]));
  }
  function editEntryRows(b, e, title) {
    const t = TYPES[b.type];
    const rows = [];
    const who = title ? title + ' · ' : '';
    t.fields.forEach((f) => {
      if (f.type === 'photo') { if (txt(e[f.k])) rows.push({ label: who + '证件照', text: '（照片）' }); return; }
      const v = txt(e[f.k]);
      if (!v) return;
      if (f.type === 'bullets' || f.k === 'bullets') {
        v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).forEach((line) => rows.push({ label: who + f.label, text: line }));
      } else rows.push({ label: who + f.label, text: v });
    });
    return rows;
  }
  function editBlockRows(b) {
    const t = TYPES[b.type];
    const es = (b && b.entries) || [];
    const rows = [];
    es.forEach((e, idx) => {
      const title = t.single ? '' : editEntryName(b, e, idx);
      editEntryRows(b, e, title).forEach((r) => rows.push(r));
    });
    return rows;
  }
  function editLineDiff(a, b) {
    const A = String(a || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const B = String(b || '').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    const n = A.length, m = B.length;
    const dp = [];
    for (let i = 0; i <= n; i++) dp.push(new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n && j < m) {
      if (A[i] === B[j]) { out.push({ t: 'same', s: A[i] }); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ t: 'del', s: A[i] }); i++; }
      else { out.push({ t: 'add', s: B[j] }); j++; }
    }
    while (i < n) out.push({ t: 'del', s: A[i++] });
    while (j < m) out.push({ t: 'add', s: B[j++] });
    return out;
  }
  function editBulletRows(a, b) {
    const rows = [];
    editLineDiff(a, b).forEach((x) => {
      if (x.t === 'del') rows.push({ op: 'del', before: x.s });
      else if (x.t === 'add') rows.push({ op: 'add', after: x.s });
    });
    if (!rows.length && a !== b) rows.push({ op: 'chg', before: a, after: b });
    return rows;
  }
  function editEntryKey(type, e) {
    const ks = ENTRY_KEY_FIELDS[type] || [];
    const parts = ks.map((k) => txt(e && e[k]));
    return parts.some(Boolean) ? parts.join('|') : '';
  }
  function editEntryScore(type, a, b) {
    let s = 0;
    TYPES[type].fields.forEach((f) => { if (f.type !== 'photo' && txt(a[f.k]) && txt(a[f.k]) === txt(b[f.k])) s++; });
    return s;
  }
  /* 同一条目前后配对：先按主键（公司 / 项目名 / 学校…），剩下的按相同字段数（改名条目仍认作同一条被修改） */
  function editMatchEntries(type, A, B) {
    const pairs = [], usedA = {}, usedB = {};
    B.forEach((b, j) => {
      if (usedB[j]) return;
      const kb = editEntryKey(type, b);
      if (!kb) return;
      for (let i = 0; i < A.length; i++) {
        if (usedA[i]) continue;
        if (editEntryKey(type, A[i]) === kb) { pairs.push([i, j]); usedA[i] = 1; usedB[j] = 1; return; }
      }
    });
    for (;;) {
      let best = null;
      for (let i = 0; i < A.length; i++) {
        if (usedA[i]) continue;
        for (let j = 0; j < B.length; j++) {
          if (usedB[j]) continue;
          const sc = editEntryScore(type, A[i], B[j]);
          if (sc >= 2 && (!best || sc > best.sc)) best = { i: i, j: j, sc: sc };
        }
      }
      if (!best) break;
      pairs.push([best.i, best.j]); usedA[best.i] = 1; usedB[best.j] = 1;
    }
    const removed = [], added = [];
    for (let i = 0; i < A.length; i++) if (!usedA[i]) removed.push(i);
    for (let j = 0; j < B.length; j++) if (!usedB[j]) added.push(j);
    return { pairs: pairs, removed: removed, added: added };
  }
  function editDiffEntryFields(pe, ne, type, who) {
    const t = TYPES[type];
    const rows = [];
    const p = pe || {}, n = ne || {};
    t.fields.forEach((f) => {
      const a = txt(p[f.k]), b = txt(n[f.k]);
      if (a === b) return;
      const label = (who ? who + ' · ' : '') + f.label;
      if (f.type === 'photo') {
        if (!a) rows.push({ op: 'add', kind: 'text', label: label, after: '（上传了新照片）' });
        else if (!b) rows.push({ op: 'del', kind: 'text', label: label, before: '（删除了原来的照片）' });
        else rows.push({ op: 'chg', kind: 'text', label: label, before: '（原来的照片）', after: '（换成了新照片）' });
        return;
      }
      if (f.type === 'bullets' || f.k === 'bullets') {
        editBulletRows(a, b).forEach((r) => rows.push({ op: r.op, kind: 'text', label: label, before: r.before, after: r.after }));
        return;
      }
      if (!a) rows.push({ op: 'add', kind: 'text', label: label, after: b });
      else if (!b) rows.push({ op: 'del', kind: 'text', label: label, before: a });
      else rows.push({ op: 'chg', kind: 'text', label: label, before: a, after: b });
    });
    return rows;
  }
  /* 当前简历快照：只留用来对比 / 描述的字段（画布元素去掉图片数据） */
  function agentSnapDoc() {
    const r = current();
    const cv = (r.canvas && r.canvas.elements) || [];
    return {
      activeId: r.id,
      resumes: doc.resumes.map((x) => ({ id: x.id, name: x.name || '' })),
      resume: {
        name: r.name || '',
        style: clone(r.style),
        blocks: clone(r.blocks),
        hasCanvas: cv.length > 0,
        canvasOn: cv.length > 0 && r.canvas.on !== false,
        canvas: cv.map((e) => (e.type === 'text'
          ? { id: e.id, type: 'text', text: e.text || '', x: e.x, y: e.y, w: e.w, h: e.h }
          : { id: e.id, type: e.type, x: e.x, y: e.y, w: e.w, h: e.h }))
      }
    };
  }
  function agentDiffCanvas(pc, nc, add) {
    const A = pc || [], B = nc || [];
    const usedA = {}, usedB = {};
    const posRows = [], textItems = [];
    B.forEach((b, j) => {
      let i = -1;
      for (let k = 0; k < A.length; k++) if (!usedA[k] && A[k].id === b.id) { i = k; break; }
      if (i < 0) return;
      usedA[i] = 1; usedB[j] = 1;
      const a = A[i];
      if ((a.text || '') !== (b.text || '')) textItems.push({ a: a.text || '', b: b.text || '' });
      if (a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h) {
        const fmt = (e) => '横 ' + Math.round(e.x || 0) + '，纵 ' + Math.round(e.y || 0) + '，宽 ' + Math.round(e.w || 0) + '，高 ' + Math.round(e.h || 0);
        posRows.push({ op: 'chg', kind: 'prop', label: '「' + editCut(a.text || (a.type === 'text' ? '文字' : '图形'), 10) + '」的位置 / 大小', before: fmt(a), after: fmt(b) });
      }
    });
    textItems.forEach((it) => add('edit', '修改了原版画布中的文字：「' + editCut(it.a, 12) + '」→「' + editCut(it.b, 12) + '」', [{ op: 'chg', kind: 'text', label: '画布文字', before: it.a, after: it.b }]));
    if (posRows.length) add('layout', '调整了原版画布中 ' + posRows.length + ' 处文字 / 图形的位置或大小', posRows);
    const delN = A.filter((a, i) => !usedA[i]).length, addN = B.filter((b, j) => !usedB[j]).length;
    if (delN) add('del', '在原版画布中减少了 ' + delN + ' 个元素', []);
    if (addN) add('add', '在原版画布中增加了 ' + addN + ' 个元素', []);
  }
  function agentDiffEdits(prev, next) {
    const items = [];
    if (!prev || !next) return items;
    const add = (kind, text, details) => {
      const it = { kind: kind, text: text, details: (details || []).filter(Boolean) };
      items.push(it);
      return it;
    };
    const pRes = prev.resumes || [], nRes = next.resumes || [];
    const addedRes = nRes.filter((r) => !pRes.some((x) => x.id === r.id));
    const removedRes = pRes.filter((r) => !nRes.some((x) => x.id === r.id));
    addedRes.forEach((r) => add('add', '新建了简历「' + editCut(r.name || '未命名', 22) + '」', [{ op: 'add', kind: 'prop', label: '简历名称', after: r.name || '未命名' }]));
    removedRes.forEach((r) => add('del', '删除了简历「' + editCut(r.name || '未命名', 22) + '」', [{ op: 'del', kind: 'prop', label: '简历名称', before: r.name || '未命名' }]));
    const newActive = addedRes.some((r) => r.id === next.activeId);
    if (!newActive && prev.activeId !== next.activeId) {
      const to = nRes.find((r) => r.id === next.activeId);
      if (to) add('move', '切换到了简历「' + editCut(to.name || '未命名', 22) + '」', [{ op: 'chg', kind: 'prop', label: '当前简历', before: (pRes.find((r) => r.id === prev.activeId) || {}).name || '（无）', after: to.name || '未命名' }]);
    }
    if (prev.activeId !== next.activeId || !prev.resume || !next.resume) return items;

    const p = prev.resume, n = next.resume;

    /* 简历名称 */
    if ((p.name || '') !== (n.name || '')) {
      add('edit', '把简历名称改成了「' + editCut(n.name || '未命名', 22) + '」', [{ op: 'chg', kind: 'prop', label: '简历名称', before: p.name || '（空）', after: n.name || '（空）' }]);
    }

    /* 排版：模板 / 版式 / 样式字段 */
    const ps = p.style || {}, ns = n.style || {};
    const styleKeys = [];
    Object.keys(DEFAULT_STYLE).forEach((k) => { if (!sameJson(ps[k], ns[k])) styleKeys.push(k); });
    Object.keys(ps).concat(Object.keys(ns)).forEach((k) => { if (styleKeys.indexOf(k) < 0 && !sameJson(ps[k], ns[k])) styleKeys.push(k); });
    let layoutItem = null;
    if (styleKeys.length) {
      const rows = styleKeys.map((k) => ({ op: 'chg', kind: 'prop', label: STYLE_LABEL[k] || k, before: editStyleValue(k, ps[k]), after: editStyleValue(k, ns[k]) }));
      const tplChanged = ps.template !== ns.template;
      const layoutChanged = ps.layout !== ns.layout;
      if (tplChanged) layoutItem = add('layout', '把模板换成了「' + editTemplateName(ns.template) + '」', rows);
      else if (layoutChanged) layoutItem = add('layout', '把版式改成了「' + (STYLE_VALUE_LABEL.layout[ns.layout] || ns.layout) + '」', rows);
      else {
        const ok = styleKeys.filter((k) => k !== 'customCss' && k !== 'decos');
        let text;
        if (ok.length === 1) {
          const k = ok[0];
          text = '调整了' + (STYLE_LABEL[k] || k) + '：' + editCut(editStyleValue(k, ps[k]), 18) + ' → ' + editCut(editStyleValue(k, ns[k]), 18);
        } else if (ok.length > 1) {
          text = '调整了排版：' + ok.slice(0, 3).map((k) => STYLE_LABEL[k] || k).join('、') + (ok.length > 3 ? ' 等' : '');
        } else {
          text = '调整了' + (styleKeys.indexOf('customCss') >= 0 ? '自定义 CSS' : '装饰色块');
        }
        layoutItem = add('layout', text, rows);
      }
    }
    const foldPos = !!(layoutItem && (ps.template !== ns.template || ps.layout !== ns.layout));

    /* 编辑方式 / 原版画布 */
    if (p.hasCanvas && n.hasCanvas && p.canvasOn !== n.canvasOn) {
      const beforeM = p.canvasOn ? '原版还原' : '模板排版', afterM = n.canvasOn ? '原版还原' : '模板排版';
      add('layout', n.canvasOn ? '切换到了「原版还原」' : '切换到了「模板排版」', [{ op: 'chg', kind: 'prop', label: '编辑方式', before: beforeM, after: afterM }]);
    }
    if (p.hasCanvas && n.hasCanvas && p.canvasOn && n.canvasOn) agentDiffCanvas(p.canvas, n.canvas, add);

    /* 各部分（区块）与条目 */
    const pb = p.blocks || [], nb = n.blocks || [];
    const pairOfN = {}, usedP = {};
    nb.forEach((b, j) => {
      for (let i = 0; i < pb.length; i++) { if (!usedP[i] && pb[i].id === b.id) { pairOfN[j] = i; usedP[i] = 1; return; } }
    });
    nb.forEach((b, j) => {
      if (pairOfN[j] != null) return;
      for (let i = 0; i < pb.length; i++) {
        if (usedP[i] || pb[i].type !== b.type) continue;
        if (b.type === 'custom' && (pb[i].title || '') !== (b.title || '')) continue;
        pairOfN[j] = i; usedP[i] = 1; return;
      }
    });

    const pendRemove = [], pendAdd = [];
    const pairOrder = [];
    nb.forEach((bn, j) => {
      const i = pairOfN[j];
      if (i == null) {
        const nm = editBlockName(bn);
        add('add', '增加了「' + editCut(nm, 18) + '」', editBlockRows(bn).map((r) => ({ op: 'add', kind: 'text', label: r.label, after: r.text })));
        return;
      }
      pairOrder.push([i, j]);
      const bp = pb[i];
      const nameP = editBlockName(bp), nameN = editBlockName(bn);

      /* 标题改名 */
      if (bp.type !== 'profile' && (bp.title || '') !== (bn.title || '')) {
        const beforeT = txt(bp.title) || (bp.type === 'custom' ? nameP : '（默认标题）');
        const afterT = txt(bn.title) || (bn.type === 'custom' ? nameN : '（默认标题）');
        if (bp.type === 'custom') add('edit', '把「' + editCut(nameP, 16) + '」改名为「' + editCut(nameN, 16) + '」', [{ op: 'chg', kind: 'text', label: '标题', before: beforeT, after: afterT }]);
        else add('edit', '把「' + editCut(nameP, 16) + '」的标题改成了「' + editCut(nameN, 16) + '」', [{ op: 'chg', kind: 'text', label: '标题', before: beforeT, after: afterT }]);
      }
      /* 显示 / 隐藏 */
      if ((bp.visible !== false) !== (bn.visible !== false)) {
        add('edit', (bn.visible !== false ? '显示了「' : '隐藏了「') + editCut(nameN, 18) + '」', [{ op: 'chg', kind: 'prop', label: '是否显示', before: bp.visible !== false ? '显示' : '隐藏', after: bn.visible !== false ? '显示' : '隐藏' }]);
      }
      /* 所在栏 */
      if (bp.zone !== bn.zone) {
        const row = { op: 'chg', kind: 'prop', label: '「' + editCut(nameN, 12) + '」所在位置', before: ZONE_LABEL[bp.zone] || bp.zone, after: ZONE_LABEL[bn.zone] || bn.zone };
        if (foldPos && layoutItem) layoutItem.details.push(row);
        else add('move', '把「' + editCut(nameN, 18) + '」移到了' + (ZONE_LABEL[bn.zone] || bn.zone), [row]);
      }
      /* 自由拖拽位置 */
      if (!sameJson(bp.free || null, bn.free || null)) {
        const fmtFree = (f) => (f && (f.x != null || f.y != null || f.w != null) ? ('横 ' + Math.round(f.x || 0) + '，纵 ' + Math.round(f.y || 0) + '，宽 ' + Math.round(f.w || 0)) : '自动排列');
        const row = { op: 'chg', kind: 'prop', label: '「' + editCut(nameN, 12) + '」的位置 / 宽度', before: fmtFree(bp.free), after: fmtFree(bn.free) };
        if (foldPos && layoutItem) layoutItem.details.push(row);
        else add('layout', '调整了「' + editCut(nameN, 18) + '」的位置', [row]);
      }
      /* 单个部分的样式（标题样式 / 浅色底 / 上方留白 / 宽度） */
      const bsP = bp.style || {}, bsN = bn.style || {};
      const bsRows = [];
      const bwho = '「' + editCut(nameN, 10) + '」';
      if ((bsP.title || 'inherit') !== (bsN.title || 'inherit')) bsRows.push({ op: 'chg', kind: 'prop', label: bwho + '标题样式', before: bsP.title && bsP.title !== 'inherit' ? (TITLE_LABEL[bsP.title] || bsP.title) : '跟随整体', after: bsN.title && bsN.title !== 'inherit' ? (TITLE_LABEL[bsN.title] || bsN.title) : '跟随整体' });
      if (!!bsP.tint !== !!bsN.tint) bsRows.push({ op: 'chg', kind: 'prop', label: bwho + '浅色底', before: bsP.tint ? '开' : '关', after: bsN.tint ? '开' : '关' });
      if ((bsP.gapTop || 0) !== (bsN.gapTop || 0)) bsRows.push({ op: 'chg', kind: 'prop', label: bwho + '上方留白', before: (bsP.gapTop || 0) + 'px', after: (bsN.gapTop || 0) + 'px' });
      if ((bsP.span === 2) !== (bsN.span === 2)) bsRows.push({ op: 'chg', kind: 'prop', label: bwho + '宽度', before: bsP.span === 2 ? '整行' : '半宽', after: bsN.span === 2 ? '整行' : '半宽' });
      if (bsRows.length) add('layout', '调整了「' + editCut(nameN, 18) + '」的样式', bsRows);

      const t = TYPES[bn.type];
      if (bn.type === 'profile') {
        const pe = (bp.entries && bp.entries[0]) || {}, ne = (bn.entries && bn.entries[0]) || {};
        editDiffEntryFields(pe, ne, 'profile', '').forEach((row) => {
          if (row.op === 'add') add('add', '增加了「' + row.label + '」', [row]);
          else if (row.op === 'del') add('del', '删减了「' + row.label + '」', [row]);
          else add('edit', '修改了「' + row.label + '」', [row]);
        });
        /* 基本信息的附加项：附加信息 / 页眉标签 / 联系方式名称 / 小标题 / 求职意向标签 */
        const fieldPrefix = (k) => { const f = TYPES.profile.fields.find((x) => x.k === k); return f ? (f.prefix || f.label) : k; };
        const exText = (list) => (Array.isArray(list) ? list : []).map((x) => (txt(x.label) || '') + (txt(x.value) ? (txt(x.label) ? '：' : '') + txt(x.value) : '')).filter(Boolean).join('；') || '（无）';
        const lbText = (obj) => { const ks = obj && typeof obj === 'object' ? Object.keys(obj) : []; return ks.length ? ks.map((k) => fieldPrefix(k) + '叫「' + obj[k] + '」').join('；') : '（默认名称）'; };
        const loText = (list) => { const ar = Array.isArray(list) ? list : []; return ar.length ? ar.map(fieldPrefix).join('、') + ' 不显示小标题' : '（都显示小标题）'; };
        const bgText = (bd) => (bd && bd.text ? '「' + bd.text + '」' + (bd.color ? '（' + bd.color + '）' : '') : '（无）');
        [
          ['附加信息', exText(bp.extras), exText(bn.extras), '（无）'],
          ['页眉标签', bgText(bp.badge), bgText(bn.badge), '（无）'],
          ['联系方式的名称', lbText(bp.labels), lbText(bn.labels), '（默认名称）'],
          ['联系方式的小标题', loText(bp.labelOff), loText(bn.labelOff), '（都显示小标题）'],
          ['求职意向标签', txt(bp.headlineLabel) || '（无）', txt(bn.headlineLabel) || '（无）', '（无）']
        ].forEach((m) => {
          if (m[1] === m[2]) return;
          const wasEmpty = m[1] === m[3], nowEmpty = m[2] === m[3];
          const row = { op: wasEmpty ? 'add' : (nowEmpty ? 'del' : 'chg'), kind: 'text', label: '基本信息 · ' + m[0], before: m[1], after: m[2] };
          if (wasEmpty && !nowEmpty) add('add', '增加了「' + m[0] + '」', [row]);
          else if (nowEmpty) add('del', '删减了「' + m[0] + '」', [row]);
          else add('edit', '修改了「' + m[0] + '」', [row]);
        });
        return;
      }
      if (t.single) {
        const pe = (bp.entries && bp.entries[0]) || {}, ne = (bn.entries && bn.entries[0]) || {};
        const rows = editDiffEntryFields(pe, ne, bn.type, '');
        if (!rows.length) return;
        const hadBefore = !!txt(pe.text), hasAfter = !!txt(ne.text);
        if (!hadBefore && hasAfter) add('add', '增加了「' + editCut(nameN, 18) + '」的内容', rows);
        else if (hadBefore && !hasAfter) add('del', '删减了「' + editCut(nameN, 18) + '」的内容', rows);
        else add('edit', '修改了「' + editCut(nameN, 18) + '」', rows);
        return;
      }
      /* 多条目的部分 */
      const peAll = bp.entries || [], neAll = bn.entries || [];
      const m = editMatchEntries(bn.type, peAll, neAll);
      const byPrev = m.pairs.slice().sort((a, b) => a[0] - b[0]);
      const nextSeq = byPrev.map((x) => x[1]);
      const ordered = nextSeq.every((v, k) => k === 0 || nextSeq[k - 1] < v);
      if (m.pairs.length > 1 && !ordered) {
        const beforeNames = byPrev.map((x) => editEntryName(bp, peAll[x[0]], x[0])).join(' → ');
        const afterNames = m.pairs.slice().sort((a, b) => a[1] - b[1]).map((x) => editEntryName(bn, neAll[x[1]], x[1])).join(' → ');
        add('move', '调整了「' + editCut(nameN, 18) + '」里各条的先后顺序', [{ op: 'chg', kind: 'text', label: '「' + editCut(nameN, 12) + '」的条目顺序', before: beforeNames, after: afterNames }]);
      }
      m.pairs.forEach((pi) => {
        const pe = peAll[pi[0]] || {}, ne = neAll[pi[1]] || {};
        const rows = editDiffEntryFields(pe, ne, bn.type, '');
        if (!rows.length) return;
        const hadP = editEntryHasContent(bp, pe), hasN = editEntryHasContent(bn, ne);
        const en = editEntryName(bn, hasN ? ne : pe, pi[1]);
        if (!hadP && hasN) { add('add', '增加了「' + editCut(nameN, 14) + '」中的「' + en + '」', rows); return; }
        if (hadP && !hasN) { add('del', '删减了「' + editCut(nameN, 14) + '」中的「' + en + '」', rows); return; }
        const kinds = rows.map((r) => r.op);
        const allAdd = kinds.every((k) => k === 'add'), allDel = kinds.every((k) => k === 'del');
        if (allAdd) add('add', '增加了「' + editCut(nameN, 14) + '」中「' + en + '」的内容', rows);
        else if (allDel) add('del', '删减了「' + editCut(nameN, 14) + '」中「' + en + '」的内容', rows);
        else add('edit', '修改了「' + editCut(nameN, 14) + '」中的「' + en + '」', rows);
      });
      m.removed.forEach((ri) => { if (editEntryHasContent(bp, peAll[ri])) pendRemove.push({ bp: bp, bn: bn, e: peAll[ri], idx: ri }); });
      m.added.forEach((ai) => { if (editEntryHasContent(bn, neAll[ai])) pendAdd.push({ bn: bn, e: neAll[ai], idx: ai }); });
    });

    /* 删减了整块（按 prev 的顺序补在最后） */
    pb.forEach((b, i) => {
      if (usedP[i]) return;
      const nm = editBlockName(b);
      add('del', '删减了「' + editCut(nm, 18) + '」', editBlockRows(b).map((r) => ({ op: 'del', kind: 'text', label: r.label, before: r.text })));
    });

    /* 先后顺序（只比较前后都存在的部分） */
    const seqP = pairOrder.slice().sort((a, b) => a[0] - b[0]).map((x) => x[0]);
    const seqN = pairOrder.slice().sort((a, b) => a[1] - b[1]).map((x) => x[0]);
    if (seqP.length > 1 && seqP.join(',') !== seqN.join(',')) {
      const row = { op: 'chg', kind: 'text', label: '排列顺序', before: seqP.map((i) => editBlockName(pb[i])).join(' → '), after: seqN.map((i) => editBlockName(pb[i])).join(' → ') };
      if (foldPos && layoutItem) layoutItem.details.push(row);
      else add('move', '调整了各部分的先后顺序', [row]);
    }

    /* 跨部分移动的条目（内容完全一致才算移动，否则算删减 + 增加） */
    const moved = [];
    pendRemove.forEach((rm) => {
      if (rm.moved) return;
      for (let k = 0; k < pendAdd.length; k++) {
        const ad = pendAdd[k];
        if (ad.moved) continue;
        if (ad.bn.id === rm.bn.id) continue;
        if (sameJson(rm.e, ad.e)) { rm.moved = true; ad.moved = true; moved.push({ rm: rm, ad: ad }); break; }
      }
    });
    moved.forEach((mv) => {
      const nm = editEntryName(mv.ad.bn, mv.ad.e, mv.ad.idx);
      const src = editCut(editBlockName(mv.rm.bn), 14), dst = editCut(editBlockName(mv.ad.bn), 14);
      add('move', '把「' + nm + '」从「' + src + '」移到了「' + dst + '」', [{ op: 'chg', kind: 'prop', label: '所在位置', before: editBlockName(mv.rm.bn) + ' 第 ' + (mv.rm.idx + 1) + ' 条', after: editBlockName(mv.ad.bn) + ' 第 ' + (mv.ad.idx + 1) + ' 条' }]);
    });
    pendRemove.forEach((rm) => {
      if (rm.moved) return;
      const nm = editCut(editBlockName(rm.bn), 14), en = editEntryName(rm.bn, rm.e, rm.idx);
      add('del', '删减了「' + nm + '」中的「' + en + '」', editEntryRows(rm.bp, rm.e, '').map((r) => ({ op: 'del', kind: 'text', label: r.label, before: r.text })));
    });
    pendAdd.forEach((ad) => {
      if (ad.moved) return;
      const nm = editCut(editBlockName(ad.bn), 14), en = editEntryName(ad.bn, ad.e, ad.idx);
      add('add', '增加了「' + nm + '」中的「' + en + '」', editEntryRows(ad.bn, ad.e, '').map((r) => ({ op: 'add', kind: 'text', label: r.label, after: r.text })));
    });
    return items;
  }

  /* 弹窗：点开操作记录下面的简短说明后显示具体改动 */
  function editDetailHTML(d) {
    if (!d) return '';
    const tagOf = (op) => ({ add: '<span class="elog__tag elog__tag--add">新增</span>', del: '<span class="elog__tag elog__tag--del">删减</span>', chg: '<span class="elog__tag elog__tag--edit">修改</span>' })[op] || '';
    const val = (v, empty) => (v == null || v === '' ? empty : String(v));
    if (d.kind === 'prop') {
      return '<div class="elog__prop"><span class="elog__k">' + esc(d.label || '') + '</span>' +
        '<span class="elog__old">' + esc(val(d.before, '（无）')) + '</span><span class="elog__arrow">→</span>' +
        '<span class="elog__new">' + esc(val(d.after, '（无）')) + '</span></div>';
    }
    if (d.op === 'add') return '<div class="elog__blk"><div class="elog__blk-h">' + tagOf('add') + esc(d.label || '') + '</div><div class="elog__txt elog__txt--new">' + esc(d.after || '') + '</div></div>';
    if (d.op === 'del') return '<div class="elog__blk"><div class="elog__blk-h">' + tagOf('del') + esc(d.label || '') + '</div><div class="elog__txt elog__txt--old">' + esc(d.before || '') + '</div></div>';
    return '<div class="elog__blk"><div class="elog__blk-h">' + tagOf('chg') + esc(d.label || '') + '</div><div class="elog__cols">' +
      '<div><div class="elog__col-h">修改前</div><div class="elog__txt elog__txt--old">' + esc(val(d.before, '（空）')) + '</div></div>' +
      '<div><div class="elog__col-h">修改后</div><div class="elog__txt elog__txt--new">' + esc(val(d.after, '（空）')) + '</div></div></div></div>';
  }
  function openEditlogModal(idx) {
    const row = editlogShown[idx];
    if (!row || !editlogModal) return;
    const ed = row.ed, en = row.entry;
    const titleEl = $('#editlog-title'), subEl = $('#editlog-sub'), whenEl = $('#editlog-when');
    if (titleEl) titleEl.textContent = ed.text || '具体改动';
    if (subEl) subEl.textContent = 'Agent' + (en.agentName ? '「' + en.agentName + '」' : '') + ' 执行 ' + (en.name || '操作') + (en.ok === false ? '（失败）' : '') + ' 时做的改动' + ((ed.details || []).length ? '：下面是具体改动的文字或排版。' : '。');
    const details = ed.details || [];
    if (editlogBody) editlogBody.innerHTML = details.length ? details.map(editDetailHTML).join('') : '<div class="elog__none">这一步只调整了结构，没有改动具体文字。</div>';
    if (whenEl) whenEl.textContent = en.at ? ('记录时间 ' + new Date(en.at).toTimeString().slice(0, 8)) : '';
    editlogModal.hidden = false;
    const c = $('#editlog-close'); if (c && c.focus) c.focus();
  }
  function closeEditlogModal() { if (editlogModal && !editlogModal.hidden) editlogModal.hidden = true; }

  /* Agent 通过 window.Qingjian.* 或 postMessage 调用的每个接口，在已接入的会话里记一步操作（「接口」页实时显示）。
   * 调用前后各拍一份当前简历快照并对比出「具体改动」；applyOps 内部会再调 api.*，用 agentCallDepth 保证只记最外层一步。 */
  let agentCallDepth = 0;
  Object.keys(api).forEach((k) => {
    if (k === 'on' || k === 'off' || k === 'connect' || k === 'disconnect' || typeof api[k] !== 'function') return;
    const orig = api[k];
    api[k] = function () {
      const outer = agentCallDepth === 0;
      const sess = agentSession;
      let prev = null;
      if (outer && sess) { try { prev = agentSnapDoc(); } catch (e) { prev = null; } }
      agentCallDepth++;
      let out;
      try { out = orig.apply(null, arguments); } finally { agentCallDepth--; }
      if (outer) {
        if (out && typeof out.then === 'function') {
          out.then((res) => {
            if (agentSession !== sess) return;
            const okFlag = !(res && typeof res === 'object' && res.ok === false);
            let edits = [];
            if (okFlag && prev) { try { edits = agentDiffEdits(prev, agentSnapDoc()); } catch (e) { edits = []; } }
            try { agentNote(k, okFlag, edits); } catch (e) { /* 忽略日志异常 */ }
          }, () => {
            if (agentSession !== sess) return;
            try { agentNote(k, false, []); } catch (e) { /* 忽略日志异常 */ }
          });
        } else {
          try {
            const okFlag = !(out && typeof out === 'object' && out.ok === false);
            let edits = [];
            if (agentSession && okFlag && prev) { try { edits = agentDiffEdits(prev, agentSnapDoc()); } catch (e) { edits = []; } }
            agentNote(k, okFlag, edits);
          } catch (e) { /* 忽略日志异常 */ }
        }
      }
      return out;
    };
  });

  const RESERVED = { on: 1, off: 1 };

  function handleAgentMessage(ev) {
    const msg = ev.data;
    if (!msg || typeof msg !== 'object' || msg.source !== 'qingjian-agent' || typeof msg.action !== 'string') return;
    let res;
    try {
      const fn = api[msg.action];
      if (typeof fn !== 'function' || RESERVED[msg.action]) {
        res = fail('未知操作：' + msg.action);
      } else {
        const args = Array.isArray(msg.payload) ? msg.payload : (msg.payload === undefined ? [] : [msg.payload]);
        const out = fn.apply(null, args);
        res = out && typeof out === 'object' && typeof out.ok === 'boolean' ? out : { ok: true, data: out };
      }
    } catch (e) {
      res = fail(e && e.message ? e.message : e);
    }
    const reply = Object.assign({ source: 'qingjian', id: msg.id == null ? null : msg.id }, res);
    try { (ev.source || window).postMessage(reply, '*'); } catch (e) { window.postMessage(reply, '*'); }
  }

  /* ---------- 元素引用 ---------- */

  let resumeSelect, btnUndo, btnRedo, outline, addChips, paneContent, paneStyle, paneCheck, paneAgent;
  let agentJson, agentSpec, agentMsg, agentLink, agentSkillUrl;
  let paper, sheetWrap, breaks, canvas, statusEl, pageInfo, zoomLabel, printStyle, customCssEl;
  let modal, modalTitle, modalMsg, modalInput, modalOk, modalCancel, toastEl, fileImport, filePhoto;
  let historyModal, historyList, historyCount, historyClose, historyBadge;

  /* ---------- 事件绑定 ---------- */

  function bind() {
    resumeSelect.addEventListener('change', () => switchResume(resumeSelect.value));

    $('#btn-theme').addEventListener('click', () => {
      setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
    });

    if (darkQuery) {
      const onSys = () => { if (ui.theme !== 'dark' && ui.theme !== 'light') bootTheme(); };
      if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSys);
      else if (darkQuery.addListener) darkQuery.addListener(onSys);
    }

    $('#docswitch-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      const pop = $('#docswitch-pop');
      setDocMenu(pop.hidden);
      if (!pop.hidden) {
        const on = $('.docitem.is-on', pop);
        if (on) on.focus();
      }
    });

    $('#doc-list').addEventListener('click', (e) => {
      const item = e.target.closest('[data-doc-id]');
      if (!item) return;
      setDocMenu(false);
      if (item.dataset.docId !== current().id) switchResume(item.dataset.docId);
    });

    $('#docswitch-pop').addEventListener('click', (e) => {
      const a = e.target.closest('[data-doc]');
      if (!a) return;
      setDocMenu(false);
      const k = a.dataset.doc;
      if (k === 'new') newResume();
      else if (k === 'dup') dupResume();
      else if (k === 'rename') renameResume();
      else if (k === 'del') delResume();
    });

    document.addEventListener('click', (e) => {
      if (!(e.target instanceof Element) || !e.target.closest('#docswitch')) setDocMenu(false);
    });

    btnUndo.addEventListener('click', () => stepHistory(-1));
    btnRedo.addEventListener('click', () => stepHistory(1));

    $('#btn-sample').addEventListener('click', () => {
      const r = current();
      openModal({ title: '填入示例', message: '将用示例内容替换当前简历的全部模块内容（样式保留），可以用「撤销」恢复。', okText: '填入示例' }).then((v) => {
        if (!v) return;
        r.blocks = sampleResume().blocks;
        r.sample = true;
        ui.selected = '';
        changed(true);
        toast('已填入示例内容');
      });
    });

    $('#btn-import').addEventListener('click', () => fileImport.click());
    $('#btn-export').addEventListener('click', exportJson);
    $('#btn-history').addEventListener('click', openHistoryModal);
    $('#btn-print').addEventListener('click', openExportModal);
    const resumeMode = $('#resume-mode');
    if (resumeMode) resumeMode.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mode]');
      if (!btn) return;
      const mode = btn.dataset.mode === 'canvas' ? 'canvas' : 'blocks';
      if (mode === 'canvas') {
        if (canvasOn()) return;
        if (switchResumeMode('canvas')) toast('已切到原版还原：拖动元素、双击文字即可修改');
      } else {
        if (!canvasOn()) return;
        if (switchResumeMode('blocks')) toast('已切到模块编辑：可拖动模块排序，在「样式」页换模板');
        else toast('这份简历没有识别出可编辑模块，可继续逐元素编辑');
      }
    });

    const btnFree = $('#btn-free');
    if (btnFree) btnFree.addEventListener('click', () => {
      const s = current().style;
      if (s.layout === 'free') {
        s.layout = 'one';
        markEdited();
        changed(true);
        toast('已退出自由拖拽，切回单栏');
      } else {
        if (canvasOn()) {
          // 自由拖拽作用在模块上：先离开原版还原，并确保纸上是模块 DOM 再量坐标
          if (!exitCanvasMode()) { toast('这份简历没有识别出可编辑模块，无法进入自由拖拽'); return; }
          markEdited();
          ensureSelected();
          renderPreview();
        }
        convertToFree();
        s.layout = 'free';
        markEdited();
        changed(true);
        toast('自由拖拽已开启：按住纸上任意模块拖动，拖右下角改宽度，方向键微调');
      }
    });

    fileImport.addEventListener('change', () => {
      const f = fileImport.files && fileImport.files[0];
      fileImport.value = '';
      if (f) importFile(f);
    });

    /* 把 PDF / TXT / JSON 直接拖到预览区即可导入简历 */
    canvas.addEventListener('dragover', (e) => {
      if (dragId != null || listDrag) return;
      const dt = e.dataTransfer;
      if (!dt || !Array.prototype.some.call(dt.types || [], (x) => x === 'Files')) return;
      e.preventDefault();
      dt.dropEffect = 'copy';
      canvas.classList.add('is-filedrop');
    });
    canvas.addEventListener('dragleave', (e) => {
      if (e.target === canvas) canvas.classList.remove('is-filedrop');
    });
    canvas.addEventListener('drop', (e) => {
      canvas.classList.remove('is-filedrop');
      if (dragId != null || listDrag) return;
      const files = e.dataTransfer && e.dataTransfer.files;
      if (!files || !files.length) return;
      e.preventDefault();
      importFile(files[0]);
    });

    filePhoto.addEventListener('change', () => {
      const f = filePhoto.files && filePhoto.files[0];
      filePhoto.value = '';
      if (f) uploadPhoto(f);
    });

    $$('.tab').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
    $$('[data-mobile-tab]').forEach((b) => b.addEventListener('click', () => setMobile(b.dataset.mobileTab)));

    outline.addEventListener('click', (e) => {
      const item = e.target.closest('[data-sort-id]');
      if (!item) return;
      const oldId = item.dataset.sortId;
      let b = blockById(oldId);
      const act = e.target.closest('[data-act]');
      if (canvasOn()) {
        // 原版还原模式下点左侧模块 / 按钮：先切到模块编辑，再执行原操作
        const oldType = b ? b.type : '';
        const ready = hasMeaningfulBlocks(current());
        if (!exitCanvasMode()) { toast('这份简历没有识别出可编辑模块，可继续逐元素编辑'); return; }
        markEdited();
        b = blockById(oldId) || (current().blocks.find((x) => x.type === oldType));
        renderPreview();
        renderOutline();
        renderEditor();
        paintSelection();
        if (!b) return;
        if (!act || !ready) {
          select(b.id, false, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, mode: selMode });
          return;
        }
        const a0 = act.dataset.act;
        if (a0 === 'up') moveInZone(b, -1);
        else if (a0 === 'down') moveInZone(b, 1);
        else if (a0 === 'vis') { b.visible = !b.visible; markEdited(); changed(true); }
        else if (a0 === 'del' && b.type !== 'profile') {
          openModal({ title: '删除模块', message: '确定删除「' + (b.title || TYPES[b.type].label) + '」及其中的内容吗？', okText: '删除' }).then((v) => {
            if (!v) return;
            const cur = current();
            cur.blocks = cur.blocks.filter((x) => x.id !== b.id);
            if (ui.selected === b.id) ui.selected = '';
            markEdited();
            changed(true);
          });
        }
        return;
      }
      if (!b) return;
      if (!act) {
        select(b.id, false, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, mode: selMode });
        return;
      }
      const a = act.dataset.act;
      if (a === 'up') moveInZone(b, -1);
      else if (a === 'down') moveInZone(b, 1);
      else if (a === 'vis') { b.visible = !b.visible; markEdited(); changed(true); }
      else if (a === 'del' && b.type !== 'profile') {
        openModal({ title: '删除模块', message: '确定删除「' + (b.title || TYPES[b.type].label) + '」及其中的内容吗？', okText: '删除' }).then((v) => {
          if (!v) return;
          const cur = current();
          cur.blocks = cur.blocks.filter((x) => x.id !== b.id);
          if (ui.selected === b.id) ui.selected = '';
          markEdited();
          changed(true);
        });
      }
    });

    addChips.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-add]');
      if (chip) addBlock(chip.dataset.add);
    });

    $('#btn-multi').addEventListener('click', () => {
      selMode = !selMode;
      if (!selMode) { selIds = []; selAnchor = ''; }
      renderOutline();
      renderEditor();
      paintSelection();
      if (selMode) toast('多选模式：点模块即可勾选，也可在纸张空白处拖拽框选');
    });

    $('#selbar').addEventListener('click', (e) => {
      const act = e.target.closest('[data-sel]');
      if (!act) return;
      const a = act.dataset.sel;
      if (a === 'del') deleteSelected();
      else if (a === 'clear') { clearMulti(); }
      else if (a === 'all') {
        const r = current();
        selIds = r.blocks.filter((b) => b.type !== 'profile').map((b) => b.id);
        selAnchor = selIds[0] || '';
        if (!ui.selected || selIds.indexOf(ui.selected) < 0) ui.selected = selIds[0] || '';
        renderOutline();
        renderEditor();
        paintSelection();
      }
    });

    paneContent.addEventListener('input', (e) => {
      const el = e.target;
      const b = blockById(ui.selected);
      if (!b) return;
      if (el.dataset.key) {
        const entry = b.entries[Number(el.dataset.entry)];
        if (!entry) return;
        entry[el.dataset.key] = el.value;
        const card = el.closest('.card');
        if (card) {
          const nm = $('.card__name', card);
          if (nm) nm.textContent = entryTitle(TYPES[b.type], entry);
        }
      } else if (el.hasAttribute('data-block-title')) {
        b.title = el.value;
        const tt = $('.ehead__title', paneContent);
        if (tt) tt.textContent = b.title || TYPES[b.type].label;
        const item = $('.item[data-sort-id="' + b.id + '"] .item__name', outline);
        if (item) item.textContent = b.title || TYPES[b.type].label;
      } else if (el.dataset.blockStyle === 'gapTop') {
        (b.style || (b.style = defaultBlockStyle())).gapTop = Number(el.value) || 0;
      } else if (el.hasAttribute('data-photo-size')) {
        current().style.photoSize = Number(el.value) || 90;
        const out = $('[data-photo-out]', paneContent);
        if (out) out.textContent = current().style.photoSize + 'px';
      } else if (el.hasAttribute('data-profile-badge')) {
        const badgeText = el.value.trim().slice(0, 8);
        if (badgeText) b.badge = sanitizeBadge({ text: badgeText, color: b.badge ? b.badge.color : '' });
        else delete b.badge;
      } else if (el.hasAttribute('data-profile-extras')) {
        const list = el.value.split(/\r?\n/).map((line) => {
          const s = line.trim();
          if (!s) return null;
          const m = /^([^：:]{1,8})\s*[：:]\s*(.*)$/.exec(s);
          return m ? { label: m[1].trim(), value: m[2].trim() } : { label: s.slice(0, 8), value: '' };
        }).filter(Boolean);
        const ex = sanitizeExtras(list);
        if (ex.length) b.extras = ex; else delete b.extras;
      } else if (el.hasAttribute('data-profile-headline-label')) {
        const hl = el.value.trim().slice(0, 6);
        if (hl) b.headlineLabel = hl; else delete b.headlineLabel;
      } else {
        return;
      }
      markEdited();
      changed(false);
    });

    paneContent.addEventListener('change', (e) => {
      const el = e.target;
      const b = blockById(ui.selected);
      if (!b) return;
      if (el.hasAttribute('data-block-zone')) {
        if (ZONES.indexOf(el.value) < 0) return;
        b.zone = el.value;
      } else if (el.dataset.blockStyle === 'title') {
        (b.style || (b.style = defaultBlockStyle())).title = el.value;
      } else {
        return;
      }
      markEdited();
      changed(true);
    });

    paneContent.addEventListener('click', (e) => {
      const ms = e.target.closest('[data-mode-switch]');
      if (ms) {
        const want = ms.dataset.modeSwitch === 'canvas' ? 'canvas' : 'blocks';
        if (switchResumeMode(want)) toast(want === 'canvas' ? '已切到原版还原：拖动元素、双击文字即可修改' : '已切到模块编辑：可拖动模块排序，在「样式」页换模板');
        else toast('这份简历没有识别出可编辑模块，可继续逐元素编辑');
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) { editorAct(act.dataset.act, act); return; }
      const top = e.target.closest('.ehead__top');
      if (top) {
        const t2 = $('.ehead__title', top);
        if (t2) editorAct('efold', t2);
        return;
      }
      const head = e.target.closest('.card__head');
      if (head && !e.target.closest('.card__acts')) {
        const nm = $('.card__name', head);
        if (nm) editorAct('entry-fold', nm);
      }
    });

    paneStyle.addEventListener('input', (e) => {
      const el = e.target;
      if (el.dataset.decoKey || el.dataset.style) leaveCanvasForStyleInput();
      if (el.dataset.decoKey) {
        const s0 = current().style;
        const d = (s0.decos || []).find((x) => x.id === el.dataset.deco);
        if (!d) return;
        const key = el.dataset.decoKey;
        d[key] = (key === 'color' || key === 'ink') ? el.value : Number(el.value);
        const out = $('[data-deco-out="' + d.id + ':' + key + '"]', paneStyle);
        if (out && el.type === 'range') out.textContent = el.value + (el.dataset.unit || '');
        const card = el.closest('.deco');
        const dot = card ? $('.deco__dot', card) : null;
        if (dot) dot.style.background = d.color;
        changed(false);
        return;
      }
      const k = el.dataset.style;
      if (!k) return;
      const s = current().style;
      s[k] = el.type === 'range' ? Number(el.value) : el.value;
      const out = $('[data-out="' + k + '"]', paneStyle);
      if (out) out.textContent = rangeText(k, el.value, el.dataset.unit || '');
      changed(false);
    });

    let catDrag = null;
    paneStyle.addEventListener('pointerdown', (e) => {
      const bar = e.target.closest('.tpl-cats');
      if (!bar || e.button !== 0 || bar.scrollWidth <= bar.clientWidth + 1) return;
      catDrag = { bar: bar, x: e.clientX, left: bar.scrollLeft, id: e.pointerId, moved: false };
    });
    window.addEventListener('pointermove', (e) => {
      if (!catDrag || e.pointerId !== catDrag.id) return;
      const dx = e.clientX - catDrag.x;
      if (!catDrag.moved) {
        if (Math.abs(dx) < 4) return;
        catDrag.moved = true;
        catDrag.bar.classList.add('is-grab');
      }
      catDrag.bar.scrollLeft = catDrag.left - dx;
      updateCatHint();
      e.preventDefault();
    });
    const endCatDrag = () => {
      if (!catDrag) return;
      if (catDrag.moved) catMovedAt = Date.now();
      catDrag.bar.classList.remove('is-grab');
      catDrag = null;
    };
    window.addEventListener('pointerup', endCatDrag);
    window.addEventListener('pointercancel', endCatDrag);
    paneStyle.addEventListener('scroll', updateCatHint, true);
    window.addEventListener('resize', updateCatHint);

    paneStyle.addEventListener('click', (e) => {
      const cat = e.target.closest('[data-tpl-cat]');
      const tpl = e.target.closest('[data-tpl]');
      const set = e.target.closest('[data-style-set]');
      const sw = e.target.closest('[data-color-key]');
      const spBtn = e.target.closest('.subnav__btn[data-sp]');
      const addDeco = e.target.closest('[data-deco-add]');
      const actDeco = e.target.closest('[data-deco-act]');
      const swDeco = e.target.closest('[data-deco-color]');
      const openDeco = e.target.closest('[data-deco-open]');
      const freeAct = e.target.closest('[data-free-act]');
      const rNow = current();
      const s = rNow.style;
      if (e.target.closest('[data-style-to-blocks]')) {
        if (switchResumeMode('blocks')) toast('已切到模块编辑：可拖动模块排序、套用模板');
        else toast('这份简历没有识别出可编辑模块');
        return;
      }
      if (freeAct) {
        if (freeAct.dataset.freeAct === 'arrange') {
          autoArrangeFree();
          toast('已按顺序重新整理模块位置');
        }
        return;
      }
      if (spBtn) {
        ui.sp = spBtn.dataset.sp === 'element' ? 'element' : 'layout';
        saveUi();
        paneStyle.scrollTop = 0;
        renderStyle();
        return;
      }
      if (cat) {
        if (Date.now() - catMovedAt < 300) return;
        ui.tplCat = cat.dataset.tplCat;
        saveUi();
        renderStyle();
        return;
      }
      if (addDeco) {
        const kind = addDeco.dataset.decoAdd;
        const keep = paneStyle.scrollTop;
        if ((kind === 'side' || kind === 'header') && (s.decos || []).some((d) => d.kind === kind)) {
          toast(YJ_T('已经有一个{0}了', [YJ_T(DECO_KINDS[kind].label)]));
          return;
        }
        if ((s.decos || []).length >= DECO_LIMIT) {
          toast('装饰最多 ' + DECO_LIMIT + ' 个，先删掉一些吧');
          return;
        }
        s.decos = (s.decos || []).concat([Object.assign(defaultDeco(kind), { color: s.accent })]);
        ui.decoOpen = s.decos[s.decos.length - 1].id;
        saveUi();
        changed(true);
        paneStyle.scrollTop = keep;
        return;
      }
      if (actDeco) {
        const card = actDeco.closest('[data-deco]');
        const id = actDeco.dataset.deco || (card ? card.dataset.deco : '');
        const i = (s.decos || []).findIndex((d) => d.id === id);
        if (i < 0) return;
        const kind = actDeco.dataset.decoAct;
        const keep = paneStyle.scrollTop;
        if (kind === 'del') { s.decos.splice(i, 1); if (ui.decoOpen === id) ui.decoOpen = ''; }
        else if (kind === 'on') s.decos[i].on = !s.decos[i].on;
        else if (kind === 'set') s.decos[i][actDeco.dataset.decoKey] = actDeco.dataset.value;
        saveUi();
        changed(true);
        paneStyle.scrollTop = keep;
        return;
      }
      if (swDeco) {
        const card = swDeco.closest('[data-deco]');
        const d = (s.decos || []).find((x) => x.id === (card ? card.dataset.deco : ''));
        if (!d) return;
        d.color = swDeco.dataset.decoColor;
        $$('[data-deco-color]', card).forEach((b) => b.classList.toggle('is-on', b.dataset.decoColor === d.color));
        const input = $('input[type="color"]', card);
        if (input) input.value = d.color;
        const dot = $('.deco__dot', card);
        if (dot) dot.style.background = d.color;
        changed(false);
        return;
      }
      if (openDeco) {
        const keep = paneStyle.scrollTop;
        const id = openDeco.dataset.decoOpen;
        ui.decoOpen = ui.decoOpen === id ? '' : id;
        saveUi();
        renderStyle();
        paneStyle.scrollTop = keep;
        return;
      }
      if (!tpl && !set && !sw) return;
      const tplStyle = tpl ? templateStyleFor(tpl.dataset.tpl) : null;
      if (tpl && !tplStyle) return;
      // 原版还原下改样式 / 模板：自动切到模块编辑，内容来自自动识别的模块
      let exited = false;
      if (canvasOn()) {
        if (!exitCanvasMode()) {
          toast('这份简历识别不出可编辑模块，暂时无法套用样式 / 模板');
          return;
        }
        exited = true;
        markEdited();
        ensureSelected();
        renderPreview();
      }
      let fitInfo = null;
      if (tplStyle) {
        rNow.style = styleWithDefaults(tplStyle);
        rNow.zoneManual = false;
        if (tpl.dataset.tpl === ORIGIN_ID && rNow.canvas && rNow.canvas.elements && rNow.canvas.elements.length) applyOriginLayout(rNow, rNow.canvas.elements);
        else adaptZonesForLayout(rNow, true);
        // 导入的旧简历换站内模板：内容太长时自动压缩字号 / 间距，保持一页
        if (tpl.dataset.tpl !== ORIGIN_ID) fitInfo = autoFitTemplate(rNow);
      } else if (set) {
        const key = set.dataset.styleSet;
        if (key === 'layout' && set.dataset.value === 'free' && s.layout !== 'free') convertToFree();
        const beforeLayout = s.layout;
        s[key] = NUMERIC_STYLE_KEYS.indexOf(key) >= 0 ? Number(set.dataset.value) : set.dataset.value;
        if (key === 'layout' && s.layout !== beforeLayout) {
          rNow.zoneManual = false;
          adaptZonesForLayout(rNow, true);
        }
      } else {
        s[sw.dataset.colorKey] = sw.dataset.color;
      }
      changed(true);
      const tplName = tpl ? (tpl.dataset.tpl === ORIGIN_ID ? ORIGIN_NAME : ((TEMPLATES.find((x) => x.id === tpl.dataset.tpl) || {}).name || '')) : '';
      const fitNote = fitInfo ? YJ_T('；内容较长，已自动微调字号 / 间距保持一页') : '';
      const tplNameT = YJ_T(tplName);
      if (exited) toast(tplStyle ? YJ_T('已套用模板「{0}」：内容保持不变，已切到模块编辑{1}', [tplNameT, fitNote]) : YJ_T('已切到模块编辑并应用样式'));
      else if (tpl && tpl.dataset.tpl === ORIGIN_ID) toast(YJ_T('已切回「{0}」：{1}', [YJ_T(ORIGIN_NAME), YJ_T(originOf(current()).desc || '')]));
      else if (tplStyle && fitInfo) toast(YJ_T('已套用模板「{0}」{1}', [tplNameT, fitNote]));
    });

    paneCheck.addEventListener('click', (e) => {
      const go = e.target.closest('[data-goto]');
      if (go && blockById(go.dataset.goto)) select(go.dataset.goto, true);
    });

    paneAgent.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-agent]');
      if (!btn) return;
      const a = btn.dataset.agent;
      const copied = (done) => toast(done ? '已复制到剪贴板' : '复制失败，请手动选择文本复制');
      if (a === 'handoff-open') {
        hoOpen();
      } else if (a === 'apply') {
        const res = apiImportJSON(agentJson.value);
        if (res.ok) {
          renderAgent();
          agentMsg.textContent = res.warnings && res.warnings.length ? '已应用，提示：' + res.warnings.join('；') : '已应用。';
          toast('已应用修改');
        } else {
          agentMsg.textContent = '应用失败：' + res.error;
          toast('JSON 有误，未应用');
        }
      } else if (a === 'refresh') {
        renderAgent();
      } else if (a === 'copy-json') {
        copyText(agentJson.value).then(copied);
      } else if (a === 'copy-spec') {
        copyText(buildSpec()).then(copied);
      } else if (a === 'copy-prompt') {
        copyText(buildSpec() + '\n\n' + YJ_T('--- 请根据以上接口，帮我生成一份简历 JSON。 我的情况：') + '\n').then(copied);
      } else if (a === 'download-schema') {
        downloadText('yejian-resume.schema.json', JSON.stringify(buildSchema(), null, 2), 'application/json');
      } else if (a === 'copy-skill-url') {
        copyText(apiGetSkillUrl()).then(copied);
      } else if (a === 'copy-connect' || a === 'copy-install') {
        copyText(buildAgentPrompt()).then((done) => toast(done ? '已复制接入指令：粘贴给你的 Agent 即可实时接入' : '复制失败，请手动选择文本复制'));
      } else if (a === 'copy-import-adapt') {
        copyText(buildImportAdaptPrompt()).then((done) => toast(done ? '已复制旧简历适配指令：粘贴给你的 Agent 即可' : '复制失败，请手动选择文本复制'));
      } else if (a === 'download-skill') {
        fetch(apiGetSkillUrl()).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then((t) => downloadText('SKILL.md', t, 'text/markdown;charset=utf-8')).catch(() => toast('下载失败，请直接复制 Skill 地址'));
      } else if (a === 'make-link') {
        try { agentLink.value = apiShareLink(); } catch (err) { toast(YJ_T('生成链接失败：{0}', [YJ_T(err.message)])); }
      } else if (a === 'copy-link') {
        if (!agentLink.value) {
          try { agentLink.value = apiShareLink(); } catch (err) { toast(YJ_T('生成链接失败：{0}', [YJ_T(err.message)])); return; }
        }
        copyText(agentLink.value).then(copied);
      }
    });

    canvas.addEventListener('click', (e) => {
      if (suppressClick) return;
      const el = e.target.closest('.r-block');
      if (el) select(el.dataset.blockId, true, { ctrl: e.ctrlKey || e.metaKey, shift: e.shiftKey, mode: selMode });
    });

    paper.addEventListener('pointerdown', onPaperPointerDown);
    // 画布元素：选中 / 拖动 / 原地改字
    paper.addEventListener('pointerdown', onCanvasPointerDown, true);
    paper.addEventListener('pointermove', onCanvasPointerMove);
    paper.addEventListener('pointerup', onCanvasPointerUp);
    paper.addEventListener('pointercancel', onCanvasPointerUp);
    paper.addEventListener('dblclick', onCanvasDblClick);
    paper.addEventListener('keydown', onCanvasKeyDown);
    paper.addEventListener('focusout', onCanvasFocusOut);
    paneContent.addEventListener('input', onCanvasInspectorInput);
    paneContent.addEventListener('click', onCanvasInspectorInput);
    document.addEventListener('pointerdown', onListPointerDown);
    document.addEventListener('click', blockListClick, true);
    window.addEventListener('pointermove', onListPointerMove);
    window.addEventListener('pointerup', onListPointerUp);
    window.addEventListener('pointercancel', onListPointerCancel);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    $('#zoom-in').addEventListener('click', () => {
      ui.fit = false;
      ui.zoom = Math.min(1.6, Math.round((ui.zoom + 0.1) * 10) / 10);
      saveUi();
      layoutSheet();
    });
    $('#zoom-out').addEventListener('click', () => {
      ui.fit = false;
      ui.zoom = Math.max(0.4, Math.round((ui.zoom - 0.1) * 10) / 10);
      saveUi();
      layoutSheet();
    });
    $('#zoom-fit').addEventListener('click', () => {
      ui.fit = true;
      saveUi();
      layoutSheet();
    });

    modal.addEventListener('mousedown', (e) => { if (e.target === modal && !modal.hidden) modalCancel.click(); });

    // 操作记录下面的「具体改动」：点某条简短说明 → 弹出窗口看具体改动的文字 / 排版
    const agentLogEl = $('#agent-log');
    if (agentLogEl) {
      agentLogEl.addEventListener('click', (e) => {
        const t = e.target instanceof Element ? e.target.closest('[data-elog]') : null;
        if (t) openEditlogModal(Number(t.dataset.elog));
      });
    }
    editlogModal = $('#editlog-modal');
    editlogBody = $('#editlog-body');
    if (editlogModal) {
      editlogModal.addEventListener('mousedown', (e) => { if (e.target === editlogModal) closeEditlogModal(); });
      editlogModal.addEventListener('click', (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (t && (t.closest('#editlog-close') || t.closest('#editlog-ok'))) closeEditlogModal();
      });
    }

    statusEl.addEventListener('click', openHistoryModal);
    if (historyModal) {
      historyModal.addEventListener('mousedown', (e) => { if (e.target === historyModal) closeHistoryModal(); });
      historyModal.addEventListener('click', (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (!t) return;
        if (t.closest('#history-close')) { closeHistoryModal(); return; }
        if (t.closest('#history-save')) {
          const res = saveVersionNow('');
          if (res.ok) {
            toast(res.duplicated ? '当前内容与已有版本一致，无需重复保存' : '已把当前内容存为一版');
            renderHistoryModal();
          } else toast(YJ_T(res.error || '保存版本失败'));
          return;
        }
        if (t.closest('#history-clear')) {
          if (!histItems.length) { toast('还没有可清空的版本记录'); return; }
          closeHistoryModal();
          openModal({ title: '清空版本记录', message: '将删除本机保存的全部自动存档（当前简历不受影响），确定清空吗？', okText: '清空', cancelText: '取消' }).then((yes) => {
            if (!yes) { openHistoryModal(); return; }
            clearHistoryStore();
            openHistoryModal();
            toast('已清空版本记录');
          });
          return;
        }
        const restoreBtn = t.closest('[data-hist-restore]');
        if (restoreBtn) {
          const id = restoreBtn.dataset.histRestore;
          closeHistoryModal();
          const res = restoreHistoryItem(id);
          if (res.ok) toast('已恢复到 ' + res.label + ' 的版本');
          else toast(YJ_T(res.error || '恢复失败'));
        }
      });
    }

    // 导出 PDF 弹窗：文件名 / 彩色或灰度 / 预览 / 打开打印窗口
    if (exportModal) {
      const expNameIn = $('#exp-name', exportModal);
      exportModal.addEventListener('mousedown', (e) => { if (e.target === exportModal) closeExportModal(); });
      exportModal.addEventListener('click', (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (!t) return;
        if (t.closest('#export-close')) { closeExportModal(); return; }
        if (t.closest('#export-go')) { doExportPrint(); return; }
        const seg = t.closest('.exp__segbtn');
        if (seg) {
          exportColor = seg.dataset.expColor === 'gray' ? 'gray' : 'color';
          $$('.exp__segbtn', exportModal).forEach((b) => {
            const on = b.dataset.expColor === exportColor;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          renderExportPreview();
        }
      });
      if (expNameIn) expNameIn.addEventListener('input', () => { exportName = expNameIn.value; syncExportUI(); });
      const expPaperSel = $('#exp-paper', exportModal);
      if (expPaperSel) {
        expPaperSel.innerHTML = EXPORT_PAPERS.map((p) => '<option value="' + p.id + '">' + YJ_T(p.label) + ' · ' + p.w + ' × ' + p.h + ' mm</option>').join('');
        expPaperSel.addEventListener('change', () => { exportPaper = expPaperSel.value; updateExportPaperUI(); renderExportPreview(); });
      }
      window.addEventListener('resize', () => { if (exportModal && !exportModal.hidden) renderExportPreview(); });
    }
    // 直接按 Ctrl+P / 浏览器菜单打印时也走同一套清理（文档标题换成简历文件名），避免站点名写进 PDF
    window.addEventListener('beforeprint', () => { if (!expPrint) preparePrint(); });
    window.addEventListener('afterprint', finishPrint);

    // 一键交托给 AI 弹窗
    const handoffModal = $('#handoff-modal');
    if (handoffModal) {
      handoffModal.addEventListener('mousedown', (e) => { if (e.target === handoffModal) hoClose(); });
      handoffModal.addEventListener('click', (e) => {
        const t = e.target instanceof Element ? e.target : null;
        if (!t) return;
        if (t.closest('#handoff-close') || t.closest('#ho-cancel')) { hoClose(); return; }
        if (t.closest('#ho-go')) { hoGo(); return; }
        const card = t.closest('[data-ho-agent]');
        if (card) {
          hoSelected = card.dataset.hoAgent;
          $$('.ho__agent', handoffModal).forEach((b) => {
            const on = b.dataset.hoAgent === hoSelected;
            b.classList.toggle('is-on', on);
            b.setAttribute('aria-checked', on ? 'true' : 'false');
          });
          return;
        }
        const act = t.closest('[data-ho]');
        if (!act) return;
        const what = act.dataset.ho;
        if (what === 'retry') { hoResetUI(true); hoRefresh(); }
        else if (what === 'copy-brief') copyText(hoLastBrief || '').then((done) => toast(done ? '已复制待命指令' : '复制失败，请手动选择文本复制'));
        else if (what === 'copy-harness') hoHarnessHandoff();
        else if (what === 'copy-codex') hoCodexHandoff();
        else if (what === 'close') hoClose();
      });
    }

    document.addEventListener('keydown', (e) => {
      const hModal = $('#handoff-modal');
      if (editlogModal && !editlogModal.hidden && e.key === 'Escape') { e.preventDefault(); closeEditlogModal(); return; }
      if (hModal && !hModal.hidden && e.key === 'Escape') { e.preventDefault(); hoClose(); return; }
      if (exportModal && !exportModal.hidden && e.key === 'Escape') { e.preventDefault(); closeExportModal(); return; }
      if (historyModal && !historyModal.hidden && e.key === 'Escape') { e.preventDefault(); closeHistoryModal(); return; }
      if (freeDrag && e.key === 'Escape') { e.preventDefault(); endFreeDrag(false); return; }
      if (drag && e.key === 'Escape') { e.preventDefault(); endDrag(false); return; }
      // 自由拖拽：方向键微调选中模块（Shift 每次 10px）
      const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (arrow && !freeDrag && !e.ctrlKey && !e.metaKey && !e.altKey && modal.hidden && historyModal && historyModal.hidden) {
        const tag = e.target && e.target.tagName ? e.target.tagName : '';
        const editing = /^(INPUT|TEXTAREA|SELECT)$/.test(tag) || (e.target && e.target.isContentEditable);
        if (!editing && current().style.layout === 'free') {
          const ids = selectedIds();
          if (ids.length) {
            e.preventDefault();
            const step = e.shiftKey ? 10 : 1;
            const contentW = freeContentW(current().style);
            ids.forEach((id) => {
              const b = blockById(id);
              if (!b) return;
              const f = freePosOf(b, current().style);
              b.free = sanitizeFree({ x: f.x + arrow[0] * step, y: f.y + arrow[1] * step, w: f.w });
              const el = $('.r-block[data-block-id="' + id + '"]', paper);
              if (el && b.free) { el.style.left = b.free.x + 'px'; el.style.top = b.free.y + 'px'; }
            });
            freeUpdateHeight();
            markEdited();
            changed(true);
            return;
          }
        }
      }
      if (listDrag && e.key === 'Escape') { e.preventDefault(); endListDrag(false); return; }
      if (marquee && e.key === 'Escape') { e.preventDefault(); endMarquee(false); return; }
      if (e.key === 'Escape' && modal.hidden && (selMode || selectedIds().length > 1)) { e.preventDefault(); clearMulti(); return; }
      const pop = $('#docswitch-pop');
      if (e.key === 'Escape' && pop && !pop.hidden) { setDocMenu(false); $('#docswitch-btn').focus(); return; }
      const hModal0 = $('#handoff-modal');
      if (!modal.hidden || (historyModal && !historyModal.hidden) || (exportModal && !exportModal.hidden) || (hModal0 && !hModal0.hidden) || (editlogModal && !editlogModal.hidden)) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) { e.preventDefault(); stepHistory(-1); }
      else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); stepHistory(1); }
      else if (k === 's') { e.preventDefault(); save(); toast('已保存到本机'); }
      else if (k === 'p') { e.preventDefault(); openExportModal(); }
      else if (k === '1') { e.preventDefault(); togglePanel('outline'); }
      else if (k === '2') { e.preventDefault(); togglePanel('editor'); }
    });

    document.addEventListener('click', (e) => {
      const h = e.target instanceof Element ? e.target.closest('.group > h3') : null;
      if (h) toggleGroup(h);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const h = e.target instanceof Element ? e.target.closest('.group > h3') : null;
      if (!h) return;
      e.preventDefault();
      toggleGroup(h);
    });

    document.addEventListener('dragstart', (e) => {
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      if (t.closest('input, textarea, select')) { e.preventDefault(); return; }
      const item = t.closest('[data-sort-id]');
      const zone = item ? item.closest('[data-sort-zone]') : null;
      if (!item || !zone) return;
      dragId = item.dataset.sortId;
      dragZone = zone.dataset.sortZone;
      item.classList.add('is-dragging');
      zone.classList.add('is-sorting');
      document.body.classList.add('is-sorting');
      if (e.dataTransfer) {
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* 忽略 */ }
      }
    });

    document.addEventListener('dragover', (e) => {
      if (dragId == null) return;
      dragEdgeScroll(e);
      const t = e.target instanceof Element ? e.target : null;
      const zone = t ? t.closest('[data-sort-zone]') : null;
      if (!zone) return;
      const z = zone.dataset.sortZone;
      const blockZone = ZONES.indexOf(z) >= 0;
      if (blockZone !== (ZONES.indexOf(dragZone) >= 0)) return;
      if (!blockZone && z !== dragZone) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
      const dragging = $('.is-dragging');
      if (!dragging) return;
      const after = afterElement(zone, e.clientY);
      if (after == null) zone.appendChild(dragging);
      else if (after !== dragging) zone.insertBefore(dragging, after);
      $$('.zone__items.is-over').forEach((el) => { if (el !== zone) el.classList.remove('is-over'); });
      if (blockZone) zone.classList.add('is-over');
      dragEdgeScroll(e);
    });

    document.addEventListener('drop', (e) => {
      if (dragId == null) return;
      const t = e.target instanceof Element ? e.target : null;
      if (t && t.closest('[data-sort-zone]')) e.preventDefault();
      stopAutoScroll();
    });

    document.addEventListener('dragend', () => {
      const dragging = $('.is-dragging');
      const zone = dragging ? dragging.closest('[data-sort-zone]') : null;
      dragId = null;
      dragZone = null;
      stopAutoScroll();
      document.body.classList.remove('is-sorting');
      $$('.is-dragging').forEach((el) => el.classList.remove('is-dragging'));
      $$('.zone__items.is-over').forEach((el) => el.classList.remove('is-over'));
      $$('[data-sort-zone].is-sorting').forEach((el) => el.classList.remove('is-sorting'));
      if (zone) commitDrop(zone);
    });

    window.addEventListener('message', handleAgentMessage);
    window.addEventListener('hashchange', () => {
      const r = importFromHash();
      if (r) {
        save();
        resetHistory();
        renderAll();
        toast('已从链接载入简历「' + r.name + '」');
      }
    });
    window.addEventListener('resize', () => { applyPanels(); layoutSheet(); });
  }

  /* ---------- 日间 / 夜间模式 ---------- */

  const darkQuery = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function applyTheme(t) {
    const dark = t === 'dark';
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    const btn = $('#btn-theme');
    if (btn) {
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      const label = dark ? '切换为日间模式' : '切换为夜间模式';
      btn.title = label;
      btn.setAttribute('aria-label', label);
    }
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#151515' : '#ffffff');
  }

  function setTheme(t) {
    ui.theme = t;
    saveUi();
    applyTheme(t);
  }

  function bootTheme() {
    const saved = ui.theme === 'dark' || ui.theme === 'light' ? ui.theme : (darkQuery && darkQuery.matches ? 'dark' : 'light');
    applyTheme(saved);
  }

  /* ---------- 侧栏折叠与宽度 ---------- */

  const PANEL_DEF = {
    outline: { min: 200, max: 520, def: 268, split: '#split-outline', panel: '.panel--outline', wKey: 'wOutline', cKey: 'cOutline', name: '模块编排' },
    editor: { min: 340, max: 720, def: 420, split: '#split-editor', panel: '.panel--editor', wKey: 'wEditor', cKey: 'cEditor', name: '编辑面板' }
  };
  const SPLITTER_W = 10;
  const PREVIEW_MIN = 360;

  function applyPanels() {
    const ws = $('.workspace');
    const avail = ws.clientWidth - PREVIEW_MIN - SPLITTER_W * 2;
    const fit = (k) => {
      const d = PANEL_DEF[k];
      const w = Math.min(d.max, Math.max(d.min, Number(ui[d.wKey]) || d.def));
      return ui[d.cKey] ? 0 : w;
    };
    let wo = fit('outline');
    let we = fit('editor');
    if (wo + we > avail) {
      const cut = wo + we - avail;
      const re = Math.max(0, Math.min(cut, we - PANEL_DEF.editor.min));
      we -= re;
      if (!ui.cOutline) wo = Math.max(PANEL_DEF.outline.min, wo - (cut - re));
    }
    ws.style.setProperty('--w-outline', wo + 'px');
    ws.style.setProperty('--w-editor', we + 'px');
    Object.keys(PANEL_DEF).forEach((k) => {
      const d = PANEL_DEF[k];
      const off = !!ui[d.cKey];
      const split = $(d.split);
      const btn = $('[data-collapse]', split);
      $(d.panel).classList.toggle('is-collapsed', off);
      split.classList.toggle('is-collapsed', off);
      btn.setAttribute('aria-expanded', off ? 'false' : 'true');
      btn.setAttribute('aria-label', (off ? '展开' : '折叠') + d.name);
    });
    updateCatHint();
  }

  function togglePanel(k) {
    const d = PANEL_DEF[k];
    ui[d.cKey] = !ui[d.cKey];
    saveUi();
    applyPanels();
  }

  function bindSplitters() {
    const ws = $('.workspace');
    if (window.ResizeObserver) {
      let raf = 0;
      new ResizeObserver(() => {
        window.cancelAnimationFrame(raf);
        raf = window.requestAnimationFrame(layoutSheet);
      }).observe(canvas);
    }
    const widthOf = (k) => (ui[PANEL_DEF[k].cKey] ? 0 : $(PANEL_DEF[k].panel).getBoundingClientRect().width);
    Object.keys(PANEL_DEF).forEach((k) => {
      const d = PANEL_DEF[k];
      const split = $(d.split);
      $('[data-collapse]', split).addEventListener('click', () => togglePanel(k));
      split.addEventListener('dblclick', (e) => {
        if (e.target.closest('[data-collapse]')) return;
        ui[d.wKey] = d.def;
        ui[d.cKey] = false;
        saveUi();
        applyPanels();
      });
      split.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('[data-collapse]') || ui[d.cKey]) return;
        e.preventDefault();
        const left = ws.getBoundingClientRect().left;
        const startX = e.clientX;
        const startW = $(d.panel).getBoundingClientRect().width;
        const other = k === 'editor' ? widthOf('outline') : widthOf('editor');
        const maxBySpace = ws.clientWidth - PREVIEW_MIN - SPLITTER_W * 2 - other;
        const move = (ev) => {
          const w = Math.max(d.min, Math.min(d.max, maxBySpace, startW + ev.clientX - startX));
          ui[d.wKey] = Math.round(w);
          applyPanels();
          layoutSheet();
        };
        const up = () => {
          split.removeEventListener('pointermove', move);
          split.removeEventListener('pointerup', up);
          split.removeEventListener('pointercancel', up);
          split.classList.remove('is-active');
          document.body.classList.remove('is-resizing');
          saveUi();
          layoutSheet();
        };
        try { split.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
        split.classList.add('is-active');
        document.body.classList.add('is-resizing');
        split.addEventListener('pointermove', move);
        split.addEventListener('pointerup', up);
        split.addEventListener('pointercancel', up);
      });
    });
  }

  /* ---------- 导出 PDF：左侧选项 + 右侧缩略图预览（只导出简历本身，不带任何平台元素） ---------- */

  let exportModal = null, expCustomCssEl = null;
  let exportColor = 'color';      // 'color' 原样彩色 | 'gray' 黑白灰度
  let exportName = '';            // 本次会话里用户输入的文件名（空则用默认名）
  let exportNameFor = '';         // 上面的文件名属于哪份简历（换简历后自动回到新简历的默认名）
  let exportPaper = 'a4';         // 导出纸张：a4 / letter / 16k / b5 / a3
  let exportPagesNow = 1;         // 当前纸张下的预览页数（由 renderExportPreview 量出）
  let expPrint = null;            // 打印进行中的现场（原文档标题、原 @page 样式），afterprint 时恢复

  /* 简历主流纸张：尺寸单位 mm，纵向 */
  const EXPORT_PAPERS = [
    { id: 'a4', label: 'A4', w: 210, h: 297, note: '最通用 · 国内求职 / 网申标准' },
    { id: 'letter', label: 'Letter', w: 215.9, h: 279.4, note: '北美 / 外企网申（8.5 × 11 in）' },
    { id: '16k', label: '16 开', w: 185, h: 260, note: '常见办公纸 / 部分企事业单位' },
    { id: 'b5', label: 'B5', w: 176, h: 250, note: '便携小册 / 部分单位' },
    { id: 'a3', label: 'A3', w: 297, h: 420, note: '作品集 / 展板放大' }
  ];
  const MM2PX = 96 / 25.4;

  function exportPaperDef() {
    return EXPORT_PAPERS.find((p) => p.id === exportPaper) || EXPORT_PAPERS[0];
  }

  /* 纸张像素尺寸：A4 用与页面一致的 794×1123 基准，其余按 96dpi 换算 */
  function exportPaperPx(def) {
    if (def.id === 'a4') return { w: A4_W, h: A4_H };
    return { w: Math.round(def.w * MM2PX * 100) / 100, h: Math.round(def.h * MM2PX * 100) / 100 };
  }

  /* 打印用的 @page：纸张与所选一致（A4 仍写 size: A4），页边距沿用简历边距 */
  function printCssFor(def) {
    const s = current().style;
    const mg = (s.marginY * 25.4 / 96).toFixed(1) + 'mm ' + (s.marginX * 25.4 / 96).toFixed(1) + 'mm';
    return '@page { size: ' + (def.id === 'a4' ? 'A4' : def.w + 'mm ' + def.h + 'mm') + '; margin: ' + mg + '; }';
  }

  function sanitizeFileName(v) {
    return String(v || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
  }

  /* 默认文件名：姓名-求职意向-简历（取自基本信息模块；没有就退回简历名） */
  function exportDefaultName() {
    const r = current();
    const prof = (r.blocks || []).find((b) => b.type === 'profile');
    const e = (prof && prof.entries && prof.entries[0]) || {};
    const name = sanitizeFileName(e.name);
    const hl = sanitizeFileName(e.headline);
    if (name) return sanitizeFileName(name + (hl ? '-' + hl : '') + YJ_T('-简历')) || YJ_T('简历');
    return sanitizeFileName(r.name) || YJ_T('简历');
  }

  function updateExportPages(pages) {
    exportPagesNow = pages;
    const pageEl = $('#exp-pages'), badge = $('#exp-pages-badge');
    if (pageEl) {
      pageEl.textContent = pages > 1 ? YJ_T('共 {0} 页（超过一页）', [pages]) : YJ_T('共 1 页');
      pageEl.classList.toggle('is-warn', pages > 1);
    }
    if (badge) badge.textContent = pages === 1 ? YJ_T('共 1 页') : YJ_T('共 {0} 页', [pages]);
  }

  function updateExportPaperUI() {
    const def = exportPaperDef();
    const sel = $('#exp-paper');
    if (sel && sel.value !== exportPaper) sel.value = exportPaper;
    const hint = $('#exp-paper-hint');
    if (hint) hint.textContent = YJ_T('纵向 · {0} × {1} mm · {2}；换纸张按新尺寸重排，预览与导出一致', [def.w, def.h, YJ_T(def.note)]);
  }

  function syncExportUI() {
    const nameIn = $('#exp-name');
    const echo = $('#exp-name-echo');
    const nm = sanitizeFileName(nameIn ? nameIn.value : exportName) || exportDefaultName();
    if (echo) echo.textContent = nm;
    updateExportPaperUI();
  }

  /* 缩略图用真实纸张的克隆：与打印输出同一份 DOM / 样式，去掉编辑态元素与选中标记，按所选纸张 + 预览区等比缩放。
   * A4 直接用页面纸张的几何；其他纸张按 @page 的规则重排——宽度 = 纸张宽、内边距 = 简历边距，与打印时内容区一致 */
  function renderExportPreview() {
    const frame = $('#exp-frame');
    const stage = $('#exp-stage');
    if (!frame || !stage || !paper) return;
    const s = current().style;
    const def = exportPaperDef();
    const dims = exportPaperPx(def);
    const m = s.marginY || 0;
    const mx = s.marginX || 0;
    const clone = paper.cloneNode(true);
    clone.id = 'exp-paper';
    clone.querySelectorAll('.r-check, .r-handle, .r-resize, .cv-handle, .cv-guides, .r-guides, .r-empty').forEach((el) => el.remove());
    clone.querySelectorAll('.is-selected, .is-over, .is-marquee, .is-placeholder, .is-dragging').forEach((el) => el.classList.remove('is-selected', 'is-over', 'is-marquee', 'is-placeholder', 'is-dragging'));
    clone.querySelectorAll('[data-ce-sel]').forEach((el) => el.removeAttribute('data-ce-sel'));
    clone.querySelectorAll('[contenteditable]').forEach((el) => el.removeAttribute('contenteditable'));
    clone.style.display = 'block';
    clone.style.position = 'relative';
    clone.style.left = '0';
    clone.style.top = '0';
    clone.style.transform = 'none';
    if (def.id !== 'a4') {
      clone.style.width = dims.w + 'px';
      clone.style.minHeight = dims.h + 'px';
      clone.style.height = 'auto';
      clone.style.padding = m + 'px ' + mx + 'px';
    }
    frame.innerHTML = '';
    frame.style.width = 'auto';
    frame.style.height = 'auto';
    frame.classList.toggle('is-gray', exportColor === 'gray');
    frame.appendChild(clone);
    // 量出这张「纸」在所选尺寸下的真实高度，算出页数与缩放
    const ch = Math.max(dims.h, clone.offsetHeight || dims.h);
    const pageH = Math.max(1, dims.h - 2 * m);
    const pages = Math.max(1, Math.ceil((ch - 2 * m) / pageH - 0.001));
    clone.style.position = 'absolute';
    clone.style.left = '0';
    clone.style.top = '0';
    const availW = Math.max(160, stage.clientWidth - 44);
    const availH = Math.max(200, stage.clientHeight - 20);
    let z = Math.min(availW / dims.w, availH / ch);
    z = Math.max(0.1, Math.min(1.05, z));
    clone.style.transformOrigin = '0 0';
    clone.style.transform = 'scale(' + z + ')';
    frame.style.width = Math.round(dims.w * z) + 'px';
    frame.style.height = Math.round(ch * z) + 'px';
    if (pages > 1) {
      for (let i = 1; i < pages; i++) {
        const line = document.createElement('i');
        line.className = 'exp__break';
        line.style.top = Math.round((m + i * pageH) * z) + 'px';
        frame.appendChild(line);
      }
    }
    if (expCustomCssEl) expCustomCssEl.textContent = scopeCss(s.customCss, '#exp-paper');
    updateExportPages(pages);
  }

  function openExportModal() {
    const m = exportModal;
    if (!m) return;
    const nameIn = $('#exp-name');
    const rid = current().id || '';
    if (exportNameFor !== rid) { exportNameFor = rid; exportName = ''; }
    if (!exportName) exportName = exportDefaultName();
    if (nameIn) nameIn.value = exportName;
    exportColor = 'color';
    exportPaper = 'a4';
    $$('.exp__segbtn', m).forEach((b) => {
      const on = b.dataset.expColor === exportColor;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncExportUI();
    m.hidden = false;
    renderExportPreview();
    // 等一帧让布局稳定后再算一次缩放（弹窗刚显示时舞台尺寸可能还没生效）
    setTimeout(() => { if (!m.hidden) renderExportPreview(); }, 40);
    const go = $('#export-go');
    if (go) go.focus();
  }

  function closeExportModal(silent) {
    const m = exportModal;
    if (!m || m.hidden) return;
    m.hidden = true;
    if (!silent) { const b = $('#btn-print'); if (b) b.focus(); }
  }

  /* 打印前：把文档标题换成干净的文件名（浏览器「另存为 PDF」的默认文件名与 PDF 标题都取自它）、
   * 把 @page 尺寸换成所选纸张（A4 / Letter / 16开 / B5 / A3），并按需加灰度 */
  function preparePrint() {
    if (expPrint) return;
    expPrint = { title: document.title, printCss: printStyle ? printStyle.textContent : null };
    if (exportColor === 'gray') document.documentElement.classList.add('export-bw');
    document.title = sanitizeFileName(exportName) || exportDefaultName();
    if (printStyle) printStyle.textContent = printCssFor(exportPaperDef());
  }

  function finishPrint() {
    if (!expPrint) return;
    document.title = expPrint.title;
    if (printStyle && expPrint.printCss != null) printStyle.textContent = expPrint.printCss;
    expPrint = null;
    document.documentElement.classList.remove('export-bw');
  }

  function doExportPrint() {
    const nameIn = $('#exp-name');
    exportName = sanitizeFileName(nameIn ? nameIn.value : '') || exportDefaultName();
    syncExportUI();
    closeExportModal(true);
    preparePrint();
    // 关闭弹窗、稍等排版稳定后再唤起打印窗口
    setTimeout(() => {
      try {
        if (typeof window.print === 'function') window.print();
      } catch (e) { finishPrint(); toast('打开打印窗口失败，请按 Ctrl+P 重试'); return; }
      // 兜底：个别浏览器不触发 afterprint，打印返回后恢复标题（恢复成原本的页面标题不影响已保存的 PDF）
      if (!('onafterprint' in window)) setTimeout(finishPrint, 1500);
    }, 60);
  }

  /* ---------- 启动 ---------- */

  function boot() {
    resumeSelect = $('#resume-select');
    btnUndo = $('#btn-undo');
    btnRedo = $('#btn-redo');
    outline = $('#outline');
    addChips = $('#add-chips');
    paneContent = $('#pane-content');
    paneStyle = $('#pane-style');
    paneCheck = $('#pane-check');
    paneAgent = $('#pane-agent');
    agentJson = $('#agent-json');
    agentSpec = $('#agent-spec');
    agentMsg = $('#agent-msg');
    agentLink = $('#agent-link');
    agentSkillUrl = $('#agent-skill-url');
    paper = $('#paper');
    sheetWrap = $('#sheet-wrap');
    breaks = $('#breaks');
    canvas = $('#canvas');
    statusEl = $('#status');
    historyModal = $('#history-modal');
    historyList = $('#history-list');
    historyCount = $('#history-count');
    historyClose = $('#history-close');
    historyBadge = $('#history-badge');
    syncHistoryBadge();
    exportModal = $('#export-modal');
    pageInfo = $('#page-info');
    zoomLabel = $('#zoom-label');
    printStyle = $('#print-style');
    customCssEl = $('#custom-css');
    expCustomCssEl = $('#exp-custom-css');
    modal = $('#modal');
    modalTitle = $('#modal-title');
    modalMsg = $('#modal-msg');
    modalInput = $('#modal-input');
    modalOk = $('#modal-ok');
    modalCancel = $('#modal-cancel');
    toastEl = $('#toast');
    fileImport = $('#file-import');
    filePhoto = $('#file-photo');

    load();
    loadHistory();
    syncHistoryBadge();
    const tabParam = /[?&#]tab=(content|style|check|guide|agent)\b/.exec(location.href || '');
    if (tabParam) ui.tab = tabParam[1];
    if (TABS.indexOf(ui.tab) < 0) ui.tab = 'content';
    if (TPL_CAT_IDS.indexOf(ui.tplCat) < 0) ui.tplCat = 'all';
    if (['outline', 'edit', 'preview'].indexOf(ui.mobile) < 0) ui.mobile = 'edit';
    if (typeof ui.zoom !== 'number' || !isFinite(ui.zoom)) ui.zoom = 1;
    bindSplitters();
    applyPanels();
    applyGroups();
    bootTheme();
    window.setTimeout(() => document.body.classList.add('is-ready'), 500);
    const imported = importFromHash();
    bind();
    setTab(ui.tab);
    setMobile(ui.mobile);
    resetHistory();
    renderAll();
    if (imported) {
      save();
      toast('已从链接载入简历「' + imported.name + '」');
    }
    ensureHistoryBaseline();
  }

  if (typeof globalThis !== 'undefined') globalThis.Qingjian = api;
  if (typeof document !== 'undefined') {
    boot();
    api.ready = true;
    /* 界面语言切换：重绘由 JS 生成的动态文案（模板名、空状态、Agent 指令、检查结果等），用户已填数据不受影响 */
    window.addEventListener('yj:langchange', function () {
      /* 示例简历（用户从未改过，sample 仍为 true）跟随界面语言切换示例文案；用户自己填写的内容不会被动 */
      try {
        const r = current();
        if (r && r.sample) {
          const fresh = sampleResume();
          const byType = {};
          (r.blocks || []).forEach((b) => { byType[b.type] = b; });
          fresh.blocks.forEach((nb) => {
            const ob = byType[nb.type];
            if (!ob) return;
            nb.id = ob.id;
            nb.zone = ob.zone;
            nb.visible = ob.visible;
            nb.title = ob.title;
            nb.style = ob.style;
          });
          r.name = fresh.name;
          r.blocks = fresh.blocks;
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(doc)); } catch (e) { /* 忽略 */ }
        }
      } catch (e) { /* 忽略 */ }
      try {
        renderAll();
        if (agentSession) renderAgentStatus();
      } catch (e) { /* 忽略 */ }
    });
  }
})();
