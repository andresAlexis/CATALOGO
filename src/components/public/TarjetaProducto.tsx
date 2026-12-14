import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Images, Star } from 'lucide-react';
import { Imagen, obtenerOrientacionCacheada, type OrientacionImagen } from '@/components/ui/Imagen';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { useFavoritos } from '@/hooks/useFavoritos';
import { formatearBs } from '@/utils/format';
import { obtenerImagenesProducto } from '@/utils/imagenesProducto';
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
  const { esFavorito, alternarFavorito } = useFavoritos();
  const gustado = esFavorito(producto.id_producto);
  const es3D = (producto.categoria?.nombre ?? '').toLowerCase().includes('3d');
  const cantidadFotos = obtenerImagenesProducto(producto.imagen_url).length;

  const [orientacion, setOrientacion] = useState<OrientacionImagen>(
    () => obtenerOrientacionCacheada(producto.imagen_url) ?? 'vertical',
  );

  // En vista lista móvil todas las fichas son iguales: miniatura a la izquierda + texto a la derecha.
  // La miniatura cambia de forma según la foto: parada (angosta y alta) o echada (más ancha y baja),
  // mostrando siempre el cuadro completo sin recortes.
  const usarLateralMovil = modoMovil === 'horizontal';
  const anchoMiniatura = orientacion === 'horizontal' ? 'w-[150px]' : 'w-[112px]';

  return (
    <article
      className={`group flex animate-aparecer overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200/85 transition-all duration-300 hover:shadow-marco ${
        es3D ? 'hover:ring-ambar/55' : 'hover:ring-esmeralda/45'
      } active:scale-[0.99] sm:flex-col sm:hover:-translate-y-1 ${
        usarLateralMovil ? 'flex-row items-center' : 'flex-col'
      }`}
      style={{ animationDelay: `${Math.min(indice, 8) * 40}ms` }}
    >
      {/* Fotografía al 100 % en su proporción natural (sin recortar bordes) */}
      <div
        className={`relative shrink-0 overflow-hidden bg-stone-100 sm:m-0 sm:w-full sm:rounded-none ${
          usarLateralMovil ? `m-2.5 ${anchoMiniatura} rounded-xl` : 'w-full'
        }`}
      >
        <Link to={enlace} aria-label={`Ver ${producto.nombre}`} className="brillo-foto block w-full">
          <Imagen
            src={producto.imagen_url}
            alt={producto.nombre}
            etiquetaTemporal={false}
            ajuste="natural"
            onOrientacion={setOrientacion}
            className="transition duration-700 ease-out group-hover:scale-[1.03]"
          />
        </Link>

        {producto.destacado && (
          <span
            className={`pointer-events-none absolute inline-flex items-center gap-1 rounded-full bg-tinta/85 font-semibold text-oro-claro backdrop-blur sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px] ${
              usarLateralMovil
                ? 'left-2 top-2 p-1 text-[10px]'
                : 'left-2.5 top-2.5 px-2.5 py-0.5 text-[10px]'
            }`}
            title="Producto destacado"
          >
            <Star className="size-3 fill-current text-ambar" />
            <span className={usarLateralMovil ? 'hidden sm:inline' : 'inline'}>Destacado</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => alternarFavorito(producto.id_producto)}
          aria-label={gustado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
          aria-pressed={gustado}
          className={`absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-full backdrop-blur-md transition-all duration-200 active:scale-90 sm:right-3 sm:top-3 sm:size-8 ${
            gustado
              ? 'bg-coral text-white shadow-sm'
              : 'bg-black/40 text-white/90 hover:bg-white hover:text-coral'
          }`}
        >
          <Heart className={`size-3.5 sm:size-4 ${gustado ? 'fill-current animate-latido' : ''}`} />
        </button>

        {cantidadFotos > 1 && (
          <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            <Images className="size-3" /> {cantidadFotos}
          </span>
        )}
      </div>

      {/* Información y acción */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between self-stretch sm:gap-2 sm:p-5 ${
          usarLateralMovil ? 'p-3.5' : 'p-3'
        }`}
      >
        <div className="min-w-0">
          {producto.categoria && (
            <span
              className={`inline-flex max-w-full truncate rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:text-[11px] ${
                es3D
                  ? 'bg-ambar-claro/80 text-oro-oscuro'
                  : 'bg-esmeralda-claro/80 text-esmeralda-oscuro'
              }`}
            >
              {producto.categoria.nombre}
            </span>
          )}
          <h3
            className={`mt-1 font-display font-semibold leading-snug text-tinta transition-colors group-hover:text-oro-oscuro sm:text-lg ${
              modoMovil === 'horizontal'
                ? 'line-clamp-2 text-base'
                : 'line-clamp-2 text-sm'
            }`}
          >
            <Link to={enlace}>{producto.nombre}</Link>
          </h3>
          {producto.descripcion && (
            <p
              className={`mt-1 text-xs leading-relaxed text-stone-500 sm:line-clamp-2 sm:text-sm ${
                modoMovil === 'horizontal' ? 'line-clamp-2' : 'hidden sm:block'
              }`}
            >
              {producto.descripcion}
            </p>
          )}
        </div>

        <div
          className={`mt-2.5 flex items-center justify-between gap-2 sm:mt-3 sm:border-t sm:border-stone-100 sm:pt-3 ${
            modoMovil === 'horizontal'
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
            className={`boton-destello inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-whatsapp to-emerald-600 font-semibold text-white shadow-xs shadow-whatsapp/25 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-95 disabled:opacity-60 sm:h-10 sm:px-4 sm:text-sm ${
              modoMovil === 'horizontal' ? 'h-9 px-3.5 text-xs' : 'h-8 w-full px-3 text-xs sm:w-auto'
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
        className={`animate-pulse bg-stone-200/70 sm:aspect-[4/3] sm:w-full ${
          esHorizontalMovil ? 'h-[140px] w-[126px] shrink-0 sm:h-auto' : 'aspect-[4/4] w-full'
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
