import { ChatPromptTemplate } from "@langchain/core/prompts";
import { z } from "zod";
import { chatModel } from "./model";

export const QuerySchema = z.strictObject({
  is_simple: z.boolean().describe("true when the query is just a product name or brand that keyword search handles well"),
  search_terms: z
    .array(z.string())
    .describe("1-8 short grocery search terms, each a product a store would sell, e.g. 'paneer', 'basmati rice'"),
  max_price: z.number().nullable().describe("per-item price ceiling in rupees if the shopper gave a budget per item, else null"),
  budget_total: z.number().nullable().describe("total budget in rupees if given, else null"),
  answer: z.string().describe("one friendly sentence explaining what you looked for"),
});
export type ParsedQuery = z.infer<typeof QuerySchema>;

const queryPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    "You turn shoppers' requests for an Indian quick-commerce grocery app into search terms. " +
      "The catalogue has groceries, fruit and vegetables, dairy, snacks, drinks, household, personal care, baby and pet items. " +
      "Use common Indian product names. Never invent brands. Keep terms short (1-3 words).",
  ],
  ["human", "{query}"],
]);

export async function parseShoppingQuery(query: string): Promise<ParsedQuery> {
  const chain = queryPrompt.pipe(chatModel({ effort: "low", maxTokens: 2048 }).withStructuredOutput(QuerySchema, { method: "jsonSchema", name: "shopping_query" }));
  return chain.invoke({ query });
}

export const SubstituteSchema = z.strictObject({
  picks: z
    .array(z.strictObject({ variant_id: z.number(), reason: z.string().describe("max 8 words, e.g. 'Same size, ₹4 cheaper'") }))
    .describe("best 1-3 replacements from the candidates, best first; empty if none fit"),
});

const subsPrompt = ChatPromptTemplate.fromMessages([
  [
    "system",
    "A grocery item is unavailable. Choose the closest replacements from the candidate list only. " +
      "Prefer the same product type, similar size and price. Never pick an unrelated product.",
  ],
  ["human", "Unavailable: {original}\n\nCandidates (variant_id | name | brand | unit | price):\n{candidates}"],
]);

export async function pickSubstitutes(original: string, candidates: { variantId: number; name: string; brand: string; unit: string; price: number }[]) {
  if (candidates.length === 0) return [];
  const chain = subsPrompt.pipe(chatModel({ effort: "low", maxTokens: 1500 }).withStructuredOutput(SubstituteSchema, { method: "jsonSchema", name: "substitutes" }));
  const res = await chain.invoke({
    original,
    candidates: candidates.map((c) => `${c.variantId} | ${c.name} | ${c.brand} | ${c.unit} | ₹${c.price}`).join("\n"),
  });
  const valid = new Set(candidates.map((c) => c.variantId));
  return res.picks.filter((p) => valid.has(p.variant_id)).slice(0, 3);
}
