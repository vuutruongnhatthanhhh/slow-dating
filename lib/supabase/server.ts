import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

export async function serverSupabase() {
  const jar = await cookies();
  const config = supabaseConfig();
  if (!config) return null;
  return createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(updates) {
        try {
          updates.forEach(({ name, value, options }) => jar.set(name, value, { ...options, httpOnly: true }));
        } catch {
          // Server Components receive refreshed cookies from Proxy.
        }
      },
    },
  });
}

export async function clearSupabaseCookies() {
  const jar = await cookies();
  for (const { name } of jar.getAll()) {
    if (name.startsWith("sb-") && name.includes("-auth-token")) jar.delete(name);
  }
}

export function adminSupabase() {
  const config = supabaseConfig();
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  return config && secret ? createClient(config.url, secret, {
    auth: { autoRefreshToken: false, persistSession: false },
  }) : null;
}
