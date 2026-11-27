import { Link } from 'react-router-dom';
import { Award } from 'lucide-react';
import { Imagen } from '@/components/ui/Imagen';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { formatearBs } from '@/utils/format';
import type { ProductoConPrecio } from '@/types';

interface Props {
  producto: ProductoConPrecio;
  onConsultar: (p: ProductoConPrecio) => void;
  consultando?: boolean;
  indice?: number;
}

export function TarjetaMasVendido({ producto, onConsultar, consultando, indice = 0 }: Props) {
  const enlace = `/producto/${producto.id_producto}`;

  return (
    <article
      className="group relative flex animate-aparecer flex-row items-stretch overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-oro/25 transition duration-300 hover:shadow-marco hover:ring-oro/50 active:scale-[0.99] sm:flex-col sm:rounded-3xl sm:hover:-translate-y-1.5"
      style={{ animationDelay: `${Math.min(indice, 8) * 65}ms` }}
    >
      {/* Filete superior dorado sutil */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-oro/60 to-transparent opacity-80 transition group-hover:via-oro"
      />

      {/* Fotografía limpia sin bordes ni marcos internos */}
      <Link
        to={enlace}
        aria-label={`Ver ${producto.nombre}`}
        className="relative m-2.5 w-[114px] shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:m-0 sm:block sm:w-full sm:rounded-none"
      >
        <Imagen
          src={producto.imagen_url}
          alt={producto.nombre}
          etiquetaTemporal={false}
          className="h-full min-h-[120px] w-full transition duration-700 ease-out group-hover:scale-106 sm:aspect-[4/5] sm:min-h-0"
        />

        {/* Insignia flotante en tablet/escritorio */}
        <span className="absolute left-3.5 top-3.5 hidden items-center gap-1 rounded-full bg-tinta/85 px-2.5 py-1 text-[11px] font-semibold text-oro-claro backdrop-blur sm:inline-flex">
          <Award className="size-3.5" /> Más vendido
        </span>
      </Link>

      {/* Detalle comercial */}
      <div className="flex min-w-0 flex-1 flex-col justify-between py-3 pr-3.5 pl-1 sm:gap-2 sm:p-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-oro-oscuro ring-1 ring-oro/25 sm:hidden">
              <Award className="size-3" /> Favorito
            </span>
            {producto.categoria && (
              <span className="truncate text-[10px] font-semibold uppercase tracking-wider text-stone-400 sm:text-[11px] sm:text-oro-oscuro">
                {producto.categoria.nombre}
              </span>
            )}
          </div>

          <h3 className="mt-1 line-clamp-1 font-display text-base font-semibold leading-snug text-tinta transition-colors group-hover:text-oro-oscuro sm:line-clamp-2 sm:text-lg">
            <Link to={enlace}>{producto.nombre}</Link>
          </h3>

          {producto.descripcion && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500 sm:text-sm">
              {producto.descripcion}
            </p>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-stone-100 pt-2.5 sm:mt-auto sm:pt-3">
          <div>
            <span className="block text-[10px] uppercase tracking-wider text-stone-400">Precio</span>
            <p className="whitespace-nowrap text-base font-bold leading-tight text-tinta sm:text-lg">
              {formatearBs(producto.precio_final)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onConsultar(producto)}
            disabled={consultando}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-whatsapp px-3.5 text-xs font-semibold text-white shadow-sm shadow-whatsapp/25 transition duration-200 hover:bg-whatsapp-oscuro hover:shadow-md hover:shadow-whatsapp/30 active:scale-95 disabled:opacity-60 sm:h-10 sm:px-4 sm:text-sm"
          >
            <IconoWhatsApp className="size-3.5 sm:size-4" />
            {consultando ? 'Abriendo…' : 'Consultar'}
          </button>
        </div>
      </div>
    </article>
  );
}
