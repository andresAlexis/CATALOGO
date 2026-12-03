import { useEffect, useMemo, useRef, useState } from 'react';
import { Crop, ImagePlus, Trash2 } from 'lucide-react';
import { validarImagen } from '@/utils/image';
import { EditorImagenModal } from '@/components/admin/EditorImagenModal';

interface Props {
  archivo: File | null;
  onCambio: (archivo: File | null) => void;
  urlActual?: string | null;
  disabled?: boolean;
  etiqueta?: string;
  ayuda?: string;
  permitirEditar?: boolean;
  onError?: (mensaje: string) => void;
}

/** Selector de imagen con validación (tipo, tamaño, contenido), vista previa y opción de girar/recortar. */
export function SelectorImagen({
  archivo,
  onCambio,
  urlActual,
  disabled,
  etiqueta,
  ayuda,
  permitirEditar = false,
  onError,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [validando, setValidando] = useState(false);
  const [editando, setEditando] = useState(false);
  const vista = useMemo(() => (archivo ? URL.createObjectURL(archivo) : null), [archivo]);

  useEffect(() => () => {
    if (vista) URL.revokeObjectURL(vista);
  }, [vista]);

  async function seleccionar(f: File | undefined) {
    if (!f) return;
    setValidando(true);
    const r = await validarImagen(f);
    setValidando(false);
    if (!r.ok) {
      setError(r.error);
      onError?.(r.error);
      onCambio(null);
      if (input.current) input.current.value = '';
      return;
    }
    setError(null);
    onCambio(f);
  }

  const mostrar = vista ?? urlActual ?? null;

  return (
    <div>
      {etiqueta && <span className="etiqueta">{etiqueta}</span>}
      <div
        className={`relative flex min-h-44 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed transition ${
          error ? 'border-red-300 bg-red-50/40' : 'border-stone-300 bg-stone-50 hover:border-oro'
        }`}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          if (!disabled) void seleccionar(e.dataTransfer.files?.[0]);
        }}
      >
        {mostrar ? (
          <div className="relative w-full">
            <img src={mostrar} alt="Vista previa" className="mx-auto max-h-72 w-full object-contain" />
            {!disabled && (
              <div className="absolute right-2 top-2 flex flex-wrap gap-1.5">
                {permitirEditar && (
                  <button
                    type="button"
                    onClick={() => setEditando(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold text-tinta shadow hover:bg-white"
                  >
                    <Crop className="size-3.5 text-oro-oscuro" /> Girar / Recortar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => input.current?.click()}
                  className="rounded-full bg-white/95 px-3 py-1.5 text-xs font-semibold shadow hover:bg-white"
                >
                  Cambiar
                </button>
                {archivo && (
                  <button
                    type="button"
                    onClick={() => {
                      onCambio(null);
                      if (input.current) input.current.value = '';
                    }}
                    className="rounded-full bg-white/95 p-1.5 text-red-600 shadow hover:bg-white"
                    aria-label="Quitar imagen"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => input.current?.click()}
            className="flex w-full flex-col items-center gap-2 px-4 py-8 text-center text-sm text-stone-500"
          >
            <ImagePlus className="size-8 text-oro" strokeWidth={1.5} />
            <span className="font-medium text-tinta-2">{validando ? 'Verificando imagen…' : 'Haz clic o arrastra una imagen'}</span>
            <span className="text-xs">JPEG, PNG o WEBP · máximo 5 MB</span>
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          disabled={disabled}
          onChange={(e) => void seleccionar(e.target.files?.[0])}
        />
      </div>
      {error ? (
        <p className="mt-1.5 text-xs text-red-600">{error}</p>
      ) : (
        ayuda && <p className="mt-1.5 text-xs text-stone-500">{ayuda}</p>
      )}
      {permitirEditar && (
        <EditorImagenModal
          abierto={editando && Boolean(archivo ?? urlActual)}
          fuente={archivo ?? urlActual ?? null}
          nombreBase={archivo?.name ?? 'imagen'}
          onCerrar={() => setEditando(false)}
          onAplicar={(nuevo) => {
            onCambio(nuevo);
            setEditando(false);
          }}
        />
      )}
    </div>
  );
}
