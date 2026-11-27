import { LIMITE_IMAGEN_BYTES, TIPOS_IMAGEN_PERMITIDOS } from '@/lib/config';

export type ResultadoValidacion = { ok: true } | { ok: false; error: string };

/** Comprueba la firma binaria real del archivo (no solo la extensión). */
async function detectarTipoReal(archivo: File): Promise<string | null> {
  const cabecera = new Uint8Array(await archivo.slice(0, 12).arrayBuffer());
  const b = (i: number) => cabecera[i];
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return 'image/jpeg';
  if (b(0) === 0x89 && b(1) === 0x50 && b(2) === 0x4e && b(3) === 0x47) return 'image/png';
  if (
    b(0) === 0x52 && b(1) === 0x49 && b(2) === 0x46 && b(3) === 0x46 &&
    b(8) === 0x57 && b(9) === 0x45 && b(10) === 0x42 && b(11) === 0x50
  )
    return 'image/webp';
  return null;
}

function cargarImagen(archivo: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(archivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('El archivo no es una imagen válida o está dañado.'));
    };
    img.src = url;
  });
}

/** Valida tipo declarado, tamaño, firma binaria y que la imagen se pueda decodificar. */
export async function validarImagen(archivo: File): Promise<ResultadoValidacion> {
  if (!(TIPOS_IMAGEN_PERMITIDOS as readonly string[]).includes(archivo.type)) {
    return { ok: false, error: 'Formato no permitido. Usa imágenes JPEG, PNG o WEBP.' };
  }
  if (archivo.size > LIMITE_IMAGEN_BYTES) {
    return { ok: false, error: 'La imagen supera el tamaño máximo de 5 MB.' };
  }
  if (archivo.size === 0) {
    return { ok: false, error: 'El archivo está vacío.' };
  }
  const real = await detectarTipoReal(archivo);
  if (!real) {
    return { ok: false, error: 'El contenido del archivo no corresponde a una imagen JPEG, PNG o WEBP.' };
  }
  try {
    const img = await cargarImagen(archivo);
    if (img.naturalWidth < 50 || img.naturalHeight < 50) {
      return { ok: false, error: 'La imagen es demasiado pequeña (mínimo 50×50 píxeles).' };
    }
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  return { ok: true };
}

/**
 * Optimiza la imagen redimensionándola a `maxLado` y exportándola al formato indicado.
 * Para productos públicos se usa `image/jpeg` para garantizar compatibilidad total
 * con las miniaturas de vista previa (`og:image`) de WhatsApp en Android, iPhone y Web.
 */
export async function optimizarImagen(
  archivo: File,
  maxLado = 1600,
  calidad = 0.85,
  formato: 'image/webp' | 'image/jpeg' = 'image/webp',
): Promise<{ blob: Blob; tipo: string; extension: string }> {
  const original = { blob: archivo as Blob, tipo: archivo.type, extension: extensionDe(archivo.type) };
  try {
    const img = await cargarImagen(archivo);
    const escala = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.round(img.naturalWidth * escala);
    const alto = Math.round(img.naturalHeight * escala);
    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (!ctx) return original;

    if (formato === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, ancho, alto);
    }

    ctx.drawImage(img, 0, 0, ancho, alto);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, formato, calidad));
    if (!blob || blob.type !== formato) return original;
    if (formato === 'image/webp' && blob.size >= archivo.size && escala === 1) return original;
    if (blob.size > LIMITE_IMAGEN_BYTES) return original;
    return { blob, tipo: formato, extension: extensionDe(formato) };
  } catch {
    return original;
  }
}

function extensionDe(tipo: string): string {
  if (tipo === 'image/png') return 'png';
  if (tipo === 'image/webp') return 'webp';
  return 'jpg';
}

export function idUnico(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
