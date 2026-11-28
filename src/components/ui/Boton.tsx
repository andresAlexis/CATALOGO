import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type Variante = 'primario' | 'oro' | 'secundario' | 'fantasma' | 'peligro' | 'whatsapp';
type Tamano = 'sm' | 'md' | 'lg';

const variantes: Record<Variante, string> = {
  primario:
    'bg-gradient-to-r from-tinta via-stone-800 to-tinta text-white hover:from-stone-800 hover:to-stone-900 shadow-sm hover:shadow-md active:scale-[0.98]',
  oro:
    'bg-gradient-to-r from-oro via-ambar to-coral text-white hover:brightness-105 shadow-sm shadow-oro/25 hover:shadow-md active:scale-[0.98]',
  secundario:
    'bg-white text-tinta border border-stone-300 hover:border-oro/60 hover:bg-lienzo-2/50 active:scale-[0.98]',
  fantasma: 'text-tinta-2 hover:bg-stone-200/60 active:scale-[0.98]',
  peligro: 'bg-red-600 text-white hover:bg-red-700 shadow-sm active:scale-[0.98]',
  whatsapp:
    'bg-gradient-to-r from-whatsapp to-emerald-600 text-white hover:from-whatsapp-oscuro hover:to-emerald-700 shadow-sm shadow-whatsapp/25 hover:shadow-md active:scale-[0.98]',
};
const tamanos: Record<Tamano, string> = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-base gap-2',
};

export function clasesBoton(variante: Variante = 'primario', tamano: Tamano = 'md', extra = '') {
  return `inline-flex items-center justify-center rounded-full font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${variantes[variante]} ${tamanos[tamano]} ${extra}`;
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
