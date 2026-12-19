import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI 协作群 · 多 AI 微信群",
  description: "让 WorkBuddy、KIMI、DeepSeek 像微信群一样协作讨论",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
