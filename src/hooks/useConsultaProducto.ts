import { useCallback, useState } from 'react';
import { useConfig } from '@/contexts/ConfigContext';
import { useToast } from '@/contexts/ToastContext';
import { registrarConsultaProducto } from '@/services/consultas';
import { mensajeError } from '@/utils/errors';
import {
  cerrarVentana,
  construirEnlaceWhatsApp,
  dirigirVentana,
  mensajeProducto,
  prepararVentana,
  whatsappConfigurado,
} from '@/utils/whatsapp';
import type { ProductoConPrecio } from '@/types';

/** Registra la consulta en Supabase y, solo si tuvo éxito, abre WhatsApp con el mensaje. */
export function useConsultaProducto() {
  const { config } = useConfig();
  const { mostrar } = useToast();
  const [enviandoId, setEnviandoId] = useState<number | null>(null);

  const consultar = useCallback(
    async (producto: ProductoConPrecio) => {
      if (enviandoId !== null) return;
      if (!whatsappConfigurado(config.whatsapp)) {
        mostrar('El número de WhatsApp del negocio aún no está configurado. Inténtalo más tarde.', 'error');
        return;
      }
      const ventana = prepararVentana();
      setEnviandoId(producto.id_producto);
      try {
        await registrarConsultaProducto(producto.id_producto);
        const url = construirEnlaceWhatsApp(config.whatsapp, mensajeProducto(producto, config.nombre_comercial));
        dirigirVentana(ventana, url);
        mostrar('Abrimos WhatsApp con tu mensaje. Recuerda confirmar el envío desde la aplicación.', 'exito');
      } catch (e) {
        cerrarVentana(ventana);
        mostrar(`No pudimos registrar tu consulta: ${mensajeError(e)}`, 'error');
      } finally {
        setEnviandoId(null);
      }
    },
    [config.whatsapp, config.nombre_comercial, enviandoId, mostrar],
  );

  return { consultar, enviandoId };
}
