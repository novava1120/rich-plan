import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Values come from .env (never committed). The publishable key is safe in the browser;
// Row Level Security in supabase/schema.sql is what protects the data.
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/** Null when .env is not filled in yet: the app then keeps running in local mode. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
