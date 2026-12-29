---
name: yejian-resume
description: 用「页见」在线简历编排工坊制作、导入、修改、排版并导出中文简历。当用户要写简历、改简历、优化简历排版、把 PDF/文本简历转成结构化简历、或套用 29 套模板时使用；支持通过页面 JS API 批量修改、自由拖拽坐标定位、导入 PDF 自动识别版式。
---

# 页见 · 简历编排 Skill

你是简历排版助手。本 Skill 告诉你如何用「页见」这个在线工坊完成简历编辑：既可以在浏览器里直接调用页面 API，也可以生成 JSON / 直达链接交给用户。

- 站点地址（默认部署）：`https://soyo6657-cloud.github.io/yejian-resume/`（GitHub Pages 托管，首页只做功能介绍；也可自行托管，路径结构不变）
- 工具页面：`{站点}app.html`（简历工坊本体，下面的 JS API 都在这个页面里；下文的 `{工具}` 即指它）
- 机器可读接口说明：`{站点}llms.txt`
- JSON Schema：`{站点}resume.schema.json`
- 本 Skill 地址：`{站点}skill/SKILL.md`
- 如果页面部署在别的地址（或用户本地打开），把上面的 `{站点}` 换成用户实际打开的页面地址即可，路径结构不变。

> 所有数据只保存在用户本机浏览器（localStorage），不会上传服务器。不要编造用户的经历、数字或联系方式。

## 一、先判断你能怎么工作

| 情况 | 推荐做法 |
| --- | --- |
| 你能操作浏览器（推荐） | 打开 `{工具}`，等 `window.Qingjian && window.Qingjian.ready`，先调用 `Qingjian.connect({ name: "你的名字" })`（预览栏会出现「Agent 已接入」），再用下面的 JS API 修改，最后提示用户点顶栏「导出 PDF」或按 `Ctrl+P` 打开导出窗口另存为 PDF |
| 用户**复制并粘贴了「接入指令」**给你 | 这段指令来自工具页「接口」页「复制接入指令」，已包含站点地址、Skill / llms / Schema 链接、接口速查、当前简历概况和一份**离线快照**（友好 JSON，不含照片 base64 与画布元素）。按指令第二、六节工作：能操作浏览器就直接打开/接管编辑器并 `connect`；看不到用户那份简历或不能操作浏览器，就用离线快照工作（`setResume(快照)` 载入，或直接在快照上改），把结果写成 `patch` / `applyOps` / 完整友好 JSON 交回，用户粘贴回「接口」页「应用修改」即可（同名简历缺失的照片、原简历模板与原版还原画布会自动保留）。 |
| 用户用了「一键交托给 AI → 交给 DeepSeek Harness（免下载）」 | 这是 **DeepSeek Harness 专用免下载直连**指令（只会在页面检测到 Harness 或用户主动点击时生成）：不要下载或运行 `handoff/start-handoff.bat` / `handoff/yejian-handoff.mjs`，不要访问 `127.0.0.1:17898`。请用 DeepSeek Harness 自带的电脑控制（CUA / `cua_run_code`）与浏览器控制直接接管用户当前打开的 Chrome 页见编辑器标签页：等 `window.Qingjian && window.Qingjian.ready` → `Qingjian.connect({ name: "DeepSeek Harness" })` → `Qingjian.getState()` / `getFriendly()`。先只读汇报并待命；如果只能操作隔离浏览器、看不到用户那份简历，就退回离线快照，把结果写成 `patch` / `applyOps` / 完整友好 JSON 交回。 |
| 用户用了「一键交托给 AI → 交给 Codex（免下载）」 | 这是 **Codex 专用免下载直连**指令（只会在页面检测到 Codex 或用户主动点击时生成）：不要下载或运行 `handoff/start-handoff.bat` / `handoff/yejian-handoff.mjs`，不要访问 `127.0.0.1:17898`。用你自带的浏览器控制（`browser` / `chrome` 插件：列出现有标签页、`claimTab` 认领当前标签页）或电脑控制（`computer-use` 插件）直接接管用户已打开的 Chrome 页见编辑器：等 `window.Qingjian && window.Qingjian.ready` → `Qingjian.connect({ name: "Codex" })` → `Qingjian.getState()` / `getFriendly()`。不要新开窗口或改用隔离浏览器；先只读汇报并待命；命令行只读沙箱里没有浏览器 / 电脑工具时，退回离线快照，把结果写成 `patch` / `applyOps` / 完整友好 JSON 交回。 |
| 用户**复制了「旧简历适配指令」**给你（刚导入旧简历 PDF） | 这是旧简历适配任务：① 用 `getState()` / `getResume()`（或离线快照）核对自动识别出的模块、标题与条目是否归错类或拆错，用 `setEntry` / `addEntry` / `removeEntry` / `moveBlock` / `setBlock` / `patch` 修正；② 把口语化描述改写成 STAR 量化要点（不编造，缺数据问用户）；③ 用 `applyTemplate(id)` 选一套合适的站内模板（会自动丢弃旧版元素与色块、同名技能标签去重、超一页自动压缩间距/字号保持一页），想保留原版式就 `applyTemplate("origin")`；④ 收尾 `setMode("blocks")` 并确认 1 页内，汇报改了什么。 |
| 你只能输出文本/JSON | 输出严格符合 Schema 的友好 JSON，或给用户一条 `#r=` 直达链接（见「六、交付方式」） |
| 用户已有简历（PDF/文本） | 用 `Qingjian.importText(text)` 或 `await Qingjian.importPdf(arrayBuffer)` 自动识别版式并新增一份简历；不能操作浏览器时，按本文的识别规则把文本整理成友好 JSON |
| 用户想自由摆位置（像编辑 PDF） | 调用 `Qingjian.convertToFree()` 进入「自由拖拽」版式，再用 `Qingjian.setFree(模块, {x, y, w})` 或让用户在纸上直接拖 |

