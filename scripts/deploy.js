#!/usr/bin/env node
/* 页见 · 一键发布到 GitHub Pages（只依赖本机安装的 GitHub CLI `gh`，不需要 git 配置代理）
 * 用法：node scripts/deploy.js [--repo <owner>/<name>] [--branch main] [--message "..."]
 * 默认发布到 <当前 gh 登录账号>/yejian-resume 的 main 分支，返回 https://<owner>.github.io/<name>/
 * 通过 GitHub REST API 提交文件，因此本机 git 配了失效代理也能发布；
 * 公开仓库 = 完整作品：根目录为 GitHub Pages 站点（dist/ 里的站点文件），同时附带
 * README.md、.gitignore、package.json、server.js、scripts/、docs/（预览图）等项目文件；
 * 绝不上传 _dev/（含真实简历样本）、brand/、简历网站.md。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);

/* 公开仓库里除站点外的「完整作品」文件（相对项目根，白名单；不存在则跳过） */
const PROJECT_ITEMS = ['README.md', 'CHANGELOG.md', 'LICENSE', '.gitignore', 'package.json', 'server.js', 'scripts', 'docs', '.github'];

/* 仓库 About 的英文描述（与 README 的 English Summary 保持一致） */
const REPO_DESC = 'Open-source resume builder for university students with automatic Chinese/English language adaptation, privacy-friendly and lightweight.';

function argValue(name, fallback) {
  const i = args.indexOf(name);
  if (i >= 0 && args[i + 1]) return args[i + 1];
  const pref = name + '=';
  const hit = args.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : fallback;
}

function clean(text) {
  return String(text || '').replace(/x-access-token:[^@\s]+/g, 'x-access-token:***').replace(/\bgh[opsu]_[A-Za-z0-9_]+/g, 'gh*_***').trim();
}

// 网络抖动（TLS 握手超时、连接被重置等）自动重试，最多 4 次
function isTransient(text) {
  return /TLS handshake timeout|i\/o timeout|connection reset|Client\.Timeout|temporary failure|no such host|EOF|connectex/i.test(String(text || ''));
}

function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

// 直接运行命令（不带令牌参数，避免任何敏感信息出现在报错里）
function exec(cmd, cmdArgs, opts) {
  const o = Object.assign({ cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }, opts || {});
  let lastMsg = '';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const r = spawnSync(cmd, cmdArgs, o);
    if (r.error) {
      const msg = '无法执行 ' + cmd + '：' + r.error.message;
      if (attempt < 4 && isTransient(msg)) { sleepSync(1500 * attempt); continue; }
      throw new Error(msg);
    }
    if (r.status === 0) return String(r.stdout || '').trim();
    lastMsg = clean(cmd + ' ' + cmdArgs.join(' ') + ' 执行失败：\n' + (r.stderr || '') + '\n' + (r.stdout || ''));
    if (attempt < 4 && isTransient(lastMsg)) {
      console.log('网络抖动，重试（' + attempt + '/3）...');
      sleepSync(1500 * attempt);
      continue;
    }
    throw new Error(lastMsg);
  }
  throw new Error(lastMsg || '执行失败');
}

