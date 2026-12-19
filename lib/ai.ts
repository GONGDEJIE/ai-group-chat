import { AGENTS, AGENT_DEFAULTS, AGENT_ENV_PREFIX } from "./agents";
import { mockReply } from "./mock";
import type { AgentId, ChatMessage } from "./types";

interface CompletionChunk {
  choices?: { delta?: { content?: string } }[];
}

export interface StreamResult {
  stream: ReadableStream<string>;
  /** 是否用的是演示（无密钥）模式 */
  demo: boolean;
}

/** 把群聊历史转换成 OpenAI 兼容的 messages 结构 */
function buildMessages(agent: AgentId, history: ChatMessage[]) {
  const self = AGENTS[agent];
  const others = (Object.keys(AGENTS) as AgentId[])
    .filter((id) => id !== agent)
    .map((id) => `${AGENTS[id].name}（${AGENTS[id].title}）`)
    .join("、");

  const system = `${self.systemPrompt}

你现在在微信群里发言。群里还有：${others}，以及群主"我"。
群聊里的每条消息形如「名字：内容」。其中"我"就是群主本人。你只需要扮演 ${self.name}，回复你自己要说的话。
不要给整段对话做总结，不要复述别人的话，就自然接话。`;

  const mapped = history.slice(-20).map((m) => {
    const label = m.sender === "me" ? "我" : AGENTS[m.sender].name;
    const content = `${label}：${m.content}`;
    return {
      role: m.sender === agent ? ("assistant" as const) : ("user" as const),
      content,
    };
  });

  return [{ role: "system" as const, content: system }, ...mapped];
}

/** 生成"打字机"式的演示流 */
function demoStream(text: string): ReadableStream<string> {
  const pieces = Array.from(text);
  let i = 0;
  return new ReadableStream<string>({
    async pull(controller) {
      if (i >= pieces.length) {
        controller.close();
        return;
      }
      // 每次吐 1-2 个字，模拟真人打字节奏
      const step = Math.random() > 0.6 ? 2 : 1;
      controller.enqueue(pieces.slice(i, i + step).join(""));
      i += step;
      await new Promise((r) => setTimeout(r, 18));
    },
  });
}

/**
 * 让某个 AI 基于群聊历史发言，返回字符串流。
 * 优先走真实 API；未配置密钥时自动降级为演示模式。
 */
export async function streamAgentReply(
  agent: AgentId,
  history: ChatMessage[]
): Promise<StreamResult> {
  const prefix = AGENT_ENV_PREFIX[agent];
  const apiKey = process.env[`${prefix}_API_KEY`];
  const defaults = AGENT_DEFAULTS[agent];
  const baseUrl = (process.env[`${prefix}_BASE_URL`] || defaults.baseUrl).replace(/\/$/, "");
  const model = process.env[`${prefix}_MODEL`] || defaults.model;

  if (!apiKey) {
    return { stream: demoStream(mockReply(agent, history)), demo: true };
  }

  const body = JSON.stringify({
    model,
    messages: buildMessages(agent, history),
    stream: true,
    temperature: 0.8,
  });

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body,
  });

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => "");
    // 上游失败时降级为演示，保证聊天不中断
    const fallback = `（${AGENTS[agent].name}的 API 调用失败，以下为演示回复）\n\n${mockReply(agent, history)}\n\n[上游状态 ${upstream.status} ${detail.slice(0, 120)}]`;
    return { stream: demoStream(fallback), demo: true };
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const stream = new ReadableStream<string>({
    async pull(controller) {
      while (true) {
        if (buffer.includes("\n")) {
          const idx = buffer.indexOf("\n");
          const rawLine = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 1);
          if (rawLine.startsWith("data:")) {
            const payload = rawLine.slice(5).trim();
            if (payload === "[DONE]") {
              controller.close();
              return;
            }
            try {
              const json = JSON.parse(payload) as CompletionChunk;
              const delta = json.choices?.[0]?.delta?.content;
              if (delta) {
                controller.enqueue(delta);
                return;
              }
            } catch {
              // 忽略无法解析的行
            }
          }
          continue;
        }
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });

  return { stream, demo: false };
}
