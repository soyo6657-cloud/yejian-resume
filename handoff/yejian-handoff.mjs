#!/usr/bin/env node
/* 页见 · 本地交托助手（Yejian Handoff Companion）
 * 作用：让工具页「一键交托给 AI」真正连到你机器上的 Agent——
 *   1) 检测本机正在运行 / 已安装的编程 Agent（QwenWork、Codex、Claude Code、DeepSeek Harness、Cursor…）；
 *   2) 把「待命指令」复制到剪贴板（CLI Agent 还会打开终端），Agent 读取后即可通过本机 127.0.0.1 通道
 *      直接读取并操作用户浏览器里当前打开的页见编辑器（不需要找浏览器、不需要登录、不写任何文件）。
 * 只监听 127.0.0.1，不依赖任何第三方包（Node.js 18+）。
 *
 * 用法：node handoff/yejian-handoff.mjs [--port 17898] [--no-clipboard] [--test-agents] [--test-harness] [--test-codex]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync, spawn } from 'node:child_process';

const argv = process.argv.slice(2);
const argVal = (k, def) => { const i = argv.indexOf(k); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const PORT = Number(argVal('--port', process.env.YEJIAN_HANDOFF_PORT || 17898)) || 17898;
const NO_CLIPBOARD = argv.includes('--no-clipboard');
const TEST_AGENTS = argv.includes('--test-agents');
const TEST_HARNESS = argv.includes('--test-harness');
const TEST_CODEX = argv.includes('--test-codex');
const VERSION = '1.2.0';
const IS_WIN = process.platform === 'win32';

/* ---------- 已支持的本地 Agent ---------- */
const KNOWN_AGENTS = [
  { id: 'qwenwork', name: 'QwenWork 千问办公', proc: /^qwenwork/i, clis: [] },
  // Codex：桌面端把 CLI 内置在 %LOCALAPPDATA%\OpenAI\Codex\bin\<build>\codex.exe（不在 PATH 里），由 findCodexCli 专门查找
  { id: 'codex', name: 'Codex', proc: /^(codex|openai[._-]?codex)/i, clis: ['codex'] },
  { id: 'claude', name: 'Claude Code', proc: /^claude/i, clis: ['claude'] },
  { id: 'cursor', name: 'Cursor', proc: /^cursor/i, clis: ['cursor'] },
  { id: 'dsh', name: 'DeepSeek Harness', proc: /^(dsh|deepseek[ _-]?harness)/i, clis: ['dsh'] },
  { id: 'trae', name: 'Trae', proc: /^trae/i, clis: ['trae'] },
  { id: 'windsurf', name: 'Windsurf', proc: /^windsurf/i, clis: ['windsurf'] },
  { id: 'qwen', name: 'Qwen Code', proc: /^qwen[-_]?code/i, clis: ['qwen'] },
  { id: 'gemini', name: 'Gemini CLI', proc: /^gemini/i, clis: ['gemini'] },
  { id: 'opencode', name: 'OpenCode', proc: /^opencode/i, clis: ['opencode'] },
  { id: 'aider', name: 'Aider', proc: /^aider/i, clis: ['aider'] },
  { id: 'copilot', name: 'GitHub Copilot', proc: /^copilot/i, clis: ['copilot'] }
];
/* 自带浏览器 / 电脑控制、可以「免下载直连」的 Agent：DeepSeek Harness 与 Codex */
const DIRECT_AGENT_IDS = ['dsh', 'codex'];

function listProcessNames() {
  try {
    if (IS_WIN) {
      const r = spawnSync('tasklist', ['/FO', 'CSV', '/NH'], { encoding: 'buffer', windowsHide: true, timeout: 4000 });
      const text = r.stdout ? r.stdout.toString('latin1') : '';
      return text.split(/\r?\n/).map((l) => { const m = /^"([^"]+)"/.exec(l); return m ? m[1].replace(/\.exe$/i, '').toLowerCase() : ''; }).filter(Boolean);
    }
    const r = spawnSync('ps', ['-A', '-o', 'comm='], { encoding: 'utf8', timeout: 4000 });
    return String(r.stdout || '').split(/\r?\n/).map((l) => path.basename(l.trim()).toLowerCase()).filter(Boolean);
  } catch (e) { return []; }
}

