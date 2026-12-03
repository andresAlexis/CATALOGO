import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Maximize,
  RotateCcw,
  RotateCw,
  Undo2,
  X,
} from 'lucide-react';
import { Boton } from '@/components/ui/Boton';

interface Props {
  abierto: boolean;
  fuente: File | string | null;
  nombreBase?: string;
  onCerrar: () => void;
  onAplicar: (archivoEditado: File) => void;
}

interface CajaRecorte {
  x: number; // 0..1
  y: number; // 0..1
  w: number; // 0..1
  h: number; // 0..1
}

type ModoArrastre = 'mover' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

interface ProporcionOpcion {
  id: string;
  etiqueta: string;
  ratio: number | null; // ancho / alto
}

const PROPORCIONES: ProporcionOpcion[] = [
  { id: 'libre', etiqueta: 'Libre', ratio: null },
  { id: '3:4', etiqueta: 'Cuadro 3:4', ratio: 3 / 4 },
  { id: '4:5', etiqueta: 'Vertical 4:5', ratio: 4 / 5 },
  { id: '1:1', etiqueta: 'Cuadrado 1:1', ratio: 1 },
  { id: '4:3', etiqueta: 'Horizontal 4:3', ratio: 4 / 3 },
];

const CAJA_COMPLETA: CajaRecorte = { x: 0, y: 0, w: 1, h: 1 };
const MIN_TAM = 0.12;
const MAX_LADO_TRABAJO = 1800;

