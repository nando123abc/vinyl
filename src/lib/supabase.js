import { createBrowserClient } from '@supabase/ssr';

// Browser client used by /admin, /admin/catalogue and the dashboard.
// It uses @supabase/ssr so the session lives in cookies: the same session the server sees
// after signing in on the front page (previously supabase-js kept it in localStorage).
let client;

export const supabaseBrowser = () => {
  if (!client) {
    client = createBrowserClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    );
  }
  return client;
};
