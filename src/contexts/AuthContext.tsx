import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import * as auth from '@/services/auth';

export type EstadoAdmin = 'verificando' | 'si' | 'no' | 'error';

interface ValorAuth {
  session: Session | null;
  estadoAdmin: EstadoAdmin;
  inicializando: boolean;
  perfil: { nombre: string | null; rol: string | null } | null;
  /** Inicia sesión y devuelve el resultado de es_administrador(). */
  login: (email: string, password: string) => Promise<EstadoAdmin>;
  logout: () => Promise<void>;
  reverificar: () => void;
}

const Ctx = createContext<ValorAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [inicializando, setInicializando] = useState(true);
  const [estadoAdmin, setEstadoAdmin] = useState<EstadoAdmin>('verificando');
  const [perfil, setPerfil] = useState<ValorAuth['perfil']>(null);
  const uidVerificado = useRef<string | null>(null);
  const ultimoEstado = useRef<EstadoAdmin>('verificando');

  const fijar = (e: EstadoAdmin) => {
    ultimoEstado.current = e;
    setEstadoAdmin(e);
    return e;
  };

  const verificar = useCallback(async (s: Session | null, forzar = false): Promise<EstadoAdmin> => {
    if (!s) {
      uidVerificado.current = null;
      setPerfil(null);
      return fijar('no');
    }
    if (!forzar && uidVerificado.current === s.user.id) return ultimoEstado.current;
    uidVerificado.current = s.user.id;
    fijar('verificando');
    try {
      // La comprobación real la hace la función existente es_administrador() en Supabase.
      const es = await auth.esAdministrador();
      if (es) setPerfil(await auth.obtenerPerfilAdmin(s.user.id));
      return fijar(es ? 'si' : 'no');
    } catch {
      uidVerificado.current = null;
      return fijar('error');
    }
  }, []);

  useEffect(() => {
    let activo = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!activo) return;
      setSession(data.session);
      await verificar(data.session);
      if (activo) setInicializando(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => {
      setSession(s);
      // Se difiere para no invocar Supabase dentro del callback (recomendación oficial).
      setTimeout(() => void verificar(s), 0);
    });
    return () => {
      activo = false;
      sub.subscription.unsubscribe();
    };
  }, [verificar]);

  const login = useCallback(
    async (email: string, password: string) => {
      const s = await auth.iniciarSesion(email, password);
      setSession(s);
      return verificar(s, true);
    },
    [verificar],
  );

  const logout = useCallback(async () => {
    try {
      await auth.cerrarSesion();
    } finally {
      uidVerificado.current = null;
      setSession(null);
      fijar('no');
      setPerfil(null);
    }
  }, []);

  const reverificar = useCallback(() => void verificar(session, true), [session, verificar]);

  return (
    <Ctx.Provider value={{ session, estadoAdmin, inicializando, perfil, login, logout, reverificar }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return v;
}
