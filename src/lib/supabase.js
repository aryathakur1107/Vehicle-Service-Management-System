import { createClient } from '@supabase/supabase-js';

export const TARGET_SUPABASE_PROJECT_URL = 'https://uynndugnrwgjasnqswpq.supabase.co';

const rawUrl = (import.meta.env?.VITE_SUPABASE_URL || '').trim();
const rawKey = (
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env?.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

function isValidHttpUrl(value) {
  if (!value) return false;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const lowerUrl = rawUrl.toLowerCase();
const lowerKey = rawKey.toLowerCase();

const isPlaceholderUrl =
  !rawUrl ||
  lowerUrl.includes('your-project-ref') ||
  lowerUrl.includes('example.supabase.co');

const isPlaceholderKey =
  !rawKey ||
  lowerKey === 'your_publishable_key' ||
  lowerKey.includes('your-supabase-') ||
  lowerKey.includes('your-publishable-') ||
  lowerKey.includes('your_publishable') ||
  lowerKey.includes('placeholder') ||
  rawKey.length < 20;

export const isSupabaseConfigured =
  isValidHttpUrl(rawUrl) && !isPlaceholderUrl && !isPlaceholderKey;

export const supabaseUrlHost = isValidHttpUrl(rawUrl) ? new URL(rawUrl).host : null;

export const supabase = isSupabaseConfigured
  ? createClient(rawUrl, rawKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

export function requireSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase publishable key is not configured. Replace YOUR_PUBLISHABLE_KEY in .env with your Supabase publishable key and restart the dev server.'
    );
  }
  return supabase;
}
