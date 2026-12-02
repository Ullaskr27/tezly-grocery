import "server-only";
import { z } from "zod";
import { COOK_UNITS, formatIngredientAmount, type IngredientAmount } from "../cook";
import { chatModel } from "./model";

const recipeSchema = z.strictObject({
  supported: z.boolean().describe("True when the request names an identifiable dish that can be cooked at home"),
  dish: z.string(),
  tip: z.string().describe("One short cooking tip"),
  ingredients: z.array(z.strictObject({
    item: z.string().describe("Ingredient name"),
    search_term: z.string().describe("One to three words naming the grocery ingredient, using its singular form where natural (e.g. tomato or basmati rice). No brand or quantity."),
    amount: z.number().describe("Positive quantity scaled to the requested servings"),
    unit: z.enum(COOK_UNITS).describe("Grams, millilitres or pieces"),
    pantry_staple: z.boolean(),
  })).describe("One entry per ingredient, up to 20. Empty when the dish is unsupported."),
});

export interface RecipeIngredient extends IngredientAmount {
  item: string;
  search_term: string;
  quantity_note: string;
  pantry_staple: boolean;
}

export interface RecipePlan {
  dish: string;
  servings: number;
  tip: string;
  ingredients: RecipeIngredient[];
}

export async function planRecipe(dish: string, servings: number, diet: string): Promise<RecipePlan> {
  const model = chatModel({ effort: "low", maxTokens: 3000 }).withStructuredOutput(recipeSchema, { method: "jsonSchema", name: "recipe_plan" });
  const result = await model.invoke([
    ["system", `Plan a recipe for home cooking in India for exactly ${servings} servings. Use that serving count even when the dish request mentions another count. Respect the dietary preference if one is given. List grocery ingredients in grams, millilitres or whole pieces. Omit tap water. Mark common pantry staples. Return supported=false for non-food or unclear requests. Do not suggest store products, prices or availability.`],
    ["human", JSON.stringify({ dish, diet })],
  ], { signal: AbortSignal.timeout(30_000) });
  const ingredients = result.ingredients
    .filter((ingredient) => ingredient.item.trim() && ingredient.search_term.trim() && ingredient.amount > 0 && ingredient.amount <= 100_000)
    .slice(0, 20)
    .map((ingredient) => ({ ...ingredient, quantity_note: formatIngredientAmount(ingredient) }));
  if (!result.supported || !result.dish.trim() || ingredients.length === 0) {
    throw new Error("Choose a dish you can cook at home.");
  }
  return { dish: result.dish, servings, tip: result.tip, ingredients };
}
