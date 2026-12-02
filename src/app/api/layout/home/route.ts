import { getLocation } from "@/lib/catalog";
import { fail, ok } from "@/lib/http";
import { homeLayout } from "@/lib/layouts";

export async function GET() {
  const loc = await getLocation();
  if (!loc?.storeId) return fail(409, "needs_location");
  return ok(await homeLayout(loc.storeId, loc.etaMinutes));
}
