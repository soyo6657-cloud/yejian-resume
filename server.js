#!/usr/bin/env node
/* 页见 · 本地静态服务器（零依赖，仅用 Node 内置模块）
 * 用法：node server.js [--port 8765] [--host 127.0.0.1] [--dir dist] [--no-open]
 * 默认服务项目根目录（站点文件直接放在根目录）；装有 Node 18+ 的任意电脑都能直接运行。
 */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

const args = process.argv.slice(2);
function argValue(name, fallback) {
  const i = args.indexOf(name);
  if (i >= 0 && args[i + 1]) return args[i + 1];
  const pref = name + '=';
  const hit = args.find((a) => a.startsWith(pref));
  return hit ? hit.slice(pref.length) : fallback;
}

const ROOT = path.resolve(argValue('--dir', path.join(__dirname)));
const PORT = Number(argValue('--port', process.env.PORT || 8765));
const HOST = argValue('--host', process.env.HOST || '127.0.0.1');
const NO_OPEN = args.includes('--no-open') || !!process.env.CI;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wasm': 'application/wasm',
  '.map': 'application/json; charset=utf-8'
};

function sendText(res, status, text, extra) {
  const body = Buffer.from(text, 'utf8');
  res.writeHead(status, Object.assign({
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store'
  }, extra || {}));
  res.end(body);
}

function serveFile(req, res, filePath, stat) {
  const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, {
    'Content-Type': type,
    'Content-Length': stat.size,
    'Cache-Control': 'no-store'
  });
  if (req.method === 'HEAD') { res.end(); return; }
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => { try { res.destroy(); } catch (e) { /* 忽略 */ } });
  stream.pipe(res);
}

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    sendText(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    return;
  }
  let pathname;
  try {
    pathname = decodeURIComponent((req.url || '/').split('?')[0].split('#')[0]);
  } catch (e) {
    sendText(res, 400, 'Bad Request');
    return;
  }
  if (pathname.indexOf('\0') >= 0) { sendText(res, 400, 'Bad Request'); return; }
  if (pathname === '/') pathname = '/index.html';

  const filePath = path.resolve(ROOT, '.' + pathname);
  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    sendText(res, 403, 'Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isDirectory()) {
      const index = path.join(filePath, 'index.html');
      fs.stat(index, (err2, stat2) => {
        if (err2 || !stat2.isFile()) { sendText(res, 404, 'Not Found'); return; }
        serveFile(req, res, index, stat2);
      });
      return;
    }
    if (err || !stat.isFile()) {
      sendText(res, 404, 'Not Found');
      return;
    }
    serveFile(req, res, filePath, stat);
  });
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error('端口 ' + PORT + ' 已被占用。换一个端口试试：node server.js --port ' + (PORT + 1));
  } else {
    console.error('启动失败：' + (err && err.message ? err.message : err));
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const shownHost = HOST === '0.0.0.0' || HOST === '::' ? '127.0.0.1' : HOST;
  const url = 'http://' + shownHost + ':' + PORT + '/';
  console.log('页见 · 本地服务已启动');
  console.log('  首页：' + url);
  console.log('  工具：' + url + 'app.html');
  console.log('  目录：' + ROOT);
  if (HOST === '0.0.0.0' || HOST === '::') {
    const nets = os.networkInterfaces();
    Object.keys(nets).forEach((name) => {
      (nets[name] || []).forEach((n) => {
        if (n.family === 'IPv4' && !n.internal) console.log('  局域网：http://' + n.address + ':' + PORT + '/');
      });
    });
  }
  console.log('按 Ctrl+C 停止');
  if (NO_OPEN) return;
  const cmd = process.platform === 'win32' ? 'start "" "' + url + '"' : (process.platform === 'darwin' ? 'open "' + url + '"' : 'xdg-open "' + url + '"');
  exec(cmd, () => { /* 打不开浏览器不影响服务 */ });
});
