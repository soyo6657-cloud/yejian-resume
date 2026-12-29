#!/usr/bin/env node
/* 页见 · 生成可部署的静态目录 dist/
 * 只复制线上需要的文件（不含 _dev 测试/样本、brand 设计稿、交接文档），可直接上传任意静态托管。
 * 用法：node scripts/build.js [--out dist]
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const outArg = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : 'dist';
const OUT = path.resolve(ROOT, outArg || 'dist');
const ITEMS = ['index.html', 'app.html', 'llms.txt', 'resume.schema.json', 'assets', 'skill', 'handoff'];

if (OUT === ROOT || ROOT.startsWith(OUT + path.sep)) {
  console.error('输出目录不能是项目根目录或其上级：' + OUT);
  process.exit(1);
}

const missing = ITEMS.filter((name) => !fs.existsSync(path.join(ROOT, name)));
if (missing.length) {
  console.error('缺少站点文件：' + missing.join('、'));
  process.exit(1);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

/* 不用 fs.cpSync(recursive)：部分 Node 22 构建（如 22.23.4）在 Windows 上递归复制目录会直接崩溃（0xC0000409） */
function copyRecursive(from, to) {
  const st = fs.statSync(from);
  if (st.isDirectory()) {
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(from)) copyRecursive(path.join(from, name), path.join(to, name));
  } else {
    fs.copyFileSync(from, to);
  }
}

for (const name of ITEMS) {
  copyRecursive(path.join(ROOT, name), path.join(OUT, name));
}
// 阻止 GitHub Pages 走 Jekyll 处理，避免静态文件被改写
fs.writeFileSync(path.join(OUT, '.nojekyll'), '');

function walk(dir, base) {
  let files = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const rel = base ? base + '/' + name : name;
    const st = fs.statSync(full);
    if (st.isDirectory()) files = files.concat(walk(full, rel));
    else files.push({ rel, size: st.size });
  }
  return files;
}

const files = walk(OUT, '');
const total = files.reduce((n, f) => n + f.size, 0);
const human = (n) => (n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(2) + ' MiB' : n >= 1024 ? (n / 1024).toFixed(1) + ' KiB' : n + ' B');

console.log('已生成静态部署目录：' + OUT);
files.forEach((f) => console.log('  ' + f.rel + '  ' + f.size));
console.log('共 ' + files.length + ' 个文件，' + total + ' B（' + human(total) + '）');