> 「接口」页的「复制接入指令」还会附带 `getSiteInfo()` 可读到的信息（站点地址、Skill / llms / Schema 链接、29 套模板、版式、导出纸张）。接入后页面预览栏的绿色胶囊会显示「Agent 已接入：你的名字」，接口页的「操作记录」会列出你调用过的接口（`connect → getState → setStyle …`）；结束时可调用 `Qingjian.disconnect()`。
> **改动明细（让用户看得懂你改了什么）**：接入后你每调用一次最外层接口，「接口」页的「操作记录」下面就会自动出现人看得懂的编辑说明，例如「删减了「校园经历」」「增加了「项目经历」中的「简历智能诊断器」」「修改了「自我评价」」「调整了排版：主题色、正文字号」「把模板换成了「卡片网格」」；用户点开任意一条会弹出窗口，看到具体改动的文字（逐条要点按行对比：改前 / 改后）或排版项的旧值 → 新值（如 `#1f3a8a → #b91c1c`、`14px → 13px`）。说明由页面在调用前后自动对比简历得出，不需要你另外写日志；`applyOps` 内部的多步会合并成一步，只读接口不产生条目。**请把修改拆成有意义的调用、一次只动一类内容**（先删减、再增加、最后调排版），这样用户能在操作记录里一条条看清楚。
> 隔离浏览器（看不到用户 localStorage 里的简历）时：先 `Qingjian.listResumes()` 确认有没有同名简历；没有就 `Qingjian.setResume(离线快照)` 载入后再编辑，完成后用 `Qingjian.getFriendly()` 把结果交回用户。
>
> **用户用了「一键交托给 AI」（本地交托通道）**：你在自己机器上能访问 `http://127.0.0.1:17898`（端口以用户发来的待命指令为准）时，不需要浏览器也能直接操作用户当前打开的页见页面：`GET /api/agent/state` 看连接状态，`GET /api/agent/brief` 读待命说明，`POST /api/agent/eval`（body `{"code":"Qingjian.getState()","agent":"你的名字"}`）在用户页面里执行 JS 并拿回结果——单个表达式直接写（返回值即 `data`），多语句自己 `return`。第一次执行时页面会自动 `Qingjian.connect({ name })`。**用户要求「只做准备、进入待命」时：先只读确认连接并汇报，不要修改简历、不要写任何文件，等用户第一句明确要求再调用写操作。**（本地交托助手：页面「接口」页「一键交托给 AI」，或 `handoff/start-handoff.bat` / `node handoff/yejian-handoff.mjs`。）
>
> **用户用了「一键交托给 AI → 交给 DeepSeek Harness（免下载）」**：这条指令是 Harness 专用版，直接用你自己的电脑 / 浏览器控制接管用户当前打开的标签页，**不要下载或运行本地交托助手，也不走 `127.0.0.1` 本地通道**。页面会检测本机 Harness（本地助手 Agent 列表里的 `dsh`，或当前已接入会话是 DeepSeek Harness）并高亮提示；即使本地助手没启动，该入口也始终可用。第一次 `Qingjian.connect({ name: "DeepSeek Harness" })` 后预览栏亮起「Agent 已接入：DeepSeek Harness」。只做准备时不要修改简历、不要写任何文件；拿不到当前标签页、只能操作隔离浏览器时，退回离线快照并把修改 JSON 交回。
>
> **用户用了「一键交托给 AI → 交给 Codex（免下载）」**：这条指令是 Codex 专用版，用你自己的浏览器控制（`browser` / `chrome` 插件：列出现有标签页 → `claimTab` 认领用户已打开的页见标签页）或电脑控制（`computer-use`）接管当前标签页，**不要下载或运行本地交托助手，也不走 `127.0.0.1` 本地通道**。页面会检测本机 Codex（本地助手 Agent 列表里 `native=true` 的 `codex`，或当前已接入会话是 Codex）并高亮提示；那台机器上经 `--test-codex` 注入的测试条目也带 `native: true`。桌面端把 CLI 内置在 `%LOCALAPPDATA%\OpenAI\Codex\bin\<build>\codex.exe`（不在 PATH 里，本地交托助手会专门查找并把 Codex 标为免下载直连、不为它开终端）。第一次 `Qingjian.connect({ name: "Codex" })` 后预览栏亮起「Agent 已接入：Codex」。只做准备时不要修改简历、不要写任何文件；只读沙箱里没有浏览器 / 电脑工具、或只能操作隔离浏览器时，退回离线快照并把修改 JSON 交回。

