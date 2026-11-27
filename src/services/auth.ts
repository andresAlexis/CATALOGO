import { supabase } from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';

export async function iniciarSesion(email: string, password: string): Promise<Session> {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!data.session) throw new Error('No se pudo iniciar la sesión.');
  return data.session;
}

/** Cierra la sesión actual e invalida su token de actualización en el servidor. */
export async function cerrarSesion(): Promise<void> {
  const { error } = await supabase.auth.signOut({ scope: 'local' });
  if (error) throw error;
}

export async function obtenerSesion(): Promise<Session | null> {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;
  return data.session;
}

/** Verifica el perfil administrativo usando la función existente es_administrador(). */
export async function esAdministrador(): Promise<boolean> {
  const { data, error } = await supabase.rpc('es_administrador');
  if (error) throw error;
  return data === true;
}

export async function obtenerPerfilAdmin(uid: string): Promise<{ nombre: string | null; rol: string | null } | null> {
  const { data, error } = await supabase
    .from('administradores')
    .select('nombre, rol')
    .eq('id_admin', uid)
    .maybeSingle();
  if (error) return null;
  return data;
}
