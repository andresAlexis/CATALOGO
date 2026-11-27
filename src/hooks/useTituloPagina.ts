import { useEffect } from 'react';
import { useConfig } from '@/contexts/ConfigContext';

export function useTituloPagina(titulo?: string) {
  const { config } = useConfig();
  useEffect(() => {
    document.title = titulo ? `${titulo} | ${config.nombre_comercial}` : config.nombre_comercial;
  }, [titulo, config.nombre_comercial]);
}