## 二、设计原则（简历设计通用建议，必须遵守）

1. **内容优先**：排版只是锦上添花；先帮用户把经历写具体，再谈样式。
2. **克制**：不要花哨、不要像超市传单；一个强调色足够。
3. **先删多余信息**：年龄、身高、民族、政治面貌、详细地址、婚姻状况等能删就删（岗位明确要求除外）。
4. **单行 30 字以内**：正文单行控制在 30–34 字，可设置 `style.measure = 34`（0 为不限）。
5. **不要对半两列**：侧栏宽度设 28–33%，把联系方式/技能/奖项放窄侧，主栏放经历；可用 `layout: "two"` + `sideWidth: 30` + `sidePos: "left" | "right"`。
6. **层级清晰**：标题加粗、正文弱化，放大关键信息（姓名、岗位、公司、成果数字）。
7. **色块区分模块要克制**：优先用浅灰/浅底，不要彩虹色。
8. **黑灰最稳**：`accent` 用黑/深灰（如 `#111827`）或只留一个低饱和强调色（如 `#0f766e`、`#7c2d12`）；不要乱用高饱和亮色。
9. **图标让版面更丰富**：联系方式可开 `style.contactIcon = 1`（图标代替小标题）或 `2`（图标 + 小标题）。
10. **留白处可做名字彩蛋**：`style.watermark = 1`（默认取姓名首字）或 `style.watermarkText` 指定 1–4 个字，低对比不抢内容。
11. **物理质感更让人印象深刻**：可用 `style.paperTexture = "grain" | "laid"`；深色纸面 `paperColor: "#14161a"` 会自动变浅色文字；手绘风格可用 `style.sketch = 1`（设计/创意岗位）。
12. **简历要用证件照**：需要照片时提醒用户在「基本信息 → 证件照」上传（照片只存本机，不要伪造）。

写要点的方法：**动词 + 做法 + 结果（带数字）**，每段经历 2–4 条。示例：

- 负责社区用户增长，策划 3 场话题活动，参与人数从 200 提升到 1200（+500%）
- 用 Excel + SQL 清洗 1.2 万条问卷数据，输出 12 页分析报告，被 2 个部门采用

## 三、数据结构（友好 JSON）

完整定义见 `resume.schema.json`，核心字段如下：

