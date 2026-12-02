import { z } from "zod";
import { locationCookieName, resolveLocation } from "@/lib/catalog";
import { demoMode } from "@/lib/demo-catalog";
import { fail, ok, parseBody } from "@/lib/http";
import type { DeliveryLocation } from "@/lib/types";

export async function POST(req: Request) {
  const [body, err] = await parseBody(
    req,
    z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), label: z.string().min(1).max(120), addressId: z.number().int().nullable().optional() }),
  );
  if (err) return err;
  if (!demoMode() && (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
    return fail(503, "Delivery lookup is unavailable because the store database is not configured.");
  }
  try {
    const res = await resolveLocation(body.lat, body.lng);
    if (!res.serviceable) return ok({ serviceable: false, location: null, store: null, stores: res.stores });
    const loc: DeliveryLocation = {
      label: body.label,
      lat: body.lat,
      lng: body.lng,
      storeId: res.store?.id ?? null,
      etaMinutes: res.etaMinutes,
      addressId: body.addressId ?? null,
    };
    const response = ok({ serviceable: res.serviceable, location: loc, store: res.store, stores: res.stores });
    response.cookies.set(locationCookieName(), encodeURIComponent(JSON.stringify(loc)), { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax" });
    return response;
  } catch (e) {
    console.error("Delivery store lookup failed", e);
    return fail(503, "We couldn't check delivery coverage. Please try again.");
  }
}
