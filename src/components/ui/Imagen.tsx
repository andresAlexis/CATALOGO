import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import { imagenPrincipalProducto } from '@/utils/imagenesProducto';

interface Props {
  src: string | null | undefined;
  alt: string;
  className?: string;
  etiquetaTemporal?: boolean;
  prioridad?: boolean;
}

/** Imagen con carga diferida y un marcador visual claramente identificado si no hay foto. */
export function Imagen({ src, alt, className = '', etiquetaTemporal = true, prioridad = false }: Props) {
  const [fallo, setFallo] = useState(false);
  const [cargada, setCargada] = useState(false);
  const srcLimpia = imagenPrincipalProducto(src);

  if (!srcLimpia || fallo) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-lienzo-2 via-stone-100 to-oro-claro/40 text-stone-400 ${className}`}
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

  return (
    <img
      src={srcLimpia}
      alt={alt}
      loading={prioridad ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFallo(true)}
      onLoad={() => setCargada(true)}
      className={`${className} bg-stone-100 object-cover transition-opacity duration-500 ${cargada ? 'opacity-100' : 'opacity-0'}`}
    />
  );
}