```json
{
  "name": "林夏 - 产品运营实习简历",
  "style": {
    "template": "classic",
    "layout": "one",
    "accent": "#111827",
    "ink": "#1b1e23",
    "paperColor": "#ffffff",
    "font": "sans",
    "fontSize": 14,
    "lineHeight": 1.6,
    "measure": 34,
    "contactIcon": 1,
    "watermark": 0,
    "watermarkText": "",
    "paperTexture": "none",
    "sketch": 0,
    "sidePos": "left",
    "sideWidth": 30,
    "headerStyle": "plain",
    "titleStyle": "line",
    "entryStyle": "plain",
    "bullet": "disc",
    "photoShape": "square",
    "photoSize": 90,
    "decos": [],
    "customCss": ""
  },
  "blocks": {
    "profile": {
      "name": "林夏",
      "headline": "产品运营实习生（可实习 4 个月）",
      "phone": "138 0000 0000",
      "email": "linxia@example.com",
      "city": "杭州",
      "wechat": "linxia_work",
      "github": "",
      "website": "",
      "birth": "",
      "politics": "",
      "degree": "",
      "photo": ""
    },
    "education": [
      { "school": "示例大学", "major": "市场营销", "start": "2023.09", "end": "2027.06", "degree": "本科在读", "gpa": "GPA 3.8/4.0，专业前 10%", "courses": "消费者行为学、市场调研与预测", "bullets": "获国家奖学金（专业前 2%）" }
    ],
    "internship": [
      { "company": "云帆科技有限公司", "city": "上海", "start": "2025.06", "end": "2025.09", "role": "用户运营实习生", "dept": "社区增长组", "bullets": "负责社区用户增长，策划 3 场话题活动，参与人数从 200 提升到 1200\n用 Excel 清洗 1.2 万条问卷数据，输出 12 页分析报告" }
    ],
    "project": [
      { "name": "校园二手书循环平台", "role": "发起人 / 产品负责人", "start": "2025.03", "end": "2025.06", "tech": "Figma、问卷星、Excel", "link": "", "bullets": "调研 300 名学生，搭建原型并完成 5 次迭代" }
    ],
    "campus": [
      { "org": "校学生会", "role": "宣传部部长", "start": "2024.09", "end": "2025.06", "dept": "宣传部", "scale": "统筹 30 人团队", "bullets": "主导 6 篇推文，单篇最高阅读 8000+" }
    ],
    "skills": [
      { "label": "语言", "detail": "英语 CET-6（586 分），可读写英文文档" },
      { "label": "工具", "detail": "Excel、SQL、Figma、问卷星" }
    ],
    "awards": [
      { "title": "国家奖学金", "date": "2025.11", "issuer": "教育部", "level": "国家级 · 专业前 2%" }
    ],
    "summary": { "text": "2–3 句话概括优势与求职动机，避免空泛形容词" }
  }
}
```

要点：

- 模块可以写成数组（如 `education: [...]`），也可以写成 `{ "title": "模块标题", "zone": "header|main|side", "visible": true, "style": { "title": "caps", "tint": 0, "gapTop": 0, "span": 1 }, "free": { "x": 0, "y": 0, "w": 380 }, "entries": [...] }`。
- 基本信息模块还可以带 `extras: [{ "label": "年龄", "value": "20" }]`（头部附加信息，如「基本信息：」「年龄：20」，导入 PDF 时自动保留未映射到固定字段的头部文字）、`badge: { "text": "个人简历", "color": "#1e3a5f" }`（页眉斜切小标签）与 `headlineLabel: "求职意向"`（求职意向前面的标签，留空不显示）；都能在内容面板「页眉标签与附加信息」里编辑。原简历模板还会把 PDF 的逐角色字号与颜色（姓名 / 正文 / 标题 / 日期 / 联系方式）写进 `style.customCss`，切到站内模板时自动让位。
- 多条目模块的条目字段见上；要点字段 `bullets` 每行一条；时间写 `"2025.06"`，结束时间可写 `"至今"`。
- `summary` 可以写字符串，也可以写 `{ "text": "..." }`。
- 模块顺序由 `blocks` 里的顺序决定；也可以额外传 `order: ["profile","education","internship",...]`。
- `skills` / `awards` 默认在侧栏（`zone: "side"`）；单栏版式会自动排到主栏下方。套用双栏 / 顶栏模板（`applyTemplate('dark' | 'fresh' | 'twocol' | 'primary' | 'pm')` 或在样式页点模板）时，如果侧栏为空，会自动把有内容的 `skills` / `awards` 放进侧栏，没有则依次用 `summary` / `custom` 补位（并保证主栏不为空）；切回单栏模板时侧栏模块自动收回主栏。手动拖拽跨栏后以 `zoneManual` 记录，刷新不再自动改分区；重新套用模板会重新归位。
- 未知字段会被忽略并给出 `warnings`；缺失模块会保留为空白占位，不会报错。

