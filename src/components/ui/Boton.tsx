import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variante = 'primario' | 'oro' | 'secundario' | 'fantasma' | 'peligro' | 'whatsapp';
type Tamano = 'sm' | 'md' | 'lg';

const variantes: Record<Variante, string> = {
  primario: 'bg-tinta text-white hover:bg-stone-800 shadow-sm',
  oro: 'bg-oro text-white hover:bg-oro-oscuro shadow-sm',
  secundario: 'bg-white text-tinta border border-stone-300 hover:border-stone-400 hover:bg-stone-50',
  fantasma: 'text-tinta-2 hover:bg-stone-100',
  peligro: 'bg-red-600 text-white hover:bg-red-700 shadow-sm',
  whatsapp: 'bg-whatsapp text-white hover:bg-whatsapp-oscuro shadow-sm',
};
const tamanos: Record<Tamano, string> = {
  sm: 'h-9 px-3 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
};

export function clasesBoton(variante: Variante = 'primario', tamano: Tamano = 'md', extra = '') {
  return `inline-flex items-center justify-center rounded-full font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${variantes[variante]} ${tamanos[tamano]} ${extra}`;
}

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variante?: Variante;
  tamano?: Tamano;
  cargando?: boolean;
  icono?: ReactNode;
}

export const Boton = forwardRef<HTMLButtonElement, Props>(function Boton(
  { variante = 'primario', tamano = 'md', cargando, icono, className = '', children, disabled, type = 'button', ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || cargando}
      aria-busy={cargando || undefined}
      className={clasesBoton(variante, tamano, className)}
      {...rest}
    >
      {cargando ? <Loader2 className="size-4 animate-spin" /> : icono}
      {children}
    </button>
  );
});
