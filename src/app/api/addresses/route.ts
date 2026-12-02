import { z } from "zod";
import { fail, ok, parseBody } from "@/lib/http";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET() {
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail(401, "needs_login");
  const { data } = await sb.from("addresses").select("*").order("created_at", { ascending: false });
  return ok({ addresses: data ?? [] });
}

export async function POST(req: Request) {
  const sb = await supabaseServer();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return fail(401, "needs_login");
  const [body, err] = await parseBody(
    req,
    z.object({ label: z.string().min(1).max(30), line1: z.string().min(3).max(200), area: z.string().max(100).default(""), lat: z.number(), lng: z.number() }),
  );
  if (err) return err;
  const { data, error } = await sb.from("addresses").insert({ ...body, user_id: auth.user.id }).select("*").single();
  if (error) return fail(400, error.message);
  return ok({ address: data });
}

export async function DELETE(req: Request) {
  const sb = await supabaseServer();
  const id = Number(new URL(req.url).searchParams.get("id"));
  if (!id) return fail(400, "id is required");
  const { error } = await sb.from("addresses").delete().eq("id", id);
  if (error) return fail(400, error.message);
  return ok({ deleted: id });
}