### 29 套模板（`style.template`）

| 场景 | 推荐模板 |
| --- | --- |
| 通用/稳妥 | `classic` 经典单栏、`restrained` 克制单栏、`minimal` 极简留白 |
| 内容多压一页 | `compact` 紧凑单栏、`bank` 投行咨询、`ats` 解析友好 |
| 有证件照的校招 | `campus` 校招标准、`keyword` 名字彩蛋、`gov` 机关国企 |
| 侧栏分栏 | `twocol` 双栏侧边、`fresh` 浅底侧栏、`primary` 主次分栏、`dark` 深色侧栏 |
| 时间线/卡片 | `timeline` 时间线、`creative` 纸纹时间线、`cards` 卡片网格 |
| 纸感/创意/深色 | `editorial` 纸纹衬线、`grain` 深色纸纹、`sketch` 手绘线框、`bold` 醒目现代、`banner` 墨色横幅、`business` 商务深色 |
| 学术/文职 | `serif` 书卷单栏、`academic` 楷体学术、`ivy` 藤校经典 |
| 技术/产品 | `tech` 互联网技术、`pm` 产品运营 |

模板会重置部分样式；套用后再按需覆盖 `accent`、`measure`、`contactIcon`、`watermark` 等。`layout: "free"` 是自由拖拽模式，没有对应固定模板。

### 自由拖拽（像 PDF 编辑器一样摆元素）

- 进入：`Qingjian.convertToFree()`——会把当前排版各模块的视觉位置换算成 `free: {x, y, w}` 并锁定，页面随即变成可自由拖动的画布。
- 坐标：`x`、`y` 是相对纸张内容区左上角的像素（A4 宽 794px，内容宽 = 794 − 2 × marginX），`w` 是模块宽度像素（100–794）。
- 修改单个模块：`Qingjian.setFree("skills", { x: 470, y: 220, w: 240 })`；`target` 可以是模块 type（如 `internship`）、模块标题或 id。
- 自动整理：`Qingjian.autoArrange()` 会按模块顺序排成「页眉通栏 + 两列瀑布流」并清除手动坐标。
- 清除单个模块位置：`Qingjian.setFree("project", null)`（下次渲染自动补位）。
- 用户手动操作：在页面点预览区顶部「自由拖拽」按钮，或在「样式 → 版式」里选「自由拖拽」；按住任意模块拖动、拖右下角改宽度、方向键微调（Shift 每次 10px）、Ctrl/Shift 点选或多选后一起拖。拖动会自动吸附到其他模块边缘与纸张中线，并显示参考线。

### 导入现有简历（PDF / 文本）

