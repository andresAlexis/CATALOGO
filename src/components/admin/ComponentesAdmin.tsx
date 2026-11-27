import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

export function EncabezadoAdmin({ titulo, texto, acciones }: { titulo: string; texto?: string; acciones?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold sm:text-3xl">{titulo}</h1>
        {texto && <p className="mt-1 text-sm text-stone-500">{texto}</p>}
      </div>
      {acciones && <div className="flex flex-wrap gap-2">{acciones}</div>}
    </div>
  );
}

export function TarjetaKpi({
  titulo,
  valor,
  icono: Icono,
  detalle,
  color = 'oro',
}: {
  titulo: string;
  valor: ReactNode;
  icono: LucideIcon;
  detalle?: string;
  color?: 'oro' | 'verde' | 'azul' | 'violeta' | 'gris';
}) {
  const colores = {
    oro: 'bg-amber-50 text-amber-700',
    verde: 'bg-emerald-50 text-emerald-700',
    azul: 'bg-sky-50 text-sky-700',
    violeta: 'bg-violet-50 text-violet-700',
    gris: 'bg-stone-100 text-stone-700',
  };
  return (
    <div className="tarjeta flex items-start justify-between gap-3 p-5">
      <div className="min-w-0">
        <p className="text-sm text-stone-500">{titulo}</p>
        <p className="mt-1.5 font-display text-3xl font-semibold">{valor}</p>
        {detalle && <p className="mt-1 text-xs text-stone-400">{detalle}</p>}
      </div>
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${colores[color]}`}>
        <Icono className="size-5" />
      </span>
    </div>
  );
}

export function Paginacion({
  pagina,
  total,
  porPagina,
  onCambiar,
}: {
  pagina: number;
  total: number;
  porPagina: number;
  onCambiar: (p: number) => void;
}) {
  const paginas = Math.max(1, Math.ceil(total / porPagina));
  if (total <= porPagina) return null;
  return (
    <div className="flex items-center justify-between gap-3 border-t border-stone-200 px-4 py-3 text-sm">
      <p className="text-stone-500">
        Página {pagina} de {paginas} · {total} registros
      </p>
      <div className="flex gap-2">
        <button
          className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-50 disabled:opacity-40"
          disabled={pagina <= 1}
          onClick={() => onCambiar(pagina - 1)}
        >
          Anterior
        </button>
        <button
          className="rounded-lg border border-stone-300 px-3 py-1.5 font-medium hover:bg-stone-50 disabled:opacity-40"
          disabled={pagina >= paginas}
          onClick={() => onCambiar(pagina + 1)}
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}

export function Interruptor({
  activo,
  onCambiar,
  etiqueta,
  disabled,
}: {
  activo: boolean;
  onCambiar: (v: boolean) => void;
  etiqueta: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      disabled={disabled}
      onClick={() => onCambiar(!activo)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:opacity-50 ${
        activo ? 'bg-emerald-500' : 'bg-stone-300'
      }`}
    >
      <span className={`inline-block size-5 rounded-full bg-white shadow transition ${activo ? 'translate-x-5.5' : 'translate-x-0.5'}`} />
    </button>
  );
}
