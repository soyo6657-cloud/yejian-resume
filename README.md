<div align="center">

# 页见 · 一页之内，见你所长

**面向大学生的免费简历编排工坊** —— 纯静态、零依赖、内容只存在你自己的浏览器里。

[在线使用](https://soyo6657-cloud.github.io/yejian-resume/app.html) · [作品首页](https://soyo6657-cloud.github.io/yejian-resume/) · [Agent Skill](https://soyo6657-cloud.github.io/yejian-resume/skill/SKILL.md)

</div>

## English Summary

**Yejian Resume** is a free, open-source resume builder for university students applying for internships and first jobs. It is a pure static website — no backend, no build step, no runtime dependencies — and everything you type stays in your browser's local storage.

- **Core features**: 29 print-style templates, live editing of every section, drag-to-position blocks, PDF import that restores the original layout element by element, local auto-save history (5 versions), and clean one-page PDF export with no watermark.
- **Language**: Simplified Chinese and English, detected automatically from the browser (`zh*` → Chinese, anything else → English) and switchable at any time with the 中文 / EN toggle. The choice is remembered; `<html lang>`, page title and meta description follow along. User-entered resume content is never translated or overwritten, and switching language never clears saved data.
- **Tech stack**: vanilla HTML / CSS / JavaScript, a small in-house bilingual layer (`assets/i18n/`), an in-browser PDF parser, and an optional zero-dependency local hand-off helper. Nothing to install, nothing to compile.
- **Privacy by design**: no accounts, no analytics, no server, no third-party fonts or CDNs; resume data lives only in `localStorage`.
- **Easy to maintain with Codex / API agents**: the app exposes a documented `window.Qingjian` API (v3.2) with JSON Schema, `llms.txt`, an Agent Skill and a built-in operation log, so an agent can read, edit, restyle and export a resume through stable calls instead of fragile UI automation. The editor even ships a one-click hand-off that lets Codex or DeepSeek Harness take over the open tab.
- **License**: MIT. See [CHANGELOG.md](CHANGELOG.md) for recent updates in English.

Suggested GitHub repo description / About: *Open-source resume builder for university students with automatic Chinese/English language adaptation, privacy-friendly and lightweight.*

![页见首页](docs/preview/home-hero.jpg)

## 这是什么

**页见**是一款为大学生准备的免费简历工具：不讲复杂排版，只把「一页 A4」这件事做好。

- 不想写代码、不想学设计？直接打开网页，选一套模板，把经历写进去。
- 已经有一份旧简历 PDF？拖进来，它能读懂并还原成可编辑的页面。
- 正在用 AI 助手？把 Agent Skill 地址丢给它，让 AI 按页见的结构与审美帮你代排。

所有内容都保存在本机浏览器（localStorage）里，**不上传、不需要登录、没有后端**。

## 预览

| 首页 · 纸上工坊 | 功能 · 六道工序 |
|---|---|
| ![首页](docs/preview/home-hero.jpg) | ![功能](docs/preview/home-features.jpg) |

| 自由拖拽 · 黑版 | 工具页 · 简历编排工坊 |
|---|---|
| ![自由拖拽](docs/preview/home-free.jpg) | ![工具页](docs/preview/app-editor.jpg) |

## 能做什么

- **29 套模板**：一页式、双栏式、时间线、深色纸、手绘线框、横幅、侧栏等，克制、耐看、不抢戏。
- **中英双语**：界面支持简体中文与英文，首次访问按浏览器 / 系统语言自动适配（`zh*` → 中文，其他 → 英文），顶栏「中文 / EN」可随时手动切换并记住选择；切换时 `<html lang>`、标题与描述同步更新，已填写的简历内容保持原样、不会被翻译或清空。模板系统标签、按钮、弹窗、提示、示例简历与导出窗口文案都会随界面语言切换。
- **实时编辑**：基本信息、教育背景、实习经历、项目经历、校园经历、自我评价、技能证书、荣誉奖项，逐项修改即时预览。
- **自由拖拽**：支持在纸张上直接拖动模块、吸附对齐；也可切回「模块编排」调整顺序与位置。
- **一键换版式**：切换模板只换版式，内容保持不变；切到带侧栏的模板时，技能证书 / 荣誉奖项等会自动归入侧栏（没有这类模块时用自我评价补位，侧栏不留空块），切回单栏再把侧栏模块收回主栏。左侧「模块编排」可把任意模块拖进 / 拖出侧栏，空的侧栏点「把模块拖到这里」即可放入。
- **PDF 导入与适配**：拖入旧简历 PDF，同时生成「原版还原」画布（逐元素可点选、拖动、改字；拖右下角手柄缩放，按住 Shift 等比、文字改字号；Shift / Ctrl 多选后整组拖动、复制或删除；拖动时吸附纸张中线与其他元素边缘；检查器里可改文字、字号、颜色、坐标、宽高，并用「上移一层 / 下移一层」调整层级）、自动识别的语义模块，以及按原版式推断的「原简历模板」（版式、侧栏、页眉、通栏色带标题与右端小色块、主色、逐角色字号与颜色、行距、边距、证件照，并保留「个人简历」页眉标签、「求职意向」标签与基本信息 / 年龄等头部信息）——模块编辑时先按原模板呈现，可随意切换 29 套模板，也能随时切回原模板。旧简历换站内模板时只保留旧简历的文字与模块，原版的样式表、页眉「个人简历」色块标签、「基本信息：」分组标签等旧元素与色块全部丢弃，重复的技能类别标签不再重复出现，内容较长时自动微调间距与字号保持一页；切回原简历模板则恢复原样。
- **导出 PDF**：点顶栏「导出 PDF」（或 Ctrl+P）打开导出窗口——左侧可改文件名（默认「姓名-求职意向-简历」）、选择主流纸张（A4 / Letter / 16 开 / B5 / A3，默认 A4，换纸张后内容按新尺寸重排）、查看页数、切换「原样彩色 / 黑白灰度」并提示保存步骤，右侧实时预览导出缩略图（悬停为系统默认箭头，不可交互）。导出只包含简历本身：没有平台水印、标识、链接或多余页眉页脚，@page 纸张与所选一致，PDF 标题与默认文件名也是简历文件名而不是站点名。
- **本地存档**：最多保留 5 份本机自动存档，可随时恢复历史版本；顶栏「历史存档 1 / 5」和预览区顶部「已自动保存到本机」都能打开修改时间线（立即存一版、恢复、清空），顶栏「备份」则是手动导出 JSON 文件。
- **AI 接入 · DeepSeek Harness 免下载直连**：工具页「接口」页点「一键交托给 AI」，弹窗顶部点「交给 DeepSeek Harness（免下载）」——不需要下载或运行本地交托助手（`handoff/start-handoff.bat` / `yejian-handoff.mjs`），也不使用 127.0.0.1:17898 本地通道。页面检测到本机 Harness（本地助手 Agent 列表里有 `dsh`，或当前已接入会话就是 DeepSeek Harness）时会自动高亮提示并切换到这套专用逻辑；即使本地助手没启动，这个入口也始终可用。点一下会复制一条 Harness 专用待命指令，粘贴到 DeepSeek Harness 后，它用自带的电脑控制（CUA）与浏览器控制直接操作你当前 Chrome 里已打开的页见标签页，`Qingjian.connect({ name: "DeepSeek Harness" })` 后预览栏亮起「Agent 已接入」；只做准备、不改简历、不写任何文件。
- **AI 接入 · Codex 免下载直连**：同样在「一键交托给 AI」弹窗里点「交给 Codex（免下载）」——不需要下载或运行本地交托助手，也不使用 127.0.0.1:17898 本地通道。Codex 用自己的浏览器控制（`browser` / `chrome` 插件列出现有标签页并 `claimTab` 认领你已打开的页见标签页）或电脑控制（`computer-use`）接管当前页面，`Qingjian.connect({ name: "Codex" })` 后预览栏亮起「Agent 已接入」。本地交托助手已适配 Codex 桌面端内置 CLI（`%LOCALAPPDATA%\OpenAI\Codex\bin\<build>\codex.exe`，不在 PATH 里，靠 `findCodexCli()` 专门查找）：检测到即带上 `native: true`、标为免下载直连、不再为它打开终端；检测到本机 Codex 时弹窗面板自动高亮并切到专用逻辑，本地助手没启动时该入口也始终可用。
- **AI 接入 · 一键交托给 AI（其他 Agent）**：工具页「接口」页点「一键交托给 AI」——本地小助手（`handoff/yejian-handoff.mjs` / `handoff/start-handoff.bat`，Node 18+ 无依赖、只监听 127.0.0.1）自动检测本机正在运行的 Agent（QwenWork、Codex、Claude Code、Cursor 等；DeepSeek Harness 与 Codex 走上面的免下载直连），选一个交托：待命指令自动放进剪贴板（CLI Agent 还会打开终端），**只做准备、不改简历、不写任何文件**；Agent 通过本地通道在你当前打开的页见页面里执行接口（`POST /api/agent/eval`），首次执行时预览栏亮起「Agent 已接入」。不需要 Agent 自己找浏览器，也不依赖登录或后端。
- **AI 接入 · 操作记录与「具体改动」**：Agent 接入后，「接口」页的「操作记录」（`connect → getState → setStyle …`）下面会自动列出每一步人看得懂的编辑事项——「删减了「校园经历」」「增加了「项目经历」中的「简历智能诊断器」」「修改了「自我评价」」「增加了「项目经历」中「校园二手书循环平台」的内容」「调整了排版：主题色、正文字号」「调整了行距：1.6 → 1.75」「把模板换成了「卡片网格」」「把「项目经历」移到了侧栏」「新建了简历「第二份简历」」等（按类型带 增加 / 删减 / 修改 / 排版 / 移动 标签，文字里不带“模块”二字）。**点开任意一条会弹出窗口看具体改动**：文字类显示修改前 / 修改后（要点逐行对比，只列真正变动的行；增删的条目列出完整字段与要点原文），排版类以「旧值 → 新值」逐项列出（模板、版式、主题色、字号、行距、边距、顺序、位置等），换模板时把随之调整的排版项一并列出。说明由页面在每个最外层接口调用前后自动对比当前简历得出（`applyOps` 内部多步合并为一步），只读接口与访问记录不产生条目；断开 Agent 后随操作记录一起收起。
- **AI 接入 · 一键接入指令**：工具页「接口」页点「复制接入指令」，把整段内容粘贴给任何 Agent 即可——指令里带好了站点地址、Skill / llms / Schema 链接、接口与数据结构速查、当前简历概况，以及一份离线快照（友好 JSON，不含照片 base64 与画布元素）。能操作浏览器的 Agent 打开编辑器后调用 `Qingjian.connect({ name })` 实时接管（预览栏亮起「Agent 已接入」，接口页实时显示操作记录）；只能聊天的 Agent 用离线快照工作并把 JSON 交回「应用修改」（同名简历缺失的照片、原简历模板与原版还原画布会自动保留）。刚导入旧简历时还有「复制旧简历适配指令」，让 Agent 校对自动识别的模块、改写 STAR 要点、选模板并压到一页。内置 Agent Skill 地址与页面接口（API v3.2），支持 `setMode("canvas" | "blocks")` 等操作。
- **纯静态、零依赖**：没有构建步骤、没有第三方运行时依赖、没有服务端。

## 设计理念

- **白纸、黑墨、一枚红印**：正文永远是黑灰，强调色只留一处红，像在稿纸上盖下一枚印章。
- **内容优先**：模板不抢戏，层级靠字号、字重与间距，而不是色块和线条。
- **一页 A4**：只给你一页，逼自己写重点——「动词 + 做法 + 结果」，单行控制在 30 字以内。
- **纸上工坊**：网页本身用套印色版、套准十字、裁切标记与硬偏移阴影营造印刷校样台的工业感，但只用纯色块，保持干净利落。

## 技术亮点

- 纯原生 HTML / CSS / JavaScript，站点可直接托管在任意静态空间。
- 轻量自研 i18n（`assets/i18n/`）：`zh.js` / `en.js` 两份词典 + `core.js` 内核，按浏览器语言与本地记忆检测语言，自动翻译 DOM 文本与 `title` / `aria-label` / `placeholder` / `alt` 属性，支持 `{0}` 占位符模式与多行区块，零第三方依赖。
- 自研 PDF 内容解析与画布级 1:1 还原（`assets/import.js`），无需服务端。
- 首页「一格一屏」的分页滚动、入场重播动画与减弱动画适配（`assets/home.js`、`assets/home.css`）。
- 完整的浏览器端到端测试与 PDF 解析测试（20 个浏览器套件 + 解析单测，含双语检测、自动切换与英文界面中文残留探测；测试脚本含真实简历样本，仅本地保留，不随仓库公开）。
- 首页补齐 canonical / Open Graph / Twitter 卡片标签，并适配到 360–390px 小屏手机（无横向溢出）。
- 自动生成 `llms.txt`、`resume.schema.json` 与 `skill/SKILL.md`，方便 AI Agent 直接接入。

## 仓库结构

```
yejian-resume/
├─ index.html              # 作品首页（GitHub Pages 首页）
├─ app.html                # 简历编排工具页
├─ assets/                 # 样式、脚本与矢量资源
│  ├─ app.js               # 编辑器 / 模板 / 接口
│  ├─ import.js            # PDF 导入与还原
│  ├─ i18n/                # 双语资源：zh.js / en.js 词典 + core.js 内核（语言检测、t()、DOM 自动翻译）
│  ├─ styles.css           # 工具页样式
│  ├─ home.css / home.js   # 首页样式与交互
│  └─ logo.svg / favicon.svg
├─ skill/SKILL.md          # 给 AI Agent 使用的 Skill 说明
├─ llms.txt                # 供大模型读取的站点说明
├─ resume.schema.json      # 简历数据结构
├─ server.js               # 零依赖本地静态服务
├─ scripts/
│  ├─ build.js             # 生成可部署的 dist/
│  └─ deploy.js            # 通过 GitHub API 发布站点 + 完整仓库
├─ docs/preview/           # README 预览图
├─ .github/                # Issue / PR 模板（英文）
├─ CHANGELOG.md            # 英文更新记录
├─ LICENSE                 # MIT
├─ package.json
└─ README.md
```

> 仓库根目录本身就是 GitHub Pages 站点；`_dev/`（测试脚本与真实简历样本）、`brand/` 与内部交接文档不会提交到公开仓库。

## 本地运行

需要 Node.js 18+，无需安装任何依赖：

```bash
node server.js          # 打开 http://127.0.0.1:8765/
```

也可以直接把仓库根目录交给任意静态服务器。页面全部使用相对路径，挂在子路径（如 `/yejian-resume/`）下同样可用。

## 构建与发布

```bash
node scripts/build.js   # 生成只含站点文件的 dist/
npm run deploy          # 发布到 GitHub Pages，并同步完整仓库内容
```

`npm run deploy` 会：

1. 重新生成 `llms.txt` 等文档，构建 `dist/`；
2. 通过 GitHub REST API 提交一次 commit：根目录为站点文件，同时附带本 README、`package.json`、`server.js`、`scripts/` 与 `docs/preview/`；
3. 等待 GitHub Pages 生效并校验线上地址。

发布需要本机已登录 GitHub CLI（`gh`），令牌不写入任何文件。

## 隐私与数据

- 简历内容只存放在当前浏览器的 localStorage，**不会上传到任何服务器**。
- 没有账号系统、没有统计脚本、没有第三方字体或 CDN 请求。
- 公开仓库与公开站点只包含程序文件与虚构的示例内容，不包含任何真实简历样本。

## 更新记录

- **2026-12-29** · **GitHub 英文可见性**：新增 MIT `LICENSE`、英文 `CHANGELOG.md`（3.2.0 → 1.0.0 里程碑）与 `.github/` 英文 Issue / PR 模板；README 顶部 English Summary 扩充为「核心功能 / 语言 / 技术栈 / 隐私 / 为何适合 Codex·API 维护 / 协议」；`package.json` 元数据改为英文并补 `license`、`repository`、`bugs`、`homepage`、`keywords`；仓库 About 与后续新 commit 标题使用英文。
- **2026-12-29** · **中英双语 + 按浏览器语言自动适配**：新增 `assets/i18n/`（`zh.js` / `en.js` 词典约 1580 条 + `core.js` 内核）——首次访问按 `navigator.languages` 判断（`zh*` → 中文，其他 → 英文），顶栏 / 工具页顶栏新增「中文 / EN」切换按钮；手动选择写入 `localStorage`（`qingjian.lang`）并优先于浏览器语言；切换时同步 `<html lang>`、`data-lang`、`document.title`、`description`、`og:*` 与 `twitter:*`，并派发 `yj:langchange` 让编辑器重绘。翻译覆盖首页、工具页、弹窗、提示、空状态、表单标签与占位符、`title` / `aria-label` 等属性、示例简历（未改动的示例会随语言整份切换，用户输入与已编辑内容保持原样）、导出窗口与文件名、PDF / TXT 导入摘要与错误提示、Agent 接入指令与接口说明；不翻译简历纸张、用户输入与本地存储数据，切换语言不清空任何内容。新增 `_dev/i18n-test.js`（20 项，模拟中 / 英文浏览器首访、手动切换、刷新记忆、数据保留与中文字符残留扫描）、`_dev/i18n-probe.js`（英文模式遍历工具页各面板 / 弹窗 / 状态查中文残留）、`_dev/i18n-import-probe.js`，`test:browser` 增至 20 个套件；`README.md` 顶部增加 English Summary 与英文 About 建议。
- **2026-12-29** · 「一键交托给 AI」新增 **Codex 免下载直连**：交托弹窗新增常驻的「Codex · 免下载直连」面板（`#ho-codex`，按钮「交给 Codex（免下载）」）——复制一条 Codex 专用待命指令，Codex 用自带的浏览器控制（`browser` / `chrome` 插件列出标签页、`claimTab` 认领已打开的页见标签页）或电脑控制（`computer-use`）直接接管当前页面；不需要下载或运行本地交托助手，也不走 127.0.0.1:17898 本地通道。检测到本机 Codex 时面板高亮并切换专用逻辑，Codex 卡片标「免下载直连」，手动选到 Codex 再点「交托并待命」也走直连；本地助手没启动时 Codex 入口仍可用。`handoff/yejian-handoff.mjs` 升到 1.2.0：新增 `findCodexCli()` 扫描 `%LOCALAPPDATA%\OpenAI\Codex\bin\*\codex.exe`（桌面端内置 CLI，不在 PATH 里），Codex 带 `native: true`、`launchable: false`，不再为它打开终端；新增 `--test-codex`；`_dev/handoff-test.js` 17 → 21 项，`_dev/gen.js` 加 Codex 断言；`buildSpec()`、`llms.txt`、`skill/SKILL.md`、`README.md` 同步。
- **2026-12-21** · 「一键交托给 AI」新增 **DeepSeek Harness 免下载直连**：交托弹窗顶部常驻「交给 DeepSeek Harness（免下载）」——复制一条 Harness 专用待命指令，粘贴到 DeepSeek Harness 后由它用自带的电脑控制（CUA）与浏览器控制直接接管当前 Chrome 里已打开的页见编辑器；不需要下载或运行本地交托助手，也不走 127.0.0.1:17898 本地通道。检测到本机 Harness（本地助手 Agent 列表里的 `dsh`，或当前已接入会话为 DeepSeek Harness）时面板自动高亮并切换专用逻辑，Agent 卡片标「免下载直连」，手动选到 Harness 再点「交托并待命」也走直连；本地助手没启动时 Harness 入口仍可用，「下载 start-handoff.bat」只留给其他 Agent。`handoff/yejian-handoff.mjs` 识别 `DeepSeek Harness` 进程并标记 `native`、不再为 Harness 打开终端，新增 `--test-harness`；`_dev/handoff-test.js` 增至 17 项，`_dev/gen.js` 加断言；`npm test` 与 19 个浏览器套件全量回归通过（export-test / history-test 首轮偶发时序失败，单独重跑分别 22/22、29/29）。
- **2026-12-20** · 操作记录新增「具体改动」：Agent 每调用一次接口，页面在调用前后自动对比当前简历，「操作记录」下面列出人看得懂的编辑事项（删减了「校园经历」、增加了「项目经历」中的「简历智能诊断器」、修改了「自我评价」、增加了「……中「……」的内容」、调整了排版：主题色、正文字号、调整了行距：1.6 → 1.75、把模板换成了「卡片网格」、调整了各部分的先后顺序等，带 增加 / 删减 / 修改 / 排版 / 移动 标签，文字里不带“模块”二字）；点击任意一条弹出「具体改动」窗口：文字类显示修改前 / 修改后的原文（要点逐行对比，只列变动行；新增 / 删减的条目列出完整字段），排版类以「旧值 → 新值」列出模板、版式、颜色、字号、行距、边距、顺序与位置，换模板时连同随之调整的排版项一并在弹窗列出；`applyOps` 内部多步合并为一步、只读接口不产生条目，Esc / 点击遮罩 / 「知道了」均可关闭，支持暗色主题与窄屏；新增 `_dev/editlog-test.js`（29 项），`test:browser` 增至 19 个套件。
- **2026-12-20** · 新增「一键交托给 AI」（接口页主按钮）+ 本地交托助手 `handoff/yejian-handoff.mjs`（`handoff/start-handoff.bat` 一键启动，仅监听 127.0.0.1:17898、零依赖）：自动检测本机正在运行 / 已安装的 Agent（QwenWork、Codex、Claude Code、DeepSeek Harness、Cursor、Trae、Windsurf、Qwen Code、Gemini CLI、OpenCode、Aider、Copilot）并弹窗让用户选择；交托后待命指令自动复制到剪贴板（CLI Agent 同时打开终端），**只做准备、不改简历、不写任何文件**，等待用户下一步指令。Agent 通过本地通道（`GET /api/agent/state`、`POST /api/agent/eval`、`GET /api/agent/brief`）直接在用户当前打开的页见页面里执行 `Qingjian` 接口并拿回 JSON，首次执行时页面自动 `connect` 并亮起「Agent 已接入」；页面登记时把站点地址、简历概况、模板清单与离线快照交给本地助手（快照不含照片 base64）。弹窗内还有未启动助手时的下载 / 检测引导。新增 `_dev/handoff-test.js`（13 项）。
- **2026-12-20** · Agent 接入升级（「接口」页）：新增「一键接入 Agent」区——「复制接入指令」把站点 / Skill / llms / Schema 链接、接入步骤、接口与数据结构速查、29 套模板、当前简历概况、写作原则和一份离线快照（友好 JSON，去掉照片 base64 与画布元素）打包成一段，粘贴给任何 Agent 即可开工；「复制旧简历适配指令」针对刚导入的旧简历，让 Agent 校对自动识别的模块、改写 STAR 量化要点、选模板并压到一页。新增 `Qingjian.connect({ name })` / `disconnect()` / `getSiteInfo()`（`connect` 后预览栏出现「Agent 已接入：名字」胶囊，接口页显示「操作记录 connect → getState → …」与接入状态）；「当前简历 · 识别与适配摘要」展示模块、原简历模板与原版画布统计。离线回填增强：向「当前简历数据」应用 Agent 返回的 JSON 时，同名简历若省略了照片、原简历模板或原版画布会自动沿用当前简历上的，不会粘贴一次就丢掉。新增 `_dev/agent-test.js`（13 项）。
- **2026-12-20** · 导出窗口补全主流纸张与细节：纸张从固定 A4 改为可选 **A4（默认）/ Letter / 16 开 / B5 / A3**，选择后按该纸张的内容宽度重新排版、页数与预览分页线实时更新，打印时 `@page` 尺寸随所选纸张变化（A4 仍为 `size: A4`），afterprint 恢复；右侧缩略图区域改为 `pointer-events: none` + 系统默认箭头光标，不再继承编辑纸张上的文本光标 / 拖动手型。`_dev/export-test.js` 增至 22 项。
- **2026-12-20** · 新增「导出 PDF」窗口：顶栏「导出 PDF」或 Ctrl+P 打开，左侧是文件名（默认「姓名-求职意向-简历」）、纸张 A4、实际页数（超过一页会提示）、原样彩色 / 黑白灰度切换与保存步骤，右侧是当前简历的实时缩略图预览（等比缩放、多页显示分页线、灰度实时生效）。导出为干净 PDF：打印媒体下只渲染简历纸张，选中描边 / 拖动手柄 / 勾选框 / 占位提示等编辑元素全部隐藏，可见文字不含任何站点字样；打印前自动把文档标题换成简历文件名（即 PDF 默认文件名与元数据标题），浏览器直接 Ctrl+P 也同样生效。新增 `_dev/export-test.js`（16 项）。
- **2026-12-20** · 旧简历（PDF 导入的简历）套用站内模板时只保留文字与模块、旧元素和色块全部丢弃：① 页眉「个人简历」斜切色块标签不再渲染（原简历模板仍保留）；② 附加信息里没有值的分组标签（如「基本信息：」）不再渲染，只显示「年龄：20 · 电话 · 邮箱」；③ 每条技能类别名都相同时（如都叫「技能」），站内模板只展示技能内容、不再重复标签（原简历模板仍按原文保留）；④ 套用任意站内模板时完全采用该模板的版式 / 页眉 / 标题 / 主色 / 字体设计，内容超过一页会自动压缩间距、行高、页边距、字号（只降不升、在合法范围内），让 29 套模板套用旧简历后全部保持一页，返回结果 `fitted` 标明压缩级别。新增 `_dev/tpl-adapt-test.js`（15 项）。
- **2026-12-20** · 原版还原画布编辑增强：选中元素后右下角出现缩放手柄（矩形 / 图片改宽高，文字按比例改字号，按住 Shift 等比缩放）；Shift / Ctrl 点选多个元素，可整组拖动、复制或删除，单击其中一个可收拢为单选；拖动时吸附纸张中线与其他元素边缘并显示参考线；检查器新增图片宽高与「上移一层 / 下移一层」（写入元素层级 `z`，刷新后保持）；修复矢量图形拖动后回弹的问题。新增 `_dev/canvas-edit-test.js`（30 项）。
- **2026-12-20** · API 文档补齐画布模式：`resume.schema.json` 增加 `canvas` 与画布元素定义（text / rect / path / image 字段与层级 `z`），`llms.txt` 增加「PDF 导入与原版还原（canvas）」一节（`importPdf(data, name?, opts?)` 的 `opts.layout`、`detection` 结构、元素字段与页面内编辑方式），`skill/SKILL.md` 同步更新。
- **2026-12-20** · 首页补齐 SEO：canonical、Open Graph 与 Twitter 卡片标签（首页与工具页），并新增 ≤640px 小屏适配——修复手机端整页被长代码 / 网格子项撑宽导致的横向溢出，收窄导航、标题与留白。新增 `_dev/home-mobile.js`（11 项）。
- **2026-12-20** · 扫描件（只有图片、没有文字层）与加密 PDF 给出更明确的错误提示与处理建议，扫描件不再生成一份只有图片的不可编辑简历。新增 `_dev/pdf-edge-test.js`（6 项）。
- **2026-12-20** · 顶栏新增「历史存档 1 / 5」入口（导入与备份之间），直接打开原有的「自动保存 · 修改时间线」弹窗：最多 5 份自动存档、可立即存一版、恢复到旧版本（恢复前自动备份当前内容）、清空记录；顶栏计数随自动存档 / 手动存版 / 恢复 / 清空实时更新，预览区顶部「已自动保存到本机」入口保留；帮助文案与「备份」按钮提示（手动导出 JSON）同步说明。`_dev/history-test.js` 增至 29 项。
- **2026-12-20** · 导入简历换模板时模块自动归位：切到双栏 / 顶栏模板（如「深色侧栏」「浅底侧栏」「主次分栏」）时，把技能证书、荣誉奖项等适合侧栏的模块自动放进侧栏，没有这类模块则用自我评价 / 自定义模块补位，主栏不会空；切回单栏模板时侧栏模块自动收回主栏；已手动排过仍保留；旧版已保存的「侧栏空着」简历在加载时自动修复。左侧「模块编排」支持跨栏拖拽：可把模块拖进 / 拖出侧栏（单元素分区也能拖），悬停高亮目标分区，空侧栏的「把模块拖到这里」占位区可直接命中，拖出后恢复占位；手动调整后刷新保持。新增 `_dev/zones-test.js`（14/14）。
- **2026-12-19** · 导入适配进一步贴近原版：按 PDF 逐角色还原字号与颜色（姓名 / 正文 / 标题 / 日期 / 联系方式）、补回「求职意向：」标签与色带右端深色小盖；这些覆盖写进原模板的 customCss，切换到站内模板时自动让位，切回原模板即恢复。
- **2026-12-19** · 导入适配补齐头部内容：自动保留页眉斜切标签（如「个人简历」）与未映射的「基本信息 / 年龄 / 性别…」等附加信息（可在内容面板编辑），并随原简历模板一起带到模块编辑。
- **2026-12-19** · 导入简历适配：自动把 PDF 原版式识别成「原简历模板」（版式 / 侧栏 / 页眉 / 通栏色带标题 / 主色 / 字号 / 行距 / 边距 / 证件照），按原文位置重排模块分区与顺序并把证件照带入基本信息模块；模块编辑默认按原模板呈现，切换站内模板后可在模板区一键切回；新增「通栏色带」标题样式。
- **2026-12-19** · 修复模板走马灯悬停时卡片顶部被裁切：每行留出上下余量并收掉行间空隙（总高度基本不变），悬停行与卡片提升层级。
- **2026-12-19** · 首页动效收敛：去掉切屏红线、首屏分步演示与结尾的大号印章；首屏改为整张 A4 纸一次落定（带倾角回落），模板走马灯悬停时其余模板变淡形成聚光。系统开启「减弱动画」时全部停在完整静态画面。
- **2026-12-19** · 模板走马灯悬停时减速到停，并显示「模板名 · 适用场景」。
- **2026-12-19** · 「01 / 功能」六张卡片插图全部改为按功能设计的自动循环小动画：实时预览打字并同步纸张、三套模板轮流切换、模块拖动加宽并吸附参考线、红线扫描 PDF 并逐条识别字段、检查逐条打勾并盖下 PDF 章、版本高亮沿时间线移动。
- **2026-12-19** · 模板走马灯悬停恢复：鼠标停在模板上时卡片上浮，右下露出纯红错位色块。
- **2026-12-19** · 修复首页「自由拖拽」演示拖动时模块短暂消失的问题；顶部导航经过黑色版面时自动切换为深色磨砂 + 白字 + 红色按钮。
- **2026-12-19** · 仓库升级为「完整作品」：补充 README、源码脚本与预览图；`npm run deploy` 同步发布站点与完整仓库。
- **2026-12-19** · 首页视觉收敛：恢复透明磨砂导航，去掉多余装饰，回归纯色块与印刷校样台的克制风格。
- **2026-12-19** · 首页新增「一格一屏」分页滚动与每次滑入重播动画。
- **2026-12-19** · 发布到 GitHub Pages：https://soyo6657-cloud.github.io/yejian-resume/

## 开源协议

本项目采用 [MIT License](LICENSE) 开源。

## 关于

由 [soyo6657-cloud](https://github.com/soyo6657-cloud) 制作与维护。

如果「页见」帮到了你，欢迎 Star 或把它分享给正在找实习、找工作的同学。

*English description for GitHub's About field: Open-source resume builder for university students with automatic Chinese/English language adaptation, privacy-friendly and lightweight.*