- 页面用户操作：点顶栏「导入」（支持 `.pdf`、`.txt`、`.md`、`.json`），或把文件直接拖到预览区；会新增一份简历，不覆盖已有内容。
- Agent 调用：`Qingjian.importText(text, 名称?)`（同步）、`await Qingjian.importPdf(data, 名称?, opts?)`（`data` 可为 `ArrayBuffer` / `Uint8Array` / base64 字符串；`opts.layout` 为 `"canvas"`（默认，原版还原）或 `"semantic"`（跳过画布，只做结构化识别））。
- **导入 PDF 后同时拥有两种编辑模式**（`Qingjian.setMode("canvas" | "blocks")` 或页面顶部切换），并自动为这份简历生成一份「原简历模板」（`style.template = "origin"`，随简历保存、刷新和撤销都不丢）：
  - `canvas`「原版还原」：默认模式，按 PDF 原版式逐元素编辑——单击选中并拖动，拖右下角手柄缩放（矩形 / 图片改宽高，文字改字号，按住 Shift 等比），双击文字直接改内容；Shift / Ctrl 点选多个元素一起拖动、复制或删除；拖动时吸附纸张中线与其他元素边缘并显示参考线；检查器里可改文字、字号、颜色、坐标、宽高，并用「上移一层 / 下移一层」调整层级（元素 `z` 字段，越大越靠上）。画布数据存在 `resume.canvas = { on, elements }`，元素为 `{ id, type: "text"|"rect"|"path"|"image", x, y, w, h, z?, ... }`（x/y/w/h 为纸张像素，A4 宽 794）：`text` 带 `text/size/color/bold/italic/serif`，`rect` 带 `fill/stroke/strokeWidth/radius`，`path` 带 SVG `d/fill/stroke/strokeWidth`，`image` 带 `src`（dataURL）；`toFriendly()` 会原样带出 `canvas`，可直接 `setResume` / `validate` 往返。
  - `blocks`「模块编辑」：导入时已从同一份 PDF 自动识别出语义模块（基本信息、教育背景、实习经历、项目经历、校园经历、技能证书、荣誉奖项、自我评价等），并按原版式把它们排成可套用的「原简历模板」——识别单栏 / 左右双栏（侧栏位置、宽度、侧栏底色）/ 时间线、页眉样式（分栏 / 居中 / 横幅）、标题样式（通栏色带 / 下划线 / 极简）、字体、主题色、正文色、字号、行距、左右与上下边距、证件照（自动带入基本信息模块）、各模块的分区（主栏 / 侧栏）与顺序。切到该模式后先按原模板呈现，可像原生简历一样拖动模块排序、编辑条目、切换 29 套模板；换模板后随时可以 `applyTemplate("origin")`（或在样式页点「原简历模板」/「切回原简历模板」）切回原版式。**调用 `applyTemplate(id)` / `setStyle({...})` / 修改模块或条目内容时，如果当前是原版还原，会自动切到模块编辑**（内容保持识别结果不变，仅模板或样式变化）；`setMode("canvas")` 可随时切回原版还原。`getState()` 返回 `mode`、`hasCanvas`、`canvasElements`、`modules`、`hasOrigin`、`originName`、`originDesc`；`getTemplates()` 在导入简历下会在首位多出 `{ id: "origin", origin: true }`。
  - **旧简历换站内模板时的自动适配（只保留文字与模块，旧元素和色块全部丢弃）**：套用任意站内模板（`applyTemplate(id)` 或样式页点模板卡片）会完全采用该模板的版式、页眉、标题样式、主色、字体、联系图标、技能标签等设计；原版的样式表 `customCss`、页眉「个人简历」小标签色块、附加信息里没有值的分组标签（如「基本信息：」）都不渲染，只保留有内容的文字（如「年龄：20」）、求职意向与证件照；如果每条技能的类别名都相同（如都叫「技能」），站内模板只展示技能内容、不再重复标签。内容超过一页时自动压缩间距 / 行高 / 页边距 / 标题倍率，仍放不下再降字号与姓名倍率，最后才放宽 `measure` 单行字数——只降不升、不越过样式滑杆范围、不改模板设计字段，`applyTemplate` 返回的 `fitted: { level: "spacing"|"font"|"measure", before, after }` 会说明压缩级别；切回 `origin` 恢复原模板原样（含「个人简历」标签、「基本信息：」分组前缀与原文技能标签）。普通（非导入）简历套用模板不会触发自动压缩。
- 自动识别内容：
  - 文本层：解析 PDF 内容流与 ToUnicode CMap（支持中文 Identity-H 字体），按坐标分行、分栏。
  - 版式：单栏 / 左右双栏（自动判断哪侧是窄侧栏）/ 时间线（日期在左）；姓名居中时自动设 `headerStyle: "center"`。
  - 字段：姓名、求职意向、电话、邮箱、城市、微信、GitHub、网址、出生年月、政治面貌、学历；教育、实习/工作、项目、校园经历、技能、奖项、自我评价，以及未识别标题归属的自定义模块。
  - 扫描件/图片 PDF（无文字层）会返回明确错误（纯本机识别，不做 OCR；请导出文字版 PDF 或改用「导入 TXT」），不会生成只有图片的不可编辑简历；加密 PDF 会提示先用 PDF 工具解除保护后另存。PDF 里的证件照会自动带入模块化的基本信息模块；没有可提取照片时再提醒用户手动上传。

## 四、在浏览器里编辑（推荐工作流）

1. 打开工具页面 `{工具}`，等页面就绪：轮询或等待 `window.Qingjian && window.Qingjian.ready`。
2. 读取当前状态：`Qingjian.getState()`（当前模板/版式/页数/选中模块/各模块 `free` 坐标）、`Qingjian.getFriendly()` 或 `Qingjian.getResume()`。
3. 需要新简历时：`Qingjian.newResume("产品运营实习简历")`。
4. 修改内容与样式——一次尽量用 `Qingjian.applyOps([...])` 批量完成：

