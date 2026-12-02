import { z } from "zod";
import { aiEnabled } from "@/lib/ai/model";
import { planRecipe } from "@/lib/ai/recipe";
import { getLocation } from "@/lib/catalog";
import { BIRYANI_CHOICES, RECIPE_CHOICES, type CookResult } from "@/lib/cook";
import { BASE_SERVINGS, builtInRecipes, findCookProducts, identifyRecipe, type RecipeGrocery } from "@/lib/cook-recipes";
import { fail, ok, parseBody } from "@/lib/http";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({ query: z.string().trim().min(1).max(240) });
const unsupported: CookResult = { kind: "unsupported", choices: RECIPE_CHOICES };

export async function POST(req: Request) {
  const [body, error] = await parseBody(req, Body);
  if (error) return error;

  const recipe = identifyRecipe(body.query);
  if (recipe === "clarify") return ok({ kind: "clarify", choices: BIRYANI_CHOICES } satisfies CookResult);
  if (!recipe && !aiEnabled()) return ok(unsupported);

  const location = await getLocation();
  if (!location?.storeId) return fail(409, "Set your delivery location to check stock and prices.");

  let dish: string;
  let groceries: RecipeGrocery[];
  if (recipe) {
    dish = recipe;
    groceries = builtInRecipes[recipe];
  } else {
    try {
      const plan = await planRecipe(body.query, BASE_SERVINGS, "none");
      dish = plan.dish;
      groceries = plan.ingredients.map(({ item, search_term, amount, unit }) => ({ name: item, searchTerm: search_term, amount, unit }));
    } catch {
      return ok(unsupported);
    }
  }

  try {
    const ingredients = await findCookProducts(location.storeId, groceries);
    return ok({ kind: "recipe", storeId: location.storeId, dish, baseServings: BASE_SERVINGS, ingredients } satisfies CookResult);
  } catch (error) {
    console.error("Cooking assistant catalog lookup failed", error);
    return fail(503, "Could not check store stock. Try again.");
  }
}
