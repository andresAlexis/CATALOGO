import { supabase } from '@/lib/supabase';
import type { NuevaSolicitud, SolicitudPersonalizada, TipoCuadro } from '@/types';

/**
 * Registra una solicitud personalizada mediante la RPC existente.
 * Firma real verificada: registrar_solicitud_personalizada(p_tipo_cuadro, p_dimensiones,
 * p_colores, p_texto_personalizado, p_descripcion, p_imagen_referencia_url).
 * Devuelve el identificador de la solicitud si la función lo retorna.
 */
export async function registrarSolicitud(
  datos: NuevaSolicitud,
  rutaImagen: string | null,
): Promise<number | null> {
  const { data, error } = await supabase.rpc('registrar_solicitud_personalizada', {
    p_tipo_cuadro: datos.tipo_cuadro,
    p_dimensiones: datos.dimensiones || null,
    p_colores: datos.colores || null,
    p_texto_personalizado: datos.texto_personalizado || null,
    p_descripcion: datos.descripcion,
    p_imagen_referencia_url: rutaImagen,
  });
  if (error) throw error;
  return extraerId(data);
}

/** Interpreta el valor devuelto por la RPC (número, objeto o arreglo). */
function extraerId(data: unknown): number | null {
  if (typeof data === 'number') return data;
  if (typeof data === 'string' && /^\d+$/.test(data)) return Number(data);
  if (Array.isArray(data)) return data.length ? extraerId(data[0]) : null;
  if (data && typeof data === 'object') {
    const o = data as Record<string, unknown>;
    for (const k of ['id_solicitud', 'p_id_solicitud', 'id', 'registrar_solicitud_personalizada']) {
      if (k in o) return extraerId(o[k]);
    }
  }
  return null;
}

/* ---------- Administración ---------- */

export interface FiltroSolicitudes {
  tipo?: TipoCuadro | '';
  pagina: number;
  porPagina: number;
}

export async function listarSolicitudes(
  f: FiltroSolicitudes,
): Promise<{ filas: SolicitudPersonalizada[]; total: number }> {
  let q = supabase
    .from('solicitudes_personalizadas')
    .select(
      'id_solicitud, tipo_cuadro, dimensiones, colores, texto_personalizado, descripcion, imagen_referencia_url, fecha_solicitud',
      { count: 'exact' },
    )
    .order('fecha_solicitud', { ascending: false });
  if (f.tipo) q = q.eq('tipo_cuadro', f.tipo);
  const desde = (f.pagina - 1) * f.porPagina;
  const { data, error, count } = await q.range(desde, desde + f.porPagina - 1);
  if (error) throw error;
  return { filas: (data ?? []) as SolicitudPersonalizada[], total: count ?? 0 };
}

export async function obtenerSolicitud(id: number): Promise<SolicitudPersonalizada | null> {
  const { data, error } = await supabase
    .from('solicitudes_personalizadas')
    .select('*')
    .eq('id_solicitud', id)
    .maybeSingle();
  if (error) throw error;
  return (data as SolicitudPersonalizada) ?? null;
}

export async function contarSolicitudes(): Promise<number> {
  const { count, error } = await supabase
    .from('solicitudes_personalizadas')
    .select('id_solicitud', { count: 'exact', head: true });
  if (error) throw error;
  return count ?? 0;
}
