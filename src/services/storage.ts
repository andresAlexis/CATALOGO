import { BUCKET_PRODUCTOS, BUCKET_REFERENCIAS, CARPETA_SOLICITUDES, supabase } from '@/lib/supabase';
import { idUnico, optimizarImagen, validarImagen } from '@/utils/image';

/** Sube una imagen de referencia al bucket PRIVADO dentro de "solicitudes/". Devuelve la ruta. */
export async function subirReferencia(archivo: File): Promise<string> {
  const v = await validarImagen(archivo);
  if (!v.ok) throw new Error(v.error);
  const { blob, tipo, extension } = await optimizarImagen(archivo, 2000, 0.88);
  const ruta = `${CARPETA_SOLICITUDES}/${idUnico()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET_REFERENCIAS).upload(ruta, blob, {
    contentType: tipo,
    upsert: false,
    cacheControl: '3600',
  });
  if (error) throw error;
  return ruta;
}

/** Intenta eliminar una referencia (si las políticas lo permiten); los fallos se ignoran. */
export async function intentarEliminarReferencia(ruta: string): Promise<void> {
  try {
    await supabase.storage.from(BUCKET_REFERENCIAS).remove([ruta]);
  } catch {
    /* sin permisos de borrado para visitantes: se ignora */
  }
}

/** Normaliza el valor guardado (ruta o URL completa) a una ruta dentro del bucket privado. */
export function rutaDeReferencia(valor: string | null): string | null {
  if (!valor) return null;
  const marcador = `/${BUCKET_REFERENCIAS}/`;
  const i = valor.indexOf(marcador);
  if (i >= 0) return decodeURIComponent(valor.slice(i + marcador.length).split('?')[0]);
  return valor.replace(/^\/+/, '');
}

/** URLs firmadas de duración limitada (solo administradores autorizados por RLS). */
export async function urlsFirmadas(rutas: string[], segundos = 600): Promise<Record<string, string>> {
  if (!rutas.length) return {};
  const { data, error } = await supabase.storage.from(BUCKET_REFERENCIAS).createSignedUrls(rutas, segundos);
  if (error) throw error;
  const mapa: Record<string, string> = {};
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) mapa[item.path] = item.signedUrl;
  }
  return mapa;
}

/** Sube una imagen pública de producto o categoría en JPEG optimizado (compatible con miniaturas de WhatsApp). */
export async function subirImagenPublica(
  archivo: File,
  carpeta: 'productos' | 'categorias',
): Promise<{ url: string; ruta: string }> {
  const v = await validarImagen(archivo);
  if (!v.ok) throw new Error(v.error);
  const { blob, tipo, extension } = await optimizarImagen(archivo, 1200, 0.86, 'image/jpeg');
  const ruta = `${carpeta}/${idUnico()}.${extension}`;
  const { error } = await supabase.storage.from(BUCKET_PRODUCTOS).upload(ruta, blob, {
    contentType: tipo,
    upsert: false,
    cacheControl: '31536000',
  });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET_PRODUCTOS).getPublicUrl(ruta);
  return { url: data.publicUrl, ruta };
}

/** Extrae la ruta interna del bucket "productos" a partir de su URL pública. */
export function rutaDeUrlPublica(url: string | null): string | null {
  if (!url) return null;
  const marcador = `/storage/v1/object/public/${BUCKET_PRODUCTOS}/`;
  const i = url.indexOf(marcador);
  if (i < 0) return null; // imagen externa: no se gestiona
  return decodeURIComponent(url.slice(i + marcador.length).split('?')[0]);
}

/** Elimina una o varias imágenes públicas (acepta una URL simple o múltiples separadas por salto de línea). */
export async function eliminarImagenPublica(url: string | null): Promise<boolean> {
  if (!url) return false;
  const candidatos = url
    .split(/\r?\n/)
    .map((u) => rutaDeUrlPublica(u.trim()))
    .filter((r): r is string => Boolean(r));
  if (candidatos.length === 0) return false;
  const { error } = await supabase.storage.from(BUCKET_PRODUCTOS).remove(candidatos);
  if (error) {
    console.warn('No se pudo eliminar la imagen anterior:', error.message);
    return false;
  }
  return true;
}
