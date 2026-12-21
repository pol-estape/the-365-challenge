import { createClient } from '@supabase/supabase-js'

let client

export function parseSupabaseConfig(env = import.meta.env) {
  const url = env.VITE_SUPABASE_URL?.trim()
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key?.startsWith('sb_publishable_')) {
    throw new Error('Configura l’URL i la clau publicable de Supabase a les variables d’entorn.')
  }
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    throw new Error('L’URL de Supabase no és vàlida.')
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('L’URL de Supabase ha de fer servir HTTPS o HTTP.')
  }
  return { url: parsed.origin + parsed.pathname.replace(/\/$/, ''), key }
}

export function getSupabase() {
  if (client) return client

  const { url, key } = parseSupabaseConfig()
  client = createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
  })
  return client
}
