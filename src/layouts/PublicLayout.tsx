import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Encabezado } from '@/components/public/Encabezado';
import { PiePagina } from '@/components/public/PiePagina';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { useConfig } from '@/contexts/ConfigContext';
import { construirEnlaceWhatsApp, mensajeContacto, whatsappConfigurado } from '@/utils/whatsapp';

export function PublicLayout() {
  const { pathname } = useLocation();
  const { config } = useConfig();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2"
      >
        Saltar al contenido
      </a>
      <Encabezado />
      <main id="contenido" key={pathname} className="flex-1 animate-aparecer">
        <Outlet />
      </main>
      <PiePagina />
      {whatsappConfigurado(config.whatsapp) && (
        <a
          href={construirEnlaceWhatsApp(config.whatsapp, mensajeContacto(config.nombre_comercial))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Escribir por WhatsApp"
          className="onda-whatsapp fixed bottom-5 right-5 z-40 grid size-14 place-items-center rounded-full bg-whatsapp text-white shadow-lg shadow-black/20 transition duration-300 hover:scale-105 hover:bg-whatsapp-oscuro active:scale-95"
        >
          <IconoWhatsApp className="size-7" />
        </a>
      )}
    </div>
  );
}
