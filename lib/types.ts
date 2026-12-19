// 群聊里的消息角色：user 表示"我"（群主），其余为各个 AI 成员
export type SenderId = "me" | AgentId;

export type AgentId = "workbuddy" | "kimi" | "deepseek";

export interface ChatMessage {
  id: string;
  sender: SenderId;
  content: string;
  createdAt: number;
  /** 这条消息是@了谁（可选） */
  mention?: AgentId;
}

/** 群聊运行模式 */
export type ChatMode =
  | "mention" // 点名：只让被@的 AI 回复
  | "roundtable" // 圆桌：三位 AI 依次接力讨论
  | "free"; // 自由：由"主持人"判断谁接话

export interface AgentProfile {
  id: AgentId;
  name: string;
  /** 群里显示的昵称 */
  nickname: string;
  emoji: string;
  title: string;
  /** 人设一句话简介 */
  persona: string;
  /** 头像主题色 */
  color: string;
  /** 模型展示名 */
  modelLabel: string;
  /** 作风标签 */
  tags: string[];
  systemPrompt: string;
}
