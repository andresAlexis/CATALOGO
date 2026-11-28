import { useEffect, useState, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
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
  const [ampliada, setAmpliada] = useState(false);
  const [inclinacion, setInclinacion] = useState<{ rx: number; ry: number; lx: number; ly: number } | null>(
    null,
  );

  useEffect(() => {
    if (!ampliada) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAmpliada(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [ampliada]);

  const productoQ = useAsync(() => (valido ? obtenerProductoActivo(idNum) : Promise.resolve(null)), [idNum]);
  const base = productoQ.datos;
  const relacionadosQ = useAsync(
    () => (base ? listarRelacionados(base.id_categoria, base.id_producto) : Promise.resolve([])),
    [base?.id_producto],
  );

  const [producto] = base ? conPrecio([base], categorias) : [];
  const visible = producto && producto.categoria;
  useTituloPagina(visible ? producto.nombre : 'Producto');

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
      <article className="animate-aparecer overflow-hidden rounded-3xl bg-white shadow-marco ring-1 ring-stone-200/80 lg:grid lg:grid-cols-[1.12fr_1fr]">
        {/* Escenario con iluminación cromática y perspectiva interactiva */}
        <div
          onClick={() => producto.imagen_url && setAmpliada(true)}
          onMouseMove={moverEscenario}
          onMouseLeave={() => setInclinacion(null)}
          className={`relative flex min-h-[295px] items-center justify-center overflow-hidden p-4 sm:min-h-[430px] sm:p-8 lg:min-h-[530px] ${
            es3D
              ? 'bg-gradient-to-br from-[#2a1d11] via-[#1f1711] to-[#171310]'
              : 'bg-gradient-to-br from-esmeralda-claro/45 via-lienzo-2/75 to-amber-50/50'
          } ${producto.imagen_url ? 'cursor-zoom-in' : ''}`}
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

          {producto.imagen_url ? (
            <img
              src={producto.imagen_url}
              alt={producto.nombre}
              style={
                inclinacion
                  ? {
                      transform: `perspective(900px) rotateX(${inclinacion.rx}deg) rotateY(${inclinacion.ry}deg) scale(1.015)`,
                    }
                  : undefined
              }
              className="relative z-10 max-h-[50vh] w-full rounded-2xl object-contain drop-shadow-2xl transition-transform duration-200 ease-out sm:max-h-[480px]"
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

          {producto.imagen_url && (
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
          <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-4">
            {relacionados.map((p, i) => (
              <TarjetaProducto
                key={p.id_producto}
                producto={p}
                indice={i}
                onConsultar={consultar}
                consultando={enviandoId === p.id_producto}
              />
            ))}
          </div>
        </section>
      )}

      {/* Visor a pantalla completa montado en document.body para cubrir toda la ventana */}
      {ampliada &&
        producto.imagen_url &&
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
            <img
              src={producto.imagen_url}
              alt={producto.nombre}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[82dvh] max-w-[94vw] rounded-xl object-contain shadow-2xl"
            />
            <p className="mt-3 max-w-md truncate text-center text-xs font-medium text-stone-300">
              {producto.nombre} · {formatearBs(producto.precio_final)}
            </p>
          </div>,
          document.body,
        )}
    </div>
  );
}
