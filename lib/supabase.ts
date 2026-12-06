import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;

// Dois clientes: a loja (sem login) e a equipe (e-mail e senha).
let customer: SupabaseClient | undefined;
let staff: SupabaseClient | undefined;

export const customerClient = () =>
  (customer ??= createClient(url, key, { auth: { storageKey: "loryju:cliente", detectSessionInUrl: false } }));

export const staffClient = () =>
  (staff ??= createClient(url, key, { auth: { storageKey: "loryju:equipe", detectSessionInUrl: false } }));
