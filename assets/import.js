/* 页见 · 简历导入解析（纯前端、无外部依赖）：PDF 文本提取 + 简历结构识别 + 版式识别 */
(function (root) {
  'use strict';

  /* ---------- 基础工具 ---------- */

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const txt = (v) => String(v == null ? '' : v).replace(/\u00a0/g, ' ').trim();
  const compact = (s) => String(s || '').replace(/[\s\u3000]+/g, '');

  function latin1(bytes, start, end) {
    let s = '';
    const b = bytes;
    const e = end == null ? b.length : end;
    for (let i = start || 0; i < e; i++) s += String.fromCharCode(b[i]);
    return s;
  }

  function bytesFromBase64(b64) {
    const bin = atob(String(b64 || '').replace(/\s+/g, ''));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* ---------- 解压（FlateDecode） ---------- */

  async function inflate(bytes) {
    const raw = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    if (typeof DecompressionStream === 'function') {
      for (const fmt of ['deflate', 'deflate-raw']) {
        try {
          const ds = new DecompressionStream(fmt);
          const writer = ds.writable.getWriter();
          writer.write(raw).catch(() => {});
          writer.close().catch(() => {});
          const buf = await new Response(ds.readable).arrayBuffer();
          if (buf.byteLength) return new Uint8Array(buf);
        } catch (e) { /* 尝试下一种格式 */ }
      }
    }
    return null;
  }

  /* ---------- PDF 对象解析 ---------- */

  function parseObjects(bytes) {
    const text = latin1(bytes);
    const objs = {};
    const re = /(\d+)\s+(\d+)\s+obj\b/g;
    let m;
    const starts = [];
    while ((m = re.exec(text))) starts.push({ num: Number(m[1]), at: m.index, bodyAt: re.lastIndex });
    for (let i = 0; i < starts.length; i++) {
      const st = starts[i];
      const end = i + 1 < starts.length ? starts[i + 1].at : text.length;
      const body = text.slice(st.bodyAt, end);
      const endobj = body.lastIndexOf('endobj');
      const cut = endobj >= 0 ? body.slice(0, endobj) : body;
      const si = cut.search(/\bstream\r?\n/);
      let dict = cut;
      let stream = null;
      let streamStart = -1;
      let streamEnd = -1;
      if (si >= 0) {
        dict = cut.slice(0, si);
        let dataAt = st.bodyAt + si;
        if (text.charAt(dataAt + 6) === '\r') dataAt += 7; else dataAt += 7;
        streamStart = dataAt;
        const ei = cut.indexOf('endstream');
        streamEnd = ei >= 0 ? st.bodyAt + ei : end;
        stream = bytes.subarray(streamStart, streamEnd);
      }
      objs[st.num] = { num: st.num, dict: dict, stream: stream, raw: cut };
    }
    return { text: text, objs: objs };
  }

  function getRefNum(v) {
    const m = /(\d+)\s+\d+\s+R/.exec(String(v || ''));
    return m ? Number(m[1]) : 0;
  }

  function dictValue(dict, key) {
    const s = String(dict || '');
    const at = s.search(new RegExp('/' + key + '\\b'));
    if (at < 0) return '';
    let rest = s.slice(at + key.length + 1).replace(/^\s+/, '');
    if (rest.charAt(0) === '[') {
      const end = rest.indexOf(']');
      return end >= 0 ? rest.slice(0, end + 1) : rest;
    }
    if (rest.charAt(0) === '<' && rest.charAt(1) !== '<') {
      const end = rest.indexOf('>');
      return end >= 0 ? rest.slice(0, end + 1) : rest;
    }
    if (rest.slice(0, 2) === '<<') {
      let depth = 0;
      for (let i = 0; i < rest.length - 1; i++) {
        if (rest.slice(i, i + 2) === '<<') { depth++; i++; }
        else if (rest.slice(i, i + 2) === '>>') { depth--; i++; if (depth === 0) return rest.slice(0, i + 1); }
      }
      return rest;
    }
    const m = /^(\d+\s+\d+\s+R|\/[^\s/<>[\]()]+|[^\s<>[\]()/]+)/.exec(rest);
    return m ? m[1] : '';
  }

  function streamLength(dict, objs) {
    const v = dictValue(dict, 'Length');
    if (/^\d+$/.test(v)) return Number(v);
    const n = getRefNum(v);
    if (n && objs[n]) {
      const m = /(\d+)/.exec(objs[n].raw || '');
      if (m) return Number(m[1]);
    }
    return -1;
  }

  async function decodeStream(obj, objs) {
    if (!obj || !obj.stream) return null;
    let stream = obj.stream;
    const len = streamLength(obj.dict, objs);
    if (len >= 0 && len <= stream.length) stream = stream.subarray(0, len);
    const filter = dictValue(obj.dict, 'Filter');
    if (/FlateDecode/.test(filter)) {
      const out = await inflate(stream);
      return out || null;
    }
    if (!filter) return stream;
    // 其他滤镜暂不支持
    const out = await inflate(stream);
    return out || null;
  }

  /* 展开对象流（PDF 1.5+ 的 /ObjStm 里也存着字体字典等对象） */
  async function expandObjectStreams(objs) {
    const nums = Object.keys(objs).map(Number);
    for (const n of nums) {
      const o = objs[n];
      if (!o || !o.dict || !/\/Type\s*\/ObjStm\b/.test(o.dict)) continue;
      const data = await decodeStream(o, objs);
      if (!data) continue;
      const str = latin1(data);
      const first = Number((/\/(?:First)\s+(\d+)/.exec(o.dict) || [])[1] || 0);
      const count = Number((/\/(?:N)\s+(\d+)/.exec(o.dict) || [])[1] || 0);
      const head = str.slice(0, first).trim().split(/\s+/).map(Number);
      for (let i = 0; i < count; i++) {
        const num = head[i * 2];
        const off = head[i * 2 + 1];
        const nextOff = i + 1 < count ? head[(i + 1) * 2 + 1] : str.length - first;
        if (!num || off == null) continue;
        const body = str.slice(first + off, first + (isFinite(nextOff) ? nextOff : str.length - first));
        if (!objs[num]) objs[num] = { num: num, dict: body, stream: null, raw: body, inline: true };
      }
    }
  }

  /* ---------- ToUnicode CMap ---------- */

  function hexToUnicode(hex) {
    const h = String(hex || '').replace(/[^0-9a-fA-F]/g, '');
    let s = '';
    for (let i = 0; i + 3 < h.length; i += 4) s += String.fromCharCode(parseInt(h.slice(i, i + 4), 16));
    if (!s && h.length === 2) s = String.fromCharCode(parseInt(h, 16));
    return s;
  }

  function parseCMap(text) {
    const map = {};
    let codeLen = 1;
    const note = (srcHex) => { const len = srcHex.replace(/[^0-9a-fA-F]/g, '').length; if (len > codeLen) codeLen = len; };
    let m;
    const bfchar = /beginbfchar([\s\S]*?)endbfchar/g;
    while ((m = bfchar.exec(text))) {
      const re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g;
      let x;
      while ((x = re.exec(m[1]))) { map[x[1].toUpperCase()] = hexToUnicode(x[2]); note(x[1]); }
    }
    const bfrange = /beginbfrange([\s\S]*?)endbfrange/g;
    while ((m = bfrange.exec(text))) {
      const re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]*)>|\[([^\]]*)\])/g;
      let x;
      while ((x = re.exec(m[1]))) {
        const lo = parseInt(x[1], 16);
        const hi = parseInt(x[2], 16);
        if (!isFinite(lo) || !isFinite(hi) || hi < lo || hi - lo > 65535) continue;
        note(x[1]);
        const len = x[1].replace(/[^0-9a-fA-F]/g, '').length;
        if (x[3] != null) {
          const baseHex = x[3].replace(/[^0-9a-fA-F]/g, '');
          const base = parseInt(baseHex.slice(-4) || '0', 16);
          const prefix = baseHex.slice(0, Math.max(0, baseHex.length - 4));
          for (let c = lo; c <= hi; c++) {
            const key = c.toString(16).toUpperCase().padStart(len, '0');
            const unit = (base + (c - lo)) & 0xffff;
            map[key] = hexToUnicode(prefix + unit.toString(16).padStart(4, '0'));
          }
        } else {
          const units = String(x[4] || '').match(/<([0-9a-fA-F]*)>/g) || [];
          units.forEach((u, i) => {
            const key = (lo + i).toString(16).toUpperCase().padStart(len, '0');
            map[key] = hexToUnicode(u.slice(1, -1));
          });
        }
      }
    }
    return { map: map, codeLen: Math.max(1, codeLen / 2) };
  }

  function decodeHexToBytes(hex) {
    const h = String(hex || '').replace(/[^0-9a-fA-F]/g, '');
    const out = [];
    for (let i = 0; i + 1 < h.length; i += 2) out.push(parseInt(h.slice(i, i + 2), 16));
    return out;
  }

  /* ---------- 字体编码描述 ----------
   * 很多中文 PDF（Word / WPS / 各类简历工具导出）的 Type0 字体用的是预定义 CMap
   * （/GBK-EUC-H、/GBpc-EUC-H、/UniGB-UCS2-H 等），而且不带 ToUnicode。
   * 这时字节本身就是 GBK / GB18030 / UCS2 码位，直接按对应编码解即可，不能退化到 Latin-1。
   */

  const decoders = {};
  function decoderFor(label) {
    if (decoders[label] !== undefined) return decoders[label];
    let d = null;
    try { d = new TextDecoder(label); } catch (e) { d = null; }
    decoders[label] = d;
    return d;
  }

  /* 预定义 CMap → 解码方式。codeLen 表示每个字符码占几个字节 */
  function encodingFor(encName) {
    const n = String(encName || '').replace(/^\//, '');
    if (!n) return null;
    if (/^(GBK-EUC|GBpc-EUC|GBK2K|GBKp-EUC)-[HV]$/i.test(n)) return { kind: 'gbk', codeLen: 2, label: 'gbk' };
    if (/^GB18030/i.test(n)) return { kind: 'gbk', codeLen: 2, label: 'gb18030' };
    if (/^UniGB-(UCS2|UTF16)-[HV]$/i.test(n)) return { kind: 'utf16', codeLen: 2, label: 'utf-16be' };
    if (/^Identity-[HV]$/i.test(n)) return { kind: 'identity', codeLen: 2, label: null };
    if (/^(ETen|Adobe)-(B5|GB|CNS|ETen|Identity)/i.test(n)) return { kind: 'gbk', codeLen: 2, label: 'gbk' };
    return null;
  }

  /* 从字体字典里取出 /Encoding 的名字（可能是名字，也可能是引用到 CMap 流） */
  function encodingNameOf(fdict, objs) {
    const raw = dictValue(fdict, 'Encoding');
    if (!raw) return '';
    if (raw.charAt(0) === '/') return raw.slice(1);
    const n = getRefNum(raw);
    if (n && objs[n] && objs[n].dict) {
      const cm = (/\/CMapName\s*\/([^\s/<>[\]()]+)/.exec(objs[n].dict) || [])[1];
      if (cm) return cm;
    }
    return '';
  }

  /* 简单字体（TrueType / Type1，单字节）：/Encoding /WinAnsiEncoding 等 */
  function simpleEncodingOf(fdict) {
    const raw = dictValue(fdict, 'Encoding');
    if (!raw || raw.charAt(0) !== '/') return null;
    const n = raw.slice(1);
    if (/^WinAnsi/i.test(n)) return { kind: 'single', codeLen: 1, label: 'windows-1252' };
    if (/^MacRoman/i.test(n)) return { kind: 'single', codeLen: 1, label: 'macintosh' };
    if (/^(Standard|PDFDoc|MacExpert)/i.test(n)) return { kind: 'single', codeLen: 1, label: 'windows-1252' };
    return null;
  }

  function decodeWithEncoding(bytes, enc) {
    if (!enc) return null;
    if (enc.kind === 'gbk') {
      const d = decoderFor(enc.label);
      if (!d) return null;
      return d.decode(new Uint8Array(bytes));
    }
    if (enc.kind === 'utf16') {
      let s = '';
      for (let i = 0; i + 1 < bytes.length; i += 2) s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      return s;
    }
    if (enc.kind === 'single') {
      const d = decoderFor(enc.label);
      if (!d) return null;
      return d.decode(new Uint8Array(bytes));
    }
    return null;
  }

  /* 把字节按编码解成文字；优先 ToUnicode，其次字体编码，最后退化 */
  function decodeBytesForFont(bytes, font) {
    if (!font) return decodePdfStringBytes(bytes, null);
    const cmap = font.cmap;
    if (cmap && Object.keys(cmap.map).length) {
      const step = cmap.codeLen >= 2 ? 2 : 1;
      let out = '';
      let miss = 0;
      const total = Math.ceil(bytes.length / step) || 1;
      for (let i = 0; i < bytes.length; i += step) {
        const chunk = bytes.slice(i, i + step);
        if (!chunk.length) break;
        const key = chunk.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join('');
        const hit = cmap.map[key] || (step === 2 ? cmap.map[key.replace(/^00/, '')] || cmap.map[key] : null);
        if (hit != null) out += hit;
        else { miss++; out += step === 1 ? String.fromCharCode(chunk[0]) : '\ufffd'; }
      }
      // ToUnicode 命中率太低时（映射表不全 / 与实际编码不符），改用字体自带编码
      if (miss / total > 0.5 && font.enc) {
        const alt = decodeWithEncoding(bytes, font.enc);
        if (alt && !/\ufffd/.test(alt)) return alt;
      }
      return out;
    }
    const byEnc = decodeWithEncoding(bytes, font.enc);
    if (byEnc != null && byEnc !== '') return byEnc;
    return decodePdfStringBytes(bytes, null);
  }

  function decodePdfStringBytes(bytes, cmap) {
    if (cmap && Object.keys(cmap.map).length) {
      const step = cmap.codeLen >= 2 ? 2 : 1;
      let out = '';
      for (let i = 0; i < bytes.length; i += step) {
        const chunk = bytes.slice(i, i + step);
        if (!chunk.length) break;
        const key = chunk.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join('');
        const hit = cmap.map[key] || (step === 2 ? cmap.map[key.replace(/^00/, '')] || cmap.map[key] : null);
        if (hit != null) out += hit;
        else if (step === 1) out += String.fromCharCode(chunk[0]);
        else out += '\ufffd';
      }
      return out;
    }
    // 没有 ToUnicode：先试 UTF-16BE（有 BOM 或以 0 开头的高位字节），再退化为 latin1
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) {
      let s = '';
      for (let i = 2; i + 1 < bytes.length; i += 2) s += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      return s;
    }
    let out = '';
    try { out = new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes)); } catch (e) { out = ''; }
    if (/\ufffd/.test(out)) {
      out = '';
      for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    }
    return out;
  }

  /* ---------- 内容流：词法分析 ---------- */

  function lexPdf(s) {
    const out = [];
    let i = 0;
    const n = s.length;
    const isWs = (c) => c === ' ' || c === '\n' || c === '\r' || c === '\t' || c === '\f' || c === '\0';
    const isDelim = (c) => '()<>[]{}/%'.indexOf(c) >= 0;
    while (i < n) {
      const c = s[i];
      if (isWs(c)) { i++; continue; }
      if (c === '%') { while (i < n && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
      if (c === '(') {
        let depth = 1; i++;
        const bytes = [];
        while (i < n && depth > 0) {
          let ch = s[i];
          if (ch === '\\') {
            const nx = s[i + 1];
            i += 2;
            if (nx === 'n') bytes.push(10);
            else if (nx === 'r') bytes.push(13);
            else if (nx === 't') bytes.push(9);
            else if (nx === 'b') bytes.push(8);
            else if (nx === 'f') bytes.push(12);
            else if (nx === '\r') { if (s[i] === '\n') i++; }
            else if (nx === '\n') { /* 续行 */ }
            else if (nx >= '0' && nx <= '7') {
              let oct = nx;
              for (let k = 0; k < 2 && s[i] >= '0' && s[i] <= '7'; k++) { oct += s[i]; i++; }
              bytes.push(parseInt(oct, 8) & 255);
            } else if (nx == null) { /* 结束 */ }
            else bytes.push(nx.charCodeAt(0) & 255);
            continue;
          }
          if (ch === '(') depth++;
          else if (ch === ')') { depth--; if (depth === 0) { i++; break; } }
          bytes.push(ch.charCodeAt(0) & 255);
          i++;
        }
        out.push({ t: 'str', bytes: bytes });
        continue;
      }
      if (c === '<') {
        if (s[i + 1] === '<') { out.push({ t: 'op', v: '<<' }); i += 2; continue; }
        i++;
        let hex = '';
        while (i < n && s[i] !== '>') { hex += s[i]; i++; }
        i++;
        out.push({ t: 'str', bytes: decodeHexToBytes(hex) });
        continue;
      }
      if (c === '>') { if (s[i + 1] === '>') { out.push({ t: 'op', v: '>>' }); i += 2; continue; } i++; continue; }
      if (c === '[') { out.push({ t: 'op', v: '[' }); i++; continue; }
      if (c === ']') { out.push({ t: 'op', v: ']' }); i++; continue; }
      if (c === '/') {
        i++;
        let name = '';
        while (i < n && !isWs(s[i]) && !isDelim(s[i])) { name += s[i]; i++; }
        out.push({ t: 'name', v: name });
        continue;
      }
      let tok = '';
      while (i < n && !isWs(s[i]) && !isDelim(s[i])) { tok += s[i]; i++; }
      if (tok) {
        if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(tok)) out.push({ t: 'num', v: Number(tok) });
        else out.push({ t: 'op', v: tok });
      }
    }
    return out;
  }

  /* ---------- 内容流：抽取文字片段 ---------- */

  function approxWidth(str, size) {
    let w = 0;
    for (const ch of String(str)) {
      const c = ch.charCodeAt(0);
      if (c > 0x2e7f) w += size;                 // CJK 与全角
      else if (c === 32 || c === 9) w += size * 0.28;   // 空格
      else if (/[iIl1|.,:;'!]/.test(ch)) w += size * 0.28; // 窄字符
      else if (/[A-Z@%&MW]/.test(ch)) w += size * 0.68;    // 宽字符
      else w += size * 0.53;
    }
    return w;
  }

  function extractRunsFromContent(content, fontMaps) {
    const toks = lexPdf(content);
    const runs = [];
    let stack = [];
    let x = 0, y = 0, leading = 0, size = 12;
    let fontName = '';
    let sx = 1, sy = 1;
    const fontOf = () => (fontMaps && fontName && fontMaps[fontName]) || null;
    const pushRun = (bytes) => {
      const str = decodeBytesForFont(bytes, fontOf());
      if (!str) return;
      const clean = str.replace(/\u0000/g, '');
      const adv = approxWidth(clean, size) * sx;
      if (!clean.trim()) { x += adv; return; }
      runs.push({ x: x, y: y, size: size * Math.abs(sy || 1), text: clean, w: adv });
      x += adv;
    };
    const nextLine = () => { y -= leading || size * 1.2; x = 0; };
    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i];
      if (tk.t === 'op') {
        const op = tk.v;
        if (op === '[') { const arr = []; i++; while (i < toks.length && !(toks[i].t === 'op' && toks[i].v === ']')) { arr.push(toks[i]); i++; } stack.push({ t: 'arr', v: arr }); continue; }
        if (op === '<<') { i++; while (i < toks.length && !(toks[i].t === 'op' && toks[i].v === '>>')) i++; continue; }
        if (op === 'BT') { x = 0; y = 0; sx = 1; sy = 1; stack = []; continue; }
        if (op === 'ET') { stack = []; continue; }
        if (op === 'Tf') {
          const sz = stack[stack.length - 1];
          const nm = stack[stack.length - 2];
          if (sz && sz.t === 'num') size = Math.abs(sz.v) || size;
          if (nm && nm.t === 'name') fontName = nm.v;
          stack = [];
          continue;
        }
        if (op === 'Td' || op === 'TD') {
          const ty = stack[stack.length - 1];
          const tx = stack[stack.length - 2];
          if (tx && tx.t === 'num') x += tx.v * sx;
          if (ty && ty.t === 'num') { y += ty.v * sy; if (op === 'TD') leading = -ty.v * sy; }
          stack = [];
          continue;
        }
        if (op === 'Tm') {
          const a = stack.length >= 6 ? stack[stack.length - 6] : null;
          const d = stack.length >= 3 ? stack[stack.length - 3] : null;
          const e = stack[stack.length - 2];
          const f = stack[stack.length - 1];
          if (a && a.t === 'num' && a.v > 0) sx = a.v;
          if (d && d.t === 'num' && d.v > 0) sy = d.v;
          if (e && e.t === 'num') x = e.v;
          if (f && f.t === 'num') y = f.v;
          stack = [];
          continue;
        }
        if (op === 'TL') { const v = stack[stack.length - 1]; if (v && v.t === 'num') leading = v.v * sy; stack = []; continue; }
        if (op === 'T*') { nextLine(); stack = []; continue; }
        if (op === 'Tj' || op === '\'') {
          if (op === '\'') nextLine();
          const v = stack[stack.length - 1];
          if (v && v.t === 'str') pushRun(v.bytes);
          stack = [];
          continue;
        }
        if (op === '"') {
          nextLine();
          const v = stack[stack.length - 1];
          if (v && v.t === 'str') pushRun(v.bytes);
          stack = [];
          continue;
        }
        if (op === 'TJ') {
          const v = stack[stack.length - 1];
          if (v && v.t === 'arr') {
            // TJ 里的数字是字距微调（千分之一 em）。很小的值（如 0.000 / -0.001）只是排版抖动，
            // 不能当成分段点，否则会把 Photoshop 这类词切成「P h o t o sh o p」。
            // 只有明显大于一个空格宽度的调整，才视为真实间隙并断开。
            let acc = [];
            let kern = 0;
            const flush = () => { if (acc.length) { pushRun(acc); acc = []; } };
            v.v.forEach((el) => {
              if (el.t === 'str') acc = acc.concat(el.bytes);
              else if (el.t === 'num') {
                kern += el.v;
                if (Math.abs(kern) / 1000 * size * sx > Math.max(1.2, size * 0.22)) {
                  flush();
                  x -= (kern / 1000) * size * sx;
                  kern = 0;
                }
              }
            });
            if (kern) x -= (kern / 1000) * size * sx;
            flush();
          }
          stack = [];
          continue;
        }
        if (op === 'q') { stack = []; continue; }
        if (op === 'Q') { stack = []; continue; }
        // 其他操作符（cm、re、f、rg 等）：清空操作数
        stack = [];
        continue;
      }
      stack.push(tk);
    }
    return runs;
  }

  /* ---------- 页面、资源与字体 ---------- */

  function orderPages(objs) {
    const all = Object.keys(objs).map((k) => objs[k]);
    const pageObjs = all.filter((o) => o && o.dict && /\/Type\s*\/Page\b/.test(o.dict) && !/\/Type\s*\/Pages\b/.test(o.dict));
    const order = [];
    const seen = {};
    const walk = (num) => {
      if (!num || seen[num] || order.length > 300) return;
      seen[num] = 1;
      const o = objs[num];
      if (!o || !o.dict) return;
      if (/\/Type\s*\/Pages\b/.test(o.dict)) {
        const kids = (dictValue(o.dict, 'Kids') || '').match(/\d+\s+\d+\s+R/g) || [];
        kids.forEach((r) => walk(getRefNum(r)));
      } else if (/\/Type\s*\/Page\b/.test(o.dict)) {
        order.push(o);
      }
    };
    const cat = all.find((o) => o && o.dict && /\/Type\s*\/Catalog\b/.test(o.dict));
    if (cat) walk(getRefNum(dictValue(cat.dict, 'Pages')));
    if (!order.length) return pageObjs.sort((a, b) => a.num - b.num);
    pageObjs.forEach((o) => { if (order.indexOf(o) < 0) order.push(o); });
    return order;
  }

  function resolveDict(v, objs) {
    const s = String(v || '').trim();
    if (s.slice(0, 2) === '<<') return s;
    const n = getRefNum(s);
    if (n && objs[n]) return objs[n].dict || '<< >>';
    return '';
  }

  async function fontMapsForPage(pageDict, objs, cache) {
    const resDict = resolveDict(dictValue(pageDict, 'Resources'), objs);
    const fontVal = dictValue(resDict, 'Font');
    const fontDict = resolveDict(fontVal, objs);
    const out = {};
    const re = /\/([A-Za-z0-9+._-]+)\s+(\d+)\s+\d+\s+R/g;
    let m;
    while ((m = re.exec(fontDict))) {
      const name = m[1];
      const num = Number(m[2]);
      if (cache[num] !== undefined) { out[name] = cache[num]; continue; }
      const fobj = objs[num];
      let font = { cmap: null, enc: null, twoByte: false };
      if (fobj && fobj.dict) {
        const isType0 = /\/Subtype\s*\/Type0\b/.test(fobj.dict);
        const tuVal = dictValue(fobj.dict, 'ToUnicode');
        const tuRef = getRefNum(tuVal);
        let tuObj = tuRef && objs[tuRef] ? objs[tuRef] : null;
        if (!tuObj) {
          const inlineAt = (fobj.raw || '').indexOf('/ToUnicode');
          if (inlineAt >= 0 && /stream/.test(fobj.raw.slice(inlineAt))) {
            const sub = parseObjects(new TextEncoder().encode(fobj.raw.slice(inlineAt)));
            const first = Object.values(sub.objs)[0];
            if (first && first.stream) tuObj = first;
          }
        }
        if (tuObj) {
          const data = await decodeStream(tuObj, objs);
          if (data) font.cmap = parseCMap(latin1(data));
        }
        if (isType0) {
          font.twoByte = true;
          font.enc = encodingFor(encodingNameOf(fobj.dict, objs));
        } else {
          font.enc = simpleEncodingOf(fobj.dict);
          if (!font.enc && /\/Subtype\s*\/Type0\b/.test(fobj.dict)) font.twoByte = true;
        }
      }
      cache[num] = font;
      out[name] = font;
    }
    return out;
  }

  async function pageContent(pageDict, objs) {
    const val = dictValue(pageDict, 'Contents');
    let refs = [];
    if (val.charAt(0) === '[') {
      refs = (val.match(/\d+\s+\d+\s+R/g) || []).map(getRefNum);
    } else {
      const n = getRefNum(val);
      if (n) refs = [n];
    }
    let content = '';
    for (const n of refs) {
      const o = objs[n];
      if (!o || !o.stream) continue;
      const data = await decodeStream(o, objs);
      if (data) content += latin1(data) + '\n';
    }
    return content;
  }

  /* ---------- 行分组 ---------- */

  function groupLines(runs, pageIndex) {
    const list = runs.filter((r) => r && txt(r.text)).slice().sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    list.forEach((r0) => {
      const t = String(r0.text).replace(/[\u0000\ufffd]/g, '');
      if (!t.trim()) return;
      const r = Object.assign({}, r0, { text: t });
      const tol = Math.max(2.4, r.size * 0.42);
      let ln = null;
      for (let i = 0; i < lines.length; i++) {
        if (Math.abs(lines[i].y - r.y) <= tol && Math.abs(lines[i].size - r.size) <= Math.max(3, r.size * 0.55)) { ln = lines[i]; break; }
      }
      if (!ln) { ln = { y: r.y, size: r.size, page: pageIndex, runs: [] }; lines.push(ln); }
      ln.runs.push(r);
    });
    lines.sort((a, b) => b.y - a.y);
    const out = [];
    lines.forEach((l) => {
      l.runs.sort((a, b) => a.x - b.x);
      const cells = [];
      let cur = null;
      l.runs.forEach((r) => {
        const t = r.text.replace(/\s+/g, ' ');
        if (!t.trim()) return;
        const gap = cur ? r.x - (cur.x + cur.w) : 0;
        const brk = !cur || gap > Math.max(16, l.size * 1.75);
        if (brk) { cur = { x: r.x, w: approxWidth(t, r.size), text: t.trim() }; cells.push(cur); }
        else {
          // 是否补空格要看真实间距：PDF 里同一行常把一个词拆成多个 run，
          // 间距接近 0 时不能插空格，否则会出现「Photoshop 」「Midjourne y」。
          const prev = cur.text;
          const next = t.trim();
          const cjk = /[\u4e00-\u9fff]$/.test(prev) || /^[\u4e00-\u9fff]/.test(next);
          const needSpace = !cjk && gap > l.size * 0.16 && !/^[\s]/.test(r.text) && !/\s$/.test(prev);
          cur.text = prev + (needSpace ? ' ' : '') + next;
          cur.w = (r.x + r.w) - cur.x;
        }
      });
      const clean = cells.filter((c) => c.text);
      if (!clean.length) return;
      out.push({
        page: pageIndex,
        y: Math.round(l.y * 10) / 10,
        size: Math.round(l.size * 100) / 100,
        x: clean[0].x,
        minX: Math.min.apply(null, l.runs.map((r) => r.x)),
        maxX: Math.max.apply(null, l.runs.map((r) => r.x + r.w)),
        cells: clean,
        text: clean.map((c) => c.text).join('  '),
        rawRuns: l.runs
      });
    });
    return out;
  }

  /* ---------- 版式检测：分栏 ---------- */

  function detectColumns(rawRuns) {
    const runs = rawRuns.filter((r) => r && txt(r.text) && r.w > 0);
    if (runs.length < 8) return { detected: false, split: 0 };
    const minX = Math.min.apply(null, runs.map((r) => r.x));
    const maxX = Math.max.apply(null, runs.map((r) => r.x + r.w));
    const span = maxX - minX;
    if (span < 260) return { detected: false, split: 0 };
    let best = null;
    for (let f = 0.24; f <= 0.76; f += 0.02) {
      const split = minX + span * f;
      let cross = 0, left = 0, right = 0;
      const rows = {};
      runs.forEach((r) => {
        const x1 = r.x, x2 = r.x + r.w;
        if (x2 <= split + 1) left++;
        else if (x1 >= split - 1) right++;
        else { cross++; return; }
        const key = Math.round(r.y / Math.max(8, r.size * 0.9));
        if (!rows[key]) rows[key] = { l: 0, r: 0 };
        if (x1 < split) rows[key].l++; else rows[key].r++;
      });
      const both = Object.keys(rows).filter((k) => rows[k].l > 0 && rows[k].r > 0).length;
      if (left >= 4 && right >= 4 && cross <= runs.length * 0.08 && both >= 3) {
        const score = cross * 5 - both;
        if (!best || score < best.score) best = { score: score, split: split, left: left, right: right, both: both };
      }
    }
    if (!best) return { detected: false, split: 0 };
    return { detected: true, split: best.split, left: best.left, right: best.right, minX: minX, maxX: maxX };
  }

  function looksLikeDate(text) {
    return /(?:19|20)\d{2}\s*[.\-/年]\s*\d{0,2}/.test(String(text || ''));
  }

  /* ---------- 主流程：提取 PDF 文本 ---------- */

  async function extractPdf(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const head = latin1(bytes, 0, Math.min(bytes.length, 1024));
    if (head.indexOf('%PDF') < 0) {
      const asText = decodePdfStringBytes(Array.prototype.slice.call(bytes), null);
      if (asText && /[\u4e00-\u9fffA-Za-z]{4}/.test(asText)) {
        const lines = groupLines(asText.split(/\r?\n/).map((t, i) => ({ x: 0, y: -i * 18, size: 12, w: approxWidth(t, 12), text: t })), 0);
        return { plain: true, encrypted: false, meta: { pages: 1, width: 595, height: 842, columnDetected: false, columnSplit: 0 }, pages: [{ index: 0, width: 595, height: 842, lines: lines }], rawRuns: [], text: asText };
      }
      throw new Error('不是有效的 PDF 文件');
    }
    const parsed = parseObjects(bytes);
    const objs = parsed.objs;
    await expandObjectStreams(objs);
    const encrypted = /\/Encrypt\b/.test(parsed.text);
    const pages = orderPages(objs);
    const cache = {};
    const allPages = [];
    const rawRuns = [];
    let textOut = '';
    for (let pi = 0; pi < pages.length; pi++) {
      const page = pages[pi];
      const fontMaps = await fontMapsForPage(page.dict, objs, cache);
      const content = await pageContent(page.dict, objs);
      const runs = extractRunsFromContent(content, fontMaps);
      runs.forEach((r) => { r.page = pi; });
      const box = /MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/.exec(page.dict);
      const width = box ? Math.abs(Number(box[3]) - Number(box[1])) : 595;
      const height = box ? Math.abs(Number(box[4]) - Number(box[2])) : 842;
      rawRuns.push.apply(rawRuns, runs);
      const lines = groupLines(runs, pi);
      allPages.push({ index: pi, width: width, height: height, lines: lines });
      textOut += lines.map((l) => l.text).join('\n') + '\n';
    }
    const col = detectColumns(rawRuns);
    return {
      plain: false,
      encrypted: encrypted,
      meta: { pages: pages.length, width: allPages.length ? allPages[0].width : 595, height: allPages.length ? allPages[0].height : 842, columnDetected: col.detected, columnSplit: col.split || 0 },
      pages: allPages,
      rawRuns: rawRuns,
      text: textOut
    };
  }

  /* ---------- 简历结构识别 ---------- */

  const SECTION_RULES = [
    ['education', { cn: ['教育背景', '教育经历', '学历背景', '学习经历', '教育', '教育情况'], en: /^(EDUCATION|EDUCATIONAL BACKGROUND|ACADEMIC BACKGROUND|EDUCATION BACKGROUND)$/ }],
    ['internship', { cn: ['实习经历', '工作经历', '工作经验', '实习经验', '职业经历', '实习', '工作', '工作履历', '实习与工作经历'], en: /^(INTERNSHIP|INTERNSHIPS|INTERNSHIP EXPERIENCE|EXPERIENCE|WORK EXPERIENCE|PROFESSIONAL EXPERIENCE|EMPLOYMENT|EMPLOYMENT HISTORY)$/ }],
    ['project', { cn: ['项目经历', '项目经验', '科研经历', '科研项目', '项目', '科研', '研究经历'], en: /^(PROJECTS?|PROJECT EXPERIENCE|RESEARCH EXPERIENCE|RESEARCH|PORTFOLIO)$/ }],
    ['campus', { cn: ['校园经历', '在校经历', '校园实践', '学生工作', '社团经历', '社会实践', '实践活动', '活动经历', '校园', '校园活动', '实践经历', '志愿经历', '志愿服务', '志愿者经历'], en: /^(CAMPUS|CAMPUS EXPERIENCE|LEADERSHIP|LEADERSHIP EXPERIENCE|ACTIVITIES|EXTRACURRICULAR ACTIVITIES|VOLUNTEER EXPERIENCE|VOLUNTEERING)$/ }],
    ['skills', { cn: ['专业技能', '技能特长', '技能证书', '技能', '个人技能', '专业能力', '技术栈', '证书', '技能与证书'], en: /^(SKILLS?|TECHNICAL SKILLS|SKILL SET|CERTIFICATES?|CERTIFICATIONS?)$/ }],
    ['awards', { cn: ['荣誉奖项', '获奖情况', '荣誉奖励', '荣誉', '奖项', '获奖经历', '奖励', '荣誉证书', '所获荣誉'], en: /^(AWARDS?|HONORS?|HONORS AND AWARDS|ACHIEVEMENTS|SCHOLARSHIPS?)$/ }],
    ['summary', { cn: ['自我评价', '个人评价', '个人总结', '自我介绍', '自我总结', '个人简介', '评价', '个人优势'], en: /^(SUMMARY|PROFILE|ABOUT ME|OBJECTIVE|SELF EVALUATION|SELF-INTRODUCTION)$/ }],
    ['profile', { cn: ['基本信息', '个人信息', '个人资料', '联系方式', '联系方式与基本信息'], en: /^(CONTACT|CONTACTS|CONTACT INFORMATION|INFORMATION|PERSONAL INFORMATION)$/ }]
  ];
  const KNOWN_CITIES = ['北京', '上海', '广州', '深圳', '杭州', '南京', '成都', '武汉', '西安', '苏州', '天津', '重庆', '厦门', '长沙', '郑州', '济南', '青岛', '宁波', '无锡', '合肥', '福州', '大连', '沈阳', '哈尔滨', '昆明', '南昌', '贵阳', '太原', '石家庄', '珠海', '佛山', '东莞', '香港', '澳门', '台北', '温州', '嘉兴', '绍兴', '常州', '南通', '徐州', '烟台', '潍坊', '泉州', '南宁', '海口', '兰州', '银川', '西宁', '乌鲁木齐', '呼和浩特', '长春', '保定', '唐山', '洛阳', '宜昌', '襄阳', '惠州', '中山', '江门', '湛江', '连云港', '扬州', '镇江', '盐城', '泰州', '金华', '台州', '湖州', '丽水', '舟山', '衢州'];

  function matchHeading(line) {
    if (!line) return null;
    const raw = txt(line.text);
    if (!raw || raw.length > 32) return null;
    if (looksLikeDate(raw)) return null;
    if (/[。；;！!？?，,]/.test(raw)) return null;
    let s = raw.replace(/^[\s\u3000■□◆◇●○▶►▷★☆·•\-—–_=+*#]+/, '');
    s = s.replace(/^(?:[0-9０-９]+|[一二三四五六七八九十]+)[\s、.．)）\]】]+/, '');
    s = s.replace(/[:：]\s*$/, '');
    if (/[:：]\s*\S/.test(s)) return null;
    const compactS = compact(s);
    if (!compactS || compactS.length > 30) return null;
    const noBracket = compactS.replace(/[（(【\[][^）)】\]]*[）)】\]]/g, '');
    const cnOnly = noBracket.replace(/[A-Za-z0-9/&|·\-—–_.,:]+/g, '');
    const enOnly = (compactS.match(/[A-Za-z][A-Za-z/&\-\s]*/g) || []).join(' ').replace(/\s+/g, ' ').trim().toUpperCase();
    for (const rule of SECTION_RULES) {
      const r = rule[1];
      if (r.cn.indexOf(cnOnly) >= 0) return rule[0];
      if (enOnly && r.en.test(enOnly)) return rule[0];
    }
    return null;
  }

  function normDate(s) {
    const str = txt(s);
    if (/至今|现在|目前|present|now/i.test(str)) return '至今';
    const m = /((?:19|20)\d{2})\D*(\d{1,2})?/.exec(str);
    if (!m) return '';
    const y = m[1];
    const mo = m[2] ? Number(m[2]) : 0;
    return mo >= 1 && mo <= 12 ? y + '.' + String(mo).padStart(2, '0') : y;
  }

  const DATE_RANGE_RE = /((?:19|20)\d{2}\s*[.\-/年]\s*(?:(?:1[0-2]|0?[1-9])(?!\d))?\s*月?)\s*(?:[-–—~～至到]|to)\s*((?:19|20)\d{2}\s*[.\-/年]\s*(?:(?:1[0-2]|0?[1-9])(?!\d))?\s*月?|至今|现在|目前|Present|present|Now|now)/;
  const SINGLE_DATE_RE = /((?:19|20)\d{2}\s*[.\-/年]\s*(?:1[0-2]|0?[1-9])(?!\d)\s*月?(?:\s*\d{1,2}\s*日)?)/;

  function splitDateRange(text) {
    const s = String(text || '');
    const m = DATE_RANGE_RE.exec(s);
    if (!m) return null;
    const rest = (s.slice(0, m.index) + '  ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { start: normDate(m[1]), end: normDate(m[2]), rest: rest, at: m.index };
  }

  function splitSingleDate(text) {
    const s = String(text || '');
    const m = SINGLE_DATE_RE.exec(s);
    if (!m) return null;
    const rest = (s.slice(0, m.index) + '  ' + s.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
    return { date: normDate(m[1]), rest: rest, at: m.index };
  }

  function cleanBullet(text) {
    return txt(text).replace(/^[•·●○▪◦‣∙\-–—\*]\s*/, '').replace(/^\d{1,2}\s*[.、)）]\s*/, '').trim();
  }

  function hasBulletMark(text) {
    return /^\s*(?:[•·●○▪◦‣∙\-–—\*]|\d{1,2}\s*[.、)）])\s*/.test(String(text || ''));
  }

  function extractProfile(lines) {
    const page0 = lines.filter((l) => (l.page || 0) === 0);
    const top = page0.slice(0, 16);
    const full = lines.map((l) => l.text).join('\n');
    const profile = {};
    // 姓名：在最上方若干行里找字号最大的 2–4 个汉字 / 英文名
    let bestName = null;
    const maxSize = Math.max.apply(null, lines.map((l) => l.size || 12).concat([12]));
    const cands = [];
    top.forEach((l, i) => {
      (l.cells || [{ text: l.text, x: l.x || 0, w: 0 }]).forEach((c, ci) => {
        const t = txt(c.text);
        if (!t || /[@\d]/.test(t)) return;
        if (!/^[\u4e00-\u9fff·•]{2,4}$/.test(t) && !/^[A-Za-z][A-Za-z .'\-]{1,30}$/.test(t)) return;
        if (/(简历|求职|个人|联系|电话|邮箱|教育|大学|学院|专业|经历|技能|评价)/.test(t)) return;
        const score = (l.size || 12) * 10 - i - (ci > 0 ? 2 : 0);
        cands.push({ text: t, score: score, line: l, cell: c });
      });
    });
    cands.sort((a, b) => b.score - a.score);
    if (cands.length) {
      const pick = cands[0];
      // 避免把“求职意向”等内容当名字：优先最大字号接近 maxSize 的候选
      bestName = pick.text;
      if ((pick.line.size || 12) < maxSize * 0.72) {
        const big = cands.find((c) => (c.line.size || 12) >= maxSize * 0.85);
        if (big) bestName = big.text;
      }
      profile.name = bestName;
    }
    // 求职意向：值后面可能紧跟「电话：」「邮箱：」等同行的其他字段，要在这些标签处截断
    let headline = '';
    const stripTail = (v) => txt(v)
      .split(/(?:电话|手机|联系电话|邮箱|Email|E-mail|微信|WeChat|地址|现居|出生|政治面貌|学历|年龄|性别|GitHub|作品集)\s*[:：]/i)[0]
      .split(/\s{2,}/)[0]
      .replace(/[，,；;、\s]+$/, '')
      .trim();
    let lm = /(?:求职意向|意向岗位|应聘岗位|求职方向|目标岗位|应聘职位|意向职位|求职目标)\s*[:：]\s*([^\n]{2,40})/.exec(full);
    if (!lm) lm = /(?:求职意向|意向岗位|应聘岗位|求职方向|目标岗位|应聘职位|意向职位|求职目标)\s+([^\n]{2,40})/.exec(full);
    if (lm) headline = stripTail(lm[1]);
    if (!headline) {
      const hl = page0.find((l) => /(实习生|求职|应聘|意向|岗位|应届|校园招聘)/.test(l.text) && txt(l.text).length <= 36 && !/[@]|1[3-9]\d{9}/.test(l.text) && !matchHeading(l));
      if (hl) headline = stripTail(txt(hl.text).replace(/^(求职意向|意向岗位|应聘岗位|求职方向|目标岗位)\s*[:：]?\s*/, ''));
    }
    if (!headline && bestName) {
      const pickLine = page0.find((l) => txt(l.text).indexOf(bestName) >= 0);
      if (pickLine && (pickLine.cells || []).length > 1) {
        const other = pickLine.cells.find((c) => txt(c.text) !== bestName && !/[@]|1[3-9]\d{9}/.test(c.text));
        if (other) headline = stripTail(txt(other.text));
      }
    }
    if (headline) profile.headline = headline;
    // 联系方式：显式标签优先，其次正则
    const field = (re) => { const m = re.exec(full); return m ? txt(m[1] || m[2] || '') : ''; };
    const phone = field(/(?:电话|手机|联系电话|Tel|Phone|Mobile)\s*[:：]?\s*(\+?[0-9][0-9\s\-()]{6,22})/i) || field(/(\+?86[\s-]?)?(1[3-9]\d[\s-]?\d{4}[\s-]?\d{4})/);
    if (phone) profile.phone = phone.replace(/\s+/g, ' ').trim();
    const email = field(/([A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,})/);
    if (email) profile.email = email;
    const wechat = field(/(?:微信|WeChat|wechat)\s*[:：]?\s*([A-Za-z0-9_\-]{3,24})/);
    if (wechat) profile.wechat = wechat;
    const birth = field(/(?:出生年月|出生日期|出生|生日)\s*[:：]?\s*((?:19|20)\d{2}[.\-/年]?\s*\d{0,2}\s*月?)/);
    if (birth) profile.birth = birth.replace(/\s+/g, '');
    const politics = field(/(?:政治面貌)\s*[:：]?\s*([\u4e00-\u9fff]{2,8})/);
    if (politics) profile.politics = politics;
    const degree = field(/(?:学历|最高学历|学位)\s*[:：]?\s*([^\s，,。；;]{1,14})/);
    if (degree) profile.degree = degree;
    const city = field(/(?:现居|所在地|所在城市|居住地|城市)\s*[:：]?\s*([\u4e00-\u9fff]{2,8})/);
    if (city) profile.city = city;
    let gh = field(/((?:https?:\/\/)?(?:github\.com|gitee\.com)\/[^\s，,；;]+)/i);
    if (!gh) gh = field(/(?:GitHub|Gitee|作品集|Portfolio)\s*[:：]?\s*([^\s，,；;]+)/i);
    if (gh) profile.github = gh;
    const site = field(/((?:https?:\/\/)[^\s，,；;]+)/i);
    if (site && site !== gh) profile.website = site;
    if (!profile.city) {
      const cityHit = KNOWN_CITIES.find((c) => full.indexOf(c) >= 0);
      if (cityHit) profile.city = cityHit;
    }
    // 头部其它「标签：值」信息（基本信息 / 年龄 / 性别 / 民族 …）不丢：收进 extras，由 app.js 放进基本信息模块
    const EXTRA_LABELS = ['基本信息', '年龄', '性别', '民族', '籍贯', '身高', '体重', '婚姻状况', '身份证', '出生地', '现居住地', '期望薪资', '期望城市', '期望职位', '到岗时间', '工作年限', '工作经验', '毕业院校'];
    const extras = [];
    top.forEach((l) => {
      const s = txt(l.text);
      if (!s || s.length > 60) return;
      const m = /^([\u4e00-\u9fff]{2,8})\s*[:：]\s*(.*)$/.exec(s);
      if (!m) return;
      const label = m[1];
      if (EXTRA_LABELS.indexOf(label) < 0) return;
      if (extras.some((x) => x.label === label)) return;
      extras.push({ label: label, value: txt(m[2]).slice(0, 40) });
    });
    if (extras.length) profile.extras = extras;
    return profile;
  }

  function isContactLine(text) {
    const s = txt(text);
    if (!s) return true;
    if (/^[\s]*(?:电话|手机|邮箱|Email|E-mail|微信|地址|现居|出生|政治面貌|学历|城市|GitHub|求职意向)[:：]?/i.test(s) && s.length <= 48) return true;
    if (/^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/.test(s)) return true;
    if (/^(?:\+?86)?[\s-]?1[3-9]\d[\s-]?\d{4}[\s-]?\d{4}$/.test(s.replace(/\s+/g, ''))) return true;
    return false;
  }

  function splitTitleParts(text) {
    let s = txt(text);
    s = s.replace(/^[\s|｜·•]+|[\s|｜·•]+$/g, '');
    if (!s) return [];
    let parts = s.split(/\s*[|｜]\s*/).filter(Boolean);
    if (parts.length === 1) parts = s.split(/\s{2,}/).filter(Boolean);
    if (parts.length === 1 && /\s[·•\/]\s/.test(s)) parts = s.split(/\s*[·•\/]\s*/).filter(Boolean);
    if (parts.length === 1 && /\s/.test(s)) parts = s.split(/\s+/).filter(Boolean);
    return parts.map(txt).filter(Boolean);
  }

  function parseEducationLines(lines) {
    const entries = [];
    let cur = null;
    let prevMinX = 0;
    const flush = () => { if (cur && (cur.school || cur.major || cur.degree || cur.start || cur.bullets || cur.gpa)) entries.push(cur); cur = null; };
    const startNew = () => { flush(); cur = {}; };
    lines.forEach((l) => {
      const text = txt(l.text);
      if (!text) return;
      if (matchHeading(l)) return;
      const dr = splitDateRange(text);
      const sd = !dr ? splitSingleDate(text) : null;
      let rest = text;
      if (dr) {
        if (!cur || cur.start || cur.end) startNew();
        cur.start = dr.start; cur.end = dr.end; rest = dr.rest;
      } else if (sd && /(荣誉|奖|奖学|称号)/.test(text)) {
        if (!cur) startNew();
        if (!cur.school && !cur.major && !cur.degree) rest = sd.rest;
      }
      rest = txt(rest);
      if (!rest) { prevMinX = l.minX || l.x || 0; return; }
      if (/(绩点|GPA|排名|前\s*\d+\s*%|均分|成绩)/i.test(rest)) { if (!cur) startNew(); cur.gpa = rest; return; }
      if (/(主修课程|核心课程|相关课程|课程[:：])/.test(rest)) { if (!cur) startNew(); cur.courses = rest.replace(/^.*?课程\s*[:：]?\s*/, ''); return; }
      if (hasBulletMark(text) || (cur && cur.school && rest.length > 14)) {
        if (!cur) startNew();
        const b = cleanBullet(rest);
        if (b) { cur.bullets = cur.bullets ? cur.bullets + '\n' + b : b; }
        return;
      }
      if (!cur) startNew();
      if (!cur.school || !cur.major || !cur.degree) {
        const parts = splitTitleParts(rest);
        parts.forEach((p) => {
          const degM = /(博士|硕士|本科|学士|大专|专科|研究生|MBA|高中)/.exec(p);
          if (degM && !cur.degree) { cur.degree = p; return; }
          if (/(大学|学院|学校|中学|University|College|Institute|School|Academy)/i.test(p) && !cur.school) { cur.school = p; return; }
          const majorM = /^(?:专业[:：]?\s*)?([\u4e00-\u9fffA-Za-z（）()]{2,24})$/.exec(p);
          if (!cur.major && majorM && !/大学|学院/.test(p)) { cur.major = p.replace(/^专业[:：]?\s*/, ''); return; }
          if (!cur.school) cur.school = p; else if (!cur.major) cur.major = p; else cur.bullets = (cur.bullets ? cur.bullets + '\n' : '') + p;
        });
        if (!cur.degree) {
          const dm = /(博士|硕士|本科|学士|大专|专科|研究生)/.exec(rest);
          if (dm) cur.degree = dm[0];
        }
      } else {
        const b = cleanBullet(rest);
        if (b) cur.bullets = cur.bullets ? cur.bullets + '\n' + b : b;
      }
      prevMinX = l.minX || l.x || 0;
    });
    flush();
    return entries;
  }

  function splitRole(part) {
    const s = txt(part);
    if (!s) return ['', ''];
    const idx = s.search(/(实习生|工程师|开发|运营|经理|助理|设计师|分析师|研究员|顾问|主管|专员|负责人|部长|主席|干事|成员|发起人|组长|队长|讲师|助教|Intern|Engineer|Manager|Designer|Analyst|Developer|Assistant|Specialist)/);
    if (idx > 0 && idx < s.length - 1) return [txt(s.slice(0, idx)), txt(s.slice(idx))];
    return [s, ''];
  }

  function parseExperienceLines(lines, type) {
    const entries = [];
    let cur = null;
    let prevBullet = false;
    let prevMinX = 0;
    const flush = () => { if (cur && Object.keys(cur).some((k) => cur[k])) entries.push(cur); cur = null; };
    const startNew = () => { flush(); cur = {}; prevBullet = false; };
    lines.forEach((l) => {
      const text = txt(l.text);
      if (!text) return;
      if (matchHeading(l)) return;
      if (isContactLine(text)) return;
      const dr = splitDateRange(text);
      let rest = text;
      if (dr) {
        if (cur && (cur.start || cur.end || cur.bullets)) startNew();
        if (!cur) cur = {};
        cur.start = dr.start; cur.end = dr.end; rest = dr.rest;
      }
      rest = txt(rest);
      const parts = rest ? splitTitleParts(rest) : [];
      const headEmpty = cur && !(cur.company || cur.name || cur.org);
      if (parts.length && headEmpty) {
        const first = parts[0];
        if (type === 'internship') {
          if (parts.length > 1) {
            cur.company = first.replace(/\s*(城市|地点)\s*[:：].*$/, '').trim();
            cur.role = parts[1];
            if (parts[2]) cur.dept = parts[2];
          } else {
            const roleHit = splitRole(first);
            if (roleHit[1] && roleHit[0].length >= 2) { cur.company = roleHit[0]; cur.role = roleHit[1]; }
            else cur.company = first;
          }
        } else if (type === 'project') {
          if (parts.length > 1) {
            cur.name = first;
            cur.role = parts[1];
            cur.tech = parts.slice(2).join('、');
          } else {
            cur.name = first;
          }
        } else {
          if (parts.length > 1) {
            cur.org = first;
            cur.role = parts[1];
            if (parts[2]) cur.dept = parts[2];
          } else {
            const roleHit = splitRole(first);
            if (roleHit[1] && roleHit[0].length >= 2) { cur.org = roleHit[0]; cur.role = roleHit[1]; }
            else cur.org = first;
          }
        }
        prevBullet = false;
        return;
      }
      if (!cur) startNew();
      // 字段行
      let fm;
      if ((fm = /(GPA|绩点|排名)/i.exec(rest))) { /* 忽略 */ }
      if ((fm = /^(?:部门|团队|所在部门)\s*[:：]\s*(.+)$/.exec(rest))) { cur.dept = txt(fm[1]); prevBullet = false; return; }
      if ((fm = /^(?:单位|公司|机构|组织)\s*[:：]\s*(.+)$/.exec(rest))) { cur[type === 'project' ? 'name' : (type === 'campus' ? 'org' : 'company')] = txt(fm[1]); prevBullet = false; return; }
      if ((fm = /^(?:岗位|职位|担任|角色|职务)\s*[:：]\s*(.+)$/.exec(rest))) { cur.role = txt(fm[1]); prevBullet = false; return; }
      if ((fm = /^(?:技术栈|工具|技术|使用工具|开发环境|环境)\s*[:：]\s*(.+)$/.exec(rest))) { cur.tech = txt(fm[1]); prevBullet = false; return; }
      if ((fm = /^(?:成果链接|链接|项目链接|作品链接)\s*[:：]?\s*(https?:\/\/\S+|\S+\.\S+)$/i.exec(rest))) { cur.link = txt(fm[1]); prevBullet = false; return; }
      if (/(https?:\/\/|github\.com\/)/i.test(rest) && rest.length < 120 && !hasBulletMark(text)) {
        const url = (rest.match(/(?:https?:\/\/|github\.com\/)[^\s，,；;]+/i) || [rest])[0];
        if (type === 'project') { cur.link = url; prevBullet = false; return; }
      }
      const roleOnly = type === 'campus' ? /^(?:部门|职务|规模|说明)\s*[:：]?(.+)$/ : null;
      if (roleOnly) { const rm = roleOnly.exec(rest); if (rm && !cur.dept) { cur.dept = txt(rm[1]); prevBullet = false; return; } }
      // 没有日期也没有标题：如果当前条目还没有主体字段，作为标题/副标题
      if (cur && !(cur.company || cur.name || cur.org) && rest.length <= 30 && !/^[•·\-*\d]/.test(rest)) {
        cur[type === 'project' ? 'name' : (type === 'campus' ? 'org' : 'company')] = rest;
        prevBullet = false;
        return;
      }
      const bullet = hasBulletMark(text);
      let body = cleanBullet(rest);
      if (!body) return;
      if (type === 'project' && cur && !cur.tech && /(工具|技术|使用|基于|采用|环境|平台)/.test(body) && body.length < 46 && /[:：]/.test(body)) {
        cur.tech = body.replace(/^.*?[:：]\s*/, '');
        prevBullet = false;
        return;
      }
      const curMinX = l.minX != null ? l.minX : (l.x || 0);
      if (!bullet && prevBullet && cur && cur.bullets && curMinX > prevMinX + 6) {
        cur.bullets += body;
      } else {
        cur.bullets = cur.bullets ? cur.bullets + '\n' + body : body;
        prevBullet = true;
      }
      prevMinX = curMinX;
    });
    flush();
    if (type === 'project' && entries.length) {
      entries.forEach((e) => {
        if (!e.tech) {
          const techWords = ['Figma', 'Excel', 'PPT', 'Python', 'Java', 'JavaScript', 'TypeScript', 'C\\+\\+', 'SQL', 'Tableau', 'SPSS', 'Axure', 'Sketch', 'Photoshop', 'Premiere', '剪映', '问卷星', '小程序', 'Vue', 'React', 'Node'];
          const hit = techWords.filter((w) => new RegExp(w, 'i').test(e.bullets || ''));
          if (hit.length) e.tech = hit.join('、');
        }
      });
    }
    return entries;
  }

  function parseSkillsLines(lines) {
    const entries = [];
    // 带序号（1. / 2、/ ①）的技能条目应当各自独立成条，不能合并
    const numbered = (t) => /^\s*(?:\d{1,2}\s*[.、)）]|[①②③④⑤⑥⑦⑧⑨⑩]|[-•·])\s*\S/.test(t);
    lines.forEach((l) => {
      const text = txt(l.text);
      if (!text || matchHeading(l) || isContactLine(text)) return;
      const isNum = numbered(text);
      // 整行是一条完整技能（软换行已合并）时，直接整条入库，不再按 cells 拆
      if (isNum || (l.cells || []).length <= 1) {
        const m = /^([^:：]{1,10})[:：]\s*(.+)$/.exec(text);
        if (m && !isNum) entries.push({ label: m[1].trim(), detail: m[2].trim() });
        else entries.push({ label: '技能', detail: text.replace(/^\s*(?:\d{1,2}\s*[.、)）]|[①②③④⑤⑥⑦⑧⑨⑩])\s*/, ''), _item: isNum });
        return;
      }
      const chunks = l.cells.map((c) => txt(c.text)).filter(Boolean);
      if (chunks.length === 2 && chunks[0].length <= 10) { entries.push({ label: chunks[0].replace(/[:：]$/, ''), detail: chunks[1] }); return; }
      l.cells.forEach((c) => {
        const t = txt(c.text);
        if (!t) return;
        const m = /^([^:：]{1,10})[:：]\s*(.+)$/.exec(t);
        if (m) entries.push({ label: m[1].trim(), detail: m[2].trim() });
        else entries.push({ label: '技能', detail: t });
      });
    });
    // 只有全是无序号的独立短句时才合并成一条；带序号的条目保持各自独立
    const generic = entries.filter((e) => e.label === '技能');
    const hasNumbered = generic.some((e) => e._item);
    if (generic.length > 1 && !hasNumbered) {
      const merged = { label: '技能', detail: generic.map((e) => e.detail).join('、') };
      const kept = entries.filter((e) => e.label !== '技能');
      kept.push(merged);
      return kept;
    }
    return entries.map((e) => { const o = Object.assign({}, e); delete o._item; return o; });
  }

  function parseAwardsLines(lines) {
    const entries = [];
    lines.forEach((l) => {
      const text = txt(l.text);
      if (!text || matchHeading(l) || isContactLine(text)) return;
      // 一行可能有多个奖项：先按日期拆
      const cells = (l.cells || []).map((c) => txt(c.text)).filter(Boolean);
      if (cells.length >= 2) {
        const hasDateCell = cells.some((c) => looksLikeDate(c));
        if (hasDateCell) {
          let date = '';
          const restCells = [];
          cells.forEach((c) => { if (!date && looksLikeDate(c) && c.length <= 16) date = normDate(c); else restCells.push(c); });
          const title = restCells[0] || '';
          const extra = restCells.slice(1).join(' ');
          const lv = /(国家级|省级|校级|院级|市级|全国|一等奖|二等奖|三等奖|金奖|银奖|铜奖|特等奖)/.exec(extra);
          if (title) entries.push({ title: title, date: date, issuer: extra || '', level: lv ? lv[0] : '' });
          return;
        }
      }
      const sd = splitSingleDate(text);
      let date = sd ? sd.date : '';
      let rest = sd ? sd.rest : text;
      if (!date) { const dr = splitDateRange(text); if (dr) { date = dr.end === '至今' ? dr.start : dr.end; rest = dr.rest; } }
      rest = txt(rest.replace(/^[\s|｜·•\-]+|[\s|｜·•\-]+$/g, ''));
      if (!rest || /^\d+$/.test(rest)) {
        // 日期单独占一行：挂到上一条还没日期的奖项上
        if (date && entries.length && !entries[entries.length - 1].date) entries[entries.length - 1].date = date;
        return;
      }
      const parts = splitTitleParts(rest);
      const levelM = /(国家级|省级|校级|院级|市级|全国|一等奖|二等奖|三等奖|金奖|银奖|铜奖|特等奖)/.exec(rest);
      const e = { title: parts[0] || rest, date: date };
      if (parts.length > 1) {
        const restParts = parts.slice(1);
        e.level = restParts.find((p) => /(国家级|省级|校级|院级|市级|全国|省|校|一等奖|二等奖|三等奖|金奖|银奖|铜奖|特等奖|前\s*\d+\s*%)/.test(p)) || '';
        const issuer = restParts.find((p) => p !== e.level && /(教育部|教育厅|教育局|学校|大学|学院|协会|委员会|政府|团委|公司|集团|基金会|学会)/.test(p)) || restParts.find((p) => p !== e.level) || '';
        if (issuer) e.issuer = issuer;
      } else if (levelM) {
        e.level = levelM[0];
      }
      entries.push(e);
    });
    return entries;
  }

  function parseSections(lines, baseSize) {
    const out = { profileLines: [], sections: {}, unknown: [], titles: {} };
    let curKey = null;
    let curHeading = '';
    let curLines = [];
    const flush = () => {
      if (!curKey) return;
      if (curKey === 'profile') out.profileLines = out.profileLines.concat(curLines);
      else if (out.sections[curKey]) out.sections[curKey] = out.sections[curKey].concat(curLines);
      else out.sections[curKey] = curLines.slice();
      // 记下 PDF 里这一节原本的标题，导入后用它做模块名（而不是模板默认名）
      if (curHeading && !out.titles[curKey]) out.titles[curKey] = curHeading.replace(/\s*[:：]\s*$/, '').trim();
      if (curKey === 'unknown' && curLines.length) out.unknown.push({ title: curHeading, lines: curLines.slice() });
    };
    const bodySize = baseSize || (function () {
      const freq = {};
      lines.forEach((l) => { const s = Math.round((l.size || 12) * 2) / 2; freq[s] = (freq[s] || 0) + 1; });
      return Number(Object.keys(freq).sort((a, b) => freq[b] - freq[a])[0]) || 12;
    })();
    lines.forEach((l) => {
      let key = matchHeading(l);
      const t = txt(l.text);
      if (!key && t && curKey && curKey !== '_pre' && (l.size || 12) >= bodySize * 1.12 && t.length <= 20 && !/[。；;！!？?，,]/.test(t) && !looksLikeDate(t) && !/[:：]\s*\S/.test(t) && !/[@]|1[3-9]\d{9}/.test(t) && (curKey !== 'unknown' || curLines.length > 0)) {
        // 字号明显大于正文的短行：当作未知装饰性标题（自定义模块）
        key = 'unknown';
      }
      if (key) {
        flush();
        curKey = key; curHeading = t; curLines = [];
        return;
      }
      if (curKey == null) { curKey = '_pre'; curLines = []; }
      curLines.push(l);
    });
    flush();
    return out;
  }

  function layoutScore(lines) {
    const s = parseSections(lines);
    const keys = Object.keys(s.sections).filter((k) => k !== '_pre');
    return { keys: keys, total: lines.reduce((n, l) => n + txt(l.text).length, 0) };
  }

  function splitLinesByColumn(lines, split) {
    const left = [], right = [];
    lines.forEach((l) => {
      const lc = [], rc = [];
      (l.cells || []).forEach((c) => {
        const cw = c.w || approxWidth(c.text, l.size || 12);
        const center = c.x + cw / 2;
        if (center < split) lc.push(c); else rc.push(c);
      });
      if (lc.length) left.push(Object.assign({}, l, { cells: lc, text: lc.map((c) => c.text).join('  '), side: 'left' }));
      if (rc.length) right.push(Object.assign({}, l, { cells: rc, text: rc.map((c) => c.text).join('  '), side: 'right' }));
    });
    return { left: left, right: right };
  }

  /* ---------- 软换行合并 ----------
   * PDF 只有视觉行，没有段落。一句话被排版折成两三行很常见
   * （如「熟练使用 / Photoshop、Illustrator与墨刀」），不合并的话条目会被切碎。
   * 判定为「同一段的续行」需同时满足：
   *   1. 上一行不是标题、不是日期行、不以句末标点结尾；
   *   2. 下一行字号与上一行接近；
   *   3. 下一行没有顶格开始新的编号条目；
   *   4. 下一行左边缘落在上一行的正文范围内（不是新段落的起始）。
   */
  function mergeSoftWraps(lines, pageWidth) {
    if (!lines || lines.length < 2) return lines;
    const W = pageWidth || 595;
    const endsSentence = (t) => /[。；;！!？?]\s*$/.test(t);
    // 只有「编号 + 明确分隔符」才算新条目开头；以顿号、逗号开头的必然是上一行的续行
    const startsNewItem = (t) => /^\s*(?:\d{1,2}\s*[.、)）]\s*\S|[①②③④⑤⑥⑦⑧⑨⑩]\s*\S|[-•·*]\s+\S)/.test(t);
    const isHeadingLike = (l) => !!matchHeading(l);
    const hasDate = (t) => splitDateRange(t) || splitSingleDate(t);
    const out = [];
    lines.forEach((l) => {
      const prev = out[out.length - 1];
      const t = txt(l.text);
      if (!t) { out.push(l); return; }
      if (!prev || prev.page !== l.page || isHeadingLike(l) || isHeadingLike(prev)) { out.push(l); return; }
      const pt = txt(prev.text);
      if (!pt) { out.push(l); return; }
      if (endsSentence(pt) || hasDate(pt) || hasDate(t) || startsNewItem(t)) { out.push(l); return; }
      const ps = prev.size || 12, cs = l.size || 12;
      if (Math.abs(ps - cs) > Math.max(1.2, ps * 0.18)) { out.push(l); return; }
      // 续行的左边缘应当接近上一行的起点（同一段），而不是明显缩进成新块
      const px = prev.minX != null ? prev.minX : prev.x;
      const cx = l.minX != null ? l.minX : l.x;
      if (Math.abs(cx - px) > Math.max(14, ps * 1.6)) { out.push(l); return; }
      // 上一行必须排到了页面右侧（否则不是折行，而是本来就短的独立行）
      const pmax = prev.maxX != null ? prev.maxX : (prev.x + approxWidth(pt, ps));
      if (pmax < W * 0.62) { out.push(l); return; }
      const prevCjk = /[\u4e00-\u9fff，。、；：]$/.test(pt);
      const nextCjk = /^[\u4e00-\u9fff，。、；：]/.test(t);
      const joiner = (prevCjk || nextCjk) ? '' : ' ';
      const merged = Object.assign({}, prev, {
        text: pt + joiner + t,
        maxX: Math.max(pmax, l.maxX != null ? l.maxX : (l.x + approxWidth(t, cs))),
        cells: (prev.cells || []).concat(l.cells || []),
        rawRuns: (prev.rawRuns || []).concat(l.rawRuns || [])
      });
      out[out.length - 1] = merged;
    });
    return out;
  }

  function parseResumeText(input, opts) {
    const o = opts || {};
    let lines = [];
    let rawRuns = null;
    let pageWidth = o.pageWidth || 595;
    let pages = 1;
    if (typeof input === 'string') {
      const arr = input.split(/\r?\n/).map((t, i) => ({ x: 0, y: -i * 18, size: 12, page: 0, cells: [{ x: 0, w: approxWidth(t, 12), text: t.trim() }], text: t.trim(), minX: 0, maxX: approxWidth(t, 12) })).filter((l) => l.text);
      lines = arr;
    } else if (input && Array.isArray(input.lines)) {
      lines = input.lines.filter((l) => txt(l.text));
      rawRuns = input.rawRuns || null;
      pageWidth = (input.meta && input.meta.width) || pageWidth;
      pages = (input.meta && input.meta.pages) || 1;
    } else if (input && Array.isArray(input.pages)) {
      input.pages.forEach((p) => { (p.lines || []).forEach((l) => lines.push(l)); });
      rawRuns = input.rawRuns || null;
      pageWidth = (input.meta && input.meta.width) || (input.pages[0] && input.pages[0].width) || pageWidth;
      pages = (input.meta && input.meta.pages) || input.pages.length;
    } else if (input && typeof input === 'object' && input.text) {
      return parseResumeText(String(input.text), o);
    }
    if (!lines.length) throw new Error('没有识别到任何文字内容');

    // PDF 有视觉折行，先把被排版折断的同一段落合并回来（纯文本本身有换行，不处理）
    if (rawRuns || (input && Array.isArray(input.pages))) lines = mergeSoftWraps(lines, pageWidth);

    // 纯文本/行模式下，按标题重新切分；PDF 模式下先检测分栏
    const profile = extractProfile(lines);
    let style = { layout: 'one', template: 'classic', accent: '#111827', ink: '#111827' };
    let detection = { layout: 'one', columns: null, headerStyle: 'plain', sectionKeys: [], pages: pages, source: o.source || 'text' };
    const col = rawRuns && rawRuns.length ? detectColumns(rawRuns) : null;
    let mainLines = lines;
    let sideLines = [];
    if (col && col.detected) {
      const sp = splitLinesByColumn(lines, col.split);
      const scoreL = layoutScore(sp.left);
      const scoreR = layoutScore(sp.right);
      const sideish = (keys) => keys.filter((k) => ['skills', 'awards', 'summary', 'profile'].indexOf(k) >= 0).length;
      const mainish = (keys) => keys.filter((k) => ['internship', 'project', 'campus', 'education'].indexOf(k) >= 0).length;
      let sideSide = 'left';
      if (mainish(scoreL.keys) > mainish(scoreR.keys)) sideSide = 'right';
      else if (mainish(scoreL.keys) === mainish(scoreR.keys)) {
        if (sideish(scoreR.keys) > sideish(scoreL.keys)) sideSide = 'left';
        else sideSide = scoreR.total > scoreL.total ? 'left' : 'right';
      }
      if (sideSide === 'left') { sideLines = sp.left; mainLines = sp.right; } else { sideLines = sp.right; mainLines = sp.left; }
      // 去掉侧边栏里混入的表头信息（姓名/联系方式）
      const stripHead = (arr) => arr.filter((l) => {
        const t = txt(l.text);
        if (!t) return false;
        if (profile.name && t === profile.name) return false;
        if (isContactLine(t)) return false;
        if (profile.email && t.indexOf(profile.email) >= 0 && t.length < profile.email.length + 18) return false;
        if (profile.phone && t.replace(/\s+/g, '').indexOf(profile.phone.replace(/\s+/g, '')) >= 0 && t.length < profile.phone.length + 18) return false;
        if (profile.headline && t === profile.headline) return false;
        return true;
      });
      mainLines = stripHead(mainLines);
      sideLines = stripHead(sideLines);
      style = { layout: 'two', template: 'twocol', sidePos: sideSide, accent: '#111827', ink: '#111827' };
      detection.layout = 'two';
      detection.columns = { side: sideSide, split: Math.round(col.split) };
    }
    // 时间线检测（主栏日期在左、内容在右）
    if (style.layout === 'one') {
      let dateRows = 0, dateAligned = 0;
      mainLines.forEach((l) => {
        const cells = l.cells || [];
        if (cells.length < 2) { if (looksLikeDate(l.text)) dateRows++; return; }
        const dr = splitDateRange(cells[0].text) || splitSingleDate(cells[0].text);
        if (dr && cells[1] && (cells[1].x - cells[0].x) > 45) { dateRows++; dateAligned++; }
        else if (looksLikeDate(l.text)) dateRows++;
      });
      if (dateRows >= 2 && dateAligned >= Math.ceil(dateRows * 0.6)) {
        style = { layout: 'timeline', template: 'timeline', accent: '#111827', ink: '#111827' };
        detection.layout = 'timeline';
        detection.timeline = true;
      }
    }
    // 页眉是否居中
    if (style.layout !== 'two' && profile.name) {
      const nl = lines.find((l) => txt(l.text).indexOf(profile.name) >= 0);
      if (nl) {
        const cx = ((nl.minX != null ? nl.minX : nl.x || 0) + (nl.maxX != null ? nl.maxX : (nl.x || 0) + 100)) / 2;
        if (Math.abs(cx - pageWidth / 2) < pageWidth * 0.11 && (nl.minX || nl.x || 0) > pageWidth * 0.16) {
          style.headerStyle = 'center';
          detection.headerStyle = 'center';
        }
      }
    }

    const blocks = {};
    const profileOut = {};
    ['name', 'headline', 'phone', 'email', 'city', 'birth', 'politics', 'degree', 'wechat', 'github', 'website', 'extras'].forEach((k) => { if (profile[k]) profileOut[k] = profile[k]; });
    blocks.profile = profileOut;

    function applyParsed(parsed, zoneSide) {
      ['education', 'internship', 'project', 'campus', 'skills', 'awards', 'summary'].forEach((key) => {
        if (!parsed.sections[key] || !parsed.sections[key].length) return;
        const arr = parsed.sections[key];
        if (key === 'education') {
          const ents = parseEducationLines(arr);
          if (ents.length) {
            if (blocks.education) blocks.education = blocks.education.concat(ents);
            else blocks.education = ents;
            if (zoneSide && style.layout === 'two') blocks.education.forEach((e) => { if (!e._main) { e._side = true; } });
          }
        } else if (key === 'internship' || key === 'project' || key === 'campus') {
          const ents = parseExperienceLines(arr, key);
          if (ents.length) {
            if (blocks[key]) blocks[key] = blocks[key].concat(ents);
            else blocks[key] = ents;
          }
        } else if (key === 'skills') {
          const ents = parseSkillsLines(arr);
          if (ents.length) {
            if (zoneSide && style.layout === 'two') ents.forEach((e) => { if (!e.zone) e.zone = 'side'; });
            if (blocks.skills) blocks.skills = blocks.skills.concat(ents);
            else blocks.skills = ents;
          }
        } else if (key === 'awards') {
          const ents = parseAwardsLines(arr);
          if (ents.length) {
            if (zoneSide && style.layout === 'two') ents.forEach((e) => { if (!e.zone) e.zone = 'side'; });
            if (blocks.awards) blocks.awards = blocks.awards.concat(ents);
            else blocks.awards = ents;
          }
        } else if (key === 'summary') {
          const t = arr.map((l) => txt(l.text)).filter(Boolean).join('');
          if (t) blocks.summary = blocks.summary ? blocks.summary + t : t;
        }
      });
    }

    const mainParsed = parseSections(mainLines);
    mainParsed.sections.profile = (mainParsed.sections.profile || []).concat(mainParsed.profileLines || []);
    applyParsed(mainParsed, false);
    let sideParsed = null;
    if (sideLines.length) {
      sideParsed = parseSections(sideLines);
      sideParsed.sections.profile = (sideParsed.sections.profile || []).concat(sideParsed.profileLines || []);
      applyParsed(sideParsed, true);
      // 侧边栏没有标题但有内容时，当作技能列表
      if (!Object.keys(sideParsed.sections).some((k) => sideParsed.sections[k].length)) {
        const pre = sideParsed.profileLines || [];
        if (pre.length) {
          const ents = parseSkillsLines(pre);
          if (ents.length) blocks.skills = (blocks.skills || []).concat(ents);
        }
      }
    }
    // 单栏纯文本或没有标题：从全文里找日期条目兜底
    const known = ['education', 'internship', 'project', 'campus', 'skills', 'awards', 'summary'].filter((k) => blocks[k] && blocks[k].length);
    if (!known.length) {
      // 按日期段落粗分
      const all = mainLines.concat(sideLines).filter((l) => !isContactLine(l.text) && !(profile.name && txt(l.text) === profile.name));
      const dateLines = all.filter((l) => splitDateRange(l.text));
      if (dateLines.length) {
        const ents = parseExperienceLines(all, 'internship');
        if (ents.length) blocks.internship = ents;
      }
      const rest = all.map((l) => txt(l.text)).filter(Boolean);
      if (rest.length && !known.length) blocks.summary = rest.join(' ');
      if (style.layout === 'two' && blocks.skills == null) {
        // 没有任何结构，退回单栏更稳
        style = { layout: 'one', template: 'classic', accent: '#111827', ink: '#111827' };
        detection.layout = 'one';
      }
    }
    // 清理 side 标记到 entries（inputToResume 会过滤未知字段，所以不能写在 entry 上）
    const sideSkills = [];
    const sideAwards = [];
    if (style.layout === 'two') {
      ['skills', 'awards'].forEach((k) => {
        if (!blocks[k]) return;
        blocks[k] = blocks[k].map((e) => {
          if (e.zone === 'side') { const clone = Object.assign({}, e); delete clone.zone; (k === 'skills' ? sideSkills : sideAwards).push(clone); return null; }
          return e;
        }).filter(Boolean);
      });
    }
    if (Array.isArray(blocks.skills) && !blocks.skills.length) delete blocks.skills;
    if (Array.isArray(blocks.awards) && !blocks.awards.length) delete blocks.awards;
    if (blocks.education) blocks.education = blocks.education.map((e) => { const c = Object.assign({}, e); delete c._side; delete c._main; return c; });
    // custom 未知标题
    const unknown = (mainParsed.unknown || []).concat((sideParsed && sideParsed.unknown) || []).filter((u) => u.lines.length);
    if (unknown.length) {
      blocks.custom = unknown.map((u) => ({
        title: u.title.replace(/[:：]\s*$/, ''),
        entries: [{ title: u.title.replace(/[:：]\s*$/, ''), bullets: u.lines.map((l) => cleanBullet(l.text)).filter(Boolean).join('\n') }]
      }));
    }
    // 侧栏条目：通过 blocks.skills / awards 对象的 zone 字段指定（applyBlockInput 支持 entry 级 zone 吗？不支持——改为整体块 zone）
    if (style.layout === 'two' && (sideSkills.length || sideAwards.length)) {
      // 侧栏有技能/奖项：主栏同名条目合并，整体模块放侧栏
      if (sideSkills.length) {
        blocks.skills = sideSkills.concat(blocks.skills || []);
        blocks._sideSkills = true;
      }
      if (sideAwards.length) {
        blocks.awards = sideAwards.concat(blocks.awards || []);
        blocks._sideAwards = true;
      }
    }
    detection.sectionKeys = Object.keys(blocks).filter((k) => k !== '_sideSkills' && k !== '_sideAwards');
    const sideFlags = { skills: !!blocks._sideSkills, awards: !!blocks._sideAwards };
    delete blocks._sideSkills; delete blocks._sideAwards;
    // 把 side 标记写进友好格式：entries 对象里加 zone（applyBlockInput 会把 zone 写在 block 上吗？不会，它是块级 meta）
    // 模块原始标题（如「专业技能」而不是默认的「技能证书」）放进 detection.sectionTitles，
    // 由 app.js 在落地时设置，不改变这里的输出结构，避免破坏既有调用方。
    const secTitles = Object.assign({}, (mainParsed && mainParsed.titles) || {}, (sideParsed && sideParsed.titles) || {});
    const outBlocks = {};
    Object.keys(blocks).forEach((k) => {
      const v = blocks[k];
      if (k === 'skills' || k === 'awards') {
        if (style.layout === 'two' && sideFlags[k]) outBlocks[k] = { zone: 'side', entries: v };
        else outBlocks[k] = v;
      } else if (k === 'custom') outBlocks.custom = v;
      else outBlocks[k] = v;
    });
    detection.sectionTitles = secTitles;
    const friendly = { name: (profile.name ? profile.name + ' - 简历' : '导入的简历'), style: style, blocks: outBlocks };
    const cnt = (k) => { const v = outBlocks[k]; if (!v) return 0; return Array.isArray(v) ? v.length : ((v.entries && v.entries.length) || 0); };
    detection.stats = { education: cnt('education'), internship: cnt('internship'), project: cnt('project'), campus: cnt('campus'), skills: cnt('skills'), awards: cnt('awards') };
    return { resume: friendly, detection: detection, profile: profile };
  }

  /* ====================================================================
   * 画布元素提取：把 PDF 页面 1:1 拆成可编辑元素（文字 / 矩形 / 路径 / 图片）
   * --------------------------------------------------------------------
   * extractRunsFromContent 只取文字；这里完整解释内容流：
   *   图形状态栈（q Q cm rg RG w）  路径构造（m l c v y h re）
   *   填充与描边（f F f* S s B B* b b* n）  文本矩阵（BT Tf Tm Td TD T-star Tj TJ 引号操作符）
   *   XObject（Do：图片直接还原，表单递归展开）
   * 坐标统一换算到工具纸张的像素坐标（左上角为原点），字号、颜色、粗细全部保留。
   * ==================================================================== */

  const IDENTITY = [1, 0, 0, 1, 0, 0];

  /* 行向量约定：p' = p × M */
  function matMul(m1, m2) {
    return [
      m1[0] * m2[0] + m1[1] * m2[2],
      m1[0] * m2[1] + m1[1] * m2[3],
      m1[2] * m2[0] + m1[3] * m2[2],
      m1[2] * m2[1] + m1[3] * m2[3],
      m1[4] * m2[0] + m1[5] * m2[2] + m2[4],
      m1[4] * m2[1] + m1[5] * m2[3] + m2[5]
    ];
  }

  function matApply(m, x, y) { return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]]; }
  function matScaleX(m) { return Math.hypot(m[0], m[1]); }
  function matScaleY(m) { return Math.hypot(m[2], m[3]); }

  function rgbHex(r, g, b) {
    const c = (v) => Math.max(0, Math.min(255, Math.round(Number(v) || 0)));
    return '#' + [c(r), c(g), c(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  function cmykHex(c, m, y, k) {
    return rgbHex(255 * (1 - c) * (1 - k), 255 * (1 - m) * (1 - k), 255 * (1 - y) * (1 - k));
  }

  /* 颜色操作数 → CSS 颜色；返回 null 表示不是可识别的颜色 */
  function colorFromOperands(ops) {
    const nums = ops.filter((o) => o && o.t === 'num').map((o) => o.v);
    if (!nums.length) return null;
    if (nums.length === 1) { const v = 255 * nums[0]; return rgbHex(v, v, v); }
    if (nums.length === 3) return rgbHex(255 * nums[0], 255 * nums[1], 255 * nums[2]);
    if (nums.length === 4) return cmykHex(nums[0], nums[1], nums[2], nums[3]);
    return null;
  }

  function base64FromBytes(bytes) {
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(bytes.length, i + chunk)));
    }
    if (typeof btoa === 'function') return btoa(bin);
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    return '';
  }

  /* CID 字体的 /W 数组：c [w...] | c1 c2 w */
  function parseCidWidths(raw) {
    const s = String(raw || '');
    const i = s.indexOf('[');
    const j = s.lastIndexOf(']');
    if (i < 0 || j < i) return null;
    const toks = lexPdf(s.slice(i, j + 1));
    const out = {};
    let k = 0;
    while (k < toks.length) {
      const t = toks[k];
      if (!t || t.t !== 'num') { k++; continue; }
      const c = t.v; k++;
      const n1 = toks[k];
      if (n1 && n1.t === 'op' && n1.v === '[') {
        k++;
        let idx = c;
        while (k < toks.length && !(toks[k].t === 'op' && toks[k].v === ']')) {
          if (toks[k].t === 'num') out[idx++] = toks[k].v;
          k++;
        }
        k++;
        continue;
      }
      if (n1 && n1.t === 'num') {
        const c2 = n1.v; k++;
        const n2 = toks[k];
        if (n2 && n2.t === 'num') {
          const w = n2.v; k++;
          for (let q = c; q <= c2 && q - c < 65536; q++) out[q] = w;
        }
        continue;
      }
    }
    return out;
  }

  function parseSimpleWidths(fdict) {
    const fm = /\/FirstChar\s+(\d+)/.exec(fdict);
    const wv = dictValue(fdict, 'Widths');
    if (!fm || !wv || wv.charAt(0) !== '[') return null;
    const nums = (wv.match(/[-+]?\d*\.?\d+/g) || []).map(Number);
    return { first: Number(fm[1]), widths: nums };
  }

  /* 字体完整描述：编码 + 字宽 + 粗细/衬线，供画布元素使用 */
  async function fontInfoForPage(pageDict, objs, cache) {
    const resDict = resolveDict(dictValue(pageDict, 'Resources'), objs);
    const fontDict = resolveDict(dictValue(resDict, 'Font'), objs);
    const out = {};
    const re = /\/([A-Za-z0-9+._-]+)\s+(\d+)\s+\d+\s+R/g;
    let m;
    while ((m = re.exec(fontDict))) {
      const name = m[1];
      const num = Number(m[2]);
      if (cache[num]) { out[name] = cache[num]; continue; }
      const fobj = objs[num];
      const info = { cmap: null, enc: null, twoByte: false, bold: false, italic: false, serif: false, baseFont: '', widths: null, simple: null, dw: 1000 };
      if (fobj && fobj.dict) {
        const fd = fobj.dict;
        info.baseFont = (/\/BaseFont\s*\/([^\s/<>[\]()]+)/.exec(fd) || [])[1] || '';
        const isType0 = /\/Subtype\s*\/Type0\b/.test(fd);
        // ToUnicode
        const tuRef = getRefNum(dictValue(fd, 'ToUnicode'));
        let tuObj = tuRef && objs[tuRef] ? objs[tuRef] : null;
        if (!tuObj) {
          const inlineAt = (fobj.raw || '').indexOf('/ToUnicode');
          if (inlineAt >= 0 && /stream/.test(fobj.raw.slice(inlineAt))) {
            const sub = parseObjects(new TextEncoder().encode(fobj.raw.slice(inlineAt)));
            const first = Object.values(sub.objs)[0];
            if (first && first.stream) tuObj = first;
          }
        }
        if (tuObj) {
          const data = await decodeStream(tuObj, objs);
          if (data) info.cmap = parseCMap(latin1(data));
        }
        let descDict = fd;
        if (isType0) {
          info.twoByte = true;
          info.enc = encodingFor(encodingNameOf(fd, objs));
          const dn = getRefNum(dictValue(fd, 'DescendantFonts'));
          if (dn && objs[dn]) descDict = objs[dn].dict || fd;
        } else {
          info.enc = simpleEncodingOf(fd);
          info.simple = parseSimpleWidths(fd);
        }
        // CID 字宽
        const wRaw = dictValue(descDict, 'W');
        if (wRaw) info.widths = parseCidWidths(wRaw);
        const dwRaw = dictValue(descDict, 'DW');
        if (/^[\d.]+$/.test(String(dwRaw || '').trim())) info.dw = Number(dwRaw);
        // 粗细 / 衬线
        const fdNum = getRefNum(dictValue(descDict, 'FontDescriptor'));
        const desc = fdNum && objs[fdNum] ? objs[fdNum].dict : '';
        const stemV = Number((/\/StemV\s+([\d.]+)/.exec(desc) || [])[1] || 0);
        const weight = Number((/\/FontWeight\s+([\d.]+)/.exec(desc) || [])[1] || 0);
        const italicAngle = Number((/\/ItalicAngle\s+([-\d.]+)/.exec(desc) || [])[1] || 0);
        const bf = info.baseFont;
        info.bold = /Bold|Black|Heavy|Demi|Semibold/i.test(bf) || stemV >= 120 || weight >= 600;
        info.italic = /Italic|Oblique/i.test(bf) || italicAngle > 1;
        info.serif = /Song|Sun\b|Ming|Kai|Times|Serif|Fang/i.test(bf) && !/Hei|Sans/i.test(bf);
      }
      cache[num] = info;
      out[name] = info;
    }
    return out;
  }

  /* 文本步进量（文本空间单位） */
  function textAdvance(bytes, font, fontSize, Tc, Tw, Tz) {
    let adv = 0;
    if (font && font.simple) {
      const s = font.simple;
      for (let i = 0; i < bytes.length; i++) {
        const idx = bytes[i] - s.first;
        const w = (idx >= 0 && idx < s.widths.length) ? s.widths[idx] : 500;
        adv += (w / 1000) * fontSize + Tc + (bytes[i] === 32 ? Tw : 0);
      }
    } else {
      const two = !!(font && font.twoByte);
      const step = two ? 2 : 1;
      const ws = font && font.widths;
      const dw = font && font.dw != null ? font.dw : 1000;
      for (let i = 0; i + step - 1 < bytes.length; i += step) {
        const code = step === 2 ? (bytes[i] << 8) | bytes[i + 1] : bytes[i];
        const w = ws && ws[code] != null ? ws[code] : dw;
        adv += (w / 1000) * fontSize + Tc + (code === 32 ? Tw : 0);
      }
    }
    return adv * (Tz / 100);
  }

  /* 图片 XObject → dataURL */
  async function imageDataUrl(obj, objs) {
    if (!obj || !obj.stream) return null;
    let stream = obj.stream;
    const len = streamLength(obj.dict, objs);
    if (len >= 0 && len <= stream.length) stream = stream.subarray(0, len);
    const filter = dictValue(obj.dict, 'Filter');
    if (/DCTDecode/.test(filter)) return 'data:image/jpeg;base64,' + base64FromBytes(stream);
    if (/JPXDecode/.test(filter)) return 'data:image/jp2;base64,' + base64FromBytes(stream);
    const raw = /FlateDecode/.test(filter) ? await inflate(stream) : (/^$/.test(filter) ? stream : null);
    if (!raw) return null;
    const w = Number((/\/Width\s+(\d+)/.exec(obj.dict) || [])[1] || 0);
    const h = Number((/\/Height\s+(\d+)/.exec(obj.dict) || [])[1] || 0);
    const bpc = Number((/\/BitsPerComponent\s+(\d+)/.exec(obj.dict) || [])[1] || 8);
    const cs = (/\/ColorSpace\s*\/([^\s/<>[\]()]+)/.exec(obj.dict) || [])[1] || 'DeviceRGB';
    if (!w || !h || bpc !== 8) return null;
    const ch = cs === 'DeviceGray' ? 1 : (cs === 'DeviceCMYK' ? 4 : 3);
    if (raw.length < w * h * ch) return null;
    if (typeof document === 'undefined') return null;
    try {
      const cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      const cx = cv.getContext('2d');
      const img = cx.createImageData(w, h);
      const d = img.data;
      for (let i = 0, p = 0; i < w * h; i++, p += 4) {
        if (ch === 1) { d[p] = d[p + 1] = d[p + 2] = raw[i]; }
        else if (ch === 3) { d[p] = raw[i * 3]; d[p + 1] = raw[i * 3 + 1]; d[p + 2] = raw[i * 3 + 2]; }
        else {
          const k = raw[i * 4 + 3] / 255;
          d[p] = 255 * (1 - raw[i * 4] / 255) * (1 - k);
          d[p + 1] = 255 * (1 - raw[i * 4 + 1] / 255) * (1 - k);
          d[p + 2] = 255 * (1 - raw[i * 4 + 2] / 255) * (1 - k);
        }
        d[p + 3] = 255;
      }
      cx.putImageData(img, 0, 0);
      return cv.toDataURL('image/png');
    } catch (e) { return null; }
  }

  /* 解释一段内容流。ctx 收集结果；ctm 为进入时的变换矩阵 */
  async function interpretContent(ctx, content, ctmIn, depth) {
    if (depth > 4) return;
    const toks = lexPdf(content);
    const S = ctx.scale;
    const H = ctx.pageH;
    const px = (x, y) => [x * S, (H - y) * S];
    const f2 = (v) => Math.round(v * 100) / 100;

    let stack = [];
    let ctm = ctmIn.slice();
    /* 图形状态 + 文本状态。PDF 规范里文本状态（Tf/Tc/Tw/Tz/TL/Ts/Tr）属于图形状态，
     * q/Q 必须一并保存，否则像「2 Tr」这种只写在某个 q...Q 里的描边加粗会泄漏到后面所有文字。 */
    let gs = { fill: '#000000', stroke: '#000000', lw: 1 };
    const gsStack = [];
    let path = [];          // 已变换到页面坐标的路径点
    let startPt = null;
    let curPt = null;

    let inText = false;
    let tm = IDENTITY.slice();
    let tlm = IDENTITY.slice();
    let fontName = '';
    let fontSize = 12;
    let Tc = 0, Tw = 0, Tz = 100, TL = 0, Ts = 0, Tr = 0;
    const snapText = () => ({ fontName: fontName, fontSize: fontSize, Tc: Tc, Tw: Tw, Tz: Tz, TL: TL, Ts: Ts, Tr: Tr });
    const restoreText = (t) => { if (!t) return; fontName = t.fontName; fontSize = t.fontSize; Tc = t.Tc; Tw = t.Tw; Tz = t.Tz; TL = t.TL; Ts = t.Ts; Tr = t.Tr; };

    const flushPath = (mode) => {
      if (!path.length) return;
      if (mode === 'none') { path = []; startPt = null; curPt = null; return; }
      // 取出所有点，算包围盒
      const pts = [];
      path.forEach((c) => { if (c.p) c.p.forEach((q) => pts.push(px(q[0], q[1]))); });
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      pts.forEach((p) => { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); });
      const bw = maxX - minX;
      const bh = maxY - minY;
      // 轴对齐矩形（色条、色块）单独成 rect 元素：比 path 更好编辑（可拖、可改色、可调圆角）
      let el = null;
      if (pts.length === 4 && bw > 1 && bh > 1) {
        const key = (x, y) => Math.round(x * 10) + ',' + Math.round(y * 10);
        const corners = [key(minX, minY), key(maxX, minY), key(maxX, maxY), key(minX, maxY)];
        const hit = pts.filter((p) => corners.indexOf(key(p[0], p[1])) >= 0).length;
        if (hit === 4) el = { type: 'rect', x: f2(minX), y: f2(minY), w: f2(bw), h: f2(bh) };
      }
      if (!el) {
        const d = path.map((c) => {
          if (c.k === 'Z') return 'Z';
          const q = c.p.map((v) => px(v[0], v[1]));
          return c.k + q.map((v) => f2(v[0]) + ' ' + f2(v[1])).join(' ');
        }).join(' ');
        el = { type: 'path', d: d, x: f2(minX), y: f2(minY), w: f2(bw), h: f2(bh) };
      }
      if (mode === 'fill' || mode === 'both') el.fill = gs.fill;
      if (mode === 'stroke' || mode === 'both') { el.stroke = gs.stroke; el.strokeWidth = f2(Math.max(0.5, gs.lw * S)); }
      ctx.els.push(el);
      path = []; startPt = null; curPt = null;
    };

    const showText = (bytes) => {
      const font = ctx.fonts && fontName ? ctx.fonts[fontName] : null;
      const str = decodeBytesForFont(bytes, font);
      const m = matMul(tm, ctm);
      const org = matApply(m, 0, 0);
      const sizeDev = fontSize * matScaleY(m);
      const adv = textAdvance(bytes, font, fontSize, Tc, Tw, Tz);
      const advDev = adv * matScaleX(tm) * matScaleX(ctm);
      if (str && str.replace(/\u0000/g, '').trim()) {
        const p0 = px(org[0], org[1]);
        const sizePx = sizeDev * S;
        ctx.textRuns.push({
          x: f2(p0[0]),
          base: f2(p0[1]),
          w: f2(advDev * S),
          size: f2(sizePx),
          text: str.replace(/\u0000/g, ''),
          color: gs.fill,
          bold: !!(font && font.bold) || Tr === 2,
          italic: !!(font && font.italic),
          serif: !!(font && font.serif)
        });
      }
      tm = matMul([1, 0, 0, 1, adv, 0], tm);
    };

    for (let i = 0; i < toks.length; i++) {
      const tk = toks[i];
      if (tk.t !== 'op') { stack.push(tk); continue; }
      const op = tk.v;
      const num = (k) => { const t = stack[stack.length - k]; return t && t.t === 'num' ? t.v : 0; };

      if (op === '[') {
        const arr = []; i++;
        while (i < toks.length && !(toks[i].t === 'op' && toks[i].v === ']')) { arr.push(toks[i]); i++; }
        stack.push({ t: 'arr', v: arr });
        continue;
      }
      if (op === '<<') { i++; while (i < toks.length && !(toks[i].t === 'op' && toks[i].v === '>>')) i++; continue; }

      if (op === 'q') { gsStack.push({ ctm: ctm.slice(), gs: Object.assign({}, gs), ts: snapText() }); stack = []; continue; }
      if (op === 'Q') { const g = gsStack.pop(); if (g) { ctm = g.ctm; gs = g.gs; restoreText(g.ts); } stack = []; continue; }
      if (op === 'cm') {
        const m = [num(6), num(5), num(4), num(3), num(2), num(1)];
        ctm = matMul(m, ctm);
        stack = [];
        continue;
      }
      if (op === 'w') { gs.lw = num(1) || gs.lw; stack = []; continue; }
      if (op === 'rg' || op === 'sc' || op === 'scn') { const c = colorFromOperands(stack); if (c) gs.fill = c; stack = []; continue; }
      if (op === 'RG' || op === 'SC' || op === 'SCN') { const c = colorFromOperands(stack); if (c) gs.stroke = c; stack = []; continue; }
      if (op === 'g') { const c = colorFromOperands([{ t: 'num', v: num(1) }]); if (c) gs.fill = c; stack = []; continue; }
      if (op === 'G') { const c = colorFromOperands([{ t: 'num', v: num(1) }]); if (c) gs.stroke = c; stack = []; continue; }
      if (op === 'k' || op === 'K') {
        const c = cmykHex(num(4), num(3), num(2), num(1));
        if (op === 'k') gs.fill = c; else gs.stroke = c;
        stack = [];
        continue;
      }

      /* ---- 路径构造（局部坐标经 CTM 变换到页面坐标） ---- */
      if (op === 'm') { const p = matApply(ctm, num(2), num(1)); path.push({ k: 'M', p: [p] }); curPt = p; startPt = p; stack = []; continue; }
      if (op === 'l') { const p = matApply(ctm, num(2), num(1)); path.push({ k: 'L', p: [p] }); curPt = p; stack = []; continue; }
      if (op === 'c') {
        const p1 = matApply(ctm, num(6), num(5));
        const p2 = matApply(ctm, num(4), num(3));
        const p3 = matApply(ctm, num(2), num(1));
        path.push({ k: 'C', p: [p1, p2, p3] }); curPt = p3; stack = []; continue;
      }
      if (op === 'v') {
        const p2 = matApply(ctm, num(4), num(3));
        const p3 = matApply(ctm, num(2), num(1));
        path.push({ k: 'C', p: [curPt || p2, p2, p3] }); curPt = p3; stack = []; continue;
      }
      if (op === 'y') {
        const p1 = matApply(ctm, num(4), num(3));
        const p3 = matApply(ctm, num(2), num(1));
        path.push({ k: 'C', p: [p1, p3, p3] }); curPt = p3; stack = []; continue;
      }
      if (op === 'h') { path.push({ k: 'Z', p: null }); if (startPt) curPt = startPt; stack = []; continue; }
      if (op === 're') {
        const x = num(4), y = num(3), w = num(2), h = num(1);
        const a = matApply(ctm, x, y);
        const b = matApply(ctm, x + w, y);
        const c = matApply(ctm, x + w, y + h);
        const d = matApply(ctm, x, y + h);
        path.push({ k: 'M', p: [a] }, { k: 'L', p: [b] }, { k: 'L', p: [c] }, { k: 'L', p: [d] }, { k: 'Z', p: null });
        curPt = a; startPt = a;
        stack = [];
        continue;
      }

      /* ---- 路径绘制 ---- */
      if (op === 'n' || op === 'W' || op === 'W*') { flushPath('none'); stack = []; continue; }
      if (op === 'f' || op === 'F' || op === 'f*') { flushPath('fill'); stack = []; continue; }
      if (op === 'S') { flushPath('stroke'); stack = []; continue; }
      if (op === 's') { path.push({ k: 'Z', p: null }); flushPath('stroke'); stack = []; continue; }
      if (op === 'B' || op === 'B*') { flushPath('both'); stack = []; continue; }
      if (op === 'b' || op === 'b*') { path.push({ k: 'Z', p: null }); flushPath('both'); stack = []; continue; }

      /* ---- 文本 ---- */
      if (op === 'BT') { inText = true; tm = IDENTITY.slice(); tlm = IDENTITY.slice(); stack = []; continue; }
      if (op === 'ET') { inText = false; stack = []; continue; }
      if (op === 'Tf') {
        const sz = stack[stack.length - 1];
        const nm = stack[stack.length - 2];
        if (sz && sz.t === 'num') fontSize = Math.abs(sz.v) || fontSize;
        if (nm && nm.t === 'name') fontName = nm.v;
        stack = [];
        continue;
      }
      if (op === 'Tc') { Tc = num(1); stack = []; continue; }
      if (op === 'Tw') { Tw = num(1); stack = []; continue; }
      if (op === 'Tz') { Tz = num(1) || 100; stack = []; continue; }
      if (op === 'TL') { TL = num(1); stack = []; continue; }
      if (op === 'Ts') { Ts = num(1); stack = []; continue; }
      if (op === 'Tr') { Tr = num(1); stack = []; continue; }
      if (op === 'Tm') {
        tm = [num(6), num(5), num(4), num(3), num(2), num(1)];
        tlm = tm.slice();
        stack = [];
        continue;
      }
      if (op === 'Td' || op === 'TD') {
        const ty = num(1), tx = num(2);
        if (op === 'TD') TL = -ty;
        tlm = matMul([1, 0, 0, 1, tx, ty], tlm);
        tm = tlm.slice();
        stack = [];
        continue;
      }
      if (op === 'T*') { tlm = matMul([1, 0, 0, 1, 0, -TL], tlm); tm = tlm.slice(); stack = []; continue; }
      if (op === 'Tj') { const v = stack[stack.length - 1]; if (v && v.t === 'str') showText(v.bytes); stack = []; continue; }
      if (op === "'" || op === '"') {
        tlm = matMul([1, 0, 0, 1, 0, -TL], tlm);
        tm = tlm.slice();
        const v = stack[stack.length - 1];
        if (v && v.t === 'str') showText(v.bytes);
        stack = [];
        continue;
      }
      if (op === 'TJ') {
        const v = stack[stack.length - 1];
        if (v && v.t === 'arr') {
          let acc = [];
          const flush = () => { if (acc.length) { showText(acc); acc = []; } };
          v.v.forEach((el) => {
            if (el.t === 'str') acc = acc.concat(el.bytes);
            else if (el.t === 'num') {
              // 字距微调：只有明显大于空格宽度才断段，否则会把词切碎
              const kern = (-el.v / 1000) * fontSize * (Tz / 100);
              if (Math.abs(kern) > Math.max(1.2, fontSize * 0.22)) {
                flush();
                tm = matMul([1, 0, 0, 1, kern, 0], tm);
              }
            }
          });
          flush();
        }
        stack = [];
        continue;
      }

      /* ---- XObject ---- */
      if (op === 'Do') {
        const nm = stack[stack.length - 1];
        if (nm && nm.t === 'name' && ctx.xobjects) {
          const onum = ctx.xobjects[nm.v];
          const o = onum && ctx.objs[onum];
          if (o && o.dict) {
            if (/\/Subtype\s*\/Image\b/.test(o.dict)) {
              const src = await imageDataUrl(o, ctx.objs);
              if (src) {
                const a = matApply(ctm, 0, 0);
                const b = matApply(ctm, 1, 1);
                const p0 = px(a[0], a[1]);
                const p1 = px(b[0], b[1]);
                const x = Math.min(p0[0], p1[0]);
                const y = Math.min(p0[1], p1[1]);
                ctx.els.push({ type: 'image', src: src, x: f2(x), y: f2(y), w: f2(Math.abs(p1[0] - p0[0])), h: f2(Math.abs(p1[1] - p0[1])) });
              }
            } else if (/\/Subtype\s*\/Form\b/.test(o.dict)) {
              const data = await decodeStream(o, ctx.objs);
              if (data) {
                const sub = { fonts: ctx.fonts, objs: ctx.objs, scale: ctx.scale, pageH: ctx.pageH, els: ctx.els, textRuns: ctx.textRuns, xobjects: null };
                const r2 = resolveDict(dictValue(o.dict, 'Resources'), ctx.objs);
                if (r2) {
                  const xd = resolveDict(dictValue(r2, 'XObject'), ctx.objs);
                  const rx = /\/([A-Za-z0-9+._-]+)\s+(\d+)\s+\d+\s+R/g;
                  let mm; const map = {};
                  while ((mm = rx.exec(xd))) map[mm[1]] = Number(mm[2]);
                  sub.xobjects = map;
                }
                const fm = /\/Matrix\s*\[\s*([^\]]*)\]/.exec(o.dict);
                let m2 = ctm;
                if (fm) {
                  const v = (fm[1].match(/[-+]?\d*\.?\d+/g) || []).map(Number);
                  if (v.length >= 6) m2 = matMul([v[0], v[1], v[2], v[3], v[4], v[5]], ctm);
                }
                await interpretContent(sub, latin1(data), m2, depth + 1);
              }
            }
          }
        }
        stack = [];
        continue;
      }

      stack = [];
    }
  }

  /* 同一基线、同样式的相邻文字片段合并成一个可编辑文本元素 */
  function mergeCanvasText(runs) {
    const list = runs.filter((r) => r.text && r.text.trim()).slice().sort((a, b) => a.base - b.base || a.x - b.x);
    const out = [];
    list.forEach((r) => {
      const prev = out[out.length - 1];
      const sameStyle = prev && Math.abs(prev.size - r.size) < 0.6 && prev.color === r.color &&
        !!prev.bold === !!r.bold && !!prev.italic === !!r.italic && !!prev.serif === !!r.serif;
      const sameLine = prev && Math.abs(prev.base - r.base) < Math.max(1.5, r.size * 0.3);
      const gap = prev ? r.x - (prev.x + prev.w) : 0;
      if (prev && sameStyle && sameLine && gap < Math.max(4, r.size * 0.6)) {
        const need = gap > r.size * 0.14 && !/\s$/.test(prev.text) && !/^\s/.test(r.text);
        prev.text += (need ? ' ' : '') + r.text;
        prev.w = Math.max(prev.w, Math.round(((r.x + r.w) - prev.x) * 100) / 100);
        return;
      }
      out.push(Object.assign({}, r));
    });
    return out.map((r) => ({
      type: 'text',
      x: r.x,
      y: Math.round((r.base - r.size * 0.86) * 100) / 100,
      w: r.w,
      h: Math.round(r.size * 1.2 * 100) / 100,
      size: r.size,
      text: r.text,
      color: r.color,
      bold: r.bold,
      italic: r.italic,
      serif: r.serif
    }));
  }

  /* 主入口：PDF → 画布元素 */
  async function extractCanvas(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (latin1(bytes, 0, Math.min(bytes.length, 1024)).indexOf('%PDF') < 0) throw new Error('不是有效的 PDF 文件');
    const parsed = parseObjects(bytes);
    const objs = parsed.objs;
    await expandObjectStreams(objs);
    if (/\/Encrypt\b/.test(parsed.text)) throw new Error('加密的 PDF 暂不支持版式还原');
    const pages = orderPages(objs);
    const fontCache = {};
    const outPages = [];
    for (let pi = 0; pi < pages.length; pi++) {
      const page = pages[pi];
      const fonts = await fontInfoForPage(page.dict, objs, fontCache);
      const content = await pageContent(page.dict, objs);
      const box = /MediaBox\s*\[\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)/.exec(page.dict);
      const pw = box ? Math.abs(Number(box[3]) - Number(box[1])) : 595.28;
      const ph = box ? Math.abs(Number(box[4]) - Number(box[2])) : 841.89;
      const resDict = resolveDict(dictValue(page.dict, 'Resources'), objs);
      const xd = resolveDict(dictValue(resDict, 'XObject'), objs);
      const xobjects = {};
      const rx = /\/([A-Za-z0-9+._-]+)\s+(\d+)\s+\d+\s+R/g;
      let mm;
      while ((mm = rx.exec(xd))) xobjects[mm[1]] = Number(mm[2]);
      const ctx = { fonts: fonts, objs: objs, scale: ctxScaleFor(pw, ph), pageH: ph, els: [], textRuns: [], xobjects: xobjects };
      await interpretContent(ctx, content, IDENTITY.slice(), 0);
      const texts = mergeCanvasText(ctx.textRuns);
      outPages.push({ index: pi, width: pw, height: ph, elements: ctx.els.concat(texts) });
    }
    return { pages: outPages, pageCount: outPages.length };
  }

  /* 纸张像素宽度固定 794（A4），按页面实际宽度等比换算 */
  const CANVAS_PAPER_W = 794;
  function ctxScaleFor(pw) { return CANVAS_PAPER_W / (pw || 595.28); }

  const api = {
    extractPdf: extractPdf,
    extractCanvas: extractCanvas,
    parseResumeText: parseResumeText,
    bytesFromBase64: bytesFromBase64,
    // 便于单元测试
    _internal: { parseObjects: parseObjects, lexPdf: lexPdf, extractRunsFromContent: extractRunsFromContent, parseCMap: parseCMap, groupLines: groupLines, detectColumns: detectColumns, matchHeading: matchHeading, splitDateRange: splitDateRange, splitSingleDate: splitSingleDate, splitTitleParts: splitTitleParts, parseSections: parseSections, parseEducationLines: parseEducationLines, parseExperienceLines: parseExperienceLines, extractCanvas: extractCanvas, fontInfoForPage: fontInfoForPage, mergeCanvasText: mergeCanvasText }
  };
  root.YejianImport = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);

