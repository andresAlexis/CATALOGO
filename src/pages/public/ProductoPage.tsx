import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  ChevronLeft,
  ChevronRight,
  Frame,
  Heart,
  Lightbulb,
  Maximize2,
  ShieldCheck,
  Tag,
  X,
} from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useConfig } from '@/contexts/ConfigContext';
import { useAsync } from '@/hooks/useAsync';
import { useConsultaProducto } from '@/hooks/useConsultaProducto';
import { useFavoritos } from '@/hooks/useFavoritos';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { listarRelacionados, obtenerProductoActivo } from '@/services/productos';
import { conPrecio } from '@/utils/price';
import { formatearBs } from '@/utils/format';
import { obtenerImagenesProducto } from '@/utils/imagenesProducto';
import { whatsappConfigurado } from '@/utils/whatsapp';
import { Boton, clasesBoton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Imagen } from '@/components/ui/Imagen';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import { TarjetaProducto } from '@/components/public/TarjetaProducto';

export default function ProductoPage() {
  const { id } = useParams();
  const navegar = useNavigate();
  const idNum = Number(id);
  const valido = Number.isInteger(idNum) && idNum > 0;
  const { config } = useConfig();
  const { categorias, cargando: cargandoCat } = useCatalogo();
  const { consultar, enviandoId } = useConsultaProducto();
  const { esFavorito, alternarFavorito } = useFavoritos();

  const [fotoIdx, setFotoIdx] = useState(0);
  const [ampliada, setAmpliada] = useState(false);
  const [inclinacion, setInclinacion] = useState<{ rx: number; ry: number; lx: number; ly: number } | null>(
    null,
  );
  const touchXRef = useRef<number | null>(null);

  const productoQ = useAsync(() => (valido ? obtenerProductoActivo(idNum) : Promise.resolve(null)), [idNum]);
  const base = productoQ.datos;
  const relacionadosQ = useAsync(
    () => (base ? listarRelacionados(base.id_categoria, base.id_producto) : Promise.resolve([])),
    [base?.id_producto],
  );

  const [producto] = base ? conPrecio([base], categorias) : [];
  const visible = producto && producto.categoria;
  useTituloPagina(visible ? producto.nombre : 'Producto');

  const fotos = obtenerImagenesProducto(producto?.imagen_url);
  const totalFotos = fotos.length;
  const indiceSeguro = totalFotos > 0 ? fotoIdx % totalFotos : 0;
  const fotoActual = fotos[indiceSeguro] ?? null;

  // Reinicia a la portada cuando se cambia de producto
  useEffect(() => {
    setFotoIdx(0);
  }, [idNum]);

  useEffect(() => {
    if (!ampliada) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAmpliada(false);
      if (totalFotos > 1 && e.key === 'ArrowRight') {
        setFotoIdx((actual) => (actual + 1) % totalFotos);
      }
      if (totalFotos > 1 && e.key === 'ArrowLeft') {
        setFotoIdx((actual) => (actual - 1 + totalFotos) % totalFotos);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [ampliada, totalFotos]);

  if (productoQ.cargando || cargandoCat) return <Cargando texto="Cargando cuadro…" className="min-h-[60vh]" />;
  if (productoQ.error)
    return (
      <div className="contenedor py-16">
        <EstadoError mensaje={productoQ.error} onReintentar={productoQ.recargar} />
      </div>
    );
  if (!visible)
    return (
      <div className="contenedor py-16">
        <EstadoVacio
          titulo="Cuadro no disponible"
          texto="Este diseño no existe o ya no se encuentra activo en el catálogo."
          accion={<Link to="/catalogo" className={clasesBoton('primario')}>Ver catálogo</Link>}
        />
      </div>
    );

  const relacionados = conPrecio(relacionadosQ.datos ?? [], categorias);
  const waListo = whatsappConfigurado(config.whatsapp);
  const consultando = enviandoId === producto.id_producto;
  const gustado = esFavorito(producto.id_producto);
  const es3D = (producto.categoria?.nombre ?? '').toLowerCase().includes('3d');

  function volver() {
    if (window.history.length > 2) navegar(-1);
    else navegar(`/catalogo?categoria=${producto.id_categoria}`);
  }

  function irAnterior() {
    if (totalFotos <= 1) return;
    setFotoIdx((actual) => (actual - 1 + totalFotos) % totalFotos);
  }

  function irSiguiente() {
    if (totalFotos <= 1) return;
    setFotoIdx((actual) => (actual + 1) % totalFotos);
  }

  function moverEscenario(e: MouseEvent<HTMLDivElement>) {
    if (window.innerWidth < 1024) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setInclinacion({
      rx: (0.5 - py) * 7,
      ry: (px - 0.5) * 7,
      lx: Math.round(px * 100),
      ly: Math.round(py * 100),
    });
  }

  return (
    <div className="contenedor py-4 sm:py-8 lg:py-12">
      {/* Navegación superior interactiva */}
      <div className="mb-3.5 flex items-center justify-between gap-2 sm:mb-6">
        <button
          type="button"
          onClick={volver}
          className="inline-flex h-9 items-center gap-1.5 rounded-full border border-stone-200/90 bg-white px-3.5 text-xs font-semibold text-tinta shadow-2xs transition hover:border-oro/60 active:scale-95 sm:h-10 sm:px-4 sm:text-sm"
        >
          <ArrowLeft className="size-4" /> Volver
        </button>

        <div className="flex items-center gap-2">
          {producto.categoria && (
            <Link
              to={`/catalogo?categoria=${producto.id_categoria}`}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider transition sm:text-xs ${
                es3D
                  ? 'bg-ambar-claro text-oro-oscuro hover:bg-ambar/30'
                  : 'bg-esmeralda-claro text-esmeralda-oscuro hover:bg-esmeralda/20'
              }`}
            >
              <Tag className="size-3.5" /> {producto.categoria.nombre}
            </Link>
          )}

          <button
            type="button"
            onClick={() => alternarFavorito(producto.id_producto)}
            aria-pressed={gustado}
            aria-label={gustado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-all active:scale-95 sm:h-10 sm:px-3.5 ${
              gustado
                ? 'bg-coral text-white shadow-sm'
                : 'border border-stone-200 bg-white text-tinta-2 hover:border-coral/40 hover:text-coral'
            }`}
          >
            <Heart className={`size-4 ${gustado ? 'fill-current animate-latido' : ''}`} />
            <span className="hidden sm:inline">{gustado ? 'Guardado' : 'Favorito'}</span>
          </button>
        </div>
      </div>

      {/* Ficha unificada en móvil / vitrina interactiva de 2 columnas en escritorio */}
      <article className="animate-aparecer overflow-hidden rounded-3xl bg-white shadow-marco ring-1 ring-stone-200/80 lg:grid lg:grid-cols-[1.14fr_1fr]">
        {/* Columna fotográfica: escenario + miniaturas cuando hay varias imágenes */}
        <div
          className={`flex flex-col justify-between ${
            es3D
              ? 'bg-gradient-to-br from-[#2a1d11] via-[#1f1711] to-[#171310]'
              : 'bg-gradient-to-br from-esmeralda-claro/45 via-lienzo-2/75 to-amber-50/50'
          }`}
        >
          <div
            onClick={() => fotoActual && setAmpliada(true)}
            onMouseMove={moverEscenario}
            onMouseLeave={() => setInclinacion(null)}
            onTouchStart={(e) => {
              touchXRef.current = e.touches[0]?.clientX ?? null;
            }}
            onTouchEnd={(e) => {
              if (touchXRef.current === null || totalFotos <= 1) return;
              const finX = e.changedTouches[0]?.clientX ?? touchXRef.current;
              const delta = finX - touchXRef.current;
              touchXRef.current = null;
              if (Math.abs(delta) > 42) {
                if (delta < 0) irSiguiente();
                else irAnterior();
              }
            }}
            className={`relative flex min-h-[295px] flex-1 items-center justify-center overflow-hidden p-4 sm:min-h-[420px] sm:p-8 lg:min-h-[490px] ${
              fotoActual ? 'cursor-zoom-in' : ''
            }`}
          >
            {/* Halo ambiental detrás del cuadro */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute size-64 rounded-full blur-3xl sm:size-80 ${
                es3D ? 'animate-brillo-led bg-ambar/35' : 'bg-esmeralda/20'
              }`}
            />

            {/* Reflejo puntual siguiendo el cursor en escritorio */}
            {inclinacion && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-60 transition-opacity"
                style={{
                  background: `radial-gradient(360px circle at ${inclinacion.lx}% ${inclinacion.ly}%, rgba(255,255,255,0.22), transparent 65%)`,
                }}
              />
            )}

            {fotoActual ? (
              <img
                key={fotoActual}
                src={fotoActual}
                alt={`${producto.nombre} — foto ${indiceSeguro + 1}`}
                style={
                  inclinacion
                    ? {
                        transform: `perspective(900px) rotateX(${inclinacion.rx}deg) rotateY(${inclinacion.ry}deg) scale(1.015)`,
                      }
                    : undefined
                }
                className="relative z-10 max-h-[48vh] w-full animate-aparecer rounded-2xl object-contain drop-shadow-2xl transition-transform duration-200 ease-out sm:max-h-[450px]"
              />
            ) : (
              <div className="relative z-10 w-full max-w-xs overflow-hidden rounded-2xl">
                <Imagen src={null} alt={producto.nombre} className="aspect-[4/5] w-full" prioridad />
              </div>
            )}

            {producto.destacado && (
              <span className="absolute left-3.5 top-3.5 z-20 inline-flex items-center gap-1 rounded-full bg-tinta/85 px-2.5 py-1 text-[11px] font-semibold text-oro-claro backdrop-blur">
                <Award className="size-3.5 text-ambar" /> Favorito
              </span>
            )}

            {/* Flechas laterales cuando el cuadro tiene más de 1 fotografía */}
            {totalFotos > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    irAnterior();
                  }}
                  aria-label="Foto anterior"
                  className="absolute left-2.5 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white shadow backdrop-blur transition hover:bg-black/80 active:scale-95 sm:left-3.5 sm:size-10"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    irSiguiente();
                  }}
                  aria-label="Foto siguiente"
                  className="absolute right-2.5 top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white shadow backdrop-blur transition hover:bg-black/80 active:scale-95 sm:right-3.5 sm:size-10"
                >
                  <ChevronRight className="size-5" />
                </button>

                <span className="pointer-events-none absolute bottom-3.5 left-3.5 z-20 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
                  {indiceSeguro + 1} / {totalFotos}
                </span>
              </>
            )}

            {fotoActual && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setAmpliada(true);
                }}
                aria-label="Ver foto en pantalla completa"
                className="absolute bottom-3.5 right-3.5 z-20 inline-flex items-center gap-1.5 rounded-full bg-tinta/85 px-3.5 py-1.5 text-xs font-medium text-white shadow-sm backdrop-blur transition hover:bg-tinta active:scale-95"
              >
                <Maximize2 className="size-3.5 text-oro-claro" /> Ampliar
              </button>
            )}
          </div>

          {/* Tira interactiva de miniaturas si hay más de 1 imagen */}
          {totalFotos > 1 && (
            <div
              className={`sin-barra flex items-center justify-center gap-2 overflow-x-auto border-t px-4 py-3 ${
                es3D ? 'border-white/10 bg-black/25' : 'border-stone-200/70 bg-white/55'
              }`}
            >
              {fotos.map((url, idx) => {
                const activa = idx === indiceSeguro;
                return (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setFotoIdx(idx)}
                    aria-label={`Ver foto ${idx + 1}`}
                    className={`relative size-14 shrink-0 overflow-hidden rounded-xl transition-all sm:size-16 ${
                      activa
                        ? 'scale-105 ring-2 ring-oro shadow-sm'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  >
                    <img src={url} alt="" className="size-full object-cover" />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Detalles integrados con jerarquía clara y sellos visuales */}
        <div className="flex flex-col justify-between p-5 sm:p-8 lg:p-10">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-stone-400">
              <span
                className={`font-semibold uppercase tracking-wider ${
                  es3D ? 'text-oro-oscuro' : 'text-esmeralda-oscuro'
                }`}
              >
                {producto.categoria?.nombre}
              </span>
              <span>Código #{producto.id_producto}</span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h1 className="text-2xl font-semibold leading-snug text-tinta sm:text-4xl">
                {producto.nombre}
              </h1>
              <div className="text-right">
                <p className="text-2xl font-bold text-tinta sm:text-3xl">
                  {formatearBs(producto.precio_final)}
                </p>
                {producto.precio_especial !== null &&
                  producto.categoria &&
                  producto.precio_especial < producto.categoria.precio_base && (
                    <p className="text-xs text-stone-400 line-through">
                      {formatearBs(producto.categoria.precio_base)}
                    </p>
                  )}
              </div>
            </div>

            {/* Sellos rápidos de acabado */}
            <div className="mt-3.5 flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-lienzo-2 px-3 py-1 text-xs font-medium text-tinta-2">
                <Frame className="size-3.5 text-oro-oscuro" /> Marco MDF
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-esmeralda-claro/75 px-3 py-1 text-xs font-medium text-esmeralda-oscuro">
                <ShieldCheck className="size-3.5" /> Vidrio frontal
              </span>
              {es3D && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ambar-claro px-3 py-1 text-xs font-semibold text-oro-oscuro">
                  <Lightbulb className="size-3.5 text-ambar" /> Luz LED cálida
                </span>
              )}
            </div>

            <div className="my-4 h-px bg-gradient-to-r from-oro/40 via-stone-200 to-transparent sm:my-5" />

            <p className="whitespace-pre-line text-sm leading-relaxed text-stone-600 sm:text-base">
              {producto.descripcion ||
                'Consulta por WhatsApp para conocer medidas disponibles, acabados y tiempos de entrega.'}
            </p>
          </div>

          <div className="mt-6 pt-2 sm:mt-8">
            <Boton
              variante="whatsapp"
              tamano="lg"
              className="boton-destello h-12 w-full text-base shadow-md shadow-whatsapp/25 hover:-translate-y-0.5"
              icono={<IconoWhatsApp className="size-5" />}
              cargando={consultando}
              onClick={() => consultar(producto)}
              disabled={!waListo}
            >
              {consultando ? 'Abriendo WhatsApp…' : 'Consultar por WhatsApp'}
            </Boton>

            <p className="mt-3 text-center text-xs text-stone-400">
              Entregas bajo coordinación · Atención directa por WhatsApp
            </p>
          </div>
        </div>
      </article>

      {/* Más diseños de la misma categoría */}
      {relacionados.length > 0 && (
        <section className="mt-9 sm:mt-14">
          <h2 className="mb-4 text-lg font-semibold sm:mb-6 sm:text-2xl">
            Más en {producto.categoria?.nombre}
          </h2>
          <div className="columns-1 sm:columns-2 sm:gap-6 lg:columns-4">
            {relacionados.map((p, i) => (
              <div
                key={p.id_producto}
                className="mb-3.5 inline-block w-full break-inside-avoid align-top sm:mb-6"
              >
                <TarjetaProducto
                  producto={p}
                  indice={i}
                  onConsultar={consultar}
                  consultando={enviandoId === p.id_producto}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Visor a pantalla completa montado en document.body con navegación entre fotos */}
      {ampliada &&
        fotoActual &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={producto.nombre}
            onClick={() => setAmpliada(false)}
            className="fixed inset-0 z-[120] flex h-dvh w-screen flex-col items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setAmpliada(false)}
              aria-label="Cerrar vista ampliada"
              className="fixed right-4 top-4 z-[130] inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/25 active:scale-95"
            >
              <X className="size-4" /> Cerrar
            </button>

            <div className="relative flex items-center justify-center">
              {totalFotos > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    irAnterior();
                  }}
                  aria-label="Foto anterior"
                  className="mr-2 grid size-10 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:mr-4"
                >
                  <ChevronLeft className="size-5" />
                </button>
              )}

              <img
                key={fotoActual}
                src={fotoActual}
                alt={producto.nombre}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[76dvh] max-w-[82vw] animate-aparecer rounded-xl object-contain shadow-2xl"
              />

              {totalFotos > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    irSiguiente();
                  }}
                  aria-label="Foto siguiente"
                  className="ml-2 grid size-10 shrink-0 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:ml-4"
                >
                  <ChevronRight className="size-5" />
                </button>
              )}
            </div>

            {totalFotos > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="mt-3 flex max-w-[90vw] items-center gap-2 overflow-x-auto py-1"
              >
                {fotos.map((u, idx) => (
                  <button
                    key={`${u}-${idx}`}
                    type="button"
                    onClick={() => setFotoIdx(idx)}
                    className={`size-12 shrink-0 overflow-hidden rounded-lg transition ${
                      idx === indiceSeguro ? 'ring-2 ring-oro-claro' : 'opacity-50 hover:opacity-90'
                    }`}
                  >
                    <img src={u} alt="" className="size-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <p className="mt-2 max-w-md truncate text-center text-xs font-medium text-stone-300">
              {producto.nombre} · {formatearBs(producto.precio_final)}
              {totalFotos > 1 ? ` (${indiceSeguro + 1}/${totalFotos})` : ''}
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}