function limitar(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function calcularCajaCentrada(anchoImg: number, altoImg: number, ratioObjetivo: number | null): CajaRecorte {
  if (!ratioObjetivo || anchoImg <= 0 || altoImg <= 0) return CAJA_COMPLETA;
  const ratioImg = anchoImg / altoImg;
  if (ratioImg > ratioObjetivo) {
    // La imagen es más ancha que la proporción deseada
    const w = limitar(ratioObjetivo / ratioImg, MIN_TAM, 1);
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = limitar(ratioImg / ratioObjetivo, MIN_TAM, 1);
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

export function EditorImagenModal({
  abierto,
  fuente,
  nombreBase = 'cuadro',
  onCerrar,
  onAplicar,
}: Props) {
  const [imgOriginal, setImgOriginal] = useState<HTMLImageElement | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [procesando, setProcesando] = useState(false);

  // Transformaciones geométricas
  const [rotacion90, setRotacion90] = useState(0); // 0, 90, 180, 270
  const [anguloFino, setAnguloFino] = useState(0); // -15..15
  const [espejoX, setEspejoX] = useState(false);
  const [espejoY, setEspejoY] = useState(false);

  // Proporción y recorte normalizado (0..1 sobre el lienzo transformado)
  const [proporcionId, setProporcionId] = useState<string>('libre');
  const [caja, setCaja] = useState<CajaRecorte>(CAJA_COMPLETA);

  // Imagen transformada lista sobre la cual se recorta con precisión WYSIWYG
  const canvasTrabajoRef = useRef<HTMLCanvasElement | null>(null);
  const [vistaTrabajoUrl, setVistaTrabajoUrl] = useState<string | null>(null);
  const [dimTrabajo, setDimTrabajo] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const contenedorImgRef = useRef<HTMLDivElement>(null);
  const arrastreRef = useRef<{
    modo: ModoArrastre;
    inicioX: number;
    inicioY: number;
    cajaInicial: CajaRecorte;
    rect: DOMRect;
  } | null>(null);

  // 1. Cargar imagen fuente (File local o URL remota con CORS)
  useEffect(() => {
    if (!abierto || !fuente) {
      setImgOriginal(null);
      setVistaTrabajoUrl(null);
      setErrorCarga(null);
      return;
    }

    let cancelado = false;
    let objectUrlTemp: string | null = null;
    setCargando(true);
    setErrorCarga(null);
    setRotacion90(0);
    setAnguloFino(0);
    setEspejoX(false);
    setEspejoY(false);
    setProporcionId('libre');
    setCaja(CAJA_COMPLETA);

    const img = new Image();
    if (typeof fuente === 'string') {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      if (cancelado) return;
      setImgOriginal(img);
      setCargando(false);
    };
    img.onerror = () => {
      if (cancelado) return;
      setErrorCarga('No se pudo cargar la imagen para editarla. Intenta seleccionarla desde tu dispositivo.');
      setCargando(false);
    };

    if (fuente instanceof File) {
      objectUrlTemp = URL.createObjectURL(fuente);
      img.src = objectUrlTemp;
    } else {
      // Parámetro de caché limpio para evitar respuestas cacheadas sin cabecera CORS
      const sep = fuente.includes('?') ? '&' : '?';
      img.src = `${fuente}${sep}editar=1`;
    }

    return () => {
      cancelado = true;
      if (objectUrlTemp) URL.revokeObjectURL(objectUrlTemp);
    };
  }, [abierto, fuente]);

  // 2. Renderizar imagen con rotación + espejo en un canvas de trabajo
  useEffect(() => {
    if (!imgOriginal) return;

    const radBase = ((rotacion90 + anguloFino) * Math.PI) / 180;
    const cos = Math.abs(Math.cos(radBase));
    const sin = Math.abs(Math.sin(radBase));

    const escalaInicial = Math.min(
      1,
      MAX_LADO_TRABAJO / Math.max(imgOriginal.naturalWidth, imgOriginal.naturalHeight),
    );
    const wOrig = imgOriginal.naturalWidth * escalaInicial;
    const hOrig = imgOriginal.naturalHeight * escalaInicial;

    const anchoRotado = Math.max(1, Math.round(wOrig * cos + hOrig * sin));
    const altoRotado = Math.max(1, Math.round(wOrig * sin + hOrig * cos));

    const canvas = document.createElement('canvas');
    canvas.width = anchoRotado;
    canvas.height = altoRotado;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#1c1917';
    ctx.fillRect(0, 0, anchoRotado, altoRotado);
    ctx.save();
    ctx.translate(anchoRotado / 2, altoRotado / 2);
    ctx.rotate(radBase);
    ctx.scale(espejoX ? -1 : 1, espejoY ? -1 : 1);
    ctx.drawImage(imgOriginal, -wOrig / 2, -hOrig / 2, wOrig, hOrig);
    ctx.restore();

    canvasTrabajoRef.current = canvas;
    setDimTrabajo({ w: anchoRotado, h: altoRotado });

    const propObj = PROPORCIONES.find((p) => p.id === proporcionId);
    if (propObj?.ratio) {
      setCaja(calcularCajaCentrada(anchoRotado, altoRotado, propObj.ratio));
    }

    let urlRevocar: string | null = null;
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        urlRevocar = URL.createObjectURL(blob);
        setVistaTrabajoUrl((prev) => {
          if (prev) URL.revokeObjectURL(prev);
          return urlRevocar;
        });
      },
      'image/jpeg',
      0.92,
    );

    return () => {
      if (urlRevocar) URL.revokeObjectURL(urlRevocar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imgOriginal, rotacion90, anguloFino, espejoX, espejoY]);

  // Bloqueo de scroll y cierre con Escape
  useEffect(() => {
    if (!abierto) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !procesando) onCerrar();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [abierto, onCerrar, procesando]);

  function elegirProporcion(opcion: ProporcionOpcion) {
    setProporcionId(opcion.id);
    if (opcion.ratio && dimTrabajo.w > 0 && dimTrabajo.h > 0) {
      setCaja(calcularCajaCentrada(dimTrabajo.w, dimTrabajo.h, opcion.ratio));
    }
  }

  function restablecerTodo() {
    setRotacion90(0);
    setAnguloFino(0);
    setEspejoX(false);
    setEspejoY(false);
    setProporcionId('libre');
    setCaja(CAJA_COMPLETA);
  }

  function iniciarArrastre(modo: ModoArrastre, e: ReactPointerEvent<HTMLElement>) {
    e.preventDefault();
    e.stopPropagation();
    const nodo = contenedorImgRef.current;
    if (!nodo) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    arrastreRef.current = {
      modo,
      inicioX: e.clientX,
      inicioY: e.clientY,
      cajaInicial: { ...caja },
      rect: nodo.getBoundingClientRect(),
    };
  }

  function moverArrastre(e: ReactPointerEvent<HTMLElement>) {
    const estado = arrastreRef.current;
    if (!estado || estado.rect.width <= 0 || estado.rect.height <= 0) return;

    const dx = (e.clientX - estado.inicioX) / estado.rect.width;
    const dy = (e.clientY - estado.inicioY) / estado.rect.height;
    const ini = estado.cajaInicial;
    const propActiva = PROPORCIONES.find((p) => p.id === proporcionId)?.ratio ?? null;

    if (estado.modo === 'mover') {
      const nx = limitar(ini.x + dx, 0, 1 - ini.w);
      const ny = limitar(ini.y + dy, 0, 1 - ini.h);
      setCaja({ x: nx, y: ny, w: ini.w, h: ini.h });
      return;
    }

    let izq = ini.x;
    let arr = ini.y;
    let der = ini.x + ini.w;
    let aba = ini.y + ini.h;

    if (estado.modo.includes('w')) izq = limitar(ini.x + dx, 0, der - MIN_TAM);
    if (estado.modo.includes('e')) der = limitar(ini.x + ini.w + dx, izq + MIN_TAM, 1);
    if (estado.modo.includes('n')) arr = limitar(ini.y + dy, 0, aba - MIN_TAM);
    if (estado.modo.includes('s')) aba = limitar(ini.y + ini.h + dy, arr + MIN_TAM, 1);

    let nw = der - izq;
    let nh = aba - arr;

    // Si hay una proporción fija seleccionada, ajusta la altura o el ancho manteniendo la relación
    if (propActiva && dimTrabajo.w > 0 && dimTrabajo.h > 0) {
      const ratioNorm = propActiva / (dimTrabajo.w / dimTrabajo.h); // w_norm / h_norm
      if (estado.modo === 'n' || estado.modo === 's') {
        nw = nh * ratioNorm;
        if (izq + nw > 1) {
          nw = 1 - izq;
          nh = nw / ratioNorm;
        }
      } else {
        nh = nw / ratioNorm;
        if (arr + nh > 1) {
          nh = 1 - arr;
          nw = nh * ratioNorm;
        }
      }
      if (estado.modo.includes('w')) izq = limitar(der - nw, 0, 1 - nw);
      if (estado.modo.includes('n')) arr = limitar(aba - nh, 0, 1 - nh);
    }

    setCaja({
      x: limitar(izq, 0, 1 - MIN_TAM),
      y: limitar(arr, 0, 1 - MIN_TAM),
      w: limitar(nw, MIN_TAM, 1),
      h: limitar(nh, MIN_TAM, 1),
    });
  }

  function terminarArrastre() {
    arrastreRef.current = null;
  }

  async function aplicarEdicion() {
    const canvasBase = canvasTrabajoRef.current;
    if (!canvasBase || procesando) return;
    setProcesando(true);

    try {
      const sx = Math.round(caja.x * canvasBase.width);
      const sy = Math.round(caja.y * canvasBase.height);
      const sw = Math.max(50, Math.round(caja.w * canvasBase.width));
      const sh = Math.max(50, Math.round(caja.h * canvasBase.height));

      const salida = document.createElement('canvas');
      salida.width = sw;
      salida.height = sh;
      const ctx = salida.getContext('2d');
      if (!ctx) throw new Error('No se pudo preparar el lienzo de recorte.');

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, sw, sh);
      ctx.drawImage(canvasBase, sx, sy, sw, sh, 0, 0, sw, sh);

      const blob = await new Promise<Blob | null>((res) => salida.toBlob(res, 'image/jpeg', 0.92));
      if (!blob) throw new Error('No se pudo exportar la imagen recortada.');

      const limpio = nombreBase.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || 'cuadro';
      const archivoFinal = new File([blob], `${limpio}-editada-${Date.now()}.jpg`, {
        type: 'image/jpeg',
      });
      onAplicar(archivoFinal);
    } catch (err) {
      setErrorCarga((err as Error).message);
    } finally {
      setProcesando(false);
    }
  }

  if (!abierto) return null;

  const pxAncho = Math.round(caja.w * dimTrabajo.w);
  const pxAlto = Math.round(caja.h * dimTrabajo.h);

  return createPortal(
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-stone-950/80 p-2 backdrop-blur-sm sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Recortar y girar imagen"
        className="flex max-h-[95dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl sm:rounded-3xl"
      >
        {/* Cabecera */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-oro-claro/60 text-oro-oscuro">
              <Crop className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold sm:text-lg">
                Girar y recortar fotografía
              </h2>
              <p className="text-[11px] text-stone-500 sm:text-xs">
                Arrastra las esquinas del recuadro o usa los botones de rotación
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={procesando}
            onClick={onCerrar}
            className="rounded-full p-1.5 text-stone-500 hover:bg-stone-100"
            aria-label="Cerrar editor"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Cuerpo del editor */}
        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {errorCarga ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
              {errorCarga}
            </div>
          ) : cargando || !vistaTrabajoUrl ? (
            <div className="grid min-h-72 place-items-center rounded-2xl bg-stone-900 text-sm text-stone-300">
              Preparando imagen para edición…
            </div>
          ) : (
            <>
              {/* Escenario oscuro con el recuadro interactivo */}
              <div className="flex min-h-[270px] items-center justify-center overflow-hidden rounded-2xl bg-stone-900 p-3 select-none sm:min-h-[360px] sm:p-5">
                <div
                  ref={contenedorImgRef}
                  onPointerMove={moverArrastre}
                  onPointerUp={terminarArrastre}
                  onPointerCancel={terminarArrastre}
                  className="relative inline-block max-h-[52dvh] max-w-full touch-none"
                >
                  <img
                    src={vistaTrabajoUrl}
                    alt="Imagen en edición"
                    draggable={false}
                    className="block max-h-[52dvh] w-auto max-w-full object-contain pointer-events-none select-none"
                  />

                  {/* Recuadro de recorte con máscara oscura exterior y cuadrícula 3x3 */}
                  <div
                    onPointerDown={(e) => iniciarArrastre('mover', e)}
                    style={{
                      left: `${caja.x * 100}%`,
                      top: `${caja.y * 100}%`,
                      width: `${caja.w * 100}%`,
                      height: `${caja.h * 100}%`,
                      boxShadow: '0 0 0 9999px rgba(12, 10, 9, 0.62)',
                    }}
                    className="absolute cursor-move border-2 border-oro-claro"
                  >
                    {/* Guías de tercios */}
                    <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
                      {Array.from({ length: 9 }).map((_, idx) => (
                        <div key={idx} className="border border-white/25" />
                      ))}
                    </div>

                    {/* Medida resultante en vivo */}
                    {pxAncho > 0 && pxAlto > 0 && (
                      <span className="pointer-events-none absolute left-2 top-2 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {pxAncho} × {pxAlto} px
                      </span>
                    )}

                    {/* Tiradores de las 4 esquinas (grandes para dedo y mouse) */}
                    <span
                      onPointerDown={(e) => iniciarArrastre('nw', e)}
                      className="absolute -left-2.5 -top-2.5 size-5 cursor-nwse-resize rounded-full border-2 border-tinta bg-oro-claro shadow"
                    />
                    <span
                      onPointerDown={(e) => iniciarArrastre('ne', e)}
                      className="absolute -right-2.5 -top-2.5 size-5 cursor-nesw-resize rounded-full border-2 border-tinta bg-oro-claro shadow"
                    />
                    <span
                      onPointerDown={(e) => iniciarArrastre('sw', e)}
                      className="absolute -bottom-2.5 -left-2.5 size-5 cursor-nesw-resize rounded-full border-2 border-tinta bg-oro-claro shadow"
                    />
                    <span
                      onPointerDown={(e) => iniciarArrastre('se', e)}
                      className="absolute -bottom-2.5 -right-2.5 size-5 cursor-nwse-resize rounded-full border-2 border-tinta bg-oro-claro shadow"
                    />

                    {/* Tiradores laterales en modo Libre */}
                    {proporcionId === 'libre' && (
                      <>
                        <span
                          onPointerDown={(e) => iniciarArrastre('n', e)}
                          className="absolute left-1/2 -top-1.5 h-3 w-7 -translate-x-1/2 cursor-ns-resize rounded-full bg-white shadow"
                        />
                        <span
                          onPointerDown={(e) => iniciarArrastre('s', e)}
                          className="absolute -bottom-1.5 left-1/2 h-3 w-7 -translate-x-1/2 cursor-ns-resize rounded-full bg-white shadow"
                        />
                        <span
                          onPointerDown={(e) => iniciarArrastre('w', e)}
                          className="absolute top-1/2 -left-1.5 h-7 w-3 -translate-y-1/2 cursor-ew-resize rounded-full bg-white shadow"
                        />
                        <span
                          onPointerDown={(e) => iniciarArrastre('e', e)}
                          className="absolute top-1/2 -right-1.5 h-7 w-3 -translate-y-1/2 cursor-ew-resize rounded-full bg-white shadow"
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Controles de rotación, espejo y proporciones */}
              <div className="grid gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 sm:grid-cols-2 sm:p-4">
                {/* Columna 1: Rotación y volteo */}
                <div className="space-y-2.5">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Rotar y voltear
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRotacion90((r) => (r + 270) % 360);
                        setCaja(CAJA_COMPLETA);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-tinta shadow-2xs transition hover:border-oro active:scale-95"
                    >
                      <RotateCcw className="size-3.5 text-oro-oscuro" /> 90° Izq.
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRotacion90((r) => (r + 90) % 360);
                        setCaja(CAJA_COMPLETA);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-tinta shadow-2xs transition hover:border-oro active:scale-95"
                    >
                      <RotateCw className="size-3.5 text-oro-oscuro" /> 90° Der.
                    </button>
                    <button
                      type="button"
                      onClick={() => setEspejoX((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 ${
                        espejoX
                          ? 'border-oro bg-oro-claro/50 text-tinta'
                          : 'border-stone-200 bg-white text-tinta hover:border-oro'
                      }`}
                    >
                      <FlipHorizontal2 className="size-3.5" /> Espejo H
                    </button>
                    <button
                      type="button"
                      onClick={() => setEspejoY((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 ${
                        espejoY
                          ? 'border-oro bg-oro-claro/50 text-tinta'
                          : 'border-stone-200 bg-white text-tinta hover:border-oro'
                      }`}
                    >
                      <FlipVertical2 className="size-3.5" /> Espejo V
                    </button>
                  </div>

                  {/* Deslizador para enderezar fotos levemente inclinadas */}
                  <div className="pt-1">
                    <div className="flex items-center justify-between text-xs text-stone-600">
                      <span>Enderezar inclinación</span>
                      <span className="font-mono font-semibold">{anguloFino > 0 ? `+${anguloFino}°` : `${anguloFino}°`}</span>
                    </div>
                    <input
                      type="range"
                      min={-15}
                      max={15}
                      step={1}
                      value={anguloFino}
                      onChange={(e) => setAnguloFino(Number(e.target.value))}
                      className="mt-1 w-full accent-oro"
                    />
                  </div>
                </div>

                {/* Columna 2: Proporción de recorte */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                      Formato de recorte
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setProporcionId('libre');
                        setCaja(CAJA_COMPLETA);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-oro-oscuro hover:underline"
                    >
                      <Maximize className="size-3" /> Imagen completa
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {PROPORCIONES.map((op) => (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => elegirProporcion(op)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold transition active:scale-95 ${
                          proporcionId === op.id
                            ? 'border-tinta bg-tinta text-white shadow-2xs'
                            : 'border-stone-200 bg-white text-tinta-2 hover:border-stone-300'
                        }`}
                      >
                        {op.etiqueta}
                      </button>
                    ))}
                  </div>

                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={restablecerTodo}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-tinta"
                    >
                      <Undo2 className="size-3.5" /> Deshacer giros y recortes
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Pie */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-stone-200 px-4 py-3.5 sm:px-6">
          <Boton variante="secundario" disabled={procesando} onClick={onCerrar}>
            Cancelar
          </Boton>
          <Boton
            variante="oro"
            cargando={procesando}
            disabled={cargando || Boolean(errorCarga)}
            icono={<Check className="size-4" />}
            onClick={() => void aplicarEdicion()}
          >
            {procesando ? 'Aplicando…' : 'Aplicar recorte y giro'}
          </Boton>
        </div>
      </div>
    </div>,
    document.body,
  );
}
