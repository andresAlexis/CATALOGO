import { Link } from 'react-router-dom';
import { useConfig } from '@/contexts/ConfigContext';
import { LogoMarca } from '@/components/ui/LogoMarca';

export function PiePagina() {
  const { config } = useConfig();

  return (
    <footer className="relative mt-14 overflow-hidden bg-gradient-to-r from-tinta via-[#251e19] to-tinta text-stone-300 sm:mt-20">
      {/* Filete multicolor artesanal */}
      <div
        className="h-1 w-full bg-gradient-to-r from-esmeralda via-oro to-coral opacity-85"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute left-1/2 top-0 h-24 w-72 -translate-x-1/2 rounded-full bg-oro/15 blur-2xl"
        aria-hidden="true"
      />

      <div className="contenedor relative grid grid-cols-[auto_1fr_auto] items-center gap-3 py-6 sm:py-7">
        <Link
          to="/"
          className="shrink-0 text-white transition duration-200 hover:scale-[1.03]"
          aria-label={config.nombre_comercial}
        >
          <LogoMarca nombre={config.nombre_comercial} invertir className="h-10 sm:h-12" />
        </Link>

        <p className="inline-flex items-center justify-center gap-2 text-center text-xs font-medium tracking-wide text-stone-200 sm:text-sm">
          <span className="size-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" aria-hidden="true" />
          Entregas bajo coordinación
        </p>

        {/* Espaciador simétrico que mantiene el texto centrado y deja libre el botón flotante de WhatsApp */}
        <div className="w-16 sm:w-20" aria-hidden="true" />
      </div>
    </footer>
  );
}
