import { NextResponse } from "next/server";
import { z } from "zod";

export const ok = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);
export const fail = (status: number, error: string, extra?: Record<string, unknown>) => NextResponse.json({ error, ...extra }, { status });

export async function parseBody<T extends z.ZodType>(req: Request, schema: T): Promise<[z.infer<T>, null] | [null, NextResponse]> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return [null, fail(400, "Invalid JSON body")];
  }
  const res = schema.safeParse(raw);
  if (!res.success) return [null, fail(400, "Invalid request", { issues: res.error.issues })];
  return [res.data, null];
}

export const CartLinesSchema = z.array(z.object({ variantId: z.number().int().positive(), qty: z.number().int().min(0).max(50) })).max(100);
