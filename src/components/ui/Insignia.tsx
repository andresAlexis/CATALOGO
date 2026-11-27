import type { ReactNode } from 'react';

type Color = 'verde' | 'gris' | 'oro' | 'azul' | 'rojo';
const colores: Record<Color, string> = {
  verde: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  gris: 'bg-stone-100 text-stone-600 ring-stone-500/20',
  oro: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  azul: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  rojo: 'bg-red-50 text-red-700 ring-red-600/20',
};

export function Insignia({ color = 'gris', children }: { color?: Color; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${colores[color]}`}>
      {children}
    </span>
  );
}
