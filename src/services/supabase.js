import { createClient } from '@supabase/supabase-js'

let client

// Les pàgines amb dades fictícies no necessiten configuració ni connexió.
export function getSupabase() {
  if (client) return client

  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key?.startsWith('sb_publishable_')) {
    throw new Error('Configura l’URL i la clau publicable de Supabase a .env.local.')
  }

  client = createClient(url, key)
  return client
}
