"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AGENTS, AGENT_IDS } from "@/lib/agents";
import type { AgentId, ChatMessage, ChatMode } from "@/lib/types";

const uid = () => Math.random().toString(36).slice(2, 10);

const QUICK_PROMPTS = [
  "帮我拆解一个新产品从0到1的计划",
  "总结一下刚才大家的观点",
  "这个方案的逻辑漏洞在哪？",
  "大家各自说说会怎么做一个AI群聊",
];

function Avatar({ sender }: { sender: ChatMessage["sender"] }) {
  if (sender === "me") {
    return (
      <div className="avatar me" title="我">
        😀
      </div>
    );
  }
  const a = AGENTS[sender];
  return (
    <div
      className="avatar"
      title={a.name}
      style={{ background: `linear-gradient(135deg, ${a.color}, ${a.color}bb)` }}
    >
      {a.emoji}
    </div>
  );
}

function timeLabel(ts: number) {
  return new Date(ts).toLocaleTimeString("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

interface StreamingState {
  agent: AgentId;
  text: string;
  demo: boolean;
}

export default function ChatRoom() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("roundtable");
  const [mention, setMention] = useState<AgentId | null>(null);
  const [streaming, setStreaming] = useState<StreamingState | null>(null);
  const [typingAgent, setTypingAgent] = useState<AgentId | null>(null);
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const pushMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  /** 调用后端让单个 AI 流式发言，逐字更新到界面 */
  const askAgent = useCallback(
    async (agent: AgentId, history: ChatMessage[]) => {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agent, history }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let full = "";
      let demo = false;

      setStreaming({ agent, text: "", demo });

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.trim()) continue;
          let evt: { type: string; text?: string; demo?: boolean };
          try {
            evt = JSON.parse(line);
          } catch {
            continue;
          }
          if (evt.type === "meta") {
            demo = Boolean(evt.demo);
            setStreaming({ agent, text: full, demo });
          } else if (evt.type === "delta") {
            full += evt.text || "";
            setStreaming({ agent, text: full, demo });
          }
        }
      }

      if (full.trim()) {
        pushMessage({
          id: uid(),
          sender: agent,
          content: full,
          createdAt: Date.now(),
        });
      }
      setStreaming(null);
      return full;
    },
    [pushMessage]
  );

  const send = useCallback(
    async (text: string) => {
      const content = text.trim();
      if (!content || busy) return;
      setBusy(true);
      setInput("");

      const userMsg: ChatMessage = {
        id: uid(),
        sender: "me",
        content,
        createdAt: Date.now(),
        mention: mode === "mention" ? mention || undefined : undefined,
      };
      const history = [...messages, userMsg];
      pushMessage(userMsg);

      try {
        if (mode === "mention") {
          const target = mention || AGENT_IDS[0];
          setTypingAgent(target);
          await askAgent(target, history);
        } else {
          // 圆桌模式：三位 AI 依次接力，后者能看到前面人的发言
          const current = [...history];
          for (const agent of AGENT_IDS) {
            setTypingAgent(agent);
            const reply = await askAgent(agent, current);
            current.push({
              id: uid(),
              sender: agent,
              content: reply,
              createdAt: Date.now(),
            });
          }
        }
      } catch (err) {
        pushMessage({
          id: uid(),
          sender: "me",
          content: `⚠️ 请求失败：${err instanceof Error ? err.message : String(err)}`,
          createdAt: Date.now(),
        });
      } finally {
        setTypingAgent(null);
        setStreaming(null);
        setBusy(false);
      }
    },
    [busy, messages, mode, mention, askAgent, pushMessage]
  );

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(input);
    }
  };

  return (
    <div className="app-shell">
      {/* 左侧成员栏 */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="logo">🤝</div>
          <div>
            <h1>AI 协作群</h1>
            <p>多人协作 · 各有人设 · 各用模型</p>
          </div>
        </div>

        <div className="sidebar-section-title">群成员 · 4</div>
        <div className="member-card">
          <div className="avatar me">😀</div>
          <div className="info">
            <div className="row1">
              <span className="name">我</span>
              <span className="title" style={{ color: "#ffb36b", background: "rgba(255,179,107,.12)" }}>
                群主
              </span>
            </div>
            <div className="persona">发起话题、拍板决策的人类用户</div>
          </div>
        </div>

        {AGENT_IDS.map((id) => {
          const a = AGENTS[id];
          return (
            <div
              key={id}
              className={`member-card ${mention === id ? "targeted" : ""}`}
              onClick={() => {
                setMention(id);
                setMode("mention");
              }}
              title="点击：点名 TA 发言"
            >
              <div
                className="avatar"
                style={{ background: `linear-gradient(135deg, ${a.color}, ${a.color}bb)` }}
              >
                {a.emoji}
              </div>
              <div className="info">
                <div className="row1">
                  <span className="name">{a.name}</span>
                  <span className="title">{a.title}</span>
                </div>
                <div className="persona">{a.persona}</div>
              </div>
              <div className="model-badge">{a.modelLabel.split(" ")[0]}</div>
            </div>
          );
        })}

        <div className="sidebar-foot">
          <div>
            <span className="dot" />
            演示模式：未配置密钥的 AI 自动用人设模拟回复
          </div>
          <div style={{ marginTop: 6 }}>配置 .env.local 即可切换为真实模型</div>
        </div>
      </aside>

      {/* 聊天主区 */}
      <main className="chat-main">
        <header className="chat-header">
          <div className="group-avatar">👥</div>
          <div>
            <div className="htitle">AI 协作群 (4)</div>
            <div className="hsub">
              {mode === "roundtable"
                ? "圆桌模式 · 三位 AI 依次接力讨论"
                : `点名模式 · 指定 ${mention ? AGENTS[mention].name : "一位 AI"} 发言`}
            </div>
          </div>
          <div className="spacer" />
          <div className="mode-switch">
            <button
              className={mode === "roundtable" ? "active" : ""}
              onClick={() => setMode("roundtable")}
            >
              圆桌讨论
            </button>
            <button
              className={mode === "mention" ? "active" : ""}
              onClick={() => setMode("mention")}
            >
              点名发言
            </button>
          </div>
        </header>

        <div className="messages">
          <div className="day-sep">
            <span>今天</span>
          </div>

          {messages.length === 0 && (
            <div className="day-sep">
              <span style={{ background: "transparent", color: "#9a9a9a", fontSize: 13 }}>
                群聊已就绪，发条消息让三位 AI 开始协作吧 👇
              </span>
            </div>
          )}

          {messages.map((m) => {
            const isMine = m.sender === "me";
            const a = m.sender === "me" ? null : AGENTS[m.sender];
            return (
              <div key={m.id} className={`msg ${isMine ? "mine" : ""}`}>
                <Avatar sender={m.sender} />
                <div className="msg-body">
                  <div className="msg-meta">
                    <span>{isMine ? "我" : a!.name}</span>
                    {m.mention && <span className="mention-tag">@{AGENTS[m.mention].name}</span>}
                    <span>{timeLabel(m.createdAt)}</span>
                  </div>
                  <div className="bubble">{m.content}</div>
                </div>
              </div>
            );
          })}

          {/* 正在输入的 AI */}
          {typingAgent && !streaming && (
            <div className="msg">
              <Avatar sender={typingAgent} />
              <div className="msg-body">
                <div className="msg-meta">
                  <span>{AGENTS[typingAgent].name}</span>
                </div>
                <div className="bubble">
                  <span className="dots">正在输入</span>
                </div>
              </div>
            </div>
          )}

          {/* 流式输出中的消息 */}
          {streaming && (
            <div className="msg">
              <Avatar sender={streaming.agent} />
              <div className="msg-body">
                <div className="msg-meta">
                  <span>{AGENTS[streaming.agent].name}</span>
                </div>
                <div className="bubble">
                  {streaming.text}
                  <span className="cursor" />
                  {streaming.demo && streaming.text.length > 0 && (
                    <span className="demo-note">演示模式回复 · 配置密钥后为真实模型</span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* 输入区 */}
        <div className="composer">
          <div className="composer-toolbar">
            <span style={{ fontSize: 12, color: "#999" }}>
              {mode === "mention" ? "@ 选择发言者：" : "点名发言时可选："}
            </span>
            {AGENT_IDS.map((id) => (
              <button
                key={id}
                className={`mention-chip ${mention === id ? "active" : ""}`}
                onClick={() => {
                  setMention(id);
                  setMode("mention");
                }}
              >
                {AGENTS[id].emoji} {AGENTS[id].name}
              </button>
            ))}
          </div>

          <div className="composer-main">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={
                mode === "roundtable"
                  ? "发消息，三位 AI 会依次接话…（Enter 发送，Shift+Enter 换行）"
                  : "发消息给指定的 AI…（Enter 发送）"
              }
            />
            <button
              className="send-btn"
              onClick={() => send(input)}
              disabled={busy || !input.trim()}
            >
              {busy ? "讨论中…" : "发送"}
            </button>
          </div>

          <div className="quick-prompts">
            {QUICK_PROMPTS.map((p) => (
              <button key={p} onClick={() => send(p)} disabled={busy}>
                {p}
              </button>
            ))}
          </div>

          <div className="typing-hint">
            {typingAgent && (
              <>
                {AGENTS[typingAgent].name} 正在输入<span className="dots" />
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
