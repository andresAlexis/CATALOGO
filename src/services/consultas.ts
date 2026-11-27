import { supabase } from '@/lib/supabase';
import type { Consulta, TipoConsulta } from '@/types';

/** Registra la consulta de un producto mediante la RPC existente (SECURITY DEFINER). */
export async function registrarConsultaProducto(idProducto: number): Promise<unknown> {
  const { data, error } = await supabase.rpc('registrar_consulta_producto', {
    p_id_producto: idProducto,
  });
  if (error) throw error;
  return data;
}

/* ---------- Administración ---------- */

export interface FiltroConsultas {
  tipo?: TipoConsulta | '';
  desde?: string; // yyyy-mm-dd (hora local)
  hasta?: string; // yyyy-mm-dd (hora local)
  pagina: number;
  porPagina: number;
}

function inicioDia(fecha: string): string {
  return new Date(`${fecha}T00:00:00`).toISOString();
}
function finDia(fecha: string): string {
  return new Date(`${fecha}T23:59:59.999`).toISOString();
}

export async function listarConsultas(f: FiltroConsultas): Promise<{ filas: Consulta[]; total: number }> {
  let q = supabase
    .from('consultas')
    .select('id_consulta, tipo_consulta, id_producto, id_solicitud, fecha_consulta', { count: 'exact' })
    .order('fecha_consulta', { ascending: false });
  if (f.tipo) q = q.eq('tipo_consulta', f.tipo);
  if (f.desde) q = q.gte('fecha_consulta', inicioDia(f.desde));
  if (f.hasta) q = q.lte('fecha_consulta', finDia(f.hasta));
  const desde = (f.pagina - 1) * f.porPagina;
  const { data, error, count } = await q.range(desde, desde + f.porPagina - 1);
  if (error) throw error;
  return { filas: (data ?? []) as Consulta[], total: count ?? 0 };
}

export async function consultasRecientes(limite = 8): Promise<Consulta[]> {
  const { data, error } = await supabase
    .from('consultas')
    .select('id_consulta, tipo_consulta, id_producto, id_solicitud, fecha_consulta')
    .order('fecha_consulta', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return (data ?? []) as Consulta[];
}

export async function contarConsultas(tipo?: TipoConsulta): Promise<number> {
  let q = supabase.from('consultas').select('id_consulta', { count: 'exact', head: true });
  if (tipo) q = q.eq('tipo_consulta', tipo);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

export async function contarConsultasDeProducto(idProducto: number): Promise<number> {
  const { count, error } = await supabase
    .from('consultas')
    .select('id_consulta', { count: 'exact', head: true })
    .eq('id_producto', idProducto);
  if (error) throw error;
  return count ?? 0;
}

/** Descarga todas las consultas (por bloques de 1000) para calcular estadísticas. */
export async function todasLasConsultas(desdeIso?: string): Promise<Consulta[]> {
  const bloque = 1000;
  const resultado: Consulta[] = [];
  for (let desde = 0; ; desde += bloque) {
    let q = supabase
      .from('consultas')
      .select('id_consulta, tipo_consulta, id_producto, id_solicitud, fecha_consulta')
      .order('id_consulta', { ascending: true })
      .range(desde, desde + bloque - 1);
    if (desdeIso) q = q.gte('fecha_consulta', desdeIso);
    const { data, error } = await q;
    if (error) throw error;
    resultado.push(...((data ?? []) as Consulta[]));
    if (!data || data.length < bloque) break;
  }
  return resultado;
}
