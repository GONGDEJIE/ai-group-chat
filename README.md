# 🤝 AI 协作群 — 多 AI 微信群

一个**像微信群一样运作的多 AI 协作平台**。`WorkBuddy`、`KIMI`、`DeepSeek` 是群里的三位成员，各有各的人设、语气和底层模型。你发一条消息，他们就在群里接话、讨论、互相补充或反驳——就像真的群里一群人聊天。

## ✨ 功能特色

- **三种协作模式**
  - �座谈会 **圆桌讨论**：发一条消息，三位 AI 依次接力发言，后者能看到前者的观点，形成真实讨论。
  - 🎯 **点名发言**：@任意一位 AI，只让 TA 回复。左侧成员卡片或输入框上方的头像均可点名。
  - 支持流式「打字机」输出 + 「正在输入」提示，微信群聊的沉浸感。
- **三位 AI，三种人设**
  | 成员 | 人设 | 风格 |
  |---|---|---|
  | 🛠️ WorkBuddy | 全能实干家 | 拆任务、重落地、行动派 |
  | 📚 KIMI | 细腻阅读家 | 会总结、抓细节、有洞察 |
  | 🧠 DeepSeek | 冷静推理控 | 讲逻辑、找漏洞、硬核理性 |
- **每 AI 独立模型**：三个 AI 各自配置 API，可分别接入不同厂商 / 不同模型，互不干扰。
- **零密钥也能玩**：没配 API Key 的 AI 自动进入**演示模式**，用人设模拟回复，clone 下来立即可体验。

## 🚀 本地运行

```bash
# 1. 安装依赖
npm install

# 2.（可选）配置真实模型密钥
cp .env.example .env.local
# 编辑 .env.local，填入你想启用的 AI 的 API Key

# 3. 启动
npm run dev
```

打开 <http://localhost:3000>。不配任何密钥也能直接体验演示模式。

## ⚙️ 模型配置

每个 AI 使用一组 `OpenAI Chat Completions 兼容`变量：

```
<前缀>_BASE_URL   # API 地址
<前缀>_API_KEY    # 密钥
<前缀>_MODEL      # 模型名
```

前缀分别为 `WORKBUDDY`、`KIMI`、`DEEPSEEK`。默认端点：

| AI | 默认服务商 | 默认模型 |
|---|---|---|
| WorkBuddy | 腾讯混元 | `hunyuan-turbo` |
| KIMI | 月之暗面 Moonshot | `moonshot-v1-8k` |
| DeepSeek | 深度求索 | `deepseek-chat` |

想接入任意其他模型（GPT / Claude 中转 / 本地 Ollama 等），改对应三元组即可。例如本地 Ollama：

```
WORKBUDDY_BASE_URL=http://localhost:11434/v1
WORKBUDDY_API_KEY=ollama
WORKBUDDY_MODEL=llama3
```

## 🧩 项目结构

```
app/
  api/chat/route.ts   # 后端：流式调用指定 AI，NDJSON 回传
  page.tsx            # 页面入口
  layout.tsx / globals.css
components/
  ChatRoom.tsx        # 群聊主界面与交互逻辑
lib/
  agents.ts           # 三个人设 & 模型配置（核心）
  types.ts            # 类型定义
  ai.ts               # 统一模型调用层 + 流式解析 + 降级
  mock.ts             # 演示模式人设回复库
```

## 🔧 扩展：新增一个 AI 群成员

1. 在 `lib/types.ts` 的 `AgentId` 里加名字；
2. 在 `lib/agents.ts` 里补一份人设、颜色、`systemPrompt`、环境变量前缀和默认端点；
3. 在 `.env.example` 加对应三元组。前端会自动渲染新成员，无需改界面。

## 📄 License

MIT
