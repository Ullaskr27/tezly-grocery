import { AIMessage, SystemMessage, type BaseMessage } from "@langchain/core/messages";
import type { RunnableConfig } from "@langchain/core/runnables";
import type { StructuredToolInterface } from "@langchain/core/tools";
import { END, MessagesAnnotation, START, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";

export interface ToolCallingModel {
  bindTools(tools: StructuredToolInterface[]): { invoke(messages: BaseMessage[], config?: RunnableConfig): Promise<AIMessage> };
}

export function buildAgentGraph(opts: {
  model: ToolCallingModel;
  tools: StructuredToolInterface[];
  /** Stable instructions first (cache-friendly), then per-request context. */
  systemPrompt: (config: RunnableConfig) => string;
}) {
  const bound = opts.model.bindTools(opts.tools);

  async function agent(state: typeof MessagesAnnotation.State, config: RunnableConfig) {
    const response = await bound.invoke([new SystemMessage(opts.systemPrompt(config)), ...state.messages], config);
    return { messages: [response] };
  }

  function route(state: typeof MessagesAnnotation.State) {
    const last = state.messages[state.messages.length - 1] as AIMessage;
    return last.tool_calls && last.tool_calls.length > 0 ? "tools" : END;
  }

  return new StateGraph(MessagesAnnotation)
    .addNode("agent", agent)
    .addNode("tools", new ToolNode(opts.tools))
    .addEdge(START, "agent")
    .addConditionalEdges("agent", route, ["tools", END])
    .addEdge("tools", "agent")
    .compile();
}

export function ctxFrom<T>(config: RunnableConfig | undefined): T {
  const ctx = (config?.configurable as { ctx?: T } | undefined)?.ctx;
  if (!ctx) throw new Error("Agent context missing");
  return ctx;
}
