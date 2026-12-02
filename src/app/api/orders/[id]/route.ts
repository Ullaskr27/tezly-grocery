import { fail, ok } from "@/lib/http";
import { cancelOrder, getOrder } from "@/lib/orders";
import { currentUser } from "@/lib/supabase/server";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return fail(401, "needs_login");
  const order = await getOrder(user.id, Number((await params).id));
  return order ? ok(order) : fail(404, "Order not found");
}

/** POST = cancel (only before packing). */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return fail(401, "needs_login");
  const res = await cancelOrder(user.id, Number((await params).id));
  return res.ok ? ok(res) : fail(409, res.reason === "too_late" ? "Order is already packed and can't be cancelled" : "Order not found");
}
