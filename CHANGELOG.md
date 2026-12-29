# Changelog

All notable changes to **Yejian Resume** are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions match the `version` field in `package.json`.

## 2026-12-29 · 3.2.0

### Added
- **Bilingual UI (Simplified Chinese / English)** with automatic language detection: on first visit the interface follows the browser language (`zh*` → Chinese, anything else → English), and a manual 中文 / EN toggle is remembered in `localStorage` (`qingjian.lang`).
- New dependency-free i18n layer under `assets/i18n/` (`zh.js`, `en.js`, `core.js`) that translates DOM text, `title` / `aria-label` / `placeholder` / `alt` attributes, `<html lang>`, page title, meta description and Open Graph / Twitter tags, and supports `{0}` placeholder patterns and multi-line blocks.
- One-click hand-off to **Codex without downloading anything**: Codex can claim the open Yejian tab through its own browser or computer control, connect with `Qingjian.connect({ name: "Codex" })`, and start editing; the local hand-off helper now detects Codex Desktop's bundled CLI (`findCodexCli()`).
- Browser test suites: `_dev/i18n-test.js` (20 checks covering first visit, manual switching, refresh persistence, data preservation and leftover-CJK scanning), `_dev/i18n-probe.js` and `_dev/i18n-import-probe.js`.
- `LICENSE` (MIT), this changelog, and English issue / pull-request templates under `.github/`.

### Changed
- All interface copy — home page, editor panels, dialogs, toasts, empty and loading states, form labels and placeholders, template names and descriptions, export dialog and file names, PDF / text import summaries and errors, agent prompts and the generated API spec — is served from the shared dictionary; user-entered resume content is never translated or overwritten, and switching language never clears saved data.
- The sample resume (and its system labels) follows the interface language; an untouched sample is replaced on switch, while user-edited content stays as-is.
- `README.md` opens with an English summary and links to this changelog; repository metadata, `package.json` and new commit messages are in English.

## 2026-12-21 · 3.1.0

### Added
- **One-click hand-off to DeepSeek Harness without downloading anything**: Harness uses its built-in computer-use (CUA) and browser control to take over the open editor tab; the hand-off dialog auto-highlights this path when Harness is detected.
- Local hand-off helper `handoff/yejian-handoff.mjs` (zero dependencies, listens on `127.0.0.1:17898` only) that detects running or installed coding agents and prepares them without modifying the resume or writing any file.

### Fixed
- Hand-off dialog heading after a third direct-connection option was added.

## 2026-12-20 · 3.0.0

### Added
- **Operation log with human-readable change details**: after every agent API call the page diffs the resume and lists what changed (added / removed / edited / layout / moved); clicking an entry opens a before-and-after dialog.
- **Export PDF dialog** (Ctrl+P): file name, paper size (A4 / Letter / 16K / B5 / A3), page count, color / grayscale, live thumbnail preview and clean print output with no watermark, badge or site footer.
- **Canvas-level PDF import**: page-by-page 1:1 layout restoration with element selection, drag, resize handles, multi-select, snapping guides, z-order and an inspector panel.
- **Template adaptation for imported resumes**: the original layout is inferred as an "original resume template" (`origin`); switching to any of the 29 built-in templates keeps the text and blocks, drops legacy shapes and refits the content to one page.
- **Local save history**: up to 5 auto-saved versions in `localStorage`, restorable from the timeline dialog.
- **Agent integration**: `window.Qingjian` API v3.2, Agent Skill (`skill/SKILL.md`), `llms.txt`, `resume.schema.json`, one-click "copy instructions for an agent" and an offline snapshot fallback.
- Two-column zone management: blocks can be dragged into and out of sidebars, with automatic placement when switching templates.

### Changed
- Rewrote the home page as a "one panel per screen" scroll experience with replayable entrance animations, reduced-motion support and mobile layouts down to 360 px.
- Repository republished as a complete project (site + README, scripts, preview images) through `npm run deploy`.

## 2026-12-19 · 2.0.0

### Added
- 29 print-style resume templates, free drag positioning, live editing of all resume sections and one-click template switching.
- Pure static deployment to GitHub Pages (`scripts/deploy.js` via the GitHub REST API, zero runtime dependencies).

## 2026-12-18 · 1.0.0

### Added
- Initial release: single-page resume editor with local-only storage.
