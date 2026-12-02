import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { demoMode } from "../demo-catalog";
import { supabaseAnonKey, supabaseServiceKey, supabaseUrl } from "./env";

export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(supabaseUrl(), supabaseAnonKey(), {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Called from a server component: cookies are read-only there. The middleware refreshes sessions.
        }
      },
    },
  });
}

/** Bypasses RLS. Only for trusted server code (placing orders, support tickets). Never send to the browser. */
export function supabaseAdmin() {
  return createClient(supabaseUrl(), supabaseServiceKey(), { auth: { persistSession: false } });
}

export async function currentUser() {
  if (demoMode()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user ?? null;
}
