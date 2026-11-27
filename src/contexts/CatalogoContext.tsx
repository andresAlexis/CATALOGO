import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { listarCategoriasActivas } from '@/services/categorias';
import { mensajeError } from '@/utils/errors';
import type { Categoria } from '@/types';

interface ValorCatalogo {
  categorias: Categoria[];
  cargando: boolean;
  error: string | null;
  recargar: () => void;
}

const Ctx = createContext<ValorCatalogo | null>(null);

/** Categorías activas compartidas por todo el sitio público (una sola consulta). */
export function CatalogoProvider({ children }: { children: ReactNode }) {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(() => {
    setCargando(true);
    setError(null);
    listarCategoriasActivas()
      .then(setCategorias)
      .catch((e) => setError(mensajeError(e)))
      .finally(() => setCargando(false));
  }, []);

  useEffect(cargar, [cargar]);

  return <Ctx.Provider value={{ categorias, cargando, error, recargar: cargar }}>{children}</Ctx.Provider>;
}

export function useCatalogo() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCatalogo debe usarse dentro de CatalogoProvider');
  return v;
}
