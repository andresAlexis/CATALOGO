import { Link } from 'react-router-dom';
import { ArrowRight, Lightbulb, Sparkles, Layers } from 'lucide-react';
import { Imagen } from '@/components/ui/Imagen';
import { esCategoriaPersonalizada, formatearBs, imagenCategoria } from '@/utils/format';
import type { Categoria } from '@/types';

function temaCategoria(nombre: string, personalizada: boolean) {
  const n = nombre.toLowerCase();
  if (personalizada) {
    return {
      fondo: 'from-[#3a1d16] via-[#271613] to-tinta',
      halo: 'bg-coral/30 group-hover:bg-coral/45',
      anillo: 'hover:ring-coral/60',
      chip: 'bg-coral/25 text-coral-claro ring-1 ring-coral/40',
      botonMovil: 'group-hover:bg-coral group-hover:text-white',
      etiquetaExtra: 'A tu medida',
      Icono: Sparkles,
    };
  }
  if (n.includes('3d')) {
    return {
      fondo: 'from-[#3b250f] via-[#26190d] to-tinta',
      halo: 'bg-ambar/30 group-hover:bg-ambar/50',
      anillo: 'hover:ring-ambar/65',
      chip: 'bg-ambar/25 text-ambar-claro ring-1 ring-ambar/45',
      botonMovil: 'group-hover:bg-ambar group-hover:text-tinta',
      etiquetaExtra: 'Relieve + LED',
      Icono: Lightbulb,
    };
  }
  return {
    fondo: 'from-[#123834] via-[#172826] to-tinta',
    halo: 'bg-esmeralda/30 group-hover:bg-esmeralda/45',
    anillo: 'hover:ring-esmeralda/60',
    chip: 'bg-esmeralda/30 text-esmeralda-claro ring-1 ring-esmeralda/45',
    botonMovil: 'group-hover:bg-esmeralda group-hover:text-white',
    etiquetaExtra: 'Clásico con vidrio',
    Icono: Layers,
  };
}

export function TarjetaCategoria({ categoria, indice = 0 }: { categoria: Categoria; indice?: number }) {
  const personalizada = esCategoriaPersonalizada(categoria.nombre);
  const destino = personalizada ? '/personalizados' : `/catalogo?categoria=${categoria.id_categoria}`;
  const portada = imagenCategoria(categoria.nombre, categoria.imagen_url);
  const tema = temaCategoria(categoria.nombre, personalizada);
  const Icono = tema.Icono;
  const textoPrecio =
    personalizada || categoria.precio_base <= 0
      ? 'Precio según diseño'
      : `Desde ${formatearBs(categoria.precio_base)}`;

  return (
    <Link
      to={destino}
      className={`group relative flex animate-aparecer items-center gap-3.5 overflow-hidden rounded-2xl bg-gradient-to-br ${tema.fondo} p-3 text-white shadow-marco ring-1 ring-white/12 transition-all duration-300 hover:-translate-y-1 ${tema.anillo} active:scale-[0.985] sm:block sm:rounded-3xl sm:p-0`}
      style={{ animationDelay: `${indice * 80}ms` }}
    >
      {/* Halo cromático vivo */}
      <div
        className={`pointer-events-none absolute -right-10 -top-10 size-32 rounded-full blur-2xl transition duration-500 ${tema.halo} sm:z-10 sm:size-44`}
      />

      {/* Miniatura en móvil / Fondo completo en tablet-escritorio */}
      <div className="brillo-foto relative size-24 shrink-0 overflow-hidden rounded-xl ring-1 ring-white/20 sm:aspect-[5/6] sm:size-auto sm:rounded-none sm:ring-0">
        <Imagen
          src={portada}
          alt={categoria.nombre}
          etiquetaTemporal={false}
          className="h-full w-full transition duration-700 ease-out group-hover:scale-108 sm:absolute sm:inset-0"
        />
        <div className="hidden bg-gradient-to-t from-tinta via-tinta/55 to-black/10 sm:absolute sm:inset-0 sm:block" />

        {/* Etiqueta flotante superior en escritorio */}
        <span
          className={`absolute left-4 top-4 z-10 hidden items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold backdrop-blur-md sm:inline-flex ${tema.chip}`}
        >
          <Icono className="size-3.5" /> {tema.etiquetaExtra}
        </span>
      </div>

      {/* Texto lateral en móvil / superpuesto inferior en escritorio */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col gap-0.5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:gap-2 sm:p-6">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-oro-claro sm:text-xs">
            {textoPrecio}
          </span>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:hidden ${tema.chip}`}>
            <Icono className="size-2.5" /> {tema.etiquetaExtra}
          </span>
        </div>

        <h3 className="truncate text-lg font-semibold transition-colors group-hover:text-oro-claro sm:text-2xl">
          {categoria.nombre}
        </h3>
        {categoria.descripcion && (
          <p className="line-clamp-2 text-xs leading-relaxed text-stone-200/90 sm:text-sm">
            {categoria.descripcion}
          </p>
        )}
        <span className="mt-1 hidden items-center gap-2 text-sm font-semibold text-white sm:inline-flex">
          {personalizada ? 'Solicitar diseño' : 'Explorar colección'}
          <ArrowRight className="size-4 transition duration-300 group-hover:translate-x-1.5" />
        </span>
      </div>

      <span
        className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full bg-white/12 text-oro-claro transition duration-300 group-hover:translate-x-0.5 ${tema.botonMovil} sm:hidden`}
      >
        <ArrowRight className="size-4" />
      </span>
    </Link>
  );
}
