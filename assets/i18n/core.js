/* 页见 · 国际化内核（无依赖、纯前端）
 * 语言资源：assets/i18n/zh.js（中文源词条总表）与 assets/i18n/en.js（英文映射），键为中文源文案，支持 {0} {1} 占位符。
 * 能力：浏览器语言检测 → localStorage 记忆 → t() 查询 → DOM 文本/属性自动翻译 → <html lang> / title / description 同步。
 * 不翻译简历纸张、输入框内容与任何用户数据。 */
(function () {
  'use strict';
  var STORE_KEY = 'qingjian.lang';
  var LANGS = ['zh', 'en'];
  var HTML_LANG = { zh: 'zh-CN', en: 'en' };
  var CJK = /[\u3400-\u9fff]/;
  /* 不参与 UI 翻译的区域：简历纸张与导出预览（属于简历内容）、输入类元素（属于用户数据） */
  var SKIP_SELECTOR = '#paper, #breaks, #exp-frame, #exp-stage, [data-i18n-skip], textarea, input, [contenteditable="true"], [contenteditable=""], script, style, noscript, svg, #agent-json, #agent-link, #agent-skill-url, #resume-select';
  var ATTRS = ['title', 'aria-label', 'placeholder', 'alt'];

  var I18N = (window.YJ_I18N = window.YJ_I18N || {});
  var zhDict = I18N.zh || {};
  var enDict = I18N.en || {};
  var dicts = { zh: zhDict, en: enDict };
  var current = 'zh';
  var patterns = [];
  var observed = false;
  var applying = false;
  var meta = { title: '', desc: '', ogTitle: '', ogDesc: '', ogLocale: 'zh_CN' };

  /* ---------- 语言检测 ---------- */
  function storedLang() {
    try { var v = localStorage.getItem(STORE_KEY); return LANGS.indexOf(v) >= 0 ? v : ''; } catch (e) { return ''; }
  }
  function browserLang() {
    var nav = window.navigator || {};
    var list = (nav.languages && nav.languages.length) ? nav.languages : [nav.language || nav.userLanguage || ''];
    for (var i = 0; i < list.length; i++) {
      var s = String(list[i] || '').toLowerCase();
      if (!s) continue;
      if (s.indexOf('zh') === 0) return 'zh';
      if (s.indexOf('en') === 0) return 'en';
    }
    /* 不是中文也不是英文的其它语言：按英文处理（与“以 zh 开头才用中文”的约定一致） */
    return 'en';
  }
  function detectLang() { return storedLang() || browserLang(); }

  /* ---------- 词典查询与占位符 ---------- */
  function has(obj, k) { return Object.prototype.hasOwnProperty.call(obj, k); }
  function interpolate(str, vars) {
    if (vars == null) return str;
    return String(str).replace(/\{(\d+)\}/g, function (m, d) {
      var v = Array.isArray(vars) ? vars[Number(d)] : vars[d];
      return v == null ? m : String(v);
    });
  }
  function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function rebuildPatterns() {
    patterns = [];
    Object.keys(enDict).forEach(function (k) {
      if (!/\{\d+\}/.test(k)) return;
      /* 先按占位符切段，只对字面量部分转义，占位符 → ([\\s\\S]+?) */
      var rx = '';
      var nums = [];
      var last = 0;
      k.replace(/\{(\d+)\}/g, function (m, d, off) {
        rx += escapeRe(k.slice(last, off)) + '([\\s\\S]+?)';
        nums.push(Number(d));
        last = off + m.length;
        return m;
      });
      rx += escapeRe(k.slice(last));
      var max = nums.length ? Math.max.apply(null, nums) : -1;
      try { patterns.push({ re: new RegExp('^' + rx + '$'), src: k, max: max }); } catch (e) { /* 跳过非法模式 */ }
    });
    /* 字面量越多越具体，优先匹配长键 */
    patterns.sort(function (a, b) { return b.src.length - a.src.length; });
  }
  function lookupExact(text) {
    var d = dicts[current] || {};
    return has(d, text) && d[text] != null ? String(d[text]) : '';
  }
  function matchPattern(text) {
    if (current !== 'en') return '';
    for (var i = 0; i < patterns.length; i++) {
      var p = patterns[i];
      var m = p.re.exec(text);
      if (!m) continue;
      var tpl = enDict[p.src];
      var caps = m.slice(1);
      return String(tpl).replace(/\{(\d+)\}/g, function (mm, d) {
        var v = caps[Number(d)];
        if (v == null) v = caps[Math.min(Number(d), caps.length - 1)];
        return v == null ? mm : v;
      });
    }
    return '';
  }
  function translate(raw) {
    if (current === 'zh') return String(raw == null ? '' : raw);
    var s = String(raw == null ? '' : raw);
    var key = s.replace(/\s+/g, ' ').trim();
    if (!key) return s;
    var out = lookupExact(key);
    if (!out) out = matchPattern(key);
    return out || s;
  }
  /* t('中文', [v0, v1]) 或 t('中文 {0}', { 0: v })：zh 直接返回中文并插值；en 查 en.js，缺失回退中文 */
  function t(key, vars) {
    var raw = String(key == null ? '' : key);
    var bare = raw.replace(/\s+/g, ' ').trim();
    if (current === 'zh') return interpolate(bare, vars);
    var out = lookupExact(bare) || matchPattern(bare) || bare;
    return interpolate(out, vars);
  }
  /* 多行长文本（提示词、接口说明等）：逐行翻译，保持行结构与缩进 */
  function translateBlock(raw) {
    var s = String(raw == null ? '' : raw);
    if (current === 'zh') return s;
    return s.split('\n').map(function (line) {
      var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(line);
      if (!m[2]) return line;
      var out = translate(m[2]);
      return out === m[2] ? line : m[1] + out + m[3];
    }).join('\n');
  }

  /* ---------- 页面元信息（title / description / og） ---------- */
  function captureMeta() {
    function mq(sel) { return document.querySelector(sel); }
    meta.title = document.title || '';
    meta.desc = (mq('meta[name="description"]') || {}).content || '';
    meta.ogTitle = (mq('meta[property="og:title"]') || {}).content || meta.title;
    meta.ogDesc = (mq('meta[property="og:description"]') || {}).content || meta.desc;
    meta.ogLocale = (mq('meta[property="og:locale"]') || {}).content || 'zh_CN';
  }
  function setMetaContent(sel, val) { var el = document.querySelector(sel); if (el && val != null) el.setAttribute('content', val); }
  function applyMeta() {
    var en = current === 'en';
    var tPage = en ? lookupExact('@meta.' + (document.body && document.body.dataset ? document.body.dataset.page : '') + '.title') : '';
    var dPage = en ? lookupExact('@meta.' + (document.body && document.body.dataset ? document.body.dataset.page : '') + '.desc') : '';
    if (!tPage) tPage = en ? (lookupExact('@meta.title') || '') : '';
    if (!dPage) dPage = en ? (lookupExact('@meta.desc') || '') : '';
    document.title = en && tPage ? tPage : meta.title;
    var d = en && dPage ? dPage : meta.desc;
    setMetaContent('meta[name="description"]', d);
    setMetaContent('meta[property="og:title"]', en && tPage ? tPage : meta.ogTitle);
    setMetaContent('meta[property="og:description"]', en && dPage ? dPage : meta.ogDesc);
    setMetaContent('meta[name="twitter:title"]', en && tPage ? tPage : meta.ogTitle);
    setMetaContent('meta[name="twitter:description"]', en && dPage ? dPage : meta.ogDesc);
    setMetaContent('meta[property="og:locale"]', en ? 'en_US' : meta.ogLocale);
    document.documentElement.classList.add('js');
  }

  /* ---------- DOM 翻译 ---------- */
  function translateTextNode(node) {
    var src = node.data;
    if (src === node.__yjOut) return;               // 自己刚写入的结果，忽略
    if (!CJK.test(src)) { node.__yjSrc = null; node.__yjOut = null; return; }
    var out = translateBlock(src);
    node.__yjSrc = src;
    node.__yjOut = out;
    if (out !== src) node.data = out;
  }
  function translateAttr(el, name) {
    if (!el.hasAttribute(name)) return;
    var src = el.getAttribute(name);
    var st = el.__yjAttr || (el.__yjAttr = {});
    if (st[name] && src === st[name].out) return;
    if (!CJK.test(src)) return;
    var out = current === 'en' ? translate(src) : src;
    st[name] = { src: src, out: out };
    if (out !== src) el.setAttribute(name, out);
  }
  function shouldSkip(el) {
    if (!el || el.nodeType !== 1) return false;
    try { return !!(el.closest && el.closest(SKIP_SELECTOR)); } catch (e) { return false; }
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      var p = root.parentElement;
      if (p && shouldSkip(p)) return;
      translateTextNode(root);
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1) {
      if (shouldSkip(root)) return;
      for (var a = 0; a < ATTRS.length; a++) translateAttr(root, ATTRS[a]);
    }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null, false);
    var node;
    var list = [];
    while ((node = walker.nextNode())) list.push(node);
    for (var i = 0; i < list.length; i++) {
      var n = list[i];
      if (n.nodeType === 3) {
        if (n.parentElement && shouldSkip(n.parentElement)) continue;
        translateTextNode(n);
      } else {
        for (var b = 0; b < ATTRS.length; b++) translateAttr(n, ATTRS[b]);
      }
    }
  }
  function restoreAll() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, null, false);
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeType === 3) {
        if (node.__yjSrc != null && node.data === node.__yjOut) node.data = node.__yjSrc;
        node.__yjSrc = null; node.__yjOut = null;
      } else if (node.__yjAttr) {
        Object.keys(node.__yjAttr).forEach(function (name) {
          var st = node.__yjAttr[name];
          if (node.getAttribute(name) === st.out) node.setAttribute(name, st.src);
        });
        node.__yjAttr = null;
      }
    }
  }
  function observe() {
    if (observed || typeof MutationObserver === 'undefined') return;
    observed = true;
    var mo = new MutationObserver(function (records) {
      if (applying || current !== 'en') return;
      var queue = [];
      for (var i = 0; i < records.length; i++) {
        var r = records[i];
        if (r.type === 'characterData') queue.push(r.target);
        else if (r.type === 'attributes') { if (r.target.nodeType === 1 && !shouldSkip(r.target)) translateAttr(r.target, r.attributeName); }
        else if (r.type === 'childList') for (var j = 0; j < r.addedNodes.length; j++) queue.push(r.addedNodes[j]);
      }
      if (!queue.length) return;
      applying = true;
      try { for (var k = 0; k < queue.length; k++) walk(queue[k]); } finally { applying = false; }
    });
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    /* 页面脚本可能把 region 整体替换掉；忽略自身写入即可 */
  }

  /* ---------- 切换与初始化 ---------- */
  function refreshToggles() {
    var els = document.querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      el.setAttribute('aria-label', current === 'zh' ? '切换到英文' : 'Switch to Chinese');
      el.setAttribute('title', current === 'zh' ? '切换到英文界面' : 'Switch to Chinese');
      el.classList.toggle('is-en', current === 'en');
      var labs = el.querySelectorAll('[data-lang-label]');
      for (var j = 0; j < labs.length; j++) labs[j].classList.toggle('is-on', labs[j].getAttribute('data-lang-label') === current);
    }
  }
  function applyDocument() {
    applying = true;
    try {
      document.documentElement.setAttribute('lang', HTML_LANG[current]);
      document.documentElement.setAttribute('data-lang', current);
      applyMeta();
      if (current === 'en') walk(document.body); else restoreAll();
      /* 切换后页面里可能仍有中文（动态文案）：清掉过期标记以便重新翻译 */
      refreshToggles();
    } finally { applying = false; }
  }
  function setLang(lang, opts) {
    var next = LANGS.indexOf(lang) >= 0 ? lang : 'zh';
    var changed = next !== current;
    current = next;
    if (!opts || opts.persist !== false) {
      try { localStorage.setItem(STORE_KEY, current); } catch (e) { /* 忽略 */ }
    }
    if (!document.body) { document.documentElement.setAttribute('lang', HTML_LANG[current]); document.documentElement.setAttribute('data-lang', current); return current; }
    applyDocument();
    if (changed) {
      try { window.dispatchEvent(new CustomEvent('yj:langchange', { detail: { lang: current } })); } catch (e) { /* 老浏览器忽略 */ }
    }
    return current;
  }
  function toggleLang() { return setLang(current === 'zh' ? 'en' : 'zh'); }
  function bindToggles() {
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target.closest('[data-lang-toggle]') : null;
      if (!el) return;
      e.preventDefault();
      toggleLang();
    });
  }

  I18N.STORE_KEY = STORE_KEY;
  I18N.detectLang = detectLang;
  I18N.browserLang = browserLang;
  I18N.storedLang = storedLang;
  I18N.lang = function () { return current; };
  I18N.isEn = function () { return current === 'en'; };
  I18N.setLang = setLang;
  I18N.toggleLang = toggleLang;
  I18N.t = t;
  I18N.translate = translate;
  I18N.block = translateBlock;
  I18N.zh = zhDict;
  I18N.en = enDict;
  I18N.refresh = function () { if (document.body) applyDocument(); };

  /* 同步探测语言：在 DOM 解析前就设好 <html lang>，避免闪烁 */
  current = detectLang();
  document.documentElement.setAttribute('lang', HTML_LANG[current]);
  document.documentElement.setAttribute('data-lang', current);
  rebuildPatterns();

  function boot() {
    captureMeta();
    rebuildPatterns();
    bindToggles();
    observe();
    applyDocument();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.t = t;
})();
