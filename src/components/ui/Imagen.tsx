import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { imagenPrincipalProducto } from '@/utils/imagenesProducto';

export type OrientacionImagen = 'horizontal' | 'vertical';

const cacheOrientacion = new Map<string, OrientacionImagen>();

export function obtenerOrientacionCacheada(src: string | null | undefined): OrientacionImagen | null {
  const limpia = imagenPrincipalProducto(src);
  if (!limpia) return null;
  return cacheOrientacion.get(limpia) ?? null;
}

interface Props {
  src: string | null | undefined;
  alt: string;
  className?: string;
  etiquetaTemporal?: boolean;
  prioridad?: boolean;
  /**
   * - 'cubrir': recorta para llenar un contenedor fijo (portadas decorativas).
   * - 'natural': adapta el alto de la tarjeta a la proporción real de la foto (sin recortar ni dejar barras).
   * - 'completo': encaja la foto entera dentro de un recuadro fijo con fondo suave.
   */
  ajuste?: 'cubrir' | 'natural' | 'completo';
  onOrientacion?: (orientacion: OrientacionImagen) => void;
}

/** Imagen con carga diferida y detección automática de orientación (cuadros parados vs. echados). */
export function Imagen({
  src,
  alt,
  className = '',
  etiquetaTemporal = true,
  prioridad = false,
  ajuste = 'cubrir',
  onOrientacion,
}: Props) {
  const [fallo, setFallo] = useState(false);
  const [cargada, setCargada] = useState(false);
  const srcLimpia = imagenPrincipalProducto(src);

  if (!srcLimpia || fallo) {
    return (
      <div
        className={`relative flex min-h-36 flex-col items-center justify-center gap-2 bg-gradient-to-br from-lienzo-2 via-stone-100 to-oro-claro/40 text-stone-400 ${className}`}
        role="img"
        aria-label={`${alt} (imagen no disponible)`}
      >
        <ImageIcon className="size-8" strokeWidth={1.5} />
        {etiquetaTemporal && (
          <span className="rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-stone-500">
            Imagen temporal
          </span>
        )}
      </div>
    );
  }

  function manejarCarga(e: React.SyntheticEvent<HTMLImageElement>) {
    setCargada(true);
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth > 0 && naturalHeight > 0) {
      const orientacion: OrientacionImagen =
        naturalWidth > naturalHeight * 1.06 ? 'horizontal' : 'vertical';
      cacheOrientacion.set(srcLimpia!, orientacion);
      onOrientacion?.(orientacion);
    }
  }

  if (ajuste === 'natural') {
    return (
      <img
        src={srcLimpia}
        alt={alt}
        loading={prioridad ? 'eager' : 'lazy'}
        decoding="async"
        onError={() => setFallo(true)}
        onLoad={manejarCarga}
        className={`block h-auto w-full bg-stone-100 transition-opacity duration-500 ${
          cargada ? 'opacity-100' : 'opacity-0'
        } ${className}`}
      />
    );
  }

  if (ajuste === 'completo') {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-lienzo-2 via-stone-100 to-stone-200/75 ${className}`}
      >
        <img
          src={srcLimpia}
          alt=""
          aria-hidden="true"
          loading={prioridad ? 'eager' : 'lazy'}
          decoding="async"
          className="pointer-events-none absolute inset-0 h-full w-full scale-125 object-cover opacity-38 blur-xl saturate-125"
        />
        <img
          src={srcLimpia}
          alt={alt}
          loading={prioridad ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFallo(true)}
          onLoad={manejarCarga}
          className={`relative z-10 h-full w-full object-contain p-1.5 drop-shadow-[0_4px_10px_rgba(28,25,23,0.2)] transition-all duration-500 ${
            cargada ? 'opacity-100' : 'opacity-0'
          }`}
        />
      </div>
    );
  }

  return (
    <img
      src={srcLimpia}
      alt={alt}
      loading={prioridad ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFallo(true)}
      onLoad={manejarCarga}
      className={`${className} bg-stone-100 object-cover transition-opacity duration-500 ${cargada ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
