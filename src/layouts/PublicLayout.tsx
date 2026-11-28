import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Encabezado } from '@/components/public/Encabezado';
import { PiePagina } from '@/components/public/PiePagina';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { useAuth } from '@/contexts/AuthContext';
import { useConfig } from '@/contexts/ConfigContext';
import { registrarEntradaSitio } from '@/services/visitas';
import { construirEnlaceWhatsApp, mensajeContacto, whatsappConfigurado } from '@/utils/whatsapp';

export function PublicLayout() {
  const { pathname } = useLocation();
  const { config } = useConfig();
  const { inicializando, estadoAdmin } = useAuth();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);

  // Registra silenciosamente la visita de clientes reales (excluye al administrador con sesión activa)
  useEffect(() => {
    if (inicializando || estadoAdmin === 'si') return;
    void registrarEntradaSitio();
  }, [inicializando, estadoAdmin]);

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
          className="group fixed bottom-5 right-5 z-40 flex items-center gap-2.5 rounded-full bg-gradient-to-r from-whatsapp to-emerald-600 p-3.5 text-white shadow-lg shadow-emerald-900/25 ring-2 ring-white/80 transition-all duration-300 hover:-translate-y-0.5 hover:pr-5 hover:shadow-xl active:scale-95"
        >
          <span className="onda-whatsapp relative grid size-7 place-items-center">
            <IconoWhatsApp className="size-7 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
          </span>
          <span className="hidden max-w-0 overflow-hidden whitespace-nowrap text-sm font-semibold opacity-0 transition-all duration-300 group-hover:max-w-40 group-hover:opacity-100 sm:inline-block">
            ¿Dudas? Escríbenos
          </span>
        </a>
      )}
    </div>
  );
}
