import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { Boton } from './Boton';

export function Cargando({ texto = 'Cargando…', className = '' }: { texto?: string; className?: string }) {
  return (
    <div role="status" className={`flex flex-col items-center justify-center gap-3 py-16 text-stone-500 ${className}`}>
      <Loader2 className="size-7 animate-spin text-oro" />
      <p className="text-sm">{texto}</p>
    </div>
  );
}

export function EstadoError({ mensaje, onReintentar }: { mensaje: string; onReintentar?: () => void }) {
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center">
      <AlertTriangle className="size-8 text-red-500" />
      <p className="text-sm text-red-800">{mensaje}</p>
      {onReintentar && (
        <Boton variante="secundario" tamano="sm" icono={<RefreshCw className="size-4" />} onClick={onReintentar}>
          Reintentar
        </Boton>
      )}
    </div>
  );
}

export function EstadoVacio({
  titulo,
  texto,
  icono,
  accion,
}: {
  titulo: string;
  texto?: string;
  icono?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-14 text-center">
      <div className="grid size-14 place-items-center rounded-full bg-lienzo-2 text-oro">
        {icono ?? <Inbox className="size-6" />}
      </div>
      <h3 className="text-lg font-semibold">{titulo}</h3>
      {texto && <p className="text-sm text-stone-500">{texto}</p>}
      {accion}
    </div>
  );
}

export function Esqueleto({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-stone-200/70 ${className}`} />;
}
