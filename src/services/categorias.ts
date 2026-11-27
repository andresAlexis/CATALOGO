import { supabase } from '@/lib/supabase';
import type { Categoria, CategoriaInput } from '@/types';

const COLUMNAS = 'id_categoria, nombre, descripcion, imagen_url, precio_base, estado, fecha_creacion';

/** Categorías activas (lectura pública permitida por RLS). */
export async function listarCategoriasActivas(): Promise<Categoria[]> {
  const { data, error } = await supabase
    .from('categorias')
    .select(COLUMNAS)
    .eq('estado', true)
    .order('id_categoria', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Categoria[];
}

/** Todas las categorías (para el panel; RLS devuelve las inactivas solo a administradores). */
export async function listarCategoriasAdmin(): Promise<Categoria[]> {
  const { data, error } = await supabase
    .from('categorias')
    .select(COLUMNAS)
    .order('id_categoria', { ascending: true });
  if (error) throw error;
  return (data ?? []) as Categoria[];
}

export async function crearCategoria(input: CategoriaInput): Promise<Categoria> {
  const { data, error } = await supabase.from('categorias').insert(input).select(COLUMNAS).single();
  if (error) throw error;
  return data as Categoria;
}

export async function actualizarCategoria(id: number, cambios: Partial<CategoriaInput>): Promise<Categoria> {
  const { data, error } = await supabase
    .from('categorias')
    .update(cambios)
    .eq('id_categoria', id)
    .select(COLUMNAS)
    .single();
  if (error) throw error;
  return data as Categoria;
}

export async function contarCategorias(): Promise<number> {
  const { count, error } = await supabase.from('categorias').select('id_categoria', { count: 'exact', head: true });
  if (error) throw error;
  return count ?? 0;
}
