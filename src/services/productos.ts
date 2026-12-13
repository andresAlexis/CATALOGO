import { supabase } from '@/lib/supabase';
import { aplicarTituloLimpioProducto, REEMPLAZOS_TITULOS_EXACTOS } from '@/utils/titulosProducto';
import type { Producto, ProductoInput } from '@/types';

const COLUMNAS =
  'id_producto, id_categoria, nombre, descripcion, imagen_url, precio_especial, destacado, estado, fecha_creacion, fecha_actualizacion';

/** Productos activos (lectura pública permitida por RLS). */
export async function listarProductosActivos(): Promise<Producto[]> {
  const { data, error } = await supabase
    .from('productos')
    .select(COLUMNAS)
    .eq('estado', true)
    .order('fecha_creacion', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Producto[]).map(aplicarTituloLimpioProducto);
}

export async function listarDestacados(limite?: number): Promise<Producto[]> {
  let q = supabase
    .from('productos')
    .select(COLUMNAS)
    .eq('estado', true)
    .eq('destacado', true)
    .order('fecha_actualizacion', { ascending: false, nullsFirst: false })
    .order('fecha_creacion', { ascending: false });
  if (limite) q = q.limit(limite);
  const { data, error } = await q;
  if (error) throw error;
  return ((data ?? []) as Producto[]).map(aplicarTituloLimpioProducto);
}

export async function obtenerProductoActivo(id: number): Promise<Producto | null> {
  const { data, error } = await supabase
    .from('productos')
    .select(COLUMNAS)
    .eq('id_producto', id)
    .eq('estado', true)
    .maybeSingle();
  if (error) throw error;
  return data ? aplicarTituloLimpioProducto(data as Producto) : null;
}

/* ---------- Relacionados ---------- */

export async function listarRelacionados(idCategoria: number, excluir: number, limite = 4): Promise<Producto[]> {
  const { data, error } = await supabase
    .from('productos')
    .select(COLUMNAS)
    .eq('estado', true)
    .eq('id_categoria', idCategoria)
    .neq('id_producto', excluir)
    .order('destacado', { ascending: false })
    .limit(limite);
  if (error) throw error;
  return ((data ?? []) as Producto[]).map(aplicarTituloLimpioProducto);
}

/* ---------- Administración (protegida por RLS + es_administrador) ---------- */

export async function listarProductosAdmin(): Promise<Producto[]> {
  const { data, error } = await supabase
    .from('productos')
    .select(COLUMNAS)
    .order('fecha_creacion', { ascending: false });
  if (error) throw error;
  return ((data ?? []) as Producto[]).map(aplicarTituloLimpioProducto);
}

export async function crearProducto(input: ProductoInput): Promise<Producto> {
  const { data, error } = await supabase.from('productos').insert(input).select(COLUMNAS).single();
  if (error) throw error;
  return data as Producto;
}

export async function actualizarProducto(id: number, cambios: Partial<ProductoInput>): Promise<Producto> {
  const { data, error } = await supabase
    .from('productos')
    .update({ ...cambios, fecha_actualizacion: new Date().toISOString() })
    .eq('id_producto', id)
    .select(COLUMNAS)
    .single();
  if (error) throw error;
  return data as Producto;
}

export async function eliminarProducto(id: number): Promise<void> {
  const { error, count } = await supabase
    .from('productos')
    .delete({ count: 'exact' })
    .eq('id_producto', id);
  if (error) throw error;
  if (count === 0) throw new Error('No se eliminó el producto (sin permisos o ya no existe).');
}

export async function contarProductos(soloActivos = false): Promise<number> {
  let q = supabase.from('productos').select('id_producto', { count: 'exact', head: true });
  if (soloActivos) q = q.eq('estado', true);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

/**
 * Actualiza el `precio_especial` de varios productos seleccionados en una sola petición.
 * Usa `null` para que vuelvan a heredar el precio base de su categoría.
 */
export async function actualizarPrecioProductosEnLote(
  idsProducto: number[],
  precioEspecial: number | null,
): Promise<Producto[]> {
  if (idsProducto.length === 0) return [];
  const { data, error } = await supabase
    .from('productos')
    .update({
      precio_especial: precioEspecial,
      fecha_actualizacion: new Date().toISOString(),
    })
    .in('id_producto', idsProducto)
    .select(COLUMNAS);
  if (error) throw error;
  return (data ?? []) as Producto[];
}

/**
 * Limpia los precios especiales individuales de todos los productos de una categoría
 * para que todos adopten el `precio_base` actualizado de su categoría.
 */
export async function limpiarPreciosEspecialesDeCategoria(idCategoria: number): Promise<Producto[]> {
  const { data, error } = await supabase
    .from('productos')
    .update({
      precio_especial: null,
      fecha_actualizacion: new Date().toISOString(),
    })
    .eq('id_categoria', idCategoria)
    .select(COLUMNAS);
  if (error) throw error;
  return (data ?? []) as Producto[];
}

/**
 * Sincroniza de forma permanente en la base de datos los títulos que aún conserven
 * los nombres antiguos con «Cuadro 3D / Cuadro 2D / Cuadrito» cuando el administrador entra al panel.
 */
export async function sincronizarTitulosLimpiosEnBD(): Promise<number> {
  const { data, error } = await supabase.from('productos').select('id_producto, nombre');
  if (error || !data) return 0;
  const pendientes = (data as { id_producto: number; nombre: string }[]).filter((p) =>
    Boolean(REEMPLAZOS_TITULOS_EXACTOS[p.nombre.trim()]),
  );
  if (pendientes.length === 0) return 0;

  await Promise.all(
    pendientes.map((p) => {
      const nuevoNombre = REEMPLAZOS_TITULOS_EXACTOS[p.nombre.trim()];
      return supabase
        .from('productos')
        .update({ nombre: nuevoNombre, fecha_actualizacion: new Date().toISOString() })
        .eq('id_producto', p.id_producto);
    }),
  );
  return pendientes.length;
}
