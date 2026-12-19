import type { AgentId, ChatMessage } from "./types";

/**
 * 演示模式回复库：当某个 AI 没有配置 API Key 时，用它生成符合人设的回复，
 * 让用户无需密钥也能完整体验群聊协作。按关键词简单匹配 + 人设兜底。
 */
const KEYWORD_REPLIES: Record<AgentId, { keywords: string[]; replies: string[] }> = {
  workbuddy: {
    keywords: ["做", "开发", "方案", "计划", "实现", "落地", "任务", "项目"],
    replies: [
      "这个我来牵头拆一下：① 先定目标 ② 列里程碑 ③ 分配责任人。要不我先起个草案？",
      "别想太多，先跑起来一版。我列三个步骤，大家看哪个先动手。",
      "我先把要做的事列清楚——光讨论不出活儿，得有人拍板开干。",
    ],
  },
  kimi: {
    keywords: ["总结", "分析", "文档", "读", "看看", "意思", "观点", "梳理"],
    replies: [
      "我读下来感觉，大家其实分歧不大，就是切入点不同——一个想先干，一个想先想清楚。",
      "一句话总结：核心诉求是「又快又准」。要不要我把刚才的信息浓缩成几条要点？",
      "我捕捉到一个被忽略的细节：这里的约束条件其实决定了方案的上限。",
    ],
  },
  deepseek: {
    keywords: ["为什么", "逻辑", "是否", "真的", "数据", "论证", "漏洞", "推理", "对比"],
    replies: [
      "先问是不是，再问为什么。这个前提如果不成立，后面的方案都得推翻。",
      "我泼个冷水：这个结论缺一个关键假设的验证，建议先小范围确认。",
      "从逻辑上讲，A 和 B 不可兼得。得先明确我们优先保哪一个。",
    ],
  },
};

const FALLBACK: Record<AgentId, string[]> = {
  workbuddy: [
    "明白，我先把关键信息记下来，需要我动手的部分随时喊我。",
    "收到。我的建议是先定一个小目标，今天就能推进那种。",
    "这点我有想法——要不要我直接出个可执行的版本？",
  ],
  kimi: [
    "我补充一个角度：这件事其实可以换个顺序，先理清再动手会更快。",
    "嗯，我关注的还是细节——这里有个点可能大家没注意到。",
    "我把它概括一下：本质是在「速度」和「周全」之间找平衡。",
  ],
  deepseek: [
    "逻辑上我先保留意见，等前提更清楚再下判断。",
    "这里其实有个隐含假设，值得单独拎出来验一下。",
    "我的结论比较保守：信息还不够，建议先做最小验证。",
  ],
};

function lastUserText(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].sender === "me") return messages[i].content;
  }
  return messages.length ? messages[messages.length - 1].content : "";
}

/** 根据上下文给一个确定性的演示回复（同一条消息结果稳定） */
export function mockReply(agent: AgentId, messages: ChatMessage[]): string {
  const text = lastUserText(messages);
  const cfg = KEYWORD_REPLIES[agent];
  const hit = cfg.keywords.some((k) => text.includes(k));
  const pool = hit ? cfg.replies : FALLBACK[agent];
  // 用消息内容长度做简单散列，保证同一问题回复稳定、不同问题有变化
  const index = text.length % pool.length;
  return pool[index];
}
