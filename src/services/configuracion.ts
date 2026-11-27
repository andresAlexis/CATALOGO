import { supabase } from '@/lib/supabase';
import { configuracionPorDefecto } from '@/lib/config';
import { normalizarWhatsApp } from '@/utils/whatsapp';
import type { ConfiguracionNegocio } from '@/types';

/**
 * La tabla "configuracion" NO existe actualmente en Supabase.
 * Este servicio la detecta: si existe (tras aplicar docs/configuracion-propuesta.sql con autorización),
 * se usa; si no, se emplean los valores de las variables de entorno.
 */
export type OrigenConfiguracion = 'tabla' | 'entorno';

export async function cargarConfiguracion(): Promise<{ config: ConfiguracionNegocio; origen: OrigenConfiguracion }> {
  try {
    const { data, error } = await supabase.from('configuracion').select('*').eq('id', 1).maybeSingle();
    if (error || !data) return { config: configuracionPorDefecto, origen: 'entorno' };
    const fila = data as Partial<Record<keyof ConfiguracionNegocio, string | null>>;
    const config = { ...configuracionPorDefecto };
    (Object.keys(config) as (keyof ConfiguracionNegocio)[]).forEach((k) => {
      const valor = fila[k];
      if (typeof valor === 'string' && valor.trim() !== '') config[k] = valor.trim();
    });
    config.whatsapp = normalizarWhatsApp(config.whatsapp);
    return { config, origen: 'tabla' };
  } catch {
    return { config: configuracionPorDefecto, origen: 'entorno' };
  }
}

export async function guardarConfiguracion(cambios: ConfiguracionNegocio): Promise<void> {
  const { error } = await supabase
    .from('configuracion')
    .update({ ...cambios, whatsapp: normalizarWhatsApp(cambios.whatsapp), fecha_actualizacion: new Date().toISOString() })
    .eq('id', 1);
  if (error) throw error;
}
