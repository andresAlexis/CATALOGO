import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  titulo: string;
  children: ReactNode;
  pie?: ReactNode;
  ancho?: 'sm' | 'md' | 'lg' | 'xl';
}

const anchos = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

export function Modal({ abierto, onCerrar, titulo, children, pie, ancho = 'md' }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const onCerrarRef = useRef(onCerrar);
  onCerrarRef.current = onCerrar;

  useEffect(() => {
    if (!abierto) return;
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrarRef.current();
    };
    window.addEventListener('keydown', onKey);

    // Solo enfoca al abrir por primera vez, nunca al escribir dentro de los campos.
    const nodo = ref.current;
    if (nodo && !nodo.contains(document.activeElement)) {
      const primerCampo = nodo.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([type="file"]):not([type="checkbox"]):not([type="radio"]):not([disabled]), textarea:not([disabled])',
      );
      (primerCampo ?? nodo).focus();
    }

    return () => {
      document.body.style.overflow = anterior;
      window.removeEventListener('keydown', onKey);
    };
  }, [abierto]);

  if (!abierto) return null;

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-stone-950/50 backdrop-blur-sm" onClick={onCerrar} aria-hidden />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        className={`relative flex max-h-[92vh] w-full ${anchos[ancho]} animate-aparecer flex-col rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl`}
      >
        <div className="flex items-center justify-between gap-4 border-b border-stone-200 px-5 py-4">
          <h2 className="font-display text-lg font-semibold">{titulo}</h2>
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Cerrar"
          >
            <X className="size-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-5">{children}</div>
        {pie && <div className="flex flex-wrap justify-end gap-2 border-t border-stone-200 px-5 py-4">{pie}</div>}
      </div>
    </div>,
    document.body,
  );
}
