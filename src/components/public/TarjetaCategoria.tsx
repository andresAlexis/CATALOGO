import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Imagen } from '@/components/ui/Imagen';
import { esCategoriaPersonalizada, formatearBs, imagenCategoria } from '@/utils/format';
import type { Categoria } from '@/types';

export function TarjetaCategoria({ categoria, indice = 0 }: { categoria: Categoria; indice?: number }) {
  const personalizada = esCategoriaPersonalizada(categoria.nombre);
  const destino = personalizada ? '/personalizados' : `/catalogo?categoria=${categoria.id_categoria}`;
  const portada = imagenCategoria(categoria.nombre, categoria.imagen_url);
  const textoPrecio =
    personalizada || categoria.precio_base <= 0
      ? 'Precio según diseño'
      : `Desde ${formatearBs(categoria.precio_base)}`;

  return (
    <Link
      to={destino}
      className="group relative flex animate-aparecer items-center gap-3.5 overflow-hidden rounded-2xl bg-gradient-to-br from-tinta via-stone-900 to-[#2b231c] p-3 text-white shadow-marco ring-1 ring-white/10 transition duration-300 hover:-translate-y-0.5 hover:ring-oro/50 active:scale-[0.985] sm:block sm:rounded-3xl sm:p-0"
      style={{ animationDelay: `${indice * 80}ms` }}
    >
      {/* Brillo decorativo suave en esquina móvil */}
      <div className="pointer-events-none absolute -right-10 -top-10 size-28 rounded-full bg-oro/15 blur-2xl transition group-hover:bg-oro/25 sm:hidden" />

      {/* Miniatura en móvil / Fondo completo en tablet-escritorio */}
      <div className="relative size-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/15 sm:aspect-[5/6] sm:size-auto sm:rounded-none sm:ring-0">
        <Imagen
          src={portada}
          alt={categoria.nombre}
          etiquetaTemporal={false}
          className="h-full w-full transition duration-700 ease-out group-hover:scale-108 sm:absolute sm:inset-0"
        />
        <div className="hidden bg-gradient-to-t from-tinta via-tinta/45 to-transparent sm:absolute sm:inset-0 sm:block" />
      </div>

      {/* Texto lateral en móvil / superpuesto inferior en escritorio */}
      <div className="relative flex min-w-0 flex-1 flex-col gap-0.5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:gap-2 sm:p-6">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-oro-claro sm:text-xs">
          {textoPrecio}
        </span>
        <h3 className="truncate text-lg font-semibold transition-colors group-hover:text-oro-claro sm:text-2xl">
          {categoria.nombre}
        </h3>
        {categoria.descripcion && (
          <p className="line-clamp-2 text-xs leading-relaxed text-stone-300 sm:text-sm">
            {categoria.descripcion}
          </p>
        )}
        <span className="mt-1 hidden items-center gap-2 text-sm font-semibold text-white sm:inline-flex">
          {personalizada ? 'Solicitar diseño' : 'Explorar'}
          <ArrowRight className="size-4 transition duration-300 group-hover:translate-x-1.5" />
        </span>
      </div>

      <span className="relative grid size-9 shrink-0 place-items-center rounded-full bg-white/10 text-oro-claro transition duration-300 group-hover:translate-x-0.5 group-hover:bg-oro group-hover:text-tinta sm:hidden">
        <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}
