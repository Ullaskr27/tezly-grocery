import { z } from "zod";
import { aiEnabled } from "@/lib/ai/model";
import { runShoppingAgent } from "@/lib/ai/shopping-agent";
import { getLocation } from "@/lib/catalog";
import { CartLinesSchema, fail, ok, parseBody } from "@/lib/http";
import { currentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 120;

const TurnSchema = z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) });

export async function POST(req: Request) {
  if (!aiEnabled()) return fail(503, "AI is not configured. Add ANTHROPIC_API_KEY to .env.local.");
  const [body, err] = await parseBody(req, z.object({ messages: z.array(TurnSchema).min(1).max(40), cart: CartLinesSchema }));
  if (err) return err;
  const loc = await getLocation();
  if (!loc?.storeId) return fail(409, "needs_location");
  const user = await currentUser();
  try {
    const res = await runShoppingAgent(body.messages, { storeId: loc.storeId, locationLabel: loc.label, userId: user?.id ?? null, cart: body.cart });
    return ok(res);
  } catch (e) {
    console.error("shopping agent failed", e);
    return fail(500, "The assistant ran into a problem. Please try again.");
  }
}
