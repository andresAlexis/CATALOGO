import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Heart, Images } from 'lucide-react';
import { Imagen, obtenerOrientacionCacheada, type OrientacionImagen } from '@/components/ui/Imagen';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { useFavoritos } from '@/hooks/useFavoritos';
import { formatearBs } from '@/utils/format';
import { obtenerImagenesProducto } from '@/utils/imagenesProducto';
import type { ProductoConPrecio } from '@/types';

interface Props {
  producto: ProductoConPrecio;
  onConsultar: (p: ProductoConPrecio) => void;
  consultando?: boolean;
  indice?: number;
}

export function TarjetaMasVendido({ producto, onConsultar, consultando, indice = 0 }: Props) {
  const enlace = `/producto/${producto.id_producto}`;
  const { esFavorito, alternarFavorito } = useFavoritos();
  const gustado = esFavorito(producto.id_producto);
  const es3D = (producto.categoria?.nombre ?? '').toLowerCase().includes('3d');
  const cantidadFotos = obtenerImagenesProducto(producto.imagen_url).length;

  const [orientacion, setOrientacion] = useState<OrientacionImagen>(
    () => obtenerOrientacionCacheada(producto.imagen_url) ?? 'vertical',
  );

  // Ficha lateral en móvil para todos: miniatura completa a la izquierda (más ancha si el cuadro es echado).
  const usarLateralMovil = true;
  const anchoMiniatura = orientacion === 'horizontal' ? 'w-[150px]' : 'w-[112px]';

  return (
    <article
      className={`group relative flex animate-aparecer overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-oro/25 transition-all duration-300 hover:shadow-marco hover:ring-oro/55 active:scale-[0.99] sm:flex-col sm:rounded-3xl sm:hover:-translate-y-1.5 ${
        usarLateralMovil ? 'flex-row items-center' : 'flex-col'
      }`}
      style={{ animationDelay: `${Math.min(indice, 8) * 60}ms` }}
    >
      {/* Filete superior multicolor artesanal */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-4 top-0 z-10 h-[2.5px] bg-gradient-to-r from-esmeralda/70 via-oro to-coral/70 opacity-85 transition duration-300 group-hover:inset-x-0 group-hover:opacity-100"
      />

      {/* Fotografía en su proporción real sin recortar bordes */}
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

        {/* Insignia flotante */}
        <span
          className={`pointer-events-none absolute left-3 top-3 items-center gap-1 rounded-full bg-tinta/85 px-2.5 py-1 text-[11px] font-semibold text-oro-claro backdrop-blur ${
            usarLateralMovil ? 'hidden sm:inline-flex' : 'inline-flex'
          }`}
        >
          <Award className="size-3.5 text-ambar" /> Más vendido
        </span>

        {/* Botón interactivo de Me encanta */}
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

      {/* Detalle comercial */}
      <div
        className={`flex min-w-0 flex-1 flex-col justify-between self-stretch sm:gap-2 sm:p-5 ${
          usarLateralMovil ? 'py-3 pr-3.5 pl-1' : 'p-4'
        }`}
      >
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            {usarLateralMovil && (
              <span className="inline-flex items-center gap-1 rounded-full bg-ambar-claro px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-oro-oscuro ring-1 ring-oro/25 sm:hidden">
                <Award className="size-3" /> Top
              </span>
            )}
            {producto.categoria && (
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:text-[11px] ${
                  es3D
                    ? 'bg-ambar-claro/80 text-oro-oscuro'
                    : 'bg-esmeralda-claro/80 text-esmeralda-oscuro'
                }`}
              >
                {producto.categoria.nombre}
              </span>
            )}
          </div>

          <h3 className="mt-1.5 line-clamp-2 font-display text-base font-semibold leading-snug text-tinta transition-colors group-hover:text-oro-oscuro sm:text-lg">
            <Link to={enlace}>{producto.nombre}</Link>
          </h3>

          {producto.descripcion && (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500 sm:text-sm">
              {producto.descripcion}
            </p>
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-stone-100 pt-2.5 sm:mt-3 sm:pt-3">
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
            className="boton-destello inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-whatsapp to-emerald-600 px-3.5 text-xs font-semibold text-white shadow-sm shadow-whatsapp/25 transition duration-200 hover:-translate-y-0.5 hover:shadow-md hover:shadow-whatsapp/35 active:scale-95 disabled:opacity-60 sm:h-10 sm:px-4 sm:text-sm"
          >
            <IconoWhatsApp className="size-3.5 sm:size-4" />
            {consultando ? 'Abriendo…' : 'Consultar'}
          </button>
        </div>
      </div>
    </article>
  );
}
