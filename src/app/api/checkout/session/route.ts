import { z } from "zod";
import { CartLinesSchema, fail, ok, parseBody } from "@/lib/http";
import { CheckoutError, createPaymentSession } from "@/lib/orders";
import { currentUser } from "@/lib/supabase/server";

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail(401, "needs_login");
  const [body, err] = await parseBody(
    req,
    z.object({ addressId: z.number().int(), lines: CartLinesSchema.min(1), tip: z.number().min(0).max(3000).optional(), donate: z.boolean().optional() }),
  );
  if (err) return err;
  try {
    return ok(await createPaymentSession(user.id, body.addressId, body.lines, { tip: body.tip, donate: body.donate }));
  } catch (e) {
    if (e instanceof CheckoutError) return fail(409, e.message, { code: e.code, priced: e.extra });
    console.error(e);
    return fail(500, "Checkout failed");
  }
}
