<div align="center">

# 页见 · 一页之内，见你所长

**面向大学生的免费简历编排工坊** —— 纯静态、零依赖、内容只存在你自己的浏览器里。

[在线使用](https://soyo6657-cloud.github.io/yejian-resume/app.html) · [作品首页](https://soyo6657-cloud.github.io/yejian-resume/) · [Agent Skill](https://soyo6657-cloud.github.io/yejian-resume/skill/SKILL.md)

</div>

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
- **实时编辑**：基本信息、教育背景、实习经历、项目经历、校园经历、自我评价、技能证书、荣誉奖项，逐项修改即时预览。
- **自由拖拽**：支持在纸张上直接拖动模块、吸附对齐；也可切回「模块编排」调整顺序与位置。
- **一键换版式**：切换模板只换版式，内容保持不变。
- **PDF 导入**：拖入旧简历 PDF，同时生成「原版还原」画布（逐元素可点选、拖动、改字）与自动识别的语义模块，可随时切换。
- **导出 PDF**：一页 A4，浏览器打印即可得到干净的 PDF。
- **本地存档**：最多保留 5 份本机自动存档，可随时恢复历史版本。
- **AI 接入**：内置 Agent Skill 地址与页面接口（API v3.2），支持 `setMode("canvas" | "blocks")` 等操作。
- **纯静态、零依赖**：没有构建步骤、没有第三方运行时依赖、没有服务端。

## 设计理念

- **白纸、黑墨、一枚红印**：正文永远是黑灰，强调色只留一处红，像在稿纸上盖下一枚印章。
- **内容优先**：模板不抢戏，层级靠字号、字重与间距，而不是色块和线条。
- **一页 A4**：只给你一页，逼自己写重点——「动词 + 做法 + 结果」，单行控制在 30 字以内。
- **纸上工坊**：网页本身用套印色版、套准十字、裁切标记与硬偏移阴影营造印刷校样台的工业感，但只用纯色块，保持干净利落。

## 技术亮点

- 纯原生 HTML / CSS / JavaScript，站点可直接托管在任意静态空间。
- 自研 PDF 内容解析与画布级 1:1 还原（`assets/import.js`），无需服务端。
- 首页「一格一屏」的分页滚动、入场重播动画与减弱动画适配（`assets/home.js`、`assets/home.css`）。
- 完整的浏览器端到端测试与 PDF 解析测试（测试脚本含真实简历样本，仅本地保留，不随仓库公开）。
- 自动生成 `llms.txt`、`resume.schema.json` 与 `skill/SKILL.md`，方便 AI Agent 直接接入。

## 仓库结构

```
yejian-resume/
├─ index.html              # 作品首页（GitHub Pages 首页）
├─ app.html                # 简历编排工具页
├─ assets/                 # 样式、脚本与矢量资源
│  ├─ app.js               # 编辑器 / 模板 / 接口
│  ├─ import.js            # PDF 导入与还原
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

- **2026-12-19** · 「01 / 功能」六张卡片插图全部改为按功能设计的自动循环小动画：实时预览打字并同步纸张、三套模板轮流切换、模块拖动加宽并吸附参考线、红线扫描 PDF 并逐条识别字段、检查逐条打勾并盖下 PDF 章、版本高亮沿时间线移动。
- **2026-12-19** · 模板走马灯悬停恢复：鼠标停在模板上时卡片上浮，右下露出纯红错位色块。
- **2026-12-19** · 修复首页「自由拖拽」演示拖动时模块短暂消失的问题；顶部导航经过黑色版面时自动切换为深色磨砂 + 白字 + 红色按钮。
- **2026-12-19** · 仓库升级为「完整作品」：补充 README、源码脚本与预览图；`npm run deploy` 同步发布站点与完整仓库。
- **2026-12-19** · 首页视觉收敛：恢复透明磨砂导航，去掉多余装饰，回归纯色块与印刷校样台的克制风格。
- **2026-12-19** · 首页新增「一格一屏」分页滚动与每次滑入重播动画。
- **2026-12-19** · 发布到 GitHub Pages：https://soyo6657-cloud.github.io/yejian-resume/

## 关于

由 [soyo6657-cloud](https://github.com/soyo6657-cloud) 制作与维护。

如果「页见」帮到了你，欢迎 Star 或把它分享给正在找实习、找工作的同学。