function tryExec(cmd, cmdArgs) {
  const r = spawnSync(cmd, cmdArgs, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return r.status === 0 ? String(r.stdout || '').trim() : null;
}

// 调用 GitHub REST API（GET 可返回 null 表示 404）
function ghApi(method, endpoint, body) {
  const cmdArgs = ['api', '--method', method, endpoint];
  let input = '';
  if (body !== undefined) {
    cmdArgs.push('--input', '-');
    input = JSON.stringify(body);
  }
  let lastMsg = '';
  for (let attempt = 1; attempt <= 4; attempt++) {
    const r = spawnSync('gh', cmdArgs, { cwd: ROOT, input: input, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
    if (r.error) {
      const msg = '无法执行 gh：' + r.error.message;
      if (attempt < 4 && isTransient(msg)) { sleepSync(1500 * attempt); continue; }
      throw new Error(msg);
    }
    if (r.status === 0) {
      const text = String(r.stdout || '').trim();
      if (!text) return null;
      try { return JSON.parse(text); } catch (e) { return text; }
    }
    lastMsg = clean('gh api ' + method + ' ' + endpoint + ' 失败：' + (r.stderr || '') + '\n' + (r.stdout || ''));
    if (attempt < 4 && isTransient(lastMsg)) {
      console.log('GitHub API 网络抖动，重试（' + attempt + '/3）...');
      sleepSync(1500 * attempt);
      continue;
    }
    const err = new Error(lastMsg);
    err.status = r.status;
    throw err;
  }
  throw new Error(lastMsg || 'gh api 执行失败');
}

function tryGhApi(method, endpoint) {
  try { return ghApi(method, endpoint); } catch (e) { return null; }
}

function walk(dir, base) {
  let files = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = base ? base + '/' + name : name;
    const st = fs.statSync(full);
    if (st.isDirectory()) files = files.concat(walk(full, rel));
    else files.push({ path: rel, file: full, size: st.size });
  }
  return files;
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function main() {
  // 1. 检查 gh 登录
  try { exec('gh', ['--version']); } catch (e) { console.error('缺少 GitHub CLI（gh），请先安装并执行 gh auth login。'); process.exit(1); }
  if (!tryExec('gh', ['auth', 'token'])) { console.error('未登录 GitHub CLI，请先执行：gh auth login'); process.exit(1); }

  const login = exec('gh', ['api', 'user', '--jq', '.login']);
  const fullName = argValue('--repo', login + '/yejian-resume');
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(fullName)) {
    console.error('--repo 格式应为 owner/name，例如 soyo6657-cloud/yejian-resume');
    process.exit(1);
  }
  const [owner, repoName] = fullName.split('/');
  const branch = argValue('--branch', 'main');
  const pagesUrl = 'https://' + owner.toLowerCase() + '.github.io/' + repoName + '/';

  console.log('发布账号：' + login);
  console.log('目标仓库：' + fullName + '（分支 ' + branch + '）');
  console.log('线上地址：' + pagesUrl);

  // 2. 把文档里的站点地址同步成实际发布地址，再生成 dist/
  exec(process.execPath, [path.join(ROOT, '_dev', 'gen.js'), ROOT], { env: Object.assign({}, process.env, { YEJIAN_SITE_BASE: pagesUrl }) });
  exec(process.execPath, [path.join(ROOT, 'scripts', 'build.js'), '--out', 'dist']);

  // 3. 仓库不存在就创建为公开仓库
  if (tryGhApi('GET', 'repos/' + fullName) === null) {
    console.log('创建公开仓库 ' + fullName + ' ...');
    exec('gh', ['repo', 'create', fullName, '--public', '--description', REPO_DESC]);
  }

  // 3.5 仓库 About：描述统一为英文、主页指向线上地址（与当前不一致时才改）
  const repoInfo = tryGhApi('GET', 'repos/' + fullName);
  if (repoInfo && (repoInfo.description !== REPO_DESC || repoInfo.homepage !== pagesUrl)) {
    try {
      ghApi('PATCH', 'repos/' + fullName, { description: REPO_DESC, homepage: pagesUrl });
      console.log('已同步仓库 About：' + REPO_DESC);
    } catch (e) { /* 非关键，忽略 */ }
  }

  // 4. 确保仓库里已有提交（空仓库不能直接创建 blob，先用 Contents API 初始化一个分支）
  let oldRef = tryGhApi('GET', 'repos/' + fullName + '/git/ref/heads/' + branch);
  if (!oldRef) {
    console.log('初始化仓库分支 ' + branch + ' ...');
    ghApi('PUT', 'repos/' + fullName + '/contents/.nojekyll', { message: 'init: 初始化站点仓库', content: '' });
    oldRef = tryGhApi('GET', 'repos/' + fullName + '/git/ref/heads/' + branch);
  }

  // 5. 读取 dist/ 站点文件 + 完整作品文件（README / 源码 / 脚本 / 预览图），逐个创建 blob
  const dist = path.join(ROOT, 'dist');
  const files = walk(dist, '').sort((a, b) => a.path.localeCompare(b.path));
  const planned = files.map((f) => ({ path: f.path, file: f.file }));
  const plannedSet = new Set(planned.map((f) => f.path));
  for (const item of PROJECT_ITEMS) {
    const full = path.join(ROOT, item);
    if (!fs.existsSync(full)) { console.log('跳过不存在的项目文件：' + item); continue; }
    const list = fs.statSync(full).isDirectory() ? walk(full, item) : [{ path: item, file: full }];
    for (const f of list) {
      if (plannedSet.has(f.path)) continue;
      plannedSet.add(f.path);
      planned.push({ path: f.path, file: f.file });
    }
  }
  planned.sort((a, b) => a.path.localeCompare(b.path));
  console.log('上传站点文件 ' + files.length + ' 个 + 完整作品文件 ' + (planned.length - files.length) + ' 个，共 ' + planned.length + ' 个 ...');
  const treeEntries = [];
  for (const f of planned) {
    const base64 = fs.readFileSync(f.file).toString('base64');
    const blob = ghApi('POST', 'repos/' + fullName + '/git/blobs', { content: base64, encoding: 'base64' });
    if (!blob || !blob.sha) throw new Error('创建 blob 失败：' + f.path);
    treeEntries.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  // 6. 生成提交并更新分支（整棵树替换 = 站点文件 + 完整作品文件，两者始终同步）
  const parentSha = oldRef && oldRef.object && oldRef.object.sha ? oldRef.object.sha : null;
  const tree = ghApi('POST', 'repos/' + fullName + '/git/trees', { tree: treeEntries });
  if (!tree || !tree.sha) throw new Error('创建 tree 失败');
  const commitBody = { message: argValue('--message', 'chore: deploy Yejian Resume site'), tree: tree.sha };
  if (parentSha) commitBody.parents = [parentSha];
  const commit = ghApi('POST', 'repos/' + fullName + '/git/commits', commitBody);
  if (!commit || !commit.sha) throw new Error('创建 commit 失败');
  if (parentSha) {
    ghApi('PATCH', 'repos/' + fullName + '/git/refs/heads/' + branch, { sha: commit.sha, force: true });
  } else {
    ghApi('POST', 'repos/' + fullName + '/git/refs', { ref: 'refs/heads/' + branch, sha: commit.sha });
  }
  console.log('已提交部署 ' + String(commit.sha).slice(0, 7) + '（共 ' + planned.length + ' 个文件：站点 ' + files.length + ' + 完整作品 ' + (planned.length - files.length) + '）');

  // 7. 开启 GitHub Pages（已开启则跳过）
  if (tryGhApi('GET', 'repos/' + fullName + '/pages') === null) {
    try {
      ghApi('POST', 'repos/' + fullName + '/pages', { source: { branch: branch, path: '/' } });
      console.log('已开启 GitHub Pages（来源：' + branch + ' 分支根目录）');
    } catch (e) {
      if (tryGhApi('GET', 'repos/' + fullName + '/pages') === null) throw new Error('开启 GitHub Pages 失败：' + (e && e.message ? e.message : e));
    }
  } else {
    console.log('GitHub Pages 已开启，等待重新构建 ...');
  }

  // 8. 等待线上生效并抽查关键文件
  const checks = ['', 'app.html', 'assets/app.js', 'assets/home.js', 'skill/SKILL.md', 'llms.txt', 'resume.schema.json', 'handoff/yejian-handoff.mjs', 'handoff/start-handoff.bat'];
  const deadline = Date.now() + 240000;
  let ready = false;
  let lastErr = '';
  while (Date.now() < deadline) {
    let ok = true;
    for (const rel of checks) {
      try {
        const res = await fetch(pagesUrl + rel + '?t=' + Date.now());
        if (!res.ok) { ok = false; lastErr = pagesUrl + rel + ' 返回 HTTP ' + res.status; break; }
        if (rel === '' && !(await res.text()).includes('页见')) { ok = false; lastErr = '首页内容异常'; break; }
      } catch (e) {
        ok = false; lastErr = e && e.message ? e.message : String(e); break;
      }
    }
    if (ok) { ready = true; break; }
    await sleep(4000);
  }
  if (!ready) throw new Error('等待 GitHub Pages 生效超时：' + lastErr);
  console.log('发布成功：' + pagesUrl);
  console.log('工具页面：' + pagesUrl + 'app.html');
  console.log('Agent Skill：' + pagesUrl + 'skill/SKILL.md');
}

main().catch((err) => {
  console.error('\n部署失败：' + (err && err.message ? err.message : err));
  process.exit(1);
});
