import { AIMessage, HumanMessage, type BaseMessage } from "@langchain/core/messages";
import { tool } from "@langchain/core/tools";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { buildAgentGraph, ctxFrom, type ToolCallingModel } from "./graph";

function fakeModel(script: AIMessage[]): ToolCallingModel & { seen: BaseMessage[][] } {
  const seen: BaseMessage[][] = [];
  let i = 0;
  return {
    seen,
    bindTools: () => ({
      invoke: async (messages: BaseMessage[]) => {
        seen.push(messages);
        return script[Math.min(i++, script.length - 1)];
      },
    }),
  };
}

describe("buildAgentGraph (LangGraph loop)", () => {
  it("runs tool calls, passes context to tools, and stops when the model answers", async () => {
    const ctx = { cart: [] as { variantId: number; qty: number }[] };
    const addTool = tool(
      async ({ variantId, qty }, config) => {
        ctxFrom<typeof ctx>(config).cart.push({ variantId, qty });
        return "set";
      },
      { name: "set_cart_items", description: "test", schema: z.object({ variantId: z.number(), qty: z.number() }) },
    );
    const model = fakeModel([
      new AIMessage({ content: "", tool_calls: [{ id: "call_1", name: "set_cart_items", args: { variantId: 7, qty: 2 } }] }),
      new AIMessage("Added 2 x milk."),
    ]);
    const graph = buildAgentGraph({ model, tools: [addTool], systemPrompt: () => "You are a test." });

    const out = await graph.invoke({ messages: [new HumanMessage("add 2 milk")] }, { configurable: { ctx } });

    expect(ctx.cart).toEqual([{ variantId: 7, qty: 2 }]);
    expect(out.messages.at(-1)?.content).toBe("Added 2 x milk.");
    expect(model.seen[1].some((m) => m.getType() === "tool")).toBe(true);
    expect(model.seen[0][0].getType()).toBe("system");
  });
});
