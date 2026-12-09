<div align="center">

# Toutiao Ops Suite

**面向 AI Agent 的今日头条多账号运营工具集**

把日常选题、排重、去 AI 味、微头条/文章发布、发布核验和作品数据诊断收进一套本地脚本，减少重复手工操作。

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.x%20Stdlib-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Playwright](https://img.shields.io/badge/Playwright-Stealth-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

[结构说明](#四层结构) · [工作流](#日常工作流) · [快速上手](#快速上手) · [命令速查](#命令与脚本速查) · [目录树](#目录结构) · [规则文档](#规则与文档) · [贡献](#开发与贡献)

</div>

---

## 这是什么

一套给 AI Agent（如 Claude Code、Cursor、WorkBuddy 等）或人自己在终端里直接跑的今日头条运营工具，包含两种用法：

1. **Agent Skill**：Agent 读取根目录 [SKILL.md](./SKILL.md)、[references/](./references/) 和 [ops-rules/](./ops-rules/)，按约定步骤执行选题、写稿检查、发布和复盘。
2. **独立 CLI + 配套脚本**：`cli/` 目录本身是独立的 npm 包 [`@openclaw-cn/toutiao-ops`](https://www.npmjs.com/package/@openclaw-cn/toutiao-ops)，不接 Agent 也能在命令行单独跑。

> [!NOTE]
> 这套工具里很多规则都是踩坑攒出来的：比如头条后台回执 `success` 但作品根本没入列、纯文字稿的 `imageList` 也是非空数组导致误判有图、同账号并发开两个浏览器会损坏 Profile 等。对应检查都已经写进脚本里，不用每次靠人记。

---

## 日常工作流

```mermaid
flowchart LR
    A["拉热点 / 选题信号<br/>inspiration / topic-signals"] --> B["排重与定图<br/>排重表 + shot-page / fetch_material"]
    B --> C["写稿与去AI味<br/>deai-promax + 朱雀启发式检查"]
    C --> D["发前红线检查<br/>lint-draft + 草稿箱归零"]
    D --> E["浏览器发布<br/>publish --content-file (带并发锁)"]
    E --> F["核验与数据诊断<br/>verify / fetch-all / analyze-works"]
    F --> G["台账登记<br/>排重表 + 配图台账"]
```

---

## 四层结构

| 层 | 目录 | 负责什么 | 说明 |
| :--- | :--- | :--- | :--- |
| **执行层** | [`cli/`](./cli/) | 账号登录、文章/视频/微头条发布、评论管理、数据拉取、发布核验 | 基于 Playwright 持久化会话，内置账号级 `.browser.lock` 并发锁，支持 `--content-file` 直读正文 |
| **脚本层** | [`scripts/`](./scripts/) | 全量作品拉取、作品状态诊断、发前文本校验、草稿检查、网页长截图、新闻抓图 | 路径统一读 `config.json`，不写死本机目录 |
| **写作层** | [`writing/deai-promax/`](./writing/deai-promax/) | 去 AI 味改写规范与朱雀五维启发式检查脚本 | 纯 Python 标准库，无第三方依赖，可随时替换 |
| **规则与模板** | [`ops-rules/`](./ops-rules/) & [`templates/`](./templates/) | 发布核验规矩、`vl` / `reviewInfo` 判定表、排重与配图纪律、空台账模板 | 随平台变化直接改文档，不必动代码 |

### 目前支持的能力

- **多账号会话**：按 `~/.toutiao-ops/accounts/<name>/` 独立隔离 Cookie 和浏览器数据，支持 QR 扫码登录、状态检测与账号切换。
- **内容发布**：文章（Markdown 富文本排版、封面、首发、合集、声明）、视频（封面、话题、可见性）、微头条（`--content-file` / `--content`、多图、话题、首发、声明）。
- **数据与诊断**：作品列表、粉丝画像、收益数据、单篇详情；`analyze-works.mjs` 自动算时均展现、近 12 篇中位点开率死线、封面判图和 `vl` + `reviewInfo.status=3` 三态。
- **选题与配图**：官方热点池、消息中心推流通知、站内外选题信号推荐、政府公示页锚点长截图、新闻正文图注就近抓图。
- **发前/发后核验**：`lint-draft.mjs` 检查字数/禁用标点/首句长度/话题双挂/禁词；`verify` 和 `toutiao-check-draft.mjs` 防止脏草稿叠稿和假成功。

---

## 快速上手

### 环境要求

- Node.js >= 20（`scripts/` 建议 >= 22）
- Python 3（仅去 AI 味自检和 `fetch_material.py` 抓图用，无需 `pip install`）
- Windows / macOS / Linux（首次扫码需要图形界面，后续可加 `--headless`）

### 安装与配置

```bash
# 1. 安装 CLI 依赖与 Chromium
cd cli && npm install && npx playwright install chromium && cd ..

# 2. 复制配置模板（留空字段全部走默认值，config.json 已在 .gitignore 中排除）
cp config.example.json config.json

# 3. 按需初始化本地台账
mkdir -p ledgers
cp templates/排重表.template.md ledgers/排重表.md
cp templates/配图使用台账.template.md ledgers/配图使用台账.md
```

如果只需要独立的 npm CLI：`npm install -g @openclaw-cn/toutiao-ops`

### 扫码登录

```bash
# 登录单个或多个账号
node cli/index.js --account n1 auth login
node cli/index.js --account n2 auth login

# 检查登录状态与已保存账号
node cli/index.js --account n1 auth check
node cli/index.js auth list
```

### 常用流程示例

```bash
# 1. 拉官方热点
node cli/index.js --account n1 inspiration --type hotspot

# 2. 截官方公示页表格 或 抓新闻实拍图
node scripts/shot-page.mjs "<官方页URL>" "media/policy.png" "补贴标准" 260
python scripts/fetch_material.py img "<新闻URL>" --keyword "现场" --download --prefix news

# 3. 去 AI 味检查 + 发前文本校验
python writing/deai-promax/scripts/zhuque_heuristic_check.py draft.txt
node scripts/lint-draft.mjs draft.txt

# 4. 发前查草稿箱 → 用 --content-file 发微头条（避开 Shell 引号和换行转义）
node scripts/toutiao-check-draft.mjs n1
node cli/index.js --account n1 publish weitoutiao \
  --content-file "draft.txt" \
  --images "media/policy.png" \
  --first-publish --declaration "个人观点"

# 5. 发后核验 + 拉全量快照做状态诊断
node cli/index.js --account n1 verify --content "正文关键词"
node scripts/toutiao-fetch-all.mjs n1
node scripts/analyze-works.mjs n1
```

---

## 命令与脚本速查

### CLI 命令（`node cli/index.js [--account <name>] <command>`）

| 命令 | 用途 | 详细文档 |
| :--- | :--- | :--- |
| `auth check / login / logout / list` | 登录检查、扫码登录、清除缓存、查看账号 | [`references/auth.md`](./references/auth.md) |
| `publish article` | 发图文文章（支持 Markdown 富文本、`--content-file`） | [`references/publish-article.md`](./references/publish-article.md) |
| `publish video` | 发视频（封面、话题、生成图文、可见性） | [`references/publish-video.md`](./references/publish-video.md) |
| `publish weitoutiao` | 发微头条（推荐 `--content-file`，兼容 `--content`） | [`references/publish-weitoutiao.md`](./references/publish-weitoutiao.md) |
| `content list` | 查看已发布作品列表 | [`references/content-manage.md`](./references/content-manage.md) |
| `comment list / reply / like` | 查评论（含子评论）、回复、点赞 | [`references/comment-manage.md`](./references/comment-manage.md) |
| `analytics works / fans / income / content-detail` | 作品、粉丝画像、收益与单篇详情 | [`references/analytics-works.md`](./references/analytics-works.md) |
| `inspiration` / `message-center` | 官方创作灵感、热点池与消息中心通知 | [`references/inspiration.md`](./references/inspiration.md) |
| `topic-signals` / `topic-recommend` | 站内外选题信号与加权排序推荐 | [`references/topic-recommend.md`](./references/topic-recommend.md) |
| `verify` | 发布后核验（草稿箱、入列、vl、重复检测） | [`references/verify.md`](./references/verify.md) |

### 配套脚本（`scripts/` & `writing/`）

| 命令 | 用途 | 说明 |
| :--- | :--- | :--- |
| `node scripts/lint-draft.mjs <稿> [--json]` | 发前文本检查（字数/顿号/全角引号/首句/话题/禁词） | 本地离线 |
| `node scripts/analyze-works.mjs <号\|JSON> [--json]` | 解析全量快照，算时均展现、死线和 vl+ri 三态 | 本地离线 |
| `node scripts/toutiao-fetch-all.mjs <号>` | 拉取账号全量作品 JSON（绕过首屏 10 条限制） | 只读 |
| `node scripts/toutiao-check-draft.mjs <号> [词]` | 查草稿箱是否归零及叠稿重复检测 | 只读 |
| `node scripts/toutiao-fetch-msg.mjs <号> [hot\|all]` | 抓取消息中心推流邀请与违规记录 | 只读 |
| `node scripts/probe-stats.mjs` / `probe-page-shot.mjs` | 管理页逐条数据与现场截图 | 只读 |
| `node scripts/shot-page.mjs` / `grab-article-img.mjs` | 公示页锚点长截图 / 懒加载正文配图抓取 | 只读 |
| `python scripts/fetch_material.py` | 提取新闻正文与按图注就近抓图 | 零依赖 |
| `python writing/deai-promax/scripts/zhuque_heuristic_check.py <稿>` | 朱雀五维启发式 AI 疑似度自检 | 零依赖 |

---

## 目录结构

```text
Toutiao-Ops-master/
├── SKILL.md                   # Agent 入口说明与工作流索引
├── config.example.json        # 路径配置模板（本地复制为 config.json，不入库）
├── cli/                       # 核心 CLI（npm 包 @openclaw-cn/toutiao-ops）
├── scripts/                   # 数据抓取、诊断分析、文本检查与抓图脚本
├── ops-rules/                 # 运营规则沉淀（发布核验 / 账号状态 / 排重 / 配图）
├── writing/deai-promax/       # 去 AI 味文档与启发式自检脚本
├── templates/                 # 排重表与配图使用台账模板
├── references/                # CLI 各子命令参数文档
├── examples/                  # 发布命令输入样例
├── docs/                      # 设计与变更说明
└── .github/workflows/         # CI 离线测试与发布工作流
```

<details>
<summary>展开查看 <code>cli/</code> 内部文件</summary>

```text
cli/
├── index.js                   # Commander 命令注册
├── package.json
├── src/
│   ├── browser.js             # 反检测启动、跨平台 Chromium 查找、账号级并发锁
│   ├── paths.js               # 运行时目录解析（TOUTIAO_OPS_HOME / config.json / ~/.toutiao-ops）
│   ├── auth.js / auth-guard.js
│   ├── publish-article.js / publish-video.js / publish-weitoutiao.js
│   ├── publish-verify.js      # 发布结果判定
│   ├── content-manage.js / comment-manage.js / analytics.js / inspiration.js
│   ├── works-api.js / message-center.js / verify.js
│   ├── compliance.js / topic-guard.js / pipeline.js
│   ├── topic-signals.js / topic-recommend.js / signals/
├── config/                    # 外置权重与核验参数
├── data/                      # 词表与域库模板（仅 *.example.json 入库）
└── test/                      # 离线冒烟测试（npm test）
```

</details>

---

## 规则与文档

- [发布与核验铁律.md](./ops-rules/发布与核验铁律.md) — 发布命令、四步核验、假成功/假失败处理、封面判图
- [账号状态判定.md](./ops-rules/账号状态判定.md) — `vl` 表、`reviewInfo.status=3` 三态、账号受限验证法、时均比较口径
- [选题与排重.md](./ops-rules/选题与排重.md) — 选题来源、四维排重、弹性死稿公式、正文格式要求
- [配图规范.md](./ops-rules/配图规范.md) — 先定图再写稿、取图方法、实测可用图源、30 天防撞图
- [deai-promax/SKILL.md](./writing/deai-promax/SKILL.md) — 朱雀五维对抗说明与改写规则

---

## 技术实现简述

- **发布与互动**：`playwright-extra` + `stealth`，持久化上下文保留真实指纹，逐字随机延迟输入并自动关掉后台弹窗。
- **并发保护**：同账号通过 `.browser.lock` 互斥（含 PID 存活判断和超时僵尸锁清理），防止多脚本并行把 Profile 写坏。
- **数据读取**：复用浏览器 Cookie 在页内 `fetch()` 拿结构化 JSON，图表数据从 React Fiber 树提取。
- **隐私隔离**：本地 `config.json`、Cookie、快照、下载素材和真实台账均被 `.gitignore` 排除，不随仓库分发。

---

## 开发与贡献

```bash
# 离线冒烟测试（不联网、不开浏览器）
cd cli && npm test

# Linux / macOS
make test && make check
```

相关文档：[AGENTS.md](./AGENTS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [SECURITY.md](./SECURITY.md) · [CHANGELOG.md](./CHANGELOG.md)

---

> [!CAUTION]
> **免责声明**：本工具通过浏览器自动化操作真实账号，可能违反平台服务条款，使用风险自负。请遵守平台规则与当地法律法规，切勿用于批量灌水或刷量。仓库内不含任何真实账号信息、Cookie 或会话数据。

## License

基于 [MIT License](./LICENSE) 开源，基于 [mf-yang/toutiao-ops](https://github.com/mf-yang/toutiao-ops) 二次开发。
