import type { ConfiguracionNegocio } from '@/types';
import { normalizarWhatsApp } from '@/utils/whatsapp';

const env = import.meta.env;
const limpio = (v?: string) => (v ?? '').trim();

/** Valores comerciales configurados (con respaldo seguro para producción). */
export const configuracionPorDefecto: ConfiguracionNegocio = {
  nombre_comercial: limpio(env.VITE_NOMBRE_COMERCIAL) || 'AVG Detalles',
  whatsapp: normalizarWhatsApp(limpio(env.VITE_WHATSAPP_NUMERO) || '64112403'),
  email: limpio(env.VITE_CONTACTO_EMAIL),
  telefono: limpio(env.VITE_CONTACTO_TELEFONO) || '64112403',
  ubicacion: limpio(env.VITE_UBICACION),
  horario: limpio(env.VITE_HORARIO),
  mapa_url: limpio(env.VITE_MAPA_URL),
  hero_titulo: 'Cuadros que cuentan tu historia',
  hero_subtitulo:
    'Cuadros decorativos 2D, 3D y personalizados para dar vida a tus espacios. Elige un diseño del catálogo o crea uno a tu medida.',
  contacto_mensaje:
    '¿Tienes una idea o una consulta? Escríbenos por WhatsApp y te ayudamos a elegir el cuadro ideal.',
};

export const LIMITE_IMAGEN_BYTES = 5 * 1024 * 1024;
export const TIPOS_IMAGEN_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'] as const;
