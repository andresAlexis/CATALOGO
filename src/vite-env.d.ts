/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_WHATSAPP_NUMERO?: string;
  readonly VITE_NOMBRE_COMERCIAL?: string;
  readonly VITE_CONTACTO_EMAIL?: string;
  readonly VITE_CONTACTO_TELEFONO?: string;
  readonly VITE_UBICACION?: string;
  readonly VITE_HORARIO?: string;
  readonly VITE_MAPA_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