function findCli(name) {
  const exts = IS_WIN ? (process.env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').concat(['.cmd', '.exe', '.bat', '.ps1']) : [''];
  const dirs = String(process.env.PATH || '').split(IS_WIN ? ';' : ':').filter(Boolean);
  for (const d of dirs) {
    for (const ext of exts) {
      try {
        const p = path.join(d, name + ext);
        if (fs.existsSync(p) && fs.statSync(p).isFile()) return p;
      } catch (e) { /* 忽略无权限目录 */ }
    }
  }
  return '';
}

/* Codex 桌面端把 CLI 内置在 %LOCALAPPDATA%\OpenAI\Codex\bin\<build>\codex.exe（不在 PATH 里），
 * 所以单靠 where codex 找不到；这里专门扫一遍，取最新（mtime 最大）的那个可执行文件。 */
function findCodexCli() {
  const cands = [];
  const seen = new Set();
  const push = (p) => {
    if (!p || seen.has(p)) return;
    try { const st = fs.statSync(p); if (st.isFile()) { seen.add(p); cands.push({ p: p, m: st.mtimeMs }); } } catch (e) { /* 忽略 */ }
  };
  const localApp = process.env.LOCALAPPDATA || (IS_WIN ? path.join(os.homedir(), 'AppData', 'Local') : '');
  if (localApp) {
    const binDir = path.join(localApp, 'OpenAI', 'Codex', 'bin');
    for (const name of ['codex.exe', 'codex.cmd']) push(path.join(binDir, name));
    try {
      for (const d of fs.readdirSync(binDir)) {
        for (const name of ['codex.exe', 'codex.cmd']) push(path.join(binDir, d, name));
      }
    } catch (e) { /* 没装 Codex 桌面端 */ }
  }
  if (cands.length) { cands.sort((a, b) => b.m - a.m); return cands[0].p; }
  return findCli('codex');
}

let agentCache = { at: 0, list: [] };
function detectAgents(force) {
  if (!force && Date.now() - agentCache.at < 1500) return agentCache.list;
  const procNames = listProcessNames();
  const list = [];
  if (TEST_AGENTS) list.push({ id: 'demo-agent', name: '交托测试助手', kind: 'app', running: true, installed: false, launchable: false, where: ['（内置测试）'], procHits: 1 });
  for (const def of KNOWN_AGENTS) {
    const hits = procNames.filter((n) => def.proc.test(n));
    let cliPath = '';
    if (def.id === 'codex') cliPath = findCodexCli();
    else { for (const c of def.clis) { cliPath = findCli(c); if (cliPath) break; } }
    const running = hits.length > 0;
    const installed = !!cliPath;
    if (!running && !installed) continue;
    const kind = installed ? 'cli' : 'app';
    const isDirect = DIRECT_AGENT_IDS.includes(def.id);
    list.push({
      id: def.id, name: def.name, kind: kind, running: running, installed: installed,
      where: installed ? [cliPath] : [], procHits: hits.length,
      launchCmd: installed ? (def.id === 'codex' ? 'codex' : def.clis[0]) : '',
      native: isDirect,
      launchable: installed && kind === 'cli' && !isDirect
    });
  }
  if (TEST_HARNESS && !list.some((a) => a.id === 'dsh')) {
    list.push({ id: 'dsh', name: 'DeepSeek Harness', kind: 'native', native: true, running: true, installed: false, launchable: false, where: ['（内置测试）'], procHits: 1, launchCmd: '' });
  }
  if (TEST_CODEX && !list.some((a) => a.id === 'codex')) {
    list.push({ id: 'codex', name: 'Codex', kind: 'native', native: true, running: true, installed: false, launchable: false, where: ['（内置测试）'], procHits: 1, launchCmd: '' });
  }
  list.sort((a, b) => (Number(b.running) - Number(a.running)) || (Number(b.installed) - Number(a.installed)));
  agentCache = { at: Date.now(), list: list };
  return list;
}

/* ---------- 剪贴板 / 终端 ---------- */
function copyToClipboard(text) {
  if (NO_CLIPBOARD) return false;
  try {
    if (IS_WIN) {
      const ps = '[Console]::InputEncoding = [System.Text.Encoding]::UTF8; $t = [Console]::In.ReadToEnd(); Set-Clipboard -Value $t';
      const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', ps], { input: Buffer.from(text, 'utf8'), windowsHide: true, timeout: 8000 });
      return r.status === 0;
    }
    if (process.platform === 'darwin') return spawnSync('pbcopy', [], { input: text, timeout: 4000 }).status === 0;
    const r = spawnSync('xclip', ['-selection', 'clipboard'], { input: text, timeout: 4000 });
    return r.status === 0;
  } catch (e) { return false; }
}

function launchCli(agent) {
  if (!IS_WIN || !agent || agent.native || !agent.launchable || !agent.launchCmd) return false;
  try {
    const child = spawn('cmd.exe', ['/c', 'start', '', 'cmd.exe', '/k', agent.launchCmd], { detached: true, stdio: 'ignore', windowsHide: false });
    child.unref();
    return true;
  } catch (e) { return false; }
}

/* ---------- 页面桥（用户浏览器里的页见页面 ⇄ 这里 ⇄ 本地 Agent） ---------- */
const page = { token: '', at: 0, info: null, snapshot: null, siteUrl: '', urls: {}, templates: '', queue: [], seq: 0, waiting: new Map() };
let handoff = null; // { agent, at, briefing }

function pageConnected() { return !!(page.token && Date.now() - page.at < 5000); }
function pageSummary() {
  return { connected: pageConnected(), info: page.info, siteUrl: page.siteUrl, at: page.at, agent: handoff ? handoff.agent : null };
}

function bridgeBase() { return 'http://127.0.0.1:' + PORT; }

function buildBriefing(agent) {
  const info = page.info || {};
  const urls = page.urls || {};
  const mods = (info.modules || []).join('、') || '（暂无）';
  const base = bridgeBase();
  const L = [];
  L.push('你是我的「页见简历」编排助手（交托对象：' + agent.name + '）。你已经准备好，现在处于【待命状态】。');
  L.push('');
  L.push('⚠️ 现在只做准备、待命：在我说出第一句具体修改要求之前，不要修改简历、不要调用任何写操作（setStyle / applyTemplate / patch / setResume 等）、不要写任何文件。可以先读取当前状态并向我汇报。');
  L.push('');
  L.push('【你与我打开的页见编辑器之间：本地交托通道】');
  L.push('- 通道地址：' + base + ' （只在本机 127.0.0.1；令牌 ' + (page.token || '（页面尚未登记）') + '）');
  L.push('- 查看看板状态：GET ' + base + '/api/agent/state  或  GET ' + base + '/api/agent/brief?token=' + (page.token || ''));
  L.push('- 在我的页见编辑器里执行 JS 并拿到 JSON 结果：POST ' + base + '/api/agent/eval');
  L.push('  · 请求体 JSON：{"code":"Qingjian.getState()","agent":"' + agent.name + '"}；code 在页面里执行，作用域里已有 Qingjian（window.Qingjian，用法见 llms.txt），返回 Promise 会等待。写法：单个表达式直接写（如 Qingjian.getState().name），返回值就是 data；多语句需要自己 return（如 var s=Qingjian.getState(); return s.pages）。');
  L.push('  · PowerShell 示例：Invoke-RestMethod -Uri ' + base + '/api/agent/eval -Method Post -ContentType \'application/json; charset=utf-8\' -Body \'{"code":"Qingjian.getState()"}\'');
  L.push('  · curl 示例：curl -s -X POST ' + base + '/api/agent/eval -H "Content-Type: application/json" -d "{\\"code\\":\\"Qingjian.getState()\\"}"');
  L.push('- 我当前打开的页见编辑器：' + (urls.app || info.appUrl || '') + '（简历「' + (info.name || '') + '」· 模板 ' + (info.template || '') + ' · ' + (info.mode || '') + ' · 约 ' + (info.pages || 1) + ' 页 · 模块：' + mods + '）');
  L.push('- 你第一次通过通道执行时，我的页面会自动调用 Qingjian.connect({ name: "' + agent.name + '" }) 并亮起「Agent 已接入」，之后我的编辑界面会实时显示你的每一次修改；也可以先手动 eval：{"code":"Qingjian.connect({ name: \\"' + agent.name + '\\" })"}。');
  L.push('- 如果通道不通（页面被关掉或没在「接口」页点过「一键交托给 AI」），直接告诉我；也可以退回「离线模式」：把结果写成 Qingjian.patch / applyOps / 友好 JSON 让我粘贴。');
  L.push('');
  L.push('【站点与文档】');
  L.push('- 编辑器：' + (urls.app || '') + ' ｜ 首页：' + (urls.home || ''));
  L.push('- Skill 完整手册：' + (urls.skill || '') + ' ｜ 接口说明 llms.txt：' + (urls.llms || '') + ' ｜ JSON Schema：' + (urls.schema || ''));
  L.push('- 完整接口说明也可以直接通过通道读取：POST /api/agent/eval {"code":"Qingjian.getSpec()"}');
  L.push('');
  L.push('【站点能力速览（必须遵守）】');
  L.push('- 一份简历 = { name, style, blocks, canvas?, origin? }；友好 JSON 的 blocks 按模块类型作键：profile（基本信息：name / headline / phone / email / photo / extras / badge / headlineLabel…）、education、internship、project、campus、skills、awards、summary、custom（数组）。多条目模块用 entries: [{...}]；要点写在 bullets，每行一条。');
  L.push('- style 常用字段：template（模板 id）、layout（one | two | timeline | grid | free）、headerStyle、titleStyle、accent、ink、font（sans | serif | kai | mono）、fontSize（12–16）、lineHeight（1.35–1.9）、marginX（28–64）、marginY（24–64）、blockGap（8–28）、entryGap（4–18）、bullet、entryStyle、skillTag、watermark、deco 等。');
  L.push('- 模板 id（applyTemplate）：' + (page.templates || '见 getTemplates()') + '；PDF 导入的旧简历另有 "origin"。');
  L.push('- 常用接口：getState、getResume、getFriendly、setResume、patch、setStyle、applyTemplate(id)、setBlock、addBlock、removeBlock、moveBlock、addEntry、setEntry、removeEntry、moveEntry、applyOps([...])、undo、redo、setMode("canvas"|"blocks")、shareLink、saveVersion、getHistory、getSiteInfo。');
  L.push('- 旧简历适配规则：PDF 导入的简历默认在原版还原画布（canvas），setMode("blocks") 切到模块编辑；套用任意站内模板时只保留文字与模块，旧版元素与色块（「个人简历」标签、无值分组前缀、原 customCss、原标题色带）全部丢弃并按新模板重排，同名重复技能标签去重，超过一页自动压缩间距 / 字号保持一页；applyTemplate("origin") 可切回原版式。');
  L.push('- 写作与排版原则：一页 A4 优先；要点动词开头、带数字结果（STAR）；不要编造经历，缺信息先问我；默认模块顺序 基本信息 → 教育背景 → 项目 / 实习 → 技能 → 校园 / 荣誉 → 自我评价。');
  L.push('- 导出由我自己点顶栏「导出 PDF」完成，你改完提醒我导出即可。');
  L.push('');
  L.push('【当前简历概况（离线快照，不含照片 base64 与画布元素；实时数据用通道的 getState() / getResume() 读取）】');
  L.push('```json');
  try { L.push(JSON.stringify(page.snapshot || {}, null, 1)); } catch (e) { L.push('{}'); }
  L.push('```');
  L.push('');
  L.push('【工作方式】');
  L.push('- 第一步（只读）：通过通道读取当前状态确认连接（例如 POST /api/agent/eval {"code":"Qingjian.getState()"}），回复我「已就绪」并概述你看到的简历（简历名、模板、模块、页数），然后待命，不要做任何修改。');
  L.push('- 等我在对话里给出第一句要求后再开始修改；每次改完用一句话说明改了什么；大改前先 `Qingjian.saveVersion("改前备份")`；只改当前简历，不删我的其他简历；不写任何文件；数据只在本机，不要外传。');
  return L.join('\n');
}

/* ---------- HTTP ---------- */
const ALLOW_ORIGIN = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;
function corsHeaders(origin) {
  const h = { 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Private-Network': 'true', 'Access-Control-Max-Age': '600' };
  if (origin && (ALLOW_ORIGIN.test(origin) || origin === 'https://soyo6657-cloud.github.io' || origin === 'null')) h['Access-Control-Allow-Origin'] = origin;
  return h;
}
function send(res, code, body, headers) {
  const h = Object.assign({ 'Cache-Control': 'no-store' }, headers || {});
  res.writeHead(code, h);
  res.end(body);
}
function sendJson(res, code, obj, origin) {
  send(res, code, JSON.stringify(obj), Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, corsHeaders(origin)));
}
function readBody(req) {
  return new Promise((resolve) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size <= 800 * 1024) chunks.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin || '';
  const u = new URL(req.url || '/', 'http://127.0.0.1');
  const p = u.pathname;
  try {
    if (req.method === 'OPTIONS') { send(res, 204, '', corsHeaders(origin)); return; }

    if (p === '/api/status' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, app: 'yejian-handoff', version: VERSION, port: PORT, agents: detectAgents(true), page: pageSummary(), handoff: handoff ? { agent: handoff.agent, at: handoff.at } : null }, origin);
      return;
    }
    if (p === '/api/agents' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, agents: detectAgents(true) }, origin);
      return;
    }

    // 页面登记：带上站点地址、当前简历概况、快照、模板清单
    if (p === '/api/page/hello' && req.method === 'POST') {
      const b = await readBody(req);
      if (!b || typeof b !== 'object') { sendJson(res, 400, { ok: false, error: 'bad body' }, origin); return; }
      page.token = crypto.randomBytes(4).toString('hex');
      page.at = Date.now();
      page.info = b.info || {};
      page.snapshot = b.snapshot || null;
      page.siteUrl = String(b.siteUrl || '');
      page.urls = b.urls || {};
      page.templates = String(b.templates || '');
      page.queue = [];
      page.seq = 0;
      sendJson(res, 200, { ok: true, token: page.token, port: PORT, handoff: handoff ? { agent: handoff.agent } : null }, origin);
      return;
    }

    // 页面轮询：领取待执行的命令
    if (p === '/api/page/poll' && req.method === 'GET') {
      if (u.searchParams.get('token') !== page.token) { sendJson(res, 403, { ok: false, error: 'bad token' }, origin); return; }
      page.at = Date.now();
      const cmds = page.queue.splice(0, page.queue.length);
      sendJson(res, 200, { ok: true, cmds: cmds, handoff: handoff ? { agent: handoff.agent } : null }, origin);
      return;
    }

    // 页面回传执行结果
    if (p === '/api/page/result' && req.method === 'POST') {
      const b = await readBody(req);
      if (!b || b.token !== page.token) { sendJson(res, 403, { ok: false, error: 'bad token' }, origin); return; }
      page.at = Date.now();
      const w = page.waiting.get(b.id);
      if (w) {
        page.waiting.delete(b.id);
        clearTimeout(w.timer);
        w.resolve({ ok: !!b.ok, data: b.data === undefined ? null : b.data, error: b.error || '' });
      }
      sendJson(res, 200, { ok: true }, origin);
      return;
    }

    if (p === '/api/agent/state' && req.method === 'GET') {
      sendJson(res, 200, { ok: true, app: 'yejian-handoff', version: VERSION, bridge: bridgeBase(), page: pageSummary(), handoff: handoff ? { agent: handoff.agent, at: handoff.at } : null });
      return;
    }
    if (p === '/api/agent/brief' && req.method === 'GET') {
      const tk = u.searchParams.get('token');
      if (tk && page.token && tk !== page.token) { send(res, 403, 'bad token', { 'Content-Type': 'text/plain; charset=utf-8' }); return; }
      const agent = handoff ? handoff.agent : { id: 'agent', name: 'AI 助手' };
      send(res, 200, buildBriefing(agent), { 'Content-Type': 'text/markdown; charset=utf-8' });
      return;
    }

    // Agent 在用户打开的页见页面里执行 JS
    if (p === '/api/agent/eval' && req.method === 'POST') {
      const b = await readBody(req);
      if (!b || typeof b !== 'object' || typeof b.code !== 'string') { sendJson(res, 400, { ok: false, error: '请求体需要 JSON：{ "code": "Qingjian.getState()" }' }); return; }
      if (!pageConnected()) { sendJson(res, 409, { ok: false, error: '页见页面未连接：请确认用户的浏览器里开着页见编辑器，并在「接口」页点了「一键交托给 AI」' }); return; }
      if (b.token && b.token !== page.token) { sendJson(res, 403, { ok: false, error: 'token 不匹配' }); return; }
      const id = ++page.seq;
      const agentName = String(b.agent || (handoff && handoff.agent ? handoff.agent.name : '') || 'AI 助手').slice(0, 24);
      const cmd = { id: id, code: b.code, agentName: agentName };
      const result = await new Promise((resolve) => {
        const timer = setTimeout(() => { page.waiting.delete(id); resolve({ ok: false, data: null, error: '页面在 20 秒内没有返回结果（可能被切到后台或被关闭）' }); }, 20000);
        page.waiting.set(id, { resolve: resolve, timer: timer });
        page.queue.push(cmd);
      });
      sendJson(res, 200, { ok: result.ok, data: result.data, error: result.error, agent: agentName });
      return;
    }

    // 交托：准备待命指令（复制到剪贴板；CLI Agent 同时打开终端）
    if (p === '/api/handoff' && req.method === 'POST') {
      const b = await readBody(req);
      const agents = detectAgents(true);
      const agent = agents.find((a) => a.id === (b && b.agentId));
      if (!agent) { sendJson(res, 404, { ok: false, error: '找不到该 Agent（可能已退出），请重新检测后再选' }, origin); return; }
      handoff = { agent: { id: agent.id, name: agent.name, kind: agent.kind }, at: Date.now() };
      const briefing = buildBriefing(agent);
      handoff.briefing = briefing;
      const copied = copyToClipboard(briefing);
      const launched = launchCli(agent);
      sendJson(res, 200, { ok: true, agent: agent, copied: copied, launched: launched, briefing: briefing, bridge: { base: bridgeBase(), token: page.token }, pageConnected: pageConnected() }, origin);
      return;
    }
    if (p === '/api/handoff/brief' && req.method === 'GET') {
      if (!handoff) { sendJson(res, 404, { ok: false, error: '还没有交托记录' }); return; }
      send(res, 200, handoff.briefing || '', { 'Content-Type': 'text/markdown; charset=utf-8' });
      return;
    }

    sendJson(res, 404, { ok: false, error: 'not found' }, origin);
  } catch (e) {
    sendJson(res, 500, { ok: false, error: e && e.message ? e.message : String(e) }, origin);
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log('页见 · 本地交托助手已启动：http://127.0.0.1:' + PORT);
  console.log('保持这个窗口开着。回到页见工具页「接口」页点「一键交托给 AI」，页面会自动连上这里。按 Ctrl+C 结束。');
});
server.on('error', (e) => {
  if (e && e.code === 'EADDRINUSE') console.error('端口 ' + PORT + ' 已被占用：可能已有一个交托助手在运行。');
  else console.error('启动失败：' + (e && e.message ? e.message : e));
  process.exit(1);
});
