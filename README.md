# agent-management-master

基于 Egg.js 的 **主 Agent 多方案平台**：支持 Pi、LangChain、Loop、ReAct 等执行方案可扩展注册；业务通过 **轻量 Skill 插件**（配置 + callbacks）接入。

- 设计：[`docs-design/主应用开发设计.md`](docs-design/主应用开发设计.md)
- 开发方案：[`docs-design/主应用完整开发方案.md`](docs-design/主应用完整开发方案.md)
- Agent 方案文档：[`docs/schemes/README.md`](docs/schemes/README.md)
- 对外 API：[`docs/api/README.md`](docs/api/README.md)
- 本地部署：[`deploy/README.md`](deploy/README.md)

**范围**：仅 Agent + BFF 服务层。不含前端；`fitness-agent` / `cartoon-agent` 仅作技术参考。

## 快速开始

### 本地开发（npm）

```bash
cp .env.example .env
npm install
npm run dev          # http://127.0.0.1:4001
npm run selftest:all
```

### 本地 Docker（推荐联调 / 接近生产）

```bash
cp .env.example .env
cd deploy && npm link
agentm local                  # 仅 agent-server，LLM 走本机 Ollama（默认，轻量）
agentm local:full             # 含 postgres
agentm local:dev              # plugins 可写，改 Skill 无需 rebuild
agentm local:pull-model       # 在本机或容器内拉模型
agentm local:smoke
```

无本机 Ollama 时：`agentm local:docker-ollama`（会拉取 ollama 镜像，较慢）

未 link：`npm run docker:local`

详见 [`deploy/README.md`](deploy/README.md)、[`deploy/OPERATIONS.md`](deploy/OPERATIONS.md)。

## 主要 API

完整契约见 [`docs/api/README.md`](docs/api/README.md)。

| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/health` | 存活探针 |
| GET | `/ready` | 就绪探针 |
| GET | `/api/schemes` | 已注册 Agent 方案 |
| GET | `/api/plugins` | 已加载 Skill（含 dbTables、hasSkillDoc） |
| GET | `/api/plugins/:name/skill-doc` | Skill 的 SKILL.md 全文 |
| GET | `/api/llm/profiles` | 文本 LLM catalog |
| GET | `/api/media/profiles` | 多模态（图片/视频）catalog |
| POST | `/api/media/generate` | 出图/出视频 |
| GET | `/api/memory` | 已启用记忆的 Skill |
| GET | `/api/memory/:skillName` | 读取记忆 |
| POST | `/api/memory/:skillName/append` | 追加记忆 |
| GET | `/api/skills/weather?city=上海` | LangChain 天气 Skill |
| POST | `/api/skills/note/chat` | Pi 记事对话 |
| POST | `/api/skills/note/chat/stream` | Pi 对话 SSE 流式 |
| POST | `/api/skills/research` | Loop 多步调研 |
| POST | `/api/skills/qa` | ReAct 工具问答 |
| POST | `/api/skills/:name/invoke` | 显式调用 Skill |

## 目录

```
app/lib/schemes/   # Agent 方案实现（pi / langchain / loop / react）
app/lib/llm/       # LLM catalog + 三级优先级解析
app/service/       # PluginManager、SkillInvoke、RouteManager
plugins/           # Skill 插件（note / weather / research / qa 示例）
docs/schemes/      # 各方案说明文档
```

## 新增 Skill

新 Skill、新 Agent 方案都写在本仓库，不另建插件仓库。

1. 在 `plugins/{name}-skill/` 创建：
   - `index.js` — 声明 `scheme`、`routes`、`dbTables`、`callbacks`
   - `SKILL.md` — 用途、执行动作、入参/出参、落库规则（平台启动时会解析）
   - `db/init.sql` — 与 `dbTables` 对应的建表脚本（启动时自动执行）
   - `db/migrations/*.sql` — 已有库增量变更（可选）
2. 重启 `npm run dev`（自动扫描、校验 schema 差异并同步表结构）

启动时会自动：执行 DDL、补列、删除代码中已移除的孤儿表（不删行数据）。详见 `.cursor/rules/database-schema-sync.mdc`。

本地数据库默认 SQLite：`data/agent.sqlite`（见 `.env.example` 的 `SQLITE_PATH`）。

## Skill 插件一览

| Skill | 用途 | 适用项目 |
|-------|------|----------|
| **testgen-skill** | 测试用例/配置 JSON 生成、估算 | testgen-sub、fitness-agent |
| **fitness-config-skill** | 按模板生成 ft_run 配置草稿 | testgen-sub（fitness-agent 各 TS 模板） |
| **fitness-sample-skill** | 样本集/矩阵/对抗集生成 | testgen-sub（TS-04-SET、TS-07-NEG 等） |
| **fitness-judge-skill** | 语义 judge / explain / pre_review / summary | testgen-sub（TS-10-MAN、E6 LLM Judge） |
| **fitness-observation-match-skill** | 期望观测 vs API 响应文案比对 | testgen-sub（**TPL-API-CTX** 内容验证） |
| **fitness-explore-skill** | 探索式多步链路规划 | testgen-sub（TS-05 + agent_hook.explore） |
| **api-template-skill** | 接口模板生成与维护 | testgen-sub 接口模板管理 |
| **ops-project-skill** | 扫描本地路径生成运维项目配置（目录/路由/总览+分流程） | ops-sub |
| **ops-deploy-skill** | 部署合同。真正执行在 ops-sub BFF | ops-sub |
| **novel-brainstorm-skill** | 书名、立意、人物火花 | novel-sub |
| **novel-orchestrator-skill** | 按缺口产出计划，不写正文 | novel-sub |
| **novel-writer-skill** | 设定、大纲、章节与单章正文的结构化 patch。上下文可带术语、人物外貌和风格预设 | novel-sub |
| **novel-review-skill** | 一致性补充，只返回 findings，不写库 | novel-sub |
| **cartoon-novel-script-skill** | 把一章小说原文收成可拍剧本，不拆场次 | cartoon-sub |
| **cartoon-script-skill** | 把章节整理成生产剧本。故事包和本地文案不能同时传入 | cartoon-sub |
| **cartoon-storyboard-skill** | 拆生产分镜 | cartoon-sub |
| **cartoon-prompt-skill** | 写画面提示词，不改节点图 | cartoon-sub |
| **cartoon-dense-prompt-skill** | 高密度画面提示词，写满姿态和姿态导致的身体变化 | cartoon-sub |
| **cartoon-av-prompt-skill** | AV 项目里描述了性爱的镜头才收口视频正文 | cartoon-sub |
| **cartoon-fitness-prompt-skill** | 健身专题收口视频提示词，把已有动作写成可跟练的姿态路径 | cartoon-sub |
| **cartoon-asset-profile-skill** | 按一章正文抽出人物和场景的基础描述，不生图 | cartoon-sub |
| **cartoon-asset-skill** | 建议绑定已有资产 | cartoon-sub |
| **cartoon-asset-desc-skill** | 按项目画风写一条可生图的资产描述。生产设定图走这一条 | cartoon-sub |
| **cartoon-asset-sheet-skill** | 旧设定总图提示词。生产默认已停用，目录保留给手工补图和旧调用 | cartoon-sub |
| **cartoon-voice-skill** | 配音时间轴建议，不返回音频。页面尚未接入出声，节点默认关闭 | cartoon-sub |
| **cartoon-review-skill** | 对照镜头文字和规则列出初审问题，不看成片，不代替人工通过或驳回 | cartoon-sub |
| **cartoon-debug-chat-skill** | 调试窗按当前模型和尺寸改首帧、尾帧或视频提示词。改词结果默认不写回镜头原文 | cartoon-sub |
| **cartoon-prompt-memory** | 只记录单独生成提示词的入参、新提示词和评分，不参与生成 | cartoon-sub |
| **perf-bottleneck-skill** | 压测结果瓶颈分析 | testgen-sub（TS-09-LOAD） |
| **note-skill** | Pi 记事对话（示例） | 通用演示 |
| **weather-skill** | LangChain 天气（示例） | 通用演示 |
| **research-skill** | Loop 多步调研（示例） | 通用演示 |
| **qa-skill** | ReAct 工具问答（示例） | 通用演示 |

各 Skill 详细契约见 `plugins/{name}-skill/SKILL.md`。

## 提示词方言

AI 视频写词保持现有技能入口。按目标工作流或线上模型追加一份短方言包。对不上的模型、老旧模型和未登记模型走通用方案 `generic`。

- 方言包：`plugins/_shared/promptDialect/`
- 开发规范：`.cursor/rules/cartoon-prompt-dialect.mdc`
- 新增入参 `dialect_id`、`target_model`、`width`、`height` 全部可选。不传时走 `generic`

新模型先进入 catalog 或预检工作流。能吃通用方案就走 `generic` 或只加匹配。参考图叫法、尺寸或负向明显不同时，再加方言包。只有出参字段、媒体类型或执行方案变化时才新建技能。当前已接入模型全部保留。

## 新增 Agent 方案

1. 实现 `app/lib/schemes/{name}/`
2. 在 `app/lib/schemes/registry.js` 注册
3. 编写 `docs/schemes/{name}/README.md`
