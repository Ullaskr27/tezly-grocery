import { getLocation, keywordSearch, suggest } from "@/lib/catalog";
import { fail, ok } from "@/lib/http";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const s = url.searchParams.get("suggest");
  if (s != null) return ok({ suggestions: s.trim().length >= 2 ? await suggest(s.trim()) : [] });

  const q = (url.searchParams.get("q") ?? "").trim();
  if (!q) return fail(400, "q is required");
  const loc = await getLocation();
  if (!loc?.storeId) return fail(409, "needs_location");
  return ok(await keywordSearch(loc.storeId, q, Number(url.searchParams.get("offset") ?? 0)));
}
