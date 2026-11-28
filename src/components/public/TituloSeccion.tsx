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
    <div
      className={`mb-6 flex flex-col gap-3 sm:mb-10 sm:gap-4 ${
        centrado ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'
      }`}
    >
      <div className="max-w-2xl">
        {antetitulo && (
          <span className="mb-2 inline-flex items-center gap-2 rounded-full border border-oro/30 bg-white/85 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-oro-oscuro shadow-2xs sm:text-xs">
            <span className="size-1.5 rounded-full bg-coral" aria-hidden="true" />
            {antetitulo}
          </span>
        )}
        <h2 className="text-2xl font-semibold leading-snug text-tinta sm:text-4xl">{titulo}</h2>
        {texto && (
          <p className="mt-2 text-sm leading-relaxed text-stone-600 sm:mt-3 sm:text-base">{texto}</p>
        )}
      </div>
      {accion}
    </div>
  );
}
