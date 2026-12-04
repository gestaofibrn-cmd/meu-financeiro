import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(
  'https://lnxgsvukxkrtmrbnainy.supabase.co',
  'sb_publishable_zX-xppvtKrrj04f86tr0LA_cst3Y6_b',
  { auth: { persistSession: true, storage: window.sessionStorage, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit' } },
);
