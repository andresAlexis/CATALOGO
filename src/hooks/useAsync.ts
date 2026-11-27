import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';
import { mensajeError } from '@/utils/errors';

export interface EstadoAsync<T> {
  datos: T | null;
  error: string | null;
  cargando: boolean;
  recargar: () => void;
}

/** Ejecuta una función asíncrona y gestiona estados de carga y error. */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList = []): EstadoAsync<T> {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    let activo = true;
    setCargando(true);
    setError(null);
    fnRef
      .current()
      .then((r) => {
        if (activo) setDatos(r);
      })
      .catch((e) => {
        if (activo) setError(mensajeError(e));
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { datos, error, cargando, recargar };
}
