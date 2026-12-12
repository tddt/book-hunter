<div align="center">

# 书猎 · Book Hunter

**本地优先的多格式电子书管理与阅读器 —— 搜得到、导得进、读得舒服。**

*A local-first, multi-format ebook library and reader for desktop (Windows / macOS / Linux) and Android, with a home-grown typesetting engine.*

![version](https://img.shields.io/badge/version-2.3.1-blue.svg)
![platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android-42b883.svg)
![stack](https://img.shields.io/badge/Electron%2033%20%7C%20Vue%203%20%7C%20TypeScript-42b883.svg?logo=electron&logoColor=white)
[![license](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

[![Download](https://img.shields.io/badge/Download-2.3.1-b4482f.svg)](https://github.com/tddt/book-hunter/releases/tag/v2.3.1)
[![Android preview](https://img.shields.io/badge/Android-2.3.1%20preview-3DDC84.svg?logo=android&logoColor=white)](https://github.com/tddt/book-hunter/releases/tag/android-2.3.1-preview)
[![Website](https://img.shields.io/badge/Website-Project%20Page-42b883.svg)](https://tddt.github.io/book-hunter/)

</div>

---

> **项目速览 / At a glance**：书猎（Book Hunter）是一款 MIT 开源、本地优先的电子书管理与阅读器。桌面稳定版 2.3.1 覆盖 Windows / macOS / Linux，**Android 预览版已发布**（`android-2.3.1-preview`，与桌面共用同一套界面与自研阅读引擎）。EPUB / MOBI / AZW3 / PDF / TXT 导入时统一归一化为标准 EPUB，共用自研 CSS 多列排版引擎、可跳到命中页的全文检索，以及按段落对齐的正文内对照翻译。无需账号，数据全部保存在本地。鸿蒙 HarmonyOS NEXT 与 iOS 版本在路线图中、**尚未发布**；不支持 DRM。
>
> *A local-first, MIT-licensed ebook manager and reader. Stable desktop build 2.3.1 covers Windows, macOS and Linux; an Android preview APK is available and shares the same UI and home-grown typesetting engine. HarmonyOS NEXT and iOS builds are planned but not shipped. Five formats are normalised to standard EPUB and share one reading pipeline, page-accurate full-text search and inline paragraph-aligned translation. No account, no cloud, no DRM.*

| 关键事实 | 值 |
| :--- | :--- |
| 名称 / Name | 书猎 · Book Hunter（`tddt/book-hunter`） |
| 类别 | 本地优先的桌面电子书管理 / 阅读器（Electron） |
| 平台 | Windows x64（安装版 + 便携版）、macOS（Apple Silicon / Intel）、Linux x64（AppImage）；**Android 7+ APK 预览版** |
| 当前版本 | 桌面 2.3.1（2026-12-07）；Android 预览版 2.3.1 / versionCode 233（2026-12-12） |
| 规划中 | 鸿蒙 HarmonyOS NEXT（HAP）、iOS（iPhone / iPad）——**尚未发布** |
| 许可证 | MIT © 2026 tddt |
| 支持格式 | `.epub` `.mobi` `.azw3` `.pdf` `.txt`（另有多个 TXT 转 EPUB 工具） |
| 本地数据 | Windows `%APPDATA%\书猎\library\`；macOS `~/Library/Application Support/书猎/library/`；Linux `~/.config/书猎/library/`（备份此目录即可完整迁移） |
| 下载 | [桌面稳定版 v2.3.1](https://github.com/tddt/book-hunter/releases/tag/v2.3.1) · [Android 预览版](https://github.com/tddt/book-hunter/releases/tag/android-2.3.1-preview) · [全部发布](https://github.com/tddt/book-hunter/releases) |
| 项目主页 | [中文](https://tddt.github.io/book-hunter/) · [English](https://tddt.github.io/book-hunter/en/) |
| LLM 可读摘要 | [llms.txt](https://tddt.github.io/book-hunter/llms.txt) · [完整参考](https://tddt.github.io/book-hunter/llms-full.txt) |

书猎最初是一款面向桌面端的电子书管理工具，现已用 Capacitor 把同一套界面与阅读引擎带到 Android（预览版）。它把**书库整理、全文检索、沉浸式阅读、在线取书、对照翻译**收进一个本地应用：书和笔记都留在自己的磁盘上，不需要账号，也不依赖云端服务。

从 2.0 起，EPUB 之外还能直接导入 MOBI / AZW3 / PDF / TXT —— 所有非 EPUB 格式在导入时统一转成标准 EPUB 入库，因此**五种格式共用同一套排版、目录、进度、检索与标注能力**，不是五个各凑合一下的阅读器。

## 界面一览

![深色主题下的书架：封面墙、分类筛选与阅读进度](docs/screenshots/shelf-dark.jpg)

| 格式工具：多个 TXT 合并 / 单独转 EPUB | 窗口收窄到手机宽度（≤640px） |
| :---: | :---: |
| <img src="docs/screenshots/tools-dark.png" width="440" alt="格式工具界面"> | <img src="docs/screenshots/mobile-dark.jpg" width="205" alt="手机宽度响应式布局"> |

## ✨ 特性

- **五种格式，一套体验**：EPUB / MOBI / AZW3 / PDF / TXT 均可导入；支持单文件、多文件、整文件夹递归、窗口拖拽，以及双击 `.epub` 自动导入，SHA1 指纹去重。
- **自研排版引擎**：不依赖 `epub.js`。EPUB 解压 → 章节 HTML 清洗 → CSS 多列原生分页，版心居中、宽屏双页不裁字，真实页码与按字数加权的全书进度。
- **真·全文检索**：书名 / 作者 / 出版社 / 分类 / 标签走倒排索引（毫秒级），整本正文走可中断的流式扫描；命中片段能一键跳到**该命中所在的那一页**并高亮。
- **沉浸式阅读**：工具栏默认隐藏、鼠标移到屏幕边缘才浮现；5 套纸张主题、字号 / 行距 / 段距 / 版心宽度 / 页边距、翻页动画、目录、书签、5 色划线、笔记、书内搜索、全屏与快捷键，关闭重开自动回到上次位置。
- **正文内对照翻译**：译文按段落注入正文，与原文共用版心、字号、行距和翻页，而非挤在侧边小字抽屉里；支持原文 + 译文 / 仅译文 / 仅原文三态、15 种目标语言、第二对照语言、划词翻译，译文落盘缓存，离线可读。
- **在线取书**：聚合 Project Gutenberg / Gutendex / Standard Ebooks / Open Library / Internet Archive 五个公版书源，支持自定义 OPDS 目录与 EPUB 直链，首屏即可浏览各源热门榜；下载带进度、结构校验与自动去重。
- **整理与外观**：分类树、多标签、收藏、阅读状态、评分、网格 / 列表视图；浅色 / 深色 / 跟随系统三态主题，标题栏一键换肤，窗口收窄到 ≤640px 自动切换底部标签栏的响应式布局。
- **启动屏与容错**：独立启动窗口展示真实初始化阶段，渲染层错误边界与全局异常条保证出错不白屏，`F1` / `?` 打开帮助、快捷键与诊断信息。

<details>
<summary><b>格式工具与转换细节</b></summary>

多个 TXT 可「合并成一本」（每个文件为卷、文件内章节为二级目录）或「每本单独生成」；自动识别 UTF-8 BOM / UTF-16 LE·BE / 严格 UTF-8 / GB18030，识别「第 X 章 / 卷 / 回 / 节」标题，无标题文本按字数分节且首章前的简介保留为「开篇」。同名产物自动加 `_2`、`_3`，**不覆盖**已有文件。所有生成的 EPUB 都会回喂解析器做结构自校验，绝不写出「能写不能读」的文件。

</details>

## 📦 支持格式

| 格式 | 导入 | 说明 |
| :--- | :---: | :--- |
| `.epub` | ✅ | 原生字节入库；EPUB2 NCX / EPUB3 NAV 均支持 |
| `.mobi` `.azw3` | ✅ | MOBI6 / KF8 双入口自动回退；**不支持 DRM 与 KFX** |
| `.pdf` | ✅ | 抽取文本层；**扫描版需先 OCR**，不保留原版式 |
| `.txt` | ✅ | 编码自动识别、章节切分；纯文本无图片 |
| 多个 `.txt` → `.epub` | 🛠️ | 内置格式工具，产物可一键导入书架 |

`.azw` / `.kf8` / `.prc` 别名同样接受。安装包**只关联 `.epub`**，不抢占系统里 PDF / TXT 的默认打开方式。

## 🚀 快速开始

### 直接安装（推荐）

到 [Releases](https://github.com/tddt/book-hunter/releases/tag/v2.3.1) 下载预编译安装包，页面附 SHA256 供校验：

| 文件 | 说明 |
| :--- | :--- |
| `ShuLie-Setup-2.3.1-x64.exe` | Windows 安装版，自动注册 `.epub` 文件关联 |
| `ShuLie-Portable-2.3.1-x64.exe` | Windows 便携版，不写注册表，放到任意目录即可运行 |
| `ShuLie-2.3.1-arm64.dmg` / `ShuLie-2.3.1-x64.dmg` | macOS 安装包（Apple Silicon / Intel）；同版本另有 `.zip` |
| `ShuLie-2.3.1-x86_64.AppImage` | Linux x64 免安装，需系统支持 FUSE |
| `ShuLie-2.3.1-android-debug.apk` | **Android 7+ 预览版**（[单独发布](https://github.com/tddt/book-hunter/releases/tag/android-2.3.1-preview)），需允许「未知来源」安装 |

> 桌面稳定版固定在 [v2.3.1](https://github.com/tddt/book-hunter/releases/tag/v2.3.1)，Android 预览版单独发在 [android-2.3.1-preview](https://github.com/tddt/book-hunter/releases/tag/android-2.3.1-preview)：两者共用同一代码基线，安装与限制见下方「Android 版」章节。

> macOS 包未签名 / 未公证，首次打开需右键 → 打开，或执行 `xattr -d com.apple.quarantine <app>`。

> 若安装版被本机安全软件误拦，可改用便携版，或把整个目录复制到项目路径之外再运行。

### 从源码构建

环境要求：**Node.js 20+**、**pnpm 9+**。各平台在对应系统上打包：Windows 用 `pnpm dist:win`，macOS / Linux 用 `pnpm exec electron-builder --mac` / `--linux`；正式发布由 GitHub Actions 在三种原生 runner 上构建。仓库内 `.npmrc` 已配置国内镜像。

```bash
pnpm install          # 安装依赖
pnpm dev              # 开发运行（热更新）

pnpm typecheck        # 类型检查
pnpm build            # 构建 main / preload / renderer 三层
pnpm dist:dir         # 产出免安装目录 dist/*-unpacked（当前平台）
pnpm dist:win         # 产出 NSIS 安装版 + 便携版 exe
```

Windows 下数据保存在本地 `%APPDATA%\书猎\library\`，macOS / Linux 对应 Electron 的 `userData/library`：书目、进度、书签、笔记、译文缓存都在这里，**备份整个 `library` 目录即可完整迁移**。删除书籍默认只移除书库记录，不动原文件。

## 📱 Android 版（预览）

Android 版不是重写：用 **Capacitor 8** 做原生壳，把桌面 `src/renderer/**`（Vue 3 + 自研 `NativeReaderEngine`）与 `src/main/**` 的领域服务通过 Vite alias 原样编译进 WebView；`node:fs` / `node:crypto` / Electron IPC 换成 IndexedDB 虚拟文件系统、WebCrypto 与同进程桥。`window.api` 契约形状不变，桌面与移动端共用一条阅读链路，源码没有分叉。

| 项 | 值 |
| :--- | :--- |
| 下载 | [`ShuLie-2.3.1-android-debug.apk`](https://github.com/tddt/book-hunter/releases/tag/android-2.3.1-preview) |
| 版本 | `versionName 2.3.1` / `versionCode 233`，minSdk 24（Android 7+） |
| 签名 | 固定公开 debug keystore；后续 CI 产物可直接覆盖安装，不丢书库 |
| 数据 | 应用私有 IndexedDB，与桌面版书库**各自独立**，暂不互通 |
| 构建 | `cd apps/android && npm ci && npm run sync && npm run apk:debug`（需 JDK 21 + Android SDK Platform 36） |

安装：下载 APK → 系统提示时允许「未知来源」→ 安装。**若手机上装的是最早的随机签名包，需先卸载一次**；之后所有 CI 产物同签名，可直接覆盖。

**已具备**：EPUB / TXT 导入与解析、本地书库与全文检索、自研 CSS 多列分页、**触控左右滑动翻页**、点按热区翻页、**阅读页全屏**、划线与笔记、5 套纸张主题、浅色 / 深色三态、底部标签栏窄屏布局。

**预览期已知边界**：

- debug 自签名包，未上架应用商店，暂无 release 签名与自动更新通道；
- 在线取书与翻译走 WebView `fetch`，受 CORS 限制，需接原生 HTTP 转发后才稳定；
- PDF / MOBI / AZW3 转码在移动端降级，请先用桌面版转成 EPUB 再导入；
- 系统状态栏 / 手势条尚未做原生沉浸式适配；未做全机型真机回归。

CI 由独立的 [`.github/workflows/android.yml`](.github/workflows/android.yml) 在 ubuntu-latest 上产出 debug APK，不触碰桌面发布流水线。

## 🏗 架构一览

| 层 | 选型 | 关键点 |
| :--- | :--- | :--- |
| 桌面壳 | Electron 33 + electron-vite | main / preload / renderer 三层独立打包 |
| 界面 | Vue 3 + TypeScript + Pinia | `file://` 下用 hash 路由；状态集中在 store |
| 阅读渲染 | 自研 `NativeReaderEngine` | CSS 多列分页，完全掌控中文排版与进度模型 |
| 存储检索 | 原子 JSON + MiniSearch | 千本以内够用，**零原生模块**，避开 node-gyp |
| 多格式 | `NormalizedBook` → `buildEpub()` | 阅读器只认标准 EPUB，新增格式不动阅读链路 |
| 网络 | 主进程 `fetch` + 适配器注册表 | CSP 不放行外部 `connect-src`，换书源 / 换翻译通道只改一处 |
| 移动壳 | Capacitor 8（Android / System WebView） | Vite alias 把 `node:*` / `electron` 换成浏览器实现，桌面服务与阅读引擎原样复用；独立 `apps/android/` 工程 |

```
src/
├── shared/      领域模型 · 强类型 IPC 契约 · 格式清单
├── main/        生命周期 · 领域服务 · 格式适配 · 在线/翻译基础设施
├── preload/     contextBridge 白名单
└── renderer/    Vue 界面 · 自研阅读引擎 · 浅/深设计系统
scripts/         Windows 打包加固 · 三平台图标生成
apps/android/    Capacitor 原生壳 · 浏览器适配层 · CI 出包（桌面源码不分叉）
docs/            开发与设计文档 · 界面截图 · 项目主页源码
```

仓储、索引、扫描器、解析器、阅读引擎、书源与翻译通道都面向接口编程，替换实现只需调整 `src/main/container.ts` 与适配器注册表；书库上万本时可把仓储换成 SQLite + FTS5，上层服务与 IPC 不用动。完整取舍、目录树与版本演进见 **[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md)**。

<details>
<summary><b>已知边界</b></summary>

- 为保证版心统一，不加载 EPUB 原书样式表；特殊诗歌 / 表格排版会退化为通用排版。
- PDF 只抽文本层、不做 OCR；非 EPUB 转换后保留文字 / 图片 / 目录，不保留原版式。
- 在线取书只处理最终返回真实 EPUB 字节流的链接；需登录、付费墙、DRM 或强反爬的站点不在支持范围。
- 内置公版书源以英文书为主；免费翻译公共通道有额度与频率限制，可用自建 LibreTranslate 端点替代。
- Android 预览版与桌面版书库各自独立，暂无跨端同步；鸿蒙 / iOS 版本**尚未发布**（见路线图）。Android 端在线取书、翻译与 PDF / MOBI / AZW3 转码仍有降级，详见「Android 版」章节。

</details>

## 🗺 路线图

- [x] 发布 GitHub Release 预编译安装包（v2.3.0，Windows）
- [x] 支持 macOS 与 Linux 预编译包（v2.3.1，GitHub Actions 原生构建）
- [x] **Android 预览版**（Capacitor 8，共用桌面渲染层与自研阅读引擎；触控滑动翻页、阅读页全屏）
- [ ] **鸿蒙 HarmonyOS NEXT（HAP）**：CPF-Ionic / `@capacitor-ohos` + ArkWeb + DevEco / hvigorw，真机证书与 AGC 上架
- [ ] **iOS（iPhone / iPad）**：Capacitor iOS 壳 + Xcode 构建与签名，复用同一份 Web 产物
- [ ] Android 正式版：release 签名、原生 HTTP 转发（解决在线取书 / 翻译 CORS）、PDF / MOBI 转码、系统栏沉浸、商店上架
- [ ] 书库一键备份与恢复、迁移向导（含跨端导入）
- [ ] 125% / 150% / 200% 系统缩放与多显示器 DPI 专项回归
- [ ] 代码签名与自动更新通道
- [ ] 结构化本地日志轮转、崩溃后恢复上次阅读位置
- [ ] 万本级虚拟列表与 SQLite + FTS5 可选后端

## 🤝 参与贡献

欢迎提 Issue 反馈问题或建议，也欢迎 PR。提交前请至少跑一次 `pnpm typecheck`，并尽量在描述里说明「改动前的行为 / 改动后的行为 / 怎么验证」。

有几条项目原则希望一起守住：**不影响现有功能**、**改排版先读懂分页几何**、**IPC 参数一律走 `api.ts`**（Vue Proxy 跨 `contextBridge` 会抛 `An object could not be cloned`）、**不接盗版源、不绕过 DRM 或付费墙**。相关根因与实现细节都在 [开发文档](docs/DEVELOPMENT.md) 里。

## 🙏 致谢与合规

- 构建与运行时：Electron、electron-vite、Vue 3、TypeScript、Pinia、Vite、JSZip、MiniSearch、pdfjs-dist、@lingo-reader/mobi-parser；Android 端另用 Capacitor 8、@noble/hashes。
- 公版书源：Project Gutenberg、Gutendex、Standard Ebooks、Open Library、Internet Archive，以及用户自行接入的 OPDS 目录。
- 翻译通道：TranSmart、Bing、MyMemory、Google gtx（默认关闭）、自建 LibreTranslate。仅使用面向公众免费开放、无需 API Key 的接口，用于个人阅读的低频翻译；译文质量与可用性由各服务方决定，请遵守其条款与频率限制。

在线取书**只收录公有领域或明确免费授权的内容**，翻译功能不伪造付费凭证、不绕过鉴权。

## 📄 许可证

[MIT](LICENSE) © 2026 tddt
