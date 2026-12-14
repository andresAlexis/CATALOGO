import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Crop, ImagePlus, Star, Trash2 } from 'lucide-react';
import { idUnico, validarImagen } from '@/utils/image';
import { MAX_IMAGENES_PRODUCTO } from '@/utils/imagenesProducto';
import { EditorImagenModal } from '@/components/admin/EditorImagenModal';

export interface ItemImagenAdmin {
  id: string;
  tipo: 'existente' | 'nueva';
  urlVista: string;
  archivo?: File;
  urlRemotaOriginal?: string;
}

interface Props {
  items: ItemImagenAdmin[];
  onCambio: (items: ItemImagenAdmin[]) => void;
  disabled?: boolean;
}

export function GestorImagenesProducto({ items, onCambio, disabled }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [validando, setValidando] = useState(false);
  const [indiceEditando, setIndiceEditando] = useState<number | null>(null);

  const disponibles = MAX_IMAGENES_PRODUCTO - items.length;

  async function agregarArchivos(listaArchivos: FileList | File[] | null) {
    if (!listaArchivos || listaArchivos.length === 0) return;
    const arreglo = Array.from(listaArchivos);

    if (disponibles <= 0) {
      setError(`Puedes subir hasta ${MAX_IMAGENES_PRODUCTO} fotografías por cuadro.`);
      return;
    }

    const seleccionados = arreglo.slice(0, disponibles);
    setValidando(true);
    setError(null);

    const nuevos: ItemImagenAdmin[] = [];
    let primerError: string | null = null;

    for (const f of seleccionados) {
      const val = await validarImagen(f);
      if (!val.ok) {
        if (!primerError) primerError = `${f.name}: ${val.error}`;
        continue;
      }
      nuevos.push({
        id: idUnico(),
        tipo: 'nueva',
        urlVista: URL.createObjectURL(f),
        archivo: f,
      });
    }

    setValidando(false);
    if (inputRef.current) inputRef.current.value = '';

    if (arreglo.length > disponibles) {
      primerError = `Se agregaron ${nuevos.length} foto(s). El límite es de ${MAX_IMAGENES_PRODUCTO} por cuadro.`;
    }
    if (primerError) setError(primerError);
    if (nuevos.length > 0) {
      onCambio([...items, ...nuevos]);
    }
  }

  function eliminarItem(idx: number) {
    const objetivo = items[idx];
    if (objetivo?.tipo === 'nueva') {
      URL.revokeObjectURL(objetivo.urlVista);
    }
    onCambio(items.filter((_, i) => i !== idx));
  }

  function moverItem(idx: number, direccion: -1 | 1) {
    const destino = idx + direccion;
    if (destino < 0 || destino >= items.length) return;
    const copia = [...items];
    const [extraido] = copia.splice(idx, 1);
    copia.splice(destino, 0, extraido);
    onCambio(copia);
  }

  function hacerPortada(idx: number) {
    if (idx <= 0 || idx >= items.length) return;
    const copia = [...items];
    const [elegida] = copia.splice(idx, 1);
    copia.unshift(elegida);
    onCambio(copia);
  }

  function guardarImagenEditada(archivoEditado: File) {
    if (indiceEditando === null) return;
    const actual = items[indiceEditando];
    if (!actual) {
      setIndiceEditando(null);
      return;
    }

    if (actual.tipo === 'nueva') {
      URL.revokeObjectURL(actual.urlVista);
    }

    const nuevaUrlVista = URL.createObjectURL(archivoEditado);
    const actualizado: ItemImagenAdmin = {
      id: actual.id,
      tipo: 'nueva',
      urlVista: nuevaUrlVista,
      archivo: archivoEditado,
      urlRemotaOriginal:
        actual.tipo === 'existente' ? actual.urlVista : actual.urlRemotaOriginal,
    };

    const copia = [...items];
    copia[indiceEditando] = actualizado;
    onCambio(copia);
    setIndiceEditando(null);
  }

  const itemEnEdicion = indiceEditando !== null ? (items[indiceEditando] ?? null) : null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="etiqueta mb-0">
          Fotografías del cuadro ({items.length}/{MAX_IMAGENES_PRODUCTO})
        </span>
        {items.length > 0 && disponibles > 0 && !disabled && (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-full bg-oro-claro/55 px-3 py-1 text-xs font-semibold text-oro-oscuro transition hover:bg-oro hover:text-white"
          >
            <ImagePlus className="size-3.5" /> Agregar más fotos
          </button>
        )}
      </div>

      {/* Grilla de fotos actuales con controles de orden, portada, recorte/giro y borrado */}
      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {items.map((item, idx) => {
            const esPortada = idx === 0;
            return (
              <div
                key={item.id}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border bg-white shadow-2xs transition ${
                  esPortada ? 'border-oro ring-2 ring-oro/25' : 'border-stone-200'
                }`}
              >
                <div className="relative aspect-square overflow-hidden bg-stone-100">
                  <img
                    src={item.urlVista}
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 size-full scale-125 object-cover opacity-35 blur-lg"
                  />
                  <img
                    src={item.urlVista}
                    alt={`Foto ${idx + 1}`}
                    className="relative z-10 size-full object-contain p-1.5 drop-shadow-sm"
                  />

                  {esPortada ? (
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-tinta/90 px-2.5 py-0.5 text-[10px] font-bold text-oro-claro backdrop-blur">
                      <Star className="size-3 fill-current text-ambar" /> Portada
                    </span>
                  ) : (
                    !disabled && (
                      <button
                        type="button"
                        onClick={() => hacerPortada(idx)}
                        className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur transition hover:bg-oro hover:text-tinta"
                        title="Usar esta foto como portada principal"
                      >
                        Hacer portada
                      </button>
                    )
                  )}

                  {!disabled && (
                    <button
                      type="button"
                      onClick={() => eliminarItem(idx)}
                      aria-label={`Quitar foto ${idx + 1}`}
                      className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-white/95 text-red-600 shadow transition hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  )}
                </div>

                {/* Acciones inferiores: Recortar/Girar + Mover */}
                {!disabled && (
                  <div className="flex items-center justify-between gap-1 border-t border-stone-100 bg-stone-50/80 px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => setIndiceEditando(idx)}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-tinta ring-1 ring-stone-200 transition hover:ring-oro"
                      title="Girar o recortar esta imagen"
                    >
                      <Crop className="size-3 text-oro-oscuro" /> Girar / Recortar
                    </button>

                    {items.length > 1 && (
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moverItem(idx, -1)}
                          aria-label="Mover antes"
                          className="rounded p-1 text-stone-500 hover:bg-stone-200/70 disabled:opacity-30"
                        >
                          <ArrowLeft className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === items.length - 1}
                          onClick={() => moverItem(idx, 1)}
                          aria-label="Mover después"
                          className="rounded p-1 text-stone-500 hover:bg-stone-200/70 disabled:opacity-30"
                        >
                          <ArrowRight className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Zona para soltar o elegir 1 o varias imágenes */}
      {disponibles > 0 && (
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!disabled) void agregarArchivos(e.dataTransfer.files);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed transition ${
            error ? 'border-red-300 bg-red-50/40' : 'border-stone-300 bg-stone-50 hover:border-oro'
          }`}
        >
          <button
            type="button"
            disabled={disabled || validando}
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center gap-1.5 px-4 py-6 text-center text-sm text-stone-500"
          >
            <ImagePlus className="size-7 text-oro" strokeWidth={1.6} />
            <span className="font-medium text-tinta-2">
              {validando
                ? 'Verificando imágenes…'
                : items.length === 0
                  ? 'Haz clic o arrastra una o varias fotografías'
                  : `Agregar más fotografías (${disponibles} disponible${disponibles === 1 ? '' : 's'})`}
            </span>
            <span className="text-xs">
              Puedes seleccionar varias de una vez · Luego podrás girarlas, recortarlas y elegir la portada
            </span>
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        disabled={disabled}
        onChange={(e) => void agregarArchivos(e.target.files)}
      />

      {error ? (
        <p className="text-xs text-red-600">{error}</p>
      ) : (
        <p className="text-xs text-stone-500">
          La primera foto («Portada») se muestra en el catálogo y en la vista previa de WhatsApp; las demás se ven en la galería del cuadro.
        </p>
      )}

      {/* Modal de edición para girar y recortar cualquiera de las fotos */}
      <EditorImagenModal
        abierto={indiceEditando !== null && Boolean(itemEnEdicion)}
        fuente={itemEnEdicion ? (itemEnEdicion.archivo ?? itemEnEdicion.urlVista) : null}
        nombreBase={itemEnEdicion?.archivo?.name ?? `foto-${(indiceEditando ?? 0) + 1}`}
        onCerrar={() => setIndiceEditando(null)}
        onAplicar={guardarImagenEditada}
      />
    </div>
  );
}
