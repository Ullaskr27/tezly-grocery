import { z } from "zod";
import { aiSearch } from "@/lib/ai/search";
import { getLocation } from "@/lib/catalog";
import { fail, ok, parseBody } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const [body, err] = await parseBody(req, z.object({ q: z.string().min(1).max(300) }));
  if (err) return err;
  const loc = await getLocation();
  if (!loc?.storeId) return fail(409, "needs_location");
  return ok(await aiSearch(loc.storeId, body.q));
}
