import { ChatAnthropic } from "@langchain/anthropic";
import type { BaseMessage } from "@langchain/core/messages";

export const AI_MODEL = process.env.AI_MODEL ?? "claude-opus-5-5";

export function aiEnabled(): boolean {
  return !!process.env.ANTHROPIC_API_KEY;
}

export type Effort = "low" | "medium" | "high";

// No temperature: Opus 5.5 rejects sampling parameters, and LangChain omits them when thinking is on.
export function chatModel(opts: { effort?: Effort; maxTokens?: number } = {}) {
  return new ChatAnthropic({
    model: AI_MODEL,
    maxTokens: opts.maxTokens ?? 4096,
    thinking: { type: "adaptive" },
    outputConfig: { effort: opts.effort ?? "medium" },
    betas: ["server-side-fallback-2026-07-01"],
    invocationKwargs: { fallbacks: "default" },
  });
}

export function isRefusal(msg: BaseMessage): boolean {
  const meta = (msg as { response_metadata?: { stop_reason?: string } }).response_metadata;
  return meta?.stop_reason === "refusal";
}

export function textOf(msg: BaseMessage): string {
  if (typeof msg.content === "string") return msg.content;
  return msg.content
    .map((b) => (typeof b === "object" && b && "type" in b && b.type === "text" && "text" in b ? String(b.text) : ""))
    .join("")
    .trim();
}
