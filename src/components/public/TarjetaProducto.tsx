import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import { Imagen } from '@/components/ui/Imagen';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { formatearBs } from '@/utils/format';
import type { ProductoConPrecio } from '@/types';

export type ModoTarjetaMovil = 'horizontal' | 'cuadricula';

interface Props {
  producto: ProductoConPrecio;
  onConsultar: (p: ProductoConPrecio) => void;
  consultando?: boolean;
  indice?: number;
  modoMovil?: ModoTarjetaMovil;
}

export function TarjetaProducto({
  producto,
  onConsultar,
  consultando,
  indice = 0,
  modoMovil = 'horizontal',
}: Props) {
  const enlace = `/producto/${producto.id_producto}`;
  const esHorizontalMovil = modoMovil === 'horizontal';

  return (
    <article
      className={`group flex animate-aparecer overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/80 transition duration-300 hover:shadow-marco hover:ring-oro/35 active:scale-[0.99] sm:flex-col sm:hover:-translate-y-1 ${
        esHorizontalMovil ? 'flex-row items-stretch' : 'flex-col'
      }`}
      style={{ animationDelay: `${Math.min(indice, 8) * 45}ms` }}
    >
      {/* Miniatura limpia sin bordes internos */}
      <Link
        to={enlace}
        aria-label={`Ver ${producto.nombre}`}
        className={`relative shrink-0 overflow-hidden bg-stone-100 sm:m-0 sm:block sm:w-full sm:rounded-none ${
          esHorizontalMovil
            ? 'm-2.5 w-[114px] rounded-xl'
            : 'block w-full'
        }`}
      >
        <Imagen
          src={producto.imagen_url}
          alt={producto.nombre}
          etiquetaTemporal={false}
          className={`w-full transition duration-700 ease-out group-hover:scale-106 sm:aspect-[4/5] sm:min-h-0 ${
            esHorizontalMovil ? 'h-full min-h-[118px]' : 'aspect-square'
          }`}
        />
        {producto.destacado && (
          <span
            className={`absolute inline-flex items-center gap-1 rounded-full bg-tinta/85 font-semibold text-oro-claro backdrop-blur sm:left-3.5 sm:top-3.5 sm:px-2.5 sm:py-1 sm:text-[11px] ${
              esHorizontalMovil
                ? 'left-2 top-2 p-1 text-[10px]'
                : 'left-2.5 top-2.5 px-2 py-0.5 text-[10px]'
            }`}
            title="Producto destacado"
          >
            <Star className="size-3 fill-current" />
            <span className={esHorizontalMovil ? 'hidden sm:inline' : 'inline'}>Destacado</span>
          </span>
        )}
      </Link>

      {/* Información y acción */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between sm:gap-2 sm:p-5 ${
          esHorizontalMovil ? 'p-3.5' : 'p-3'
        }`}
      >
        <div className="min-w-0">
          {producto.categoria && (
            <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-oro-oscuro sm:text-[11px]">
              {producto.categoria.nombre}
            </span>
          )}
          <h3
            className={`mt-0.5 font-display font-semibold leading-snug text-tinta sm:text-lg ${
              esHorizontalMovil ? 'line-clamp-1 text-base sm:line-clamp-2' : 'line-clamp-1 text-sm'
            }`}
          >
            <Link to={enlace} className="hover:text-oro-oscuro">
              {producto.nombre}
            </Link>
          </h3>
          {producto.descripcion && (
            <p
              className={`mt-1 text-xs leading-relaxed text-stone-500 sm:line-clamp-2 sm:text-sm ${
                esHorizontalMovil ? 'line-clamp-2' : 'hidden sm:block'
              }`}
            >
              {producto.descripcion}
            </p>
          )}
        </div>

        <div
          className={`mt-2.5 flex items-center justify-between gap-2 sm:mt-auto sm:border-0 sm:pt-3 ${
            esHorizontalMovil
              ? 'border-t border-stone-100 pt-2.5'
              : 'flex-wrap pt-2'
          }`}
        >
          <p className="whitespace-nowrap text-base font-bold text-tinta sm:text-lg">
            {formatearBs(producto.precio_final)}
          </p>
          <button
            type="button"
            onClick={() => onConsultar(producto)}
            disabled={consultando}
            className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-whatsapp font-semibold text-white transition active:scale-95 hover:bg-whatsapp-oscuro disabled:opacity-60 sm:h-10 sm:px-4 sm:text-sm ${
              esHorizontalMovil
                ? 'h-9 px-3.5 text-xs'
                : 'h-8 w-full px-3 text-xs sm:w-auto'
            }`}
          >
            <IconoWhatsApp className="size-3.5 sm:size-4" />
            {consultando ? 'Abriendo…' : 'Consultar'}
          </button>
        </div>
      </div>
    </article>
  );
}

export function EsqueletoProducto({ modoMovil = 'horizontal' }: { modoMovil?: ModoTarjetaMovil }) {
  const esHorizontalMovil = modoMovil === 'horizontal';
  return (
    <div
      className={`flex overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200/80 sm:flex-col ${
        esHorizontalMovil ? 'flex-row' : 'flex-col'
      }`}
    >
      <div
        className={`animate-pulse bg-stone-200/70 sm:aspect-[4/5] sm:w-full ${
          esHorizontalMovil ? 'h-[136px] w-[118px] shrink-0 sm:h-auto' : 'aspect-square w-full'
        }`}
      />
      <div className="flex flex-1 flex-col justify-between space-y-2.5 p-3.5 sm:p-5">
        <div className="space-y-2">
          <div className="h-2.5 w-16 animate-pulse rounded bg-stone-200" />
          <div className="h-4 w-3/4 animate-pulse rounded bg-stone-200" />
          <div className="h-3.5 w-full animate-pulse rounded bg-stone-100" />
        </div>
        <div className="flex items-center justify-between pt-2">
          <div className="h-5 w-16 animate-pulse rounded bg-stone-200" />
          <div className="h-8 w-24 animate-pulse rounded-full bg-stone-200 sm:h-10" />
        </div>
      </div>
    </div>
  );
}