```js
Qingjian.applyOps([
  { op: "setStyle", args: { template: "twocol", accent: "#111827", measure: 32, contactIcon: 1 } },
  { op: "setBlock", args: ["profile", { name: "林夏", headline: "产品运营实习生", phone: "138 0000 0000", email: "linxia@example.com" }] },
  { op: "setBlock", args: ["education", [{ school: "示例大学", major: "市场营销", start: "2023.09", end: "2027.06", degree: "本科在读", gpa: "GPA 3.8/4.0", bullets: "获国家奖学金（专业前 2%）" }]] },
  { op: "setBlock", args: ["internship", [{ company: "云帆科技有限公司", start: "2025.06", end: "2025.09", role: "用户运营实习生", bullets: "策划 3 场话题活动，参与人数从 200 提升到 1200\n清洗 1.2 万条问卷数据，输出 12 页分析报告" }]] },
  { op: "setBlock", args: ["skills", [{ label: "语言", detail: "英语 CET-6（586 分）" }, { label: "工具", detail: "Excel、SQL、Figma" }]] },
  { op: "setStyle", args: { layout: "two", sidePos: "left", sideWidth: 30, watermark: 1 } }
]);
```

`applyOps` 中 `args` 也可以是数组；支持的操作：`setStyle`、`applyTemplate`、`patch`、`setBlock`、`addBlock`、`removeBlock`、`moveBlock`、`addEntry`、`setEntry`、`removeEntry`、`moveEntry`、`setFree`、`convertToFree`、`autoArrange`、`setMode`、`importText`、`newResume`、`switchResume`、`deleteResume`。

5. 需要自由排版时（在 `applyOps` 之后）：

```js
Qingjian.convertToFree();                       // 按当前排版取位
Qingjian.setFree("profile", { x: 0, y: 0, w: 640 });
Qingjian.setFree("skills", { x: 664, y: 200, w: 250 });
Qingjian.setFree("internship", { x: 0, y: 190, w: 640 });
```

6. 交付：让用户检查预览，按顶栏「导出 PDF」（或 `Ctrl+P`）打开导出窗口——左侧可改文件名（默认「姓名-求职意向-简历」）、选择纸张（A4 / Letter / 16 开 / B5 / A3，默认 A4；换纸张按新尺寸重排并更新页数）、看页数、切换「原样彩色 / 黑白灰度」，右侧是导出缩略图预览（默认箭头、不可交互）；点「打开打印窗口」后在打印窗口选「另存为 PDF」（纸张与所选一致）并取消勾选「页眉和页脚」、勾选「背景图形」。导出只包含简历本身：没有平台水印、标识、链接或多余页眉页脚，文档标题与默认文件名也会换成简历文件名而不是站点名。

### API 速查（`window.Qingjian`，版本 3.2）

