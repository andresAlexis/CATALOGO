import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigurado = Boolean(url && key);

if (!supabaseConfigurado) {
  console.error(
    'Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY. Revise el archivo .env o las variables de Cloudflare Pages.',
  );
}

/** Cliente Supabase centralizado. Usa solo la clave pública; la seguridad la aplica RLS. */
export const supabase = createClient(url ?? 'https://invalid.supabase.co', key ?? 'invalid', {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'catalogo-cuadros-auth',
  },
});

export const BUCKET_PRODUCTOS = 'productos';
export const BUCKET_REFERENCIAS = 'referencias-personalizadas';
export const CARPETA_SOLICITUDES = 'solicitudes';
