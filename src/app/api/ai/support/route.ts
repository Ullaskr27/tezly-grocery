import { z } from "zod";
import { aiEnabled } from "@/lib/ai/model";
import { runSupportAgent } from "@/lib/ai/support-agent";
import { fail, ok, parseBody } from "@/lib/http";
import { getOrder } from "@/lib/orders";
import { currentUser } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  if (!aiEnabled()) return fail(503, "AI is not configured. Add ANTHROPIC_API_KEY to .env.local.");
  const user = await currentUser();
  if (!user) return fail(401, "needs_login");
  const [body, err] = await parseBody(
    req,
    z.object({ orderId: z.number().int(), messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(4000) })).min(1).max(40) }),
  );
  if (err) return err;
  const order = await getOrder(user.id, body.orderId);
  if (!order) return fail(404, "Order not found");
  try {
    return ok(await runSupportAgent(body.messages, user.id, order));
  } catch (e) {
    console.error("support agent failed", e);
    return fail(500, "Support assistant ran into a problem. Please try again.");
  }
}
