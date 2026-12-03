/**
 * Utilidades para manejar 1 o múltiples fotografías por producto usando la columna `imagen_url`
 * sin alterar la estructura de la tabla `public.productos` en Supabase:
 * - Si hay 1 sola foto, guarda la URL plana tal como siempre (`https://.../foto.jpg`).
 * - Si hay 2 o más fotos, las guarda separadas por salto de línea (`url1\nurl2\nurl3`),
 *   y también soporta arreglos JSON (`["url1","url2"]`) por compatibilidad.
 */

export const MAX_IMAGENES_PRODUCTO = 6;

export function obtenerImagenesProducto(imagenUrl: string | null | undefined): string[] {
  if (!imagenUrl) return [];
  const crudo = imagenUrl.trim();
  if (!crudo) return [];

  if (crudo.startsWith('[')) {
    try {
      const parsed = JSON.parse(crudo);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((u): u is string => typeof u === 'string')
          .map((u) => u.trim())
          .filter(Boolean);
      }
    } catch {
      // Si no es JSON válido, continúa con separación por líneas
    }
  }

  return crudo
    .split(/\r?\n/)
    .map((u) => u.trim())
    .filter(Boolean);
}

export function imagenPrincipalProducto(imagenUrl: string | null | undefined): string | null {
  const lista = obtenerImagenesProducto(imagenUrl);
  return lista[0] ?? null;
}

export function serializarImagenesProducto(urls: string[]): string | null {
  const limpias = urls.map((u) => u.trim()).filter(Boolean);
  if (limpias.length === 0) return null;
  if (limpias.length === 1) return limpias[0];
  return limpias.join('\n');
}