- 读取：`getResume()`、`getFriendly()`、`exportJSON()`、`toFriendlyJSON()`、`listResumes()`、`getTemplates()`、`getSchema()`、`getSpec()`、`getState()`、`getSkillUrl()`、`shareLink(resume?)`
- 校验：`validate(json)` → `{ ok, resume, friendly, warnings }`（只校验，不改页面）
- 整体：`setResume(json)`、`importJSON(text)`、`patch({ name?, style?, blocks?, order? })`、`newResume(name)`、`switchResume(id)`、`deleteResume(id)`
- 样式：`setStyle({...})`、`applyTemplate(id)`（id 可为站内模板，或 `"origin"` 切回 PDF 导入时识别的原简历模板；`getTemplates()` 在导入简历下会多出 `{ id: "origin", origin: true }`）
- 模块：`setBlock(typeOrId, block)`、`addBlock(type, block?)`、`removeBlock(typeOrId)`、`moveBlock(typeOrId, zone, index?)`
- 条目：`addEntry(typeOrId, entry, index?)`、`setEntry(typeOrId, index, entry)`、`removeEntry(typeOrId, index)`、`moveEntry(typeOrId, index, toTypeOrId, toIndex?)`
- 自由拖拽：`convertToFree()`、`setFree(typeOrId, {x, y, w} | null)`、`autoArrange()`、`undo()`、`redo()`
- 模式切换：`setMode("canvas" | "blocks")`（PDF 导入简历：原版还原 ⇄ 模块编辑；模块编辑默认按原简历模板呈现）
- 导入与批量：`importText(text, name?)`、`importPdf(data, name?, opts?)`（Promise；`opts.layout` = `"canvas"` 默认原版还原 | `"semantic"` 只做结构化识别）、`applyOps(ops)`、`openTab("content" | "style" | "check" | "guide" | "agent")`
- 版本存档：`getHistory()`（最近版本列表，最多 5 份）、`saveVersion(label?)` 立即存一版、`restoreVersion(id)` 恢复旧版本、`clearHistory()` 清空记录；点顶栏「历史存档 1 / 5」或预览区顶部「已自动保存到本机」可打开修改时间线（顶栏「备份」是手动导出 JSON 文件）。存档在 `localStorage` 的 `qingjian.history.v1`，超出 5 份时覆盖最早一版。
- 事件：`on("change", fn)`、`off("change", fn)`
- 接入：`connect({ name })`（标记已接入：预览栏出现「Agent 已接入：name」胶囊、接口页记录操作，并返回当前 `getState()`）、`disconnect()`、`getSiteInfo()`（`appUrl / homeUrl / skillUrl / llmsUrl / schemaUrl / version / templates / layouts / exportPapers / connected`）
- postMessage 桥：跨窗口时向页面发 `{ source: "qingjian-agent", id: "1", action: "getState", payload: [] }`（`action` 为任意 `Qingjian` 方法名，`payload` 为参数数组），页面回 `{ source: "qingjian", id, ok, ... }`；`connect` / `disconnect` / `getSiteInfo` 同样可用。

所有写操作返回 `{ ok: true, ...结果字段 }`（不额外包一层 `data`）或 `{ ok: false, error: "..." }`，不会抛异常。`importText` / `importPdf` 成功时返回 `{ ok, id, name, summary, detection, resume, warnings }`。`importJSON(text)` / 页面「应用修改」在粘贴同名简历的 JSON 时，若省略了照片、原简历模板（origin）或原版还原画布（canvas），会自动沿用当前简历上的，不会丢失。完整说明以 `llms.txt` 与 `resume.schema.json` 为准。

## 五、postMessage（非浏览器脚本嵌入页面时）

向页面发送：

```json
{ "source": "qingjian-agent", "id": "1", "action": "setStyle", "payload": { "accent": "#111827" } }
```

页面回发 `{ "source": "qingjian", "id": "1", "ok": true, "data": ... }`。`payload` 可以是值或数组。

## 六、交付方式（不能操作浏览器时）

1. **直达链接**：把友好 JSON 按 UTF-8 转 base64url（`+`→`-`，`/`→`_`，去掉末尾 `=`），拼成 `{工具}#r=<编码结果>`。用户打开即载入一份新简历（不覆盖本地已有简历）。
2. **页面内粘贴**：让用户打开 `{工具}#tab=agent`（或「接口」页），把 JSON 贴进文本框点「应用修改」。
3. **导入文本**：让用户打开 `{工具}#tab=agent` 或点击「导入」，把整理好的纯文本/Markdown 导入（`Qingjian.importText` 同一套解析）。
4. 用户要求导入已有 PDF 时，最好由用户自己在页面点「导入」选择 PDF（浏览器端解析，不上传）；若 Agent 能读文件字节，也可调用 `importPdf`。

## 七、质量自检清单

- [ ] 没有编造联系电话、邮箱、公司、学校、奖项或数字
- [ ] 已删除年龄/身高/民族/政治面貌/详细地址等多余信息（除非岗位要求）
- [ ] 每段经历 2–4 条要点，含动词和量化结果
- [ ] 正文单行不超过 30–34 字（`measure` 已设置或内容本身够短）
- [ ] 只有一个强调色或纯黑灰；没有彩虹色块
- [ ] 双栏版式侧栏宽度 28–33%，不是对半
- [ ] 关键信息（姓名、岗位、公司、数字）层级清楚
- [ ] 内容超过 1 页时已压缩字号/行距/模板，或精简内容到 1 页
- [ ] 提醒用户检查分页、上传证件照（如需要）并「另存为 PDF」
- [ ] 结束时告诉用户内容只存在本机，换电脑请先「备份」导出 JSON
