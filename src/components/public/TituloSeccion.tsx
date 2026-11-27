import type { ReactNode } from 'react';

export function TituloSeccion({
  antetitulo,
  titulo,
  texto,
  accion,
  centrado = false,
}: {
  antetitulo?: string;
  titulo: string;
  texto?: string;
  accion?: ReactNode;
  centrado?: boolean;
}) {
  return (
    <div className={`mb-6 flex flex-col gap-3 sm:mb-10 sm:gap-4 ${centrado ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'}`}>
      <div className="max-w-2xl">
        {antetitulo && <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-oro-oscuro sm:mb-2 sm:text-xs">{antetitulo}</p>}
        <h2 className="text-2xl font-semibold leading-snug sm:text-4xl">{titulo}</h2>
        {texto && <p className="mt-2 text-sm leading-relaxed text-stone-500 sm:mt-3 sm:text-base">{texto}</p>}
      </div>
      {accion}
    </div>
  );
}
