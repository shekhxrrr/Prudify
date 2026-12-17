import "server-only";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { createHmac } from "node:crypto";
// Validate only on first use. Public pricing requires no database credentials.
export function database() {
  const url = z.url({ protocol: /^https$/ }).parse(process.env.SUPABASE_URL);
  const key = z
    .string()
    .trim()
    .min(24)
    .parse(process.env.SUPABASE_SERVICE_ROLE_KEY);
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
// Caller must first obtain a trusted platform IP, never an arbitrary forwarded value.
export function ipDigest(ip: string) {
  const secret = z.string().min(32).parse(process.env.IP_HASH_SECRET);
  return createHmac("sha256", secret).update(ip).digest("hex");
}
