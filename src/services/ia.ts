import { supabase } from '@/lib/supabase';
import type { ItemImagenAdmin } from '@/components/admin/GestorImagenesProducto';

export interface ResultadoIA {
  titulo: string;
  descripcionCompleta: string;
  resumen: string;
}

export class ErrorConfiguracionIA extends Error {
  codigo: string;
  constructor(mensaje: string, codigo = 'ERROR_IA') {
    super(mensaje);
    this.codigo = codigo;
  }
}

const FICHA_2D = [
  '✨ Personalizable con tus fotos, nombres, fechas o frase favorita.',
  '• Medida: 25 × 34 cm',
  '• Marco de madera MDF con vidrio protector frontal',
  '• Incluye brazo de apoyo para mesa y gancho trasero para colgar',
].join('\n');

const FICHA_3D = [
  '💡 Cuadro 3D con relieve en capas e iluminación LED cálida integrada.',
  '• Caja profunda de madera MDF con vidrio protector frontal',
  '• Personalizable con nombres, fotos, dedicatoria o temática especial',
].join('\n');

function blobABase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const res = String(reader.result ?? '');
      const coma = res.indexOf(',');
      resolve(coma >= 0 ? res.slice(coma + 1) : res);
    };
    reader.onerror = () => reject(new Error('No se pudo leer la imagen para enviarla a la IA.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Redimensiona una imagen (File local o URL pública) a un JPEG ligero de máx. 800 px
 * para que el análisis con Gemini sea rápido (~2 s) y consuma mínimos recursos.
 */
async function comprimirParaAnalisis(item: ItemImagenAdmin): Promise<{ mimeType: string; base64: string }> {
  let urlTemporal: string | null = null;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (item.tipo === 'existente' && !item.archivo) {
        el.crossOrigin = 'anonymous';
      }
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('No se pudo preparar la fotografía para el análisis con IA.'));

      if (item.archivo) {
        urlTemporal = URL.createObjectURL(item.archivo);
        el.src = urlTemporal;
      } else {
        const sep = item.urlVista.includes('?') ? '&' : '?';
        el.src = `${item.urlVista}${sep}ia=1`;
      }
    });

    const maxLado = 800;
    const escala = Math.min(1, maxLado / Math.max(img.naturalWidth, img.naturalHeight));
    const ancho = Math.max(1, Math.round(img.naturalWidth * escala));
    const alto = Math.max(1, Math.round(img.naturalHeight * escala));

    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No se pudo inicializar el procesador de imagen.');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, ancho, alto);
    ctx.drawImage(img, 0, 0, ancho, alto);

    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.82));
    if (!blob) throw new Error('No se pudo comprimir la fotografía.');

    const base64 = await blobABase64(blob);
    return { mimeType: 'image/jpeg', base64 };
  } finally {
    if (urlTemporal) URL.revokeObjectURL(urlTemporal);
  }
}

export async function generarTextoCuadroConIA(opciones: {
  imagenes: ItemImagenAdmin[];
  nombreCategoria: string;
  tituloActual?: string;
}): Promise<ResultadoIA> {
  const { imagenes, nombreCategoria, tituloActual = '' } = opciones;
  if (imagenes.length === 0) {
    throw new ErrorConfiguracionIA(
      'Primero sube al menos una fotografía del cuadro para que la IA pueda verla.',
      'SIN_IMAGEN',
    );
  }

  const { data: sesionData } = await supabase.auth.getSession();
  const token = sesionData.session?.access_token;
  if (!token) {
    throw new ErrorConfiguracionIA('Tu sesión expiró. Vuelve a iniciar sesión.', 'SIN_SESION');
  }

  // Envía hasta las 2 primeras fotos (útil cuando una muestra detalle frontal y otra las luces LED)
  const comprimidas = await Promise.all(imagenes.slice(0, 2).map(comprimirParaAnalisis));

  const res = await fetch('/api/describir-cuadro', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      imagenes: comprimidas,
      categoria: nombreCategoria,
      tituloActual: tituloActual.trim(),
    }),
  });

  const payload = (await res.json().catch(() => null)) as {
    titulo?: string;
    resumen?: string;
    error?: string;
    codigo?: string;
  } | null;

  if (!res.ok || !payload) {
    throw new ErrorConfiguracionIA(
      payload?.error || `Error al consultar la IA (HTTP ${res.status}).`,
      payload?.codigo || 'ERROR_IA',
    );
  }

  const es3D = nombreCategoria.toLowerCase().includes('3d');
  const ficha = es3D ? FICHA_3D : FICHA_2D;
  const resumen = (payload.resumen ?? '').trim();
  const descripcionCompleta = resumen ? `${resumen}\n\n${ficha}` : ficha;

  return {
    titulo: (payload.titulo ?? '').trim(),
    resumen,
    descripcionCompleta,
  };
}
