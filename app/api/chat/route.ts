import { NextRequest } from "next/server";
import { streamAgentReply } from "@/lib/ai";
import { AGENTS } from "@/lib/agents";
import type { AgentId, ChatMessage } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ChatRequestBody {
  agent?: AgentId;
  history?: ChatMessage[];
}

export async function POST(req: NextRequest) {
  let body: ChatRequestBody;
  try {
    body = await req.json();
  } catch {
    return new Response("Invalid JSON", { status: 400 });
  }

  const agent = body.agent;
  if (!agent || !AGENTS[agent]) {
    return new Response("Invalid agent", { status: 400 });
  }
  const history = Array.isArray(body.history) ? body.history : [];

  try {
    const { stream, demo } = await streamAgentReply(agent, history);
    const encoder = new TextEncoder();

    // 用 NDJSON 封装：第一行是元信息，后续是文本片段
    const wrapped = new ReadableStream<Uint8Array>({
      async start(controller) {
        controller.enqueue(
          encoder.encode(JSON.stringify({ type: "meta", demo, agent }) + "\n")
        );
        const reader = stream.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            controller.enqueue(
              encoder.encode(JSON.stringify({ type: "delta", text: value }) + "\n")
            );
          }
        } finally {
          controller.enqueue(encoder.encode(JSON.stringify({ type: "done" }) + "\n"));
          controller.close();
        }
      },
    });

    return new Response(wrapped, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
