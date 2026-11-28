import { useCallback, useEffect, useState } from 'react';

const CLAVE_FAVORITOS = 'avg_favoritos_v1';
const EVENTO_CAMBIO = 'avg:favoritos-cambio';

function leerFavoritos(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const crudo = window.localStorage.getItem(CLAVE_FAVORITOS);
    if (!crudo) return [];
    const parsed = JSON.parse(crudo);
    return Array.isArray(parsed) ? parsed.filter((n): n is number => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

export function useFavoritos() {
  const [favoritos, setFavoritos] = useState<number[]>(leerFavoritos);

  useEffect(() => {
    const sincronizar = () => setFavoritos(leerFavoritos());
    window.addEventListener(EVENTO_CAMBIO, sincronizar);
    window.addEventListener('storage', sincronizar);
    return () => {
      window.removeEventListener(EVENTO_CAMBIO, sincronizar);
      window.removeEventListener('storage', sincronizar);
    };
  }, []);

  const alternarFavorito = useCallback((idProducto: number) => {
    const actuales = leerFavoritos();
    const existe = actuales.includes(idProducto);
    const siguientes = existe ? actuales.filter((id) => id !== idProducto) : [...actuales, idProducto];
    try {
      window.localStorage.setItem(CLAVE_FAVORITOS, JSON.stringify(siguientes));
    } catch {
      // Ignora si el almacenamiento está restringido
    }
    setFavoritos(siguientes);
    window.dispatchEvent(new CustomEvent(EVENTO_CAMBIO));
  }, []);

  const esFavorito = useCallback((idProducto: number) => favoritos.includes(idProducto), [favoritos]);

  return { favoritos, totalFavoritos: favoritos.length, esFavorito, alternarFavorito };
}
