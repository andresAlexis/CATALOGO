import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { configuracionPorDefecto } from '@/lib/config';
import { cargarConfiguracion, type OrigenConfiguracion } from '@/services/configuracion';
import type { ConfiguracionNegocio } from '@/types';

interface ValorConfig {
  config: ConfiguracionNegocio;
  origen: OrigenConfiguracion;
  cargando: boolean;
  recargar: () => Promise<void>;
}

const Ctx = createContext<ValorConfig | null>(null);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfig] = useState<ConfiguracionNegocio>(configuracionPorDefecto);
  const [origen, setOrigen] = useState<OrigenConfiguracion>('entorno');
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    const r = await cargarConfiguracion();
    setConfig(r.config);
    setOrigen(r.origen);
    setCargando(false);
  }, []);

  useEffect(() => {
    void recargar();
  }, [recargar]);

  return <Ctx.Provider value={{ config, origen, cargando, recargar }}>{children}</Ctx.Provider>;
}

export function useConfig() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useConfig debe usarse dentro de ConfigProvider');
  return v;
}
