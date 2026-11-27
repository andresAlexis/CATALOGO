import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { CheckCircle2, AlertTriangle, Info, X } from 'lucide-react';

type TipoToast = 'exito' | 'error' | 'info';
interface Toast {
  id: number;
  tipo: TipoToast;
  texto: string;
}

interface ValorToast {
  mostrar: (texto: string, tipo?: TipoToast) => void;
}

const Ctx = createContext<ValorToast | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const cerrar = (id: number) => setToasts((t) => t.filter((x) => x.id !== id));

  const mostrar = useCallback((texto: string, tipo: TipoToast = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, tipo, texto }]);
    setTimeout(() => cerrar(id), tipo === 'error' ? 7000 : 4500);
  }, []);

  const iconos = { exito: CheckCircle2, error: AlertTriangle, info: Info };
  const estilos = {
    exito: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    error: 'border-red-200 bg-red-50 text-red-900',
    info: 'border-stone-200 bg-white text-tinta',
  };

  return (
    <Ctx.Provider value={{ mostrar }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[100] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6"
      >
        {toasts.map((t) => {
          const Icono = iconos[t.tipo];
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex w-full max-w-sm animate-aparecer items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${estilos[t.tipo]}`}
            >
              <Icono className="mt-0.5 size-4 shrink-0" />
              <p className="flex-1">{t.texto}</p>
              <button onClick={() => cerrar(t.id)} aria-label="Cerrar aviso" className="opacity-60 hover:opacity-100">
                <X className="size-4" />
              </button>
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

export function useToast() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useToast debe usarse dentro de ToastProvider');
  return v;
}
