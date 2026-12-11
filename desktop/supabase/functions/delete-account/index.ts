// Runs on Supabase (Deno). Deploy: supabase functions deploy delete-account --no-verify-jwt (the function checks the token itself).
import { createClient } from "npm:@supabase/supabase-js@2.120.0";
import { handle, secretKey, type Admin } from "../_shared/account.ts";

const admin = createClient(Deno.env.get("SUPABASE_URL")!, secretKey((k) => Deno.env.get(k)), { auth: { persistSession: false, autoRefreshToken: false } });
Deno.serve((req) => handle(req, admin as unknown as Admin, "delete"));
