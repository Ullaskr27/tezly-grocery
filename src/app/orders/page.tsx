import Link from "next/link";
import { redirect } from "next/navigation";
import { listOrders } from "@/lib/orders";
import { STAGE_TEXT } from "@/lib/orderSim";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const user = await currentUser();
  if (!user) redirect("/login?next=/orders");
  const orders = await listOrders(user.id);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold">My orders</h1>
      {orders.length === 0 ? (
        <p className="py-10 text-center text-zinc-500">No orders yet.</p>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/orders/${o.id}`} className="block rounded-2xl bg-white p-4 hover:shadow-md">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Order #{o.id}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      o.status === "delivered" ? "bg-brand-50 text-brand-700" : o.status === "cancelled" ? "bg-zinc-100 text-zinc-600" : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {STAGE_TEXT[o.status]}
                  </span>
                </div>
                <p className="mt-1 text-sm text-zinc-500">
                  {new Date(o.placedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })} · ₹{o.total}
                </p>
                <p className="mt-2 text-2xl">
                  {o.items
                    .slice(0, 8)
                    .map((i) => i.emoji)
                    .join(" ")}
                </p>
                <p className="truncate text-sm text-zinc-600">{o.items.map((i) => `${i.qty} × ${i.name}`).join(", ")}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
