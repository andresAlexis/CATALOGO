import { Link } from 'react-router-dom';
import { useConfig } from '@/contexts/ConfigContext';
import { LogoMarca } from '@/components/ui/LogoMarca';

export function PiePagina() {
  const { config } = useConfig();

  return (
    <footer className="mt-14 bg-tinta text-stone-300 sm:mt-20">
      <div className="contenedor grid grid-cols-[auto_1fr_auto] items-center gap-3 py-6 sm:py-7">
        <Link to="/" className="shrink-0 text-white" aria-label={config.nombre_comercial}>
          <LogoMarca nombre={config.nombre_comercial} invertir className="h-10 sm:h-12" />
        </Link>

        <p className="text-center text-xs font-medium tracking-wide text-stone-200 sm:text-sm">
          Entregas bajo coordinación
        </p>

        {/* Espaciador simétrico que mantiene el texto centrado y deja libre el botón flotante de WhatsApp */}
        <div className="w-16 sm:w-20" aria-hidden="true" />
      </div>
    </footer>
  );
}
