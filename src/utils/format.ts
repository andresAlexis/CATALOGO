const formateadorBs = new Intl.NumberFormat('es-BO', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Formatea un monto en bolivianos. Un precio 0 se muestra como "A cotizar". */
export function formatearBs(monto: number | null | undefined): string {
  if (monto === null || monto === undefined || Number.isNaN(Number(monto))) return '—';
  if (Number(monto) <= 0) return 'A cotizar';
  return `Bs. ${formateadorBs.format(Number(monto))}`;
}

export function formatearBsAdmin(monto: number | null | undefined): string {
  if (monto === null || monto === undefined) return '—';
  return `Bs. ${formateadorBs.format(Number(monto))}`;
}

export function formatearFecha(iso: string | null | undefined, conHora = true): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('es-BO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(conHora ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

export function recortar(texto: string | null | undefined, max = 110): string {
  if (!texto) return '';
  return texto.length > max ? `${texto.slice(0, max).trimEnd()}…` : texto;
}

export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function esCategoriaPersonalizada(nombre: string): boolean {
  return normalizar(nombre).includes('personaliz');
}

/**
 * Devuelve la imagen de portada de una categoría:
 * prioriza `imagen_url` de Supabase; si aún es NULL, asigna la portada local correspondiente.
 */
export function imagenCategoria(nombre: string, imagenUrl?: string | null): string | null {
  if (imagenUrl) return imagenUrl;
  const n = normalizar(nombre);
  if (n.includes('2d')) return '/categorias/cuadros-2d.jpg';
  if (n.includes('3d')) return '/categorias/cuadros-3d.jpg';
  if (n.includes('personaliz')) return '/categorias/personalizados.jpg';
  return null;
}
