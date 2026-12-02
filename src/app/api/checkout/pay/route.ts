import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/http";
import { CheckoutError, payAndPlaceOrder } from "@/lib/orders";
import { currentUser } from "@/lib/supabase/server";

/** Mock payment. `outcome: "fail"` lets you test the failure screen. */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail(401, "needs_login");
  const [body, err] = await parseBody(
    req,
    z.object({ sessionId: z.string().uuid(), method: z.enum(["UPI", "Card", "Netbanking", "Cash"]), outcome: z.enum(["success", "fail"]).default("success") }),
  );
  if (err) return err;
  if (body.outcome === "fail") return fail(402, "Payment failed at the bank. You were not charged.");
  try {
    return ok(await payAndPlaceOrder(user.id, body.sessionId, body.method));
  } catch (e) {
    if (e instanceof CheckoutError) return fail(409, e.message, { code: e.code });
    console.error(e);
    return fail(500, "Could not place the order");
  }
}
