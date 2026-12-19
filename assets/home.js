/* 页见 · 首页脚本（滚动出现动画、视差、时间线、拖拽演示、锚点平滑滚动） */
(function () {
  'use strict';

  var root = document.documentElement;
  var toArray = function (list) { return Array.prototype.slice.call(list || []); };
  var reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var nav = document.getElementById('nav');
  var navLinks = toArray(document.querySelectorAll('.nav__links a'));
  var navSections = toArray(document.querySelectorAll('main section[id]'));
  var progress = document.querySelector('.progress i');
  var panes = toArray(document.querySelectorAll('main > .hero, main > .stats, main > .section, main > .outro'));
  var footEl = document.querySelector('.foot');
  var pagedMq = window.matchMedia ? window.matchMedia('(min-width: 921px) and (min-height: 640px)') : null;
  function isPaged() { return !!(pagedMq && pagedMq.matches); }
  function syncFootHeight() {
    if (!footEl) return;
    var h = footEl.getBoundingClientRect().height;
    if (h > 0) root.style.setProperty('--foot-h', h.toFixed(2) + 'px');
  }
  syncFootHeight();
  panes.forEach(function (p) { p.classList.add('pane'); });
  var enterHooks = [];
  var activePane = -1;

  /* ---------- 滚动出现 ---------- */

  var reveals = toArray(document.querySelectorAll('[data-reveal]'));
  /* 标题包在 .mask 里做「从下往上」的出现效果，被遮住的子元素本身不会被判定为可见，所以改为观察它的父容器 */
  var targets = [];
  reveals.forEach(function (el) {
    var masked = el.parentNode && el.parentNode.classList && el.parentNode.classList.contains('mask');
    if (masked) { el.parentNode.revealChild = el; targets.push(el.parentNode); }
    else targets.push(el);
  });
  function showAll() { reveals.forEach(function (el) { el.classList.add('is-in'); }); }
  function resetReveals(pane) {
    if (!pane) return;
    toArray(pane.querySelectorAll('[data-reveal]')).forEach(function (el) { el.classList.remove('is-in'); });
  }
  function playReveals(pane) {
    if (!pane) return;
    toArray(pane.querySelectorAll('[data-reveal]')).forEach(function (el) { el.classList.add('is-in'); });
  }
  if (reduce || !('IntersectionObserver' in window)) {
    showAll();
  } else if (!isPaged()) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var el = en.target.revealChild || en.target;
        el.classList.add('is-in');
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
    targets.forEach(function (el) { io.observe(el); });
  }

  /* ---------- 数字滚动 ---------- */

  var countEls = toArray(document.querySelectorAll('[data-count]'));
  function runCount(el) {
    var target = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(target)) return;
    if (el._countRaf) { cancelAnimationFrame(el._countRaf); el._countRaf = 0; }
    if (target <= 0) { el.textContent = '0'; return; }
    if (reduce) { el.textContent = String(target); return; }
    el.textContent = '0';
    var t0 = performance.now(), dur = 1400;
    var step = function (now) {
      var p = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(target * eased));
      if (p < 1) el._countRaf = requestAnimationFrame(step);
      else el._countRaf = 0;
    };
    el._countRaf = requestAnimationFrame(step);
  }
  if (!isPaged()) {
    countEls.forEach(function (el) {
      var target = parseInt(el.getAttribute('data-count'), 10);
      if (isNaN(target) || target <= 0) return;
      if (reduce || !('IntersectionObserver' in window)) { runCount(el); return; }
      var co = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        co.disconnect();
        runCount(el);
      }, { threshold: 0.5 });
      co.observe(el);
    });
  }

  /* ---------- 滚动驱动：进度条、视差、流程逐步出现 ---------- */

  var parallax = toArray(document.querySelectorAll('[data-parallax]'));
  var scrubs = toArray(document.querySelectorAll('[data-scrub]'));
  var scrubRaf = 0;
  var ticking = false;

  function playScrub(pane) {
    if (!pane) return;
    var els = toArray(pane.querySelectorAll('[data-scrub]'));
    if (!els.length) return;
    if (scrubRaf) { cancelAnimationFrame(scrubRaf); scrubRaf = 0; }
    els.forEach(function (el) { el.style.setProperty('--p', '0'); });
    if (reduce) { els.forEach(function (el) { el.style.setProperty('--p', '1'); }); return; }
    var t0 = performance.now(), dur = 1150;
    var tick = function (now) {
      var p = Math.min(1, (now - t0) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      els.forEach(function (el) { el.style.setProperty('--p', eased.toFixed(3)); });
      if (p < 1) scrubRaf = requestAnimationFrame(tick); else scrubRaf = 0;
    };
    scrubRaf = requestAnimationFrame(tick);
  }
  function stopScrub() {
    if (scrubRaf) { cancelAnimationFrame(scrubRaf); scrubRaf = 0; }
  }

  function frame() {
    ticking = false;
    var y = window.pageYOffset || root.scrollTop || 0;
    var vh = window.innerHeight || 1;
    var max = Math.max(1, root.scrollHeight - vh);
    if (progress) progress.style.transform = 'scaleX(' + Math.min(1, y / max).toFixed(4) + ')';
    if (nav) {
      nav.classList.toggle('is-scrolled', y > 12);
      /* 导航压在黑色版面上时切到深色模式（白字 + 红色主按钮），回到浅色版面恢复 */
      var darkNow = false;
      for (var di = 0; di < panes.length; di++) {
        var pr = panes[di].getBoundingClientRect();
        if (pr.top <= vh * 0.4 && pr.bottom > 40) {
          darkNow = panes[di].id === 'free' || panes[di].id === 'aesthetic' || panes[di].classList.contains('outro');
        }
      }
      nav.classList.toggle('is-dark', darkNow);
    }
    if (navLinks.length) {
      var current = '';
      navSections.forEach(function (s) { if (s.getBoundingClientRect().top <= vh * 0.4) current = s.id; });
      navLinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + current); });
    }
    if (reduce) return;
    parallax.forEach(function (el) {
      var r = el.getBoundingClientRect();
      var k = parseFloat(el.getAttribute('data-parallax')) || 0;
      el.style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) * k).toFixed(1));
    });
    if (!isPaged()) {
      scrubs.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var p = (vh * 0.92 - r.top) / (vh * 0.72);
        el.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(3));
      });
    }
  }
  var lastVh = window.innerHeight || 1;
  function scheduleEnter() {
    if (!isPaged() || animating || !panes.length) return;
    var y = window.pageYOffset || root.scrollTop || 0;
    var idx = nearestPane();
    if (Math.abs(paneTop(idx) - y) <= 2) enterPane(panes[idx]);
  }
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(frame);
    if (isPaged() && !animating) {
      clearTimeout(scheduleEnter._t);
      scheduleEnter._t = setTimeout(scheduleEnter, 130);
    }
  }, { passive: true });
  window.addEventListener('resize', function () {
    var y = window.pageYOffset || root.scrollTop || 0;
    var idx = isPaged() ? Math.max(0, Math.min(panes.length - 1, Math.round(y / lastVh))) : 0;
    syncFootHeight();
    lastVh = window.innerHeight || 1;
    if (!isPaged()) showAll();
    frame();
    if (isPaged() && panes.length) {
      var top = paneTop(idx);
      if (Math.abs((window.pageYOffset || root.scrollTop || 0) - top) > 2) window.scrollTo(0, top);
    }
  });
  window.addEventListener('load', function () { syncFootHeight(); frame(); });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { syncFootHeight(); frame(); });
  }
  frame();

  /* ---------- 一屏一格：分页滚动与锚点跳转 ---------- */

  var scrollToken = 0;          /* 非分页模式（窄屏/矮屏）的锚点动画令牌 */
  var animToken = 0;
  var animating = false;
  var wheelGesture = false;
  var wheelAcc = 0;
  var wheelLastAt = 0;
  function easeInOut(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  function paneTop(i) {
    if (!panes[i]) return 0;
    var y = window.pageYOffset || root.scrollTop || 0;
    var top = Math.round(panes[i].getBoundingClientRect().top + y);
    var max = Math.max(0, root.scrollHeight - (window.innerHeight || 1));
    return Math.max(0, Math.min(max, top));
  }
  function nearestPane() {
    var y = window.pageYOffset || root.scrollTop || 0;
    var best = 0, bestD = Infinity;
    for (var i = 0; i < panes.length; i++) {
      var d = Math.abs(paneTop(i) - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }
  function paneOf(el) {
    for (var i = 0; i < panes.length; i++) {
      if (panes[i] === el || panes[i].contains(el)) return panes[i];
    }
    return null;
  }
  function registerHook(el, enter, leave) {
    var p = paneOf(el);
    if (p) enterHooks.push({ pane: p, enter: enter, leave: leave });
  }
  function leavePane(p) {
    if (!p) return;
    p.classList.remove('is-entering');
    stopScrub();
    enterHooks.forEach(function (h) {
      if (h.pane === p && h.leave) h.leave();
    });
  }
  function enterPane(p, opts) {
    opts = opts || {};
    if (!p) return;
    var idx = panes.indexOf(p);
    if (idx < 0) return;
    if (!opts.force && activePane === idx) return;
    if (activePane !== -1 && panes[activePane] && panes[activePane] !== p) leavePane(panes[activePane]);
    activePane = idx;
    p.classList.remove('is-entering');
    if (isPaged()) {
      resetReveals(p);
      void p.offsetWidth;
      p.classList.add('is-entering');
      playReveals(p);
      playScrub(p);
      toArray(p.querySelectorAll('[data-count]')).forEach(runCount);
      enterHooks.forEach(function (h) {
        if (h.pane === p && h.enter) h.enter(opts);
      });
    } else {
      p.classList.add('is-entering');
    }
  }
  function goToStep(index, opts) {
    opts = opts || {};
    if (!panes.length) return;
    index = Math.max(0, Math.min(panes.length - 1, index));
    var top = paneTop(index);
    var start = window.pageYOffset || root.scrollTop || 0;
    var dist = top - start;
    var token = ++animToken;
    var targetPane = panes[index];
    var entered = false;
    var commitHash = function () {
      if (!opts.hash) return;
      try { history.replaceState(null, '', opts.hash); } catch (err) { /* 忽略 */ }
    };
    if (reduce || Math.abs(dist) < 1) {
      animating = false;
      root.classList.remove('is-stepping');
      window.scrollTo(0, top);
      enterPane(targetPane, { force: true });
      commitHash();
      return;
    }
    animating = true;
    root.classList.add('is-stepping');
    var dur = opts.duration || 720;
    var t0 = performance.now();
    var tick = function (now) {
      if (token !== animToken) return;
      var p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, start + dist * easeInOut(p));
      if (!entered && p >= 0.78) { entered = true; enterPane(targetPane, { force: true }); }
      if (p < 1) { requestAnimationFrame(tick); return; }
      window.scrollTo(0, top);
      if (!entered) { entered = true; enterPane(targetPane, { force: true }); }
      animating = false;
      root.classList.remove('is-stepping');
      commitHash();
    };
    requestAnimationFrame(tick);
  }

  /* 首屏纸张跟随指针轻微倾斜 */
  var heroPane = document.querySelector('.hero');
  if (heroPane) {
    heroPane.addEventListener('pointermove', function (e) {
      var r = heroPane.getBoundingClientRect();
      var nx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1));
      var ny = Math.max(-1, Math.min(1, ((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1));
      heroPane.style.setProperty('--hx', nx.toFixed(3));
      heroPane.style.setProperty('--hy', ny.toFixed(3));
    });
    heroPane.addEventListener('pointerleave', function () {
      heroPane.style.setProperty('--hx', '0');
      heroPane.style.setProperty('--hy', '0');
    });
  }

  /* 滚轮：一次手势只切换一格；动画和触控板惯性期间不连续翻页 */
  window.addEventListener('wheel', function (e) {
    if (!isPaged() || e.ctrlKey) return;
    var t = e.target;
    var sc = t && t.closest ? t.closest('pre, .wb__panel, .flow, .demo__sheet') : null;
    if (sc && sc.scrollHeight > sc.clientHeight + 1) {
      var dy = e.deltaY;
      if ((dy > 0 && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1) || (dy < 0 && sc.scrollTop > 1)) return;
    }
    e.preventDefault();
    var now = performance.now();
    if (animating) { wheelLastAt = now; wheelGesture = true; return; }
    if (wheelGesture) {
      if (now - wheelLastAt <= 180) { wheelLastAt = now; return; }
      wheelGesture = false;
      wheelAcc = 0;
    }
    if (now - wheelLastAt > 180) wheelAcc = 0;
    wheelLastAt = now;
    wheelAcc += e.deltaY;
    if (Math.abs(wheelAcc) < 18) return;
    var dir = wheelAcc > 0 ? 1 : -1;
    wheelAcc = 0;
    wheelGesture = true;
    var cur = nearestPane();
    var next = cur + dir;
    if (next < 0 || next >= panes.length) return;
    goToStep(next);
  }, { passive: false });

  /* 键盘：方向键 / 翻页键 / 空格 / Home / End 同样按格切换 */
  window.addEventListener('keydown', function (e) {
    if (!isPaged() || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    var t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, button, a, [contenteditable="true"]')) return;
    var key = e.key, dir = 0, abs = null;
    if (key === 'ArrowDown' || key === 'PageDown' || (key === ' ' && !e.shiftKey)) dir = 1;
    else if (key === 'ArrowUp' || key === 'PageUp' || (key === ' ' && e.shiftKey)) dir = -1;
    else if (key === 'Home') abs = 0;
    else if (key === 'End') abs = panes.length - 1;
    else return;
    e.preventDefault();
    if (animating) return;
    var cur = nearestPane();
    var next = abs !== null ? abs : cur + dir;
    if (next < 0 || next >= panes.length || next === cur) return;
    goToStep(next);
  });

  window.addEventListener('touchstart', function () {
    if (!isPaged()) scrollToken++;
  }, { passive: true });

  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id === '#') return;
    var target = document.querySelector(id);
    if (!target) return;
    e.preventDefault();
    if (isPaged()) {
      var idx = 0;
      for (var i = 0; i < panes.length; i++) {
        if (panes[i] === target || panes[i].contains(target)) { idx = i; break; }
      }
      if (animating) return;
      wheelGesture = true;
      wheelLastAt = performance.now();
      goToStep(idx, { hash: id });
      return;
    }
    var start = window.pageYOffset || root.scrollTop || 0;
    var offset = id === '#top' ? 0 : (nav ? nav.offsetHeight : 0) + 8;
    var top = Math.max(0, target.getBoundingClientRect().top + start - offset);
    var dist = top - start;
    if (reduce) { window.scrollTo(0, top); return; }
    var token = ++scrollToken;
    var dur = Math.min(1500, Math.max(520, Math.abs(dist) * 0.55));
    var t0 = performance.now();
    var step = function (now) {
      if (token !== scrollToken) return;
      var p = Math.min(1, (now - t0) / dur);
      window.scrollTo(0, start + dist * easeInOut(p));
      if (p < 1) { requestAnimationFrame(step); return; }
      try { history.replaceState(null, '', id); } catch (err) { /* 忽略 */ }
    };
    requestAnimationFrame(step);
  });

  /* ---------- 自由拖拽演示 ---------- */

  var demo = document.getElementById('demo');
  if (demo) {
    var sheet = document.getElementById('demo-sheet');
    var status = document.getElementById('demo-status');
    var reset = document.getElementById('demo-reset');
    var guideV = sheet.querySelector('.demo__guide--v');
    var guideH = sheet.querySelector('.demo__guide--h');
    var blocks = toArray(sheet.querySelectorAll('.demo__block'));

    var place = function (el, x, y) {
      el.style.left = x + '%';
      el.style.top = y + '%';
      el.setAttribute('data-x', String(x));
      el.setAttribute('data-y', String(y));
    };
    blocks.forEach(function (el) { place(el, parseFloat(el.getAttribute('data-x')) || 0, parseFloat(el.getAttribute('data-y')) || 0); });

    var showGuides = function (v, h) {
      guideV.classList.toggle('is-on', !!v);
      guideH.classList.toggle('is-on', !!h);
      if (v) guideV.style.left = v + '%';
      if (h) guideH.style.top = h + '%';
    };

    var drag = null;
    blocks.forEach(function (el) {
      el.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        e.preventDefault();
        var r = sheet.getBoundingClientRect();
        drag = {
          el: el,
          id: e.pointerId,
          left: r.left, top: r.top, w: r.width, h: r.height,
          sx: e.clientX, sy: e.clientY,
          x: parseFloat(el.getAttribute('data-x')) || 0,
          y: parseFloat(el.getAttribute('data-y')) || 0,
          bw: el.offsetWidth / r.width * 100,
          bh: el.offsetHeight / r.height * 100
        };
        el.classList.remove('is-settled');
        el.classList.add('is-on');
        /* 不要 appendChild 重排节点：节点被移动会重启 CSS 动画与计数器，拖拽瞬间模块会消失一下；
           置顶由 .demo__block.is-on 的 z-index: 3 负责 */
        try { el.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ }
      });
    });

    sheet.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var nx = drag.x + (e.clientX - drag.sx) / drag.w * 100;
      var ny = drag.y + (e.clientY - drag.sy) / drag.h * 100;
      nx = Math.max(0, Math.min(100 - drag.bw, nx));
      ny = Math.max(0, Math.min(100 - drag.bh, ny));
      var snappedV = null, snappedH = null;
      var center = nx + drag.bw / 2;
      if (Math.abs(center - 50) < 1.4) { nx = 50 - drag.bw / 2; snappedV = 50; }
      blocks.forEach(function (other) {
        if (other === drag.el) return;
        var ox = parseFloat(other.getAttribute('data-x')) || 0;
        var oy = parseFloat(other.getAttribute('data-y')) || 0;
        var ow = other.offsetWidth / drag.w * 100;
        if (snappedV == null && Math.abs(nx - ox) < 1.2) { nx = ox; snappedV = ox; }
        if (snappedV == null && Math.abs(nx + drag.bw - (ox + ow)) < 1.2) { nx = ox + ow - drag.bw; snappedV = ox + ow; }
        if (snappedH == null && Math.abs(ny - oy) < 1.6) { ny = oy; snappedH = oy; }
      });
      nx = Math.max(0, Math.min(100 - drag.bw, nx));
      ny = Math.max(0, Math.min(100 - drag.bh, ny));
      place(drag.el, Math.round(nx * 10) / 10, Math.round(ny * 10) / 10);
      showGuides(snappedV, snappedH);
      if (status) {
        status.textContent = 'x ' + nx.toFixed(1) + '% · y ' + ny.toFixed(1) + '% · ' +
          (snappedV != null || snappedH != null ? '已吸附参考线' : '自由移动');
      }
    });

    var end = function (e) {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      drag.el.classList.remove('is-on');
      drag.el.classList.add('is-settled');
      try { drag.el.releasePointerCapture(drag.id); } catch (err) { /* 忽略 */ }
      drag = null;
      showGuides(null, null);
      if (status) status.textContent = '已吸附到网格 · 间距 8px';
    };
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);

    if (reset) {
      reset.addEventListener('click', function () {
        blocks.forEach(function (el) {
          el.classList.add('is-settled');
          place(el, parseFloat(el.getAttribute('data-home-x')) || 0, parseFloat(el.getAttribute('data-home-y')) || 0);
        });
        showGuides(null, null);
        if (status) status.textContent = '已按默认位置自动整理';
      });
    }
    blocks.forEach(function (el) {
      el.setAttribute('data-home-x', el.getAttribute('data-x'));
      el.setAttribute('data-home-y', el.getAttribute('data-y'));
    });
  }

  /* ---------- 「怎么用」示意动画：光标点一下改内容，纸张实时更新 ---------- */

  (function () {
  var wb = document.getElementById('workbench');
  if (!wb) return;
  {
    var stage = document.getElementById('wb-stage');
    var cursor = document.getElementById('wb-cursor');
    var ripple = document.getElementById('wb-ripple');
    var field = wb.querySelector('.wb__field[data-k="b1"]');
    var fieldText = field.querySelector('b');
    var paperLine = wb.querySelector('.wb-line[data-k="b1"]');
    var track = document.getElementById('wb-track');
    var knob = document.getElementById('wb-knob');
    var valEl = document.getElementById('wb-val');
    var sheet = document.getElementById('wb-sheet');
    var tpls = toArray(wb.querySelectorAll('.wb__tpl'));
    var steps = toArray(wb.querySelectorAll('.wb__steps li'));
    var FINAL_TEXT = '主导 3 场社区活动，新增用户 1200+';
    var START_TEXT = fieldText.textContent;
    var KNOB_FROM = 62, KNOB_TO = 48, PHOTO_FROM = 17, PHOTO_TO = 14.4, PX_FROM = 90, PX_TO = 76;
    var runId = 0;
    var ABORT = {};
    var pos = { x: 40, y: 60 };

    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var guard = function (id, fn) {
      return function (v) { if (id !== runId) throw ABORT; return fn ? fn(v) : v; };
    };
    var spot = function (el, fx, fy) {
      var s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
      return { x: r.left - s.left + r.width * fx, y: r.top - s.top + r.height * fy };
    };
    var place = function (p, dur) {
      pos = p;
      cursor.style.transitionDuration = dur + 'ms';
      cursor.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    };
    var moveTo = function (el, fx, fy, dur) { place(spot(el, fx, fy), dur); return sleep(dur); };
    var click = function () {
      cursor.classList.add('is-down');
      ripple.style.left = pos.x.toFixed(1) + 'px';
      ripple.style.top = pos.y.toFixed(1) + 'px';
      ripple.classList.remove('is-on');
      void ripple.offsetWidth;
      ripple.classList.add('is-on');
      return sleep(140).then(function () { cursor.classList.remove('is-down'); });
    };
    var setStep = function (n) {
      steps.forEach(function (li, i) { li.classList.toggle('is-on', i <= n); });
    };
    var setKnob = function (p) {
      track.style.setProperty('--p', p.toFixed(1) + '%');
      valEl.textContent = Math.round(PX_FROM + (PX_TO - PX_FROM) * ((p - KNOB_FROM) / (KNOB_TO - KNOB_FROM))) + 'px';
      sheet.style.setProperty('--photo', (PHOTO_FROM + (PHOTO_TO - PHOTO_FROM) * ((p - KNOB_FROM) / (KNOB_TO - KNOB_FROM))).toFixed(2) + '%');
    };
    var typeText = function (text, speed, id) {
      return new Promise(function (res) {
        var i = 0;
        fieldText.textContent = '';
        paperLine.textContent = '';
        var tick = function () {
          if (id !== runId) { res(); return; }
          i++;
          fieldText.textContent = text.slice(0, i);
          paperLine.textContent = text.slice(0, i);
          if (i < text.length) setTimeout(tick, speed); else res();
        };
        tick();
      });
    };
    var slideKnob = function (dur, id) {
      return new Promise(function (res) {
        var t0 = performance.now();
        var step = function (now) {
          if (id !== runId) { res(); return; }
          var p = Math.min(1, (now - t0) / dur);
          setKnob(KNOB_FROM + (KNOB_TO - KNOB_FROM) * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step); else res();
        };
        requestAnimationFrame(step);
      });
    };

    var resetState = function () {
      cursor.classList.remove('is-on', 'is-down');
      field.classList.remove('is-focus', 'is-sel', 'is-typing');
      paperLine.classList.remove('is-live');
      fieldText.textContent = START_TEXT;
      paperLine.textContent = START_TEXT;
      setKnob(KNOB_FROM);
      tpls.forEach(function (t, i) { t.classList.toggle('is-on', i === 0); });
      sheet.classList.remove('is-tpl-b');
      wb.classList.remove('is-swap');
      steps.forEach(function (li) { li.classList.remove('is-on'); });
      wb.removeAttribute('data-played');
      place(spot(wb.querySelector('.wb__ptitle'), 1.5, 1.6), 0);
    };

    var finish = function () {
      runId++;
      cursor.classList.remove('is-on', 'is-down');
      field.classList.remove('is-focus', 'is-sel', 'is-typing');
      paperLine.classList.remove('is-live');
      fieldText.textContent = FINAL_TEXT;
      paperLine.textContent = FINAL_TEXT;
      setKnob(KNOB_TO);
      tpls.forEach(function (t, i) { t.classList.toggle('is-on', i === 1); });
      sheet.classList.add('is-tpl-b');
      wb.classList.remove('is-swap');
      setStep(steps.length - 1);
      wb.setAttribute('data-played', '1');
    };

    var play = function () {
      if (reduce) { finish(); return; }
      var id = ++runId;
      resetState();
      cursor.classList.add('is-on');
      setStep(0);
      sleep(260)
        .then(guard(id, function () { return moveTo(field, 0.56, 0.62, 620); }))
        .then(guard(id, click))
        .then(guard(id, function () {
          field.classList.add('is-focus', 'is-sel');
          paperLine.classList.add('is-live');
          return sleep(320);
        }))
        .then(guard(id, function () {
          field.classList.remove('is-sel');
          field.classList.add('is-typing');
          return typeText(FINAL_TEXT, 42, id);
        }))
        .then(guard(id, function () {
          field.classList.remove('is-typing');
          return sleep(340);
        }))
        .then(guard(id, function () { setStep(1); return moveTo(knob, 0.5, 0.5, 560); }))
        .then(guard(id, click))
        .then(guard(id, function () { knob.classList.add('is-drag'); return slideKnob(520, id); }))
        .then(guard(id, function () {
          knob.classList.remove('is-drag');
          return sleep(320);
        }))
        .then(guard(id, function () { setStep(2); return moveTo(tpls[1], 0.5, 0.55, 560); }))
        .then(guard(id, click))
        .then(guard(id, function () {
          tpls.forEach(function (t, i) { t.classList.toggle('is-on', i === 1); });
          sheet.classList.add('is-tpl-b');
          /* 换版瞬间在画布上扫过一道红色印版线（.is-swap 只驱动 .wb__sweep 动画） */
          wb.classList.remove('is-swap');
          void wb.offsetWidth;
          wb.classList.add('is-swap');
          return sleep(680);
        }))
        .then(guard(id, function () {
          field.classList.remove('is-focus');
          paperLine.classList.remove('is-live');
          cursor.classList.remove('is-on');
          wb.setAttribute('data-played', '1');
        }))
        .catch(function (err) { if (err !== ABORT) throw err; });
    };

    resetState();
    if (reduce) {
      finish();
    } else {
      registerHook(wb, function () { play(); }, function () {
        runId++;
        cursor.classList.remove('is-on', 'is-down');
      });
    }
    if (!reduce && 'IntersectionObserver' in window) {
      var ioPlayed = false;
      var wo = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting || ioPlayed || isPaged()) return;
        ioPlayed = true;
        wo.disconnect();
        play();
      }, { threshold: 0.35 });
      wo.observe(wb);
    }
  }
  })();

  /* ---------- 导入示意：滚动到该区块时，光标点一下「导入 PDF」 ---------- */

  (function () {
    var box = document.getElementById('importer');
    if (!box) return;
    var btn = document.getElementById('importer-btn');
    var label = document.getElementById('importer-label');
    var file = document.getElementById('importer-file');
    var cursor = document.getElementById('importer-cursor');
    var ripple = document.getElementById('importer-ripple');
    var START_LABEL = label.textContent;
    var runId = 0;
    var ABORT = {};
    var pos = { x: 180, y: 90 };

    var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var guard = function (id, fn) {
      return function (v) { if (id !== runId) throw ABORT; return fn ? fn(v) : v; };
    };
    var spot = function (el, fx, fy) {
      var s = box.getBoundingClientRect(), r = el.getBoundingClientRect();
      return { x: r.left - s.left + r.width * fx, y: r.top - s.top + r.height * fy };
    };
    var place = function (p, dur) {
      pos = p;
      cursor.style.transitionDuration = dur + 'ms';
      cursor.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
    };
    var moveTo = function (el, fx, fy, dur) { place(spot(el, fx, fy), dur); return sleep(dur); };
    var click = function () {
      cursor.classList.add('is-down');
      btn.classList.add('is-down');
      ripple.style.left = pos.x.toFixed(1) + 'px';
      ripple.style.top = pos.y.toFixed(1) + 'px';
      ripple.classList.remove('is-on');
      void ripple.offsetWidth;
      ripple.classList.add('is-on');
      return sleep(150).then(function () {
        cursor.classList.remove('is-down');
        btn.classList.remove('is-down');
      });
    };
    var resetState = function () {
      cursor.classList.remove('is-on', 'is-down');
      btn.classList.remove('is-down', 'is-done');
      label.textContent = START_LABEL;
      file.classList.remove('is-in');
      box.removeAttribute('data-played');
      place(spot(btn, 1.9, 2.6), 0);
    };
    var finish = function () {
      runId++;
      cursor.classList.remove('is-on', 'is-down');
      file.classList.add('is-in');
      btn.classList.add('is-done');
      label.textContent = '已导入 1 份';
      box.setAttribute('data-played', '1');
    };

    var play = function () {
      if (reduce) { finish(); return; }
      var id = ++runId;
      resetState();
      cursor.classList.add('is-on');
      sleep(240)
        .then(guard(id, function () { return moveTo(btn, 0.64, 0.62, 620); }))
        .then(guard(id, click))
        .then(guard(id, function () {
          btn.classList.add('is-done');
          label.textContent = '已导入 1 份';
          file.classList.add('is-in');
          return sleep(900);
        }))
        .then(guard(id, function () {
          cursor.classList.remove('is-on');
          box.setAttribute('data-played', '1');
        }))
        .catch(function (err) { if (err !== ABORT) throw err; });
    };

    resetState();
    if (reduce) {
      finish();
      return;
    }
    registerHook(box, function () { play(); }, function () {
      runId++;
      cursor.classList.remove('is-on', 'is-down');
    });
    if ('IntersectionObserver' in window) {
      var ioPlayed = false;
      var io = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting || ioPlayed || isPaged()) return;
        ioPlayed = true;
        io.disconnect();
        play();
      }, { threshold: 0.4 });
      io.observe(box);
    }
  })();

  /* ---------- 模板走马灯：悬停时平滑减速到停，移开后恢复原速 ---------- */

  var marquees = toArray(document.querySelectorAll('.marquee'));
  if (!reduce && marquees.length && typeof Element.prototype.getAnimations === 'function') {
    root.classList.add('has-waapi');
    marquees.forEach(function (m) {
      var track = m.querySelector('.marquee__track');
      if (!track) return;
      var rate = 1, target = 1, raf = 0;
      var apply = function () {
        var anims = track.getAnimations ? track.getAnimations() : [];
        for (var i = 0; i < anims.length; i++) anims[i].playbackRate = rate;
      };
      var tick = function () {
        rate += (target - rate) * 0.16;
        if (Math.abs(target - rate) < 0.01) { rate = target; apply(); raf = 0; return; }
        apply();
        raf = requestAnimationFrame(tick);
      };
      var go = function (t) { target = t; if (!raf) raf = requestAnimationFrame(tick); };
      m.addEventListener('pointerenter', function () { go(0); });
      m.addEventListener('pointerleave', function () { go(1); });
    });
  }

  /* ---------- 复制 Skill 地址 ---------- */

  var copyBtn = document.getElementById('copy-skill');
  var skillCode = document.getElementById('skill-url');
  if (skillCode) {
    try { skillCode.textContent = new URL('skill/SKILL.md', location.href).href; } catch (e) { /* 保持相对地址 */ }
  }
  if (copyBtn && skillCode) {
    var fallback = function (text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      var done = false;
      try { done = document.execCommand('copy'); } catch (e) { done = false; }
      ta.remove();
      return done;
    };
    copyBtn.addEventListener('click', function () {
      var text = skillCode.textContent;
      var ok = function () {
        copyBtn.textContent = '已复制';
        setTimeout(function () { copyBtn.textContent = '复制地址'; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok, function () { if (fallback(text)) ok(); });
      } else if (fallback(text)) ok();
    });
  }

  /* 首屏（或直达锚点所在屏）入场动画：等本轮所有区块钩子注册完再触发 */
  setTimeout(function () {
    if (!panes.length) return;
    var y = window.pageYOffset || root.scrollTop || 0;
    var idx = y > 4 ? nearestPane() : 0;
    if (isPaged() && y > 4) {
      var top = paneTop(idx);
      if (Math.abs(y - top) > 2) window.scrollTo(0, top);
    }
    enterPane(panes[idx], { force: true, initial: true });
  }, 40);
})();
