import { z } from "zod";
import { findSubstitutes } from "@/lib/ai/search";
import { getLocation } from "@/lib/catalog";
import { fail, ok, parseBody } from "@/lib/http";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const [body, err] = await parseBody(req, z.object({ variantId: z.number().int().positive() }));
  if (err) return err;
  const loc = await getLocation();
  if (!loc?.storeId) return fail(409, "needs_location");
  return ok({ substitutes: await findSubstitutes(loc.storeId, body.variantId) });
}
