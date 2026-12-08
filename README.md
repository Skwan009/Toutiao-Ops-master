<div align="center">

# 📰 头条号运营大师 · Toutiao Ops Suite

**面向 AI Agent 的今日头条全流程半自动运营套件**

从「热点选题 → 排重定图 → 去 AI 味写稿 → 红线预检 → 浏览器发布 → 四步核验 → 数据诊断」的完整闭环

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Python](https://img.shields.io/badge/Python-3.x%20(Stdlib%20Only)-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Playwright](https://img.shields.io/badge/Playwright-Stealth%20Automation-2EAD33?logo=playwright&logoColor=white)](https://playwright.dev/)
[![Agent Skill](https://img.shields.io/badge/Agent%20Skill-Ready-6366F1)](#仓库结构)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)

[核心能力](#-核心能力与四层架构) · [运营闭环](#-半自动运营闭环) · [快速开始](#-快速开始) · [命令与脚本速查](#-命令与脚本速查) · [仓库结构](#-仓库结构) · [运营铁律](#-运营规则与参考文档) · [参与贡献](#-参与贡献)

</div>

---

## ✨ 项目定位

本项目同时承载两种形态，共用一套代码与配置：

1. **AI Agent 运营技能包（Skill）**：遵循 [Agent Skill 规范](https://clawd.org.cn/tools/creating-skills.md)。Agent 读取根目录 [SKILL.md](./SKILL.md) 与 [references/](./references/)、[ops-rules/](./ops-rules/)，即可在对话中半自动代理完成多账号日常运营。
2. **独立 CLI & 配套脚本库**：`cli/` 目录同时是一个独立的 npm 包 [`@openclaw-cn/toutiao-ops`](https://www.npmjs.com/package/@openclaw-cn/toutiao-ops)，配合 `scripts/` 与 `writing/` 脱离 Agent 亦可直接命令行调用。

> [!TIP]
> **核心设计理念**：把「选题 → 写稿 → 发布 → 核验 → 复盘」的重复劳动自动化，把实战踩坑换来的平台判定规则（假成功/假失败、`vl` 与 `reviewInfo.status=3` 三态、封面判图陷阱、去 AI 味五维逆向）沉淀为**机器可执行的硬纪律**。

---

## 🔄 半自动运营闭环

```mermaid
flowchart LR
    A["1. 热点与信号<br/>inspiration / topic-signals"] --> B["2. 排重与定图<br/>排重表 + shot-page / fetch_material"]
    B --> C["3. 去AI味写稿<br/>deai-promax + 朱雀自检"]
    C --> D["4. 发前红线校验<br/>lint-draft + 草稿归零检查"]
    D --> E["5. 模拟真人发布<br/>publish --content-file (并发锁)"]
    E --> F["6. 四步核验与诊断<br/>verify / fetch-all / analyze-works"]
    F --> G["7. 复盘与台账沉淀<br/>排重表 + 配图台账"]
```

---

## 🧩 核心能力与四层架构

| 层级 | 目录 | 核心职责 | 亮点特性 |
| :--- | :--- | :--- | :--- |
| **执行层** | [`cli/`](./cli/) | 多账号会话、文章/视频/微头条发布、评论互动、数据分析、核验 | 浏览器反检测、**进程级 Profile 并发锁**、`--content-file` 防转义、失败闭环核验 |
| **扩展脚本层** | [`scripts/`](./scripts/) | 全量作品抓取、自动诊断、发前静态校验、草稿检查、官方页截图、新闻抓图 | 零硬编码统一走 `config.json`；内置 `analyze-works.mjs` 与 `lint-draft.mjs` |
| **写作引擎层** | [`writing/deai-promax/`](./writing/deai-promax/) | 去 AI 味五层爆破规范 + 朱雀五维逆向启发式自检 | 纯 Python 标准库零依赖，可独立替换 |
| **规则与模板层** | [`ops-rules/`](./ops-rules/) & [`templates/`](./templates/) | 发布核验铁律、账号受限判定、选题排重、配图规范、空台账模板 | 全部源自真实运营实证，开箱即用 |

### 功能覆盖全景

| 模块 | 覆盖能力 |
| :--- | :--- |
| **多账号管理** | 独立浏览器上下文隔离（`~/.toutiao-ops/accounts/<name>/`）、QR 扫码登录、会话持久化、进程级并发锁 |
| **内容发布** | 文章（Markdown 富文本排版/封面/首发/合集/声明）、视频（封面/话题/生成图文/可见性）、微头条（`--content-file`/多图/话题/首发/声明） |
| **内容与互动** | 作品列表拉取、评论列表（含子评论）、回复评论、点赞评论 |
| **数据与诊断** | 作品/粉丝画像/收益/单篇详情、全量快照自动诊断（时均展现、近 12 篇弹性死线、`vl` + `reviewInfo.status=3` 三态） |
| **选题与素材** | 官方热点池、消息中心推送、站内外选题信号与加权推荐、官方公示页长截图、新闻图注就近抓取 |
| **质量与风控** | 发前静态红线校验（字数/禁标点/首句/话题双挂/禁词）、草稿箱叠稿检测、发布后四步核验、去 AI 味五层改写 |

---

## 🚀 快速开始

### 1. 环境要求

- **Node.js** >= 20（`scripts/` 推荐 >= 22）
- **Python 3**（仅去 AI 味自检与新闻抓图用，零第三方依赖）
- **操作系统**：Windows / macOS / Linux（首次扫码登录需有图形界面，后续支持 `--headless`）

### 2. 安装与初始化

```bash
# 1. 安装 CLI 依赖与 Chromium 浏览器
cd cli && npm install && npx playwright install chromium && cd ..

# 2. 复制统一配置模板（按需填写，留空全部走默认值）
cp config.example.json config.json

# 3. 初始化本地运营台账（不入 Git）
mkdir -p ledgers
cp templates/排重表.template.md ledgers/排重表.md
cp templates/配图使用台账.template.md ledgers/配图使用台账.md
```

> 如仅作为独立 npm 包使用，可直接执行：`npm install -g @openclaw-cn/toutiao-ops`

### 3. 多账号扫码登录

```bash
# 登录默认账号或指定多账号（如 n1 / n2）
node cli/index.js --account n1 auth login
node cli/index.js --account n2 auth login

# 检查登录状态与已保存账号列表
node cli/index.js --account n1 auth check
node cli/index.js auth list
```

### 4. 日常半自动运营流水线示例

```bash
# ① 拉取官方热点池
node cli/index.js --account n1 inspiration --type hotspot

# ② 抓取官方公示页表格截图 或 新闻实拍配图
node scripts/shot-page.mjs "<官方公示URL>" "media/policy.png" "补贴标准" 260
python scripts/fetch_material.py img "<新闻URL>" --keyword "现场" --download --prefix news

# ③ 去 AI 味自检 + 发前红线静态校验
python writing/deai-promax/scripts/zhuque_heuristic_check.py draft.txt
node scripts/lint-draft.mjs draft.txt

# ④ 发前查草稿箱归零 → 使用 --content-file 安全发布微头条
node scripts/toutiao-check-draft.mjs n1
node cli/index.js --account n1 publish weitoutiao \
  --content-file "draft.txt" \
  --images "media/policy.png" \
  --first-publish --declaration "个人观点"

# ⑤ 发后核验 + 拉全量快照并自动诊断账号/作品状态
node cli/index.js --account n1 verify --content "正文关键词"
node scripts/toutiao-fetch-all.mjs n1
node scripts/analyze-works.mjs n1
```

---

## 📋 命令与脚本速查

### 核心 CLI 命令（`node cli/index.js [--account <name>] <command>`）

| 命令 | 说明 | 文档 |
| :--- | :--- | :--- |
| `auth check / login / logout / list` | 登录态检测、扫码登录、清除缓存、查看账号 | [`references/auth.md`](./references/auth.md) |
| `publish article` | 发布图文文章（Markdown 富文本排版、`--content-file`） | [`references/publish-article.md`](./references/publish-article.md) |
| `publish video` | 发布视频（封面/话题/生成图文/可见性） | [`references/publish-video.md`](./references/publish-video.md) |
| `publish weitoutiao` | 发布微头条（推荐 `--content-file`，兼容 `--content`） | [`references/publish-weitoutiao.md`](./references/publish-weitoutiao.md) |
| `content list` | 查看已发布作品列表 | [`references/content-manage.md`](./references/content-manage.md) |
| `comment list / reply / like` | 评论拉取（含子评论）、回复与点赞 | [`references/comment-manage.md`](./references/comment-manage.md) |
| `analytics works / fans / income / content-detail` | 作品、粉丝画像、收益及单篇详细数据 | [`references/analytics-works.md`](./references/analytics-works.md) |
| `inspiration` / `message-center` | 官方创作灵感、热点池与消息中心推送 | [`references/inspiration.md`](./references/inspiration.md) |
| `topic-signals` / `topic-recommend` | 站内外选题信号聚合与加权推荐 | [`references/topic-recommend.md`](./references/topic-recommend.md) |
| `verify` | 发布后四步核验（草稿/入列/vl/重复检测） | [`references/verify.md`](./references/verify.md) |

### 套件扩展脚本（`scripts/` & `writing/`）

| 脚本 | 用途 | 性质 |
| :--- | :--- | :--- |
| `node scripts/lint-draft.mjs <稿> [--json]` | 发前静态红线校验（字数/顿号/全角引号/首句/话题双挂/禁词） | 只读 / 离线 |
| `node scripts/analyze-works.mjs <号\|JSON> [--json]` | 全量作品自动诊断（时均展现、弹性死线、vl+ri 三态、封面判图） | 只读 / 离线 |
| `node scripts/toutiao-fetch-all.mjs <号>` | 突破首屏限制拉取全量作品原始快照 | 只读 |
| `node scripts/toutiao-check-draft.mjs <号> [词]` | 草稿箱归零检查与叠稿重复内容预警 | 只读 |
| `node scripts/toutiao-fetch-msg.mjs <号> [hot\|all]` | 消息中心推流邀请/违规通知抓取 | 只读 |
| `node scripts/probe-stats.mjs` / `probe-page-shot.mjs` | 管理页逐条数据与现场截图取证 | 只读 |
| `node scripts/shot-page.mjs` / `grab-article-img.mjs` | 官方公示页锚点长截图 / 懒加载正文配图抓取 | 只读 |
| `python scripts/fetch_material.py` | 零依赖新闻正文提取与图注就近抓图 | 只读 |
| `python writing/deai-promax/scripts/zhuque_heuristic_check.py <稿>` | 朱雀五维启发式 AI 疑似度自检 | 只读 / 离线 |

---

## 📁 仓库结构

```text
Toutiao-Ops-master/
├── SKILL.md                   # Agent 技能总入口（元数据 + 命令与扩展层索引）
├── config.example.json        # 统一路径配置模板（本地复制为 config.json，已 gitignore）
├── cli/                       # 核心 CLI（同时为 npm 包 @openclaw-cn/toutiao-ops）
├── scripts/                   # 运营扩展脚本（全量抓取 / 自动诊断 / 红线校验 / 截图抓图）
├── ops-rules/                 # 实战运营纪律沉淀（发布铁律 / 账号诊断 / 排重 / 配图）
├── writing/deai-promax/       # 去 AI 味写作引擎（五层爆破规范 + 朱雀自检脚本）
├── templates/                 # 开箱即用台账模板（排重表、配图使用台账）
├── references/                # CLI 各子命令详细参数文档
├── examples/                  # 发布类命令输入样例
├── docs/                      # 设计与决策文档
└── .github/workflows/         # CI（离线冒烟测试）与自动发布工作流
```

<details>
<summary>📂 点击展开 <code>cli/</code> 内部模块详情</summary>

```text
cli/
├── index.js                   # Commander 命令注册入口
├── package.json
├── src/
│   ├── browser.js             # 浏览器反检测、跨平台 Chromium 解析、进程级 Profile 并发锁
│   ├── paths.js               # 运行时目录统一入口（TOUTIAO_OPS_HOME / config.json / ~/.toutiao-ops）
│   ├── auth.js / auth-guard.js
│   ├── publish-article.js / publish-video.js / publish-weitoutiao.js
│   ├── publish-verify.js      # 发布结果闭环判定（三发布模块共用）
│   ├── content-manage.js / comment-manage.js / analytics.js / inspiration.js
│   ├── works-api.js / message-center.js / verify.js
│   ├── compliance.js / topic-guard.js / pipeline.js
│   ├── topic-signals.js / topic-recommend.js / signals/
├── config/                    # 外置权重、漏斗与核验参数
├── data/                      # 词表与域库模板（仅 *.example.json 入库）
└── test/                      # 离线冒烟测试（npm test）
```

</details>

---

## 📚 运营规则与参考文档

| 文档 | 内容摘要 |
| :--- | :--- |
| [发布与核验铁律.md](./ops-rules/发布与核验铁律.md) | 发布命令模板、四步核验、假成功/假失败处置、封面判图铁律 |
| [账号状态判定.md](./ops-rules/账号状态判定.md) | `vl` 速查表、`reviewInfo.status=3` 三态判定、账号受限唯一验证法、跨稿时均比较 |
| [选题与排重.md](./ops-rules/选题与排重.md) | 选题来源、四维排重红线、弹性死稿公式、写稿格式硬规矩 |
| [配图规范.md](./ops-rules/配图规范.md) | 先定图再写稿铁律、三大取图法、可靠图源清单、30 天图重管控 |
| [deai-promax/SKILL.md](./writing/deai-promax/SKILL.md) | 朱雀五维对抗映射、五层爆破法与 24 种 AI 模式清扫清单 |

---

## 🛡️ 技术方案与反检测机制

| 操作类型 | 实现方式 | 工程保障 |
| :--- | :--- | :--- |
| **内容发布 / 评论互动** | `playwright-extra` + `stealth` 浏览器自动化 | 持久化上下文保留真实指纹、逐字随机延迟输入、自动清理弹窗与权限遮挡 |
| **多任务并发保护** | 账号级 `.browser.lock` 文件锁 | 防止同账号多脚本并行导致 Profile 损坏，含 PID 存活校验与僵尸锁自动回收 |
| **数据读取 / 图表提取** | 浏览器内 `fetch()` 复用 Cookie + React Fiber 提取 | 避免直接构造签名接口触发风控，输出结构化 JSON |
| **隐私与数据隔离** | 运行时产物全部外置 | Cookie、会话、快照、素材与真实台账均在 `.gitignore` 中隔离，绝不进入仓库 |

---

## 🤝 开发与参与贡献

```bash
# 离线冒烟测试（不联网、不启动浏览器）
cd cli && npm test

# Linux / macOS 快捷命令
make test && make check
```

- 开发规范与架构约定：[AGENTS.md](./AGENTS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md)
- 安全策略与漏洞反馈：[SECURITY.md](./SECURITY.md)
- 版本变更记录：[CHANGELOG.md](./CHANGELOG.md)

---

> [!CAUTION]
> **免责声明**：本项目通过浏览器自动化操作真实账号，可能违反平台服务条款，**使用风险自负**。请严格遵守平台规则与当地法律法规，切勿用于批量灌水、刷量或任何违规用途。本仓库不包含任何真实账号标识、Cookie 或会话数据。

## 📄 License

本项目基于 [MIT License](./LICENSE) 开源，基于 [mf-yang/toutiao-ops](https://github.com/mf-yang/toutiao-ops) 二次开发与扩展。
