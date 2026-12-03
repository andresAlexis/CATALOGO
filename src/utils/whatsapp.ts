import type { NuevaSolicitud, ProductoConPrecio } from '@/types';
import { formatearBs } from './format';
import { imagenPrincipalProducto } from './imagenesProducto';

/**
 * Normaliza números de WhatsApp:
 * - Elimina espacios, guiones o signos "+".
 * - Si recibe un celular boliviano de 8 dígitos (inicia con 6 o 7), antepone automáticamente 591.
 */
export function normalizarWhatsApp(numero: string): string {
  const digitos = (numero ?? '').replace(/\D/g, '');
  if (/^[67]\d{7}$/.test(digitos)) return `591${digitos}`;
  return digitos;
}

export function formatearWhatsAppVisible(numero: string): string {
  const norm = normalizarWhatsApp(numero);
  if (/^591\d{8}$/.test(norm)) {
    return `+591 ${norm.slice(3)}`;
  }
  return norm ? `+${norm}` : '';
}

export function whatsappConfigurado(numero: string): boolean {
  return /^\d{8,15}$/.test(normalizarWhatsApp(numero));
}

/** Construye un enlace con el formato https://wa.me/NUMERO?text=MENSAJE_CODIFICADO */
export function construirEnlaceWhatsApp(numero: string, mensaje: string): string {
  const limpio = normalizarWhatsApp(numero);
  return `https://wa.me/${limpio}?text=${encodeURIComponent(mensaje)}`;
}

export function mensajeProducto(producto: ProductoConPrecio, nombreComercial: string): string {
  const esPublicoHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
  const urlFichaConFoto = esPublicoHttps ? `${window.location.origin}/producto/${producto.id_producto}` : null;

  const lineas = [
    // En internet (Cloudflare Pages), un único enlace limpio al inicio hace que WhatsApp muestre SIEMPRE la tarjeta grande con la foto del cuadro.
    urlFichaConFoto,
    urlFichaConFoto ? '' : null,
    `Hola ${nombreComercial}, me interesa este cuadro:`,
    '',
    `• Producto: ${producto.nombre}`,
    producto.categoria ? `• Categoría: ${producto.categoria.nombre}` : null,
    `• Precio: ${formatearBs(producto.precio_final)}`,
    `• Código: #${producto.id_producto}`,
    // Solo en pruebas locales (127.0.0.1) se incluye el enlace directo de imagen porque WhatsApp no puede leer localhost.
    !esPublicoHttps && imagenPrincipalProducto(producto.imagen_url)
      ? `• Foto: ${imagenPrincipalProducto(producto.imagen_url)}`
      : null,
    '',
    '¿Podrían darme más información?',
  ];
  return lineas.filter((l) => l !== null).join('\n');
}

export function mensajeSolicitud(
  datos: NuevaSolicitud,
  nombreComercial: string,
  idSolicitud: number | null,
  conImagen: boolean,
): string {
  const tipo = datos.tipo_cuadro === 'OTRO' ? 'Otro' : `Cuadro ${datos.tipo_cuadro}`;
  const lineas = [
    `Hola ${nombreComercial}, quiero solicitar un cuadro personalizado:`,
    '',
    idSolicitud ? `• N.º de solicitud: ${idSolicitud}` : null,
    `• Tipo de cuadro: ${tipo}`,
    datos.dimensiones ? `• Dimensiones: ${datos.dimensiones}` : null,
    datos.colores ? `• Colores: ${datos.colores}` : null,
    datos.texto_personalizado ? `• Texto o nombre: ${datos.texto_personalizado}` : null,
    `• Idea / descripción: ${datos.descripcion}`,
    conImagen ? '• Adjunté una imagen de referencia en el sistema.' : null,
    '',
    'Quedo atento(a) a la cotización.',
  ];
  return lineas.filter((l) => l !== null).join('\n');
}

export function mensajeContacto(nombreComercial: string): string {
  return `Hola ${nombreComercial}, quisiera hacer una consulta sobre sus cuadros.`;
}

/**
 * Abre una ventana en el mismo gesto del clic (evita bloqueos de ventanas emergentes)
 * para luego dirigirla a WhatsApp cuando el registro en Supabase haya terminado.
 */
export function prepararVentana(): Window | null {
  const ventana = window.open('', '_blank');
  if (ventana) {
    try {
      ventana.document.title = 'Abriendo WhatsApp…';
      ventana.document.body.innerHTML =
        '<p style="font-family:sans-serif;padding:2rem;color:#444">Preparando tu mensaje de WhatsApp…</p>';
    } catch {
      /* ignorar */
    }
  }
  return ventana;
}

export function dirigirVentana(ventana: Window | null, url: string): void {
  if (ventana && !ventana.closed) {
    ventana.location.href = url;
  } else {
    window.location.href = url;
  }
}

export function cerrarVentana(ventana: Window | null): void {
  if (ventana && !ventana.closed) ventana.close();
}
