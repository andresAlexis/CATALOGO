import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  Award,
  ChevronDown,
  ChevronUp,
  Frame,
  Heart,
  Layers,
  LayoutGrid,
  Lightbulb,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useConfig } from '@/contexts/ConfigContext';
import { useAsync } from '@/hooks/useAsync';
import { useConsultaProducto } from '@/hooks/useConsultaProducto';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { listarDestacados } from '@/services/productos';
import { conPrecio } from '@/utils/price';
import { esCategoriaPersonalizada } from '@/utils/format';
import { imagenPrincipalProducto } from '@/utils/imagenesProducto';
import { clasesBoton } from '@/components/ui/Boton';
import { EstadoError, EstadoVacio, Esqueleto } from '@/components/ui/Estados';
import { Revelar } from '@/components/ui/Revelar';
import { TarjetaCategoria } from '@/components/public/TarjetaCategoria';
import { TarjetaMasVendido } from '@/components/public/TarjetaMasVendido';
import { EsqueletoProducto } from '@/components/public/TarjetaProducto';
import { TituloSeccion } from '@/components/public/TituloSeccion';

interface MuestraDecorativa {
  id: string;
  imagen: string;
  etiqueta: string;
  acento: 'ambar' | 'esmeralda' | 'coral';
}

const MUESTRAS_BASE: MuestraDecorativa[] = [
  {
    id: 'base-3d',
    imagen: '/categorias/cuadros-3d.jpg',
    etiqueta: 'Relieve 3D iluminado',
    acento: 'ambar',
  },
  {
    id: 'base-2d',
    imagen: '/categorias/cuadros-2d.jpg',
    etiqueta: 'Acabado 2D con vidrio',
    acento: 'esmeralda',
  },
  {
    id: 'base-pers',
    imagen: '/categorias/personalizados.jpg',
    etiqueta: 'Diseños personalizados',
    acento: 'coral',
  },
];

const FRASES_CINTA = [
  { texto: 'Cuadros 3D con luz LED cálida', color: 'text-ambar' },
  { texto: 'Marcos resistentes de madera MDF', color: 'text-oro-claro' },
  { texto: 'Vidrio frontal de alto brillo', color: 'text-emerald-300' },
  { texto: 'Regalos personalizados a pedido', color: 'text-rose-300' },
  { texto: 'Atención directa por WhatsApp', color: 'text-emerald-400' },
  { texto: 'Entregas bajo coordinación', color: 'text-amber-200' },
];

const PASO_VENDIDOS = 3;

export default function InicioPage() {
  useTituloPagina();
  const { config } = useConfig();
  const { categorias, cargando: cargandoCat, error: errorCat, recargar: recargarCat } = useCatalogo();
  const destacadosQ = useAsync(() => listarDestacados(), []);
  const { consultar, enviandoId } = useConsultaProducto();

  const [indiceMuestra, setIndiceMuestra] = useState(0);
  const [filtroVendidos, setFiltroVendidos] = useState<string>('todos');
  const [visiblesVendidos, setVisiblesVendidos] = useState(PASO_VENDIDOS);

  const idsActivas = useMemo(() => new Set(categorias.map((c) => c.id_categoria)), [categorias]);
  const masVendidos = useMemo(
    () => conPrecio(destacadosQ.datos ?? [], categorias).filter((p) => idsActivas.has(p.id_categoria)),
    [destacadosQ.datos, categorias, idsActivas],
  );

  // Galería puramente decorativa (sin enlaces ni navegación), intercalando estilos variados
  const muestrasGaleria: MuestraDecorativa[] = useMemo(() => {
    const fotos3D = masVendidos.filter(
      (p) => p.imagen_url && (p.categoria?.nombre ?? '').toLowerCase().includes('3d'),
    );
    const fotos2D = masVendidos.filter(
      (p) => p.imagen_url && !(p.categoria?.nombre ?? '').toLowerCase().includes('3d'),
    );

    const lista: MuestraDecorativa[] = [];
    const f3d0 = imagenPrincipalProducto(fotos3D[0]?.imagen_url);
    const f2d0 = imagenPrincipalProducto(fotos2D[0]?.imagen_url);
    const f3d1 = imagenPrincipalProducto(fotos3D[1]?.imagen_url);
    const f2d1 = imagenPrincipalProducto(fotos2D[1]?.imagen_url);

    if (f3d0) {
      lista.push({ id: `p-${fotos3D[0].id_producto}`, imagen: f3d0, etiqueta: 'Relieve 3D con luz LED', acento: 'ambar' });
    } else {
      lista.push(MUESTRAS_BASE[0]);
    }

    if (f2d0) {
      lista.push({ id: `p-${fotos2D[0].id_producto}`, imagen: f2d0, etiqueta: 'Cuadros 2D con vidrio', acento: 'esmeralda' });
    } else {
      lista.push(MUESTRAS_BASE[1]);
    }

    lista.push(MUESTRAS_BASE[2]);

    if (f3d1) {
      lista.push({ id: `p-${fotos3D[1].id_producto}`, imagen: f3d1, etiqueta: 'Detalles hechos a mano', acento: 'ambar' });
    }
    if (f2d1) {
      lista.push({ id: `p-${fotos2D[1].id_producto}`, imagen: f2d1, etiqueta: 'Marcos en madera MDF', acento: 'esmeralda' });
    }

    return lista;
  }, [masVendidos]);

  useEffect(() => {
    if (muestrasGaleria.length <= 1) return;
    const timer = window.setInterval(() => {
      setIndiceMuestra((actual) => (actual + 1) % muestrasGaleria.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [muestrasGaleria.length]);

  const muestraPrincipal = muestrasGaleria[indiceMuestra % muestrasGaleria.length] ?? MUESTRAS_BASE[0];
  const muestraSecundaria =
    muestrasGaleria[(indiceMuestra + 1) % muestrasGaleria.length] ?? MUESTRAS_BASE[1];

  // Categorías presentes en "Más vendidos" para filtro rápido interactivo
  const categoriasVendidos = useMemo(() => {
    const noPersonalizadas = categorias.filter((c) => !esCategoriaPersonalizada(c.nombre));
    return noPersonalizadas.filter((c) => masVendidos.some((p) => p.id_categoria === c.id_categoria));
  }, [categorias, masVendidos]);

  const vendidosFiltrados = useMemo(() => {
    if (filtroVendidos === 'todos') return masVendidos;
    return masVendidos.filter((p) => String(p.id_categoria) === filtroVendidos);
  }, [masVendidos, filtroVendidos]);

  // Separa las últimas 2 palabras del título para aplicar el degradado artístico
  const palabrasTitulo = config.hero_titulo.trim().split(/\s+/);
  const corte = Math.max(1, palabrasTitulo.length - 2);
  const tituloInicio = palabrasTitulo.slice(0, corte).join(' ');
  const tituloAcento = palabrasTitulo.slice(corte).join(' ');

  return (
    <>
      {/* PORTADA CON COMPOSICIÓN VISUAL DECORATIVA (SIN ENLACES EXTRA) */}
      <section className="patron-galeria relative overflow-hidden border-b border-stone-200/70">
        {/* Orbes cromáticos animados */}
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 animate-flotar rounded-full bg-oro-claro/65 blur-3xl sm:size-[28rem]" />
        <div
          className="pointer-events-none absolute -bottom-24 -left-20 size-72 animate-flotar rounded-full bg-coral-claro/80 blur-3xl sm:size-[24rem]"
          style={{ animationDelay: '-3.5s' }}
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/3 size-64 -translate-x-1/2 animate-flotar rounded-full bg-esmeralda-claro/55 blur-3xl"
          style={{ animationDelay: '-6s' }}
        />

        <div className="contenedor relative py-8 sm:py-14 lg:py-18">
          <div className="grid items-center gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:gap-12">
            {/* Columna editorial con un único llamado a la acción claro */}
            <div className="max-w-2xl">
              <div
                className="mb-3.5 inline-flex animate-aparecer items-center gap-2 rounded-full border border-oro/35 bg-white/85 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-oro-oscuro shadow-2xs backdrop-blur sm:mb-4 sm:text-xs"
                style={{ animationDelay: '40ms' }}
              >
                <Sparkles className="size-3.5 text-coral" />
                Arte decorativo & regalos
              </div>

              <h1
                className="animate-aparecer text-3xl font-semibold leading-[1.08] text-tinta sm:text-5xl lg:text-6xl"
                style={{ animationDelay: '100ms' }}
              >
                {tituloInicio}{' '}
                <span className="texto-arte inline-block">{tituloAcento}</span>
              </h1>

              <p
                className="mt-3.5 max-w-xl animate-aparecer text-sm leading-relaxed text-stone-600 sm:mt-5 sm:text-lg"
                style={{ animationDelay: '160ms' }}
              >
                {config.hero_subtitulo}
              </p>

              <div
                className="mt-6 animate-aparecer sm:mt-8"
                style={{ animationDelay: '220ms' }}
              >
                <a
                  href="#categorias"
                  className={clasesBoton(
                    'primario',
                    'lg',
                    'boton-destello w-full shadow-md shadow-stone-900/15 hover:-translate-y-0.5 sm:w-auto',
                  )}
                >
                  Ver tipos de cuadros <ArrowDown className="size-4 animate-rebotar-suave text-oro-claro" />
                </a>
              </div>
            </div>

            {/* Composición artística puramente decorativa (no redirige a ningún lado) */}
            <div
              aria-hidden="true"
              className="pointer-events-none relative mx-auto w-full max-w-md animate-aparecer select-none pt-2 pb-4 sm:py-4"
              style={{ animationDelay: '260ms' }}
            >
              {/* Resplandor ambiental vivo que cambia suavemente según la foto */}
              <div
                className={`absolute -inset-3 rounded-[2.25rem] blur-2xl transition-colors duration-1000 ${
                  muestraPrincipal.acento === 'ambar'
                    ? 'bg-ambar/35'
                    : muestraPrincipal.acento === 'esmeralda'
                      ? 'bg-esmeralda/30'
                      : 'bg-coral/30'
                }`}
              />

              {/* Cuadro decorativo principal con marco estilo galería */}
              <div className="relative mr-3 overflow-hidden rounded-[1.75rem] bg-gradient-to-b from-stone-800 to-tinta p-2.5 shadow-marco ring-1 ring-black/10 sm:mr-6 sm:p-3.5">
                <div className="relative aspect-[16/11] overflow-hidden rounded-[1.25rem] bg-stone-950 sm:aspect-[5/4]">
                  <img
                    key={muestraPrincipal.id}
                    src={muestraPrincipal.imagen}
                    alt=""
                    style={{ animation: 'zoom-galeria 3.6s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/15" />

                  {/* Etiqueta flotante estética */}
                  <div className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md ring-1 ring-white/15">
                    <Lightbulb className="size-3 text-ambar" />
                    <span>{muestraPrincipal.etiqueta}</span>
                  </div>

                  {/* Indicadores suaves de transición automática */}
                  <div className="absolute bottom-3 left-3.5 flex items-center gap-1.5">
                    {muestrasGaleria.map((m, idx) => {
                      const activa = idx === indiceMuestra % muestrasGaleria.length;
                      return (
                        <span
                          key={m.id}
                          className={`h-1.5 rounded-full transition-all duration-500 ${
                            activa ? 'w-6 bg-oro-claro' : 'w-1.5 bg-white/45'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Mini cuadro flotante superpuesto en esquina inferior derecha */}
              <div
                className=" absolute -bottom-1 right-0 w-28 rotate-3 overflow-hidden rounded-2xl bg-white p-1.5 shadow-xl ring-1 ring-stone-200/90 sm:w-36"
                style={{ animation: 'flotar 7s ease-in-out infinite' }}
              >
                <div className="aspect-[4/3] overflow-hidden rounded-xl bg-stone-900">
                  <img
                    key={`sec-${muestraSecundaria.id}`}
                    src={muestraSecundaria.imagen}
                    alt=""
                    className="h-full w-full animate-aparecer object-cover"
                  />
                </div>
              </div>

              {/* Sello flotante decorativo superior derecho */}
              <div
                className="absolute -top-1 right-1 inline-flex -rotate-2 items-center gap-1.5 rounded-full border border-oro/30 bg-white/95 px-3 py-1.5 text-[11px] font-semibold text-tinta shadow-md backdrop-blur sm:right-2 sm:text-xs"
                style={{ animation: 'flotar 8.5s ease-in-out infinite', animationDelay: '-2.5s' }}
              >
                <Sparkles className="size-3.5 text-coral" />
                <span>2D · 3D · Personalizados</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CINTA ANIMADA CONTINUA DE ATRIBUTOS ARTESANALES */}
      <div className="overflow-hidden border-b border-stone-800 bg-gradient-to-r from-tinta via-[#261e18] to-tinta py-2.5 text-xs font-medium text-stone-200">
        <div className="pista-marquesina items-center gap-8 px-4">
          {[...FRASES_CINTA, ...FRASES_CINTA].map((item, idx) => (
            <span key={idx} className="inline-flex items-center gap-2.5 whitespace-nowrap">
              <span className={`text-sm ${item.color}`} aria-hidden="true">
                ✦
              </span>
              <span>{item.texto}</span>
            </span>
          ))}
        </div>
      </div>

      {/* CATEGORÍAS + BOTÓN MOSTRAR TODOS */}
      <section className="contenedor scroll-mt-20 py-9 sm:py-14" id="categorias">
        <Revelar>
          <TituloSeccion
            antetitulo="Explora por estilo"
            titulo="¿Qué detalle estás buscando hoy?"
            texto="Descubre nuestros cuadros listos para lucir o crea uno totalmente tuyo."
          />
        </Revelar>

        {errorCat ? (
          <EstadoError mensaje={errorCat} onReintentar={recargarCat} />
        ) : cargandoCat ? (
          <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Esqueleto key={i} className="h-28 rounded-2xl sm:aspect-[5/6] sm:h-auto sm:rounded-3xl" />
            ))}
          </div>
        ) : categorias.length === 0 ? (
          <EstadoVacio titulo="Aún no hay categorías disponibles" />
        ) : (
          <>
            <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {categorias.map((c, i) => (
                <Revelar key={c.id_categoria} retraso={i * 70}>
                  <TarjetaCategoria categoria={c} indice={i} />
                </Revelar>
              ))}
            </div>

            <Revelar retraso={180} className="mt-6 flex justify-center sm:mt-8">
              <Link
                to="/catalogo"
                className={clasesBoton(
                  'oro',
                  'lg',
                  'boton-destello w-full hover:-translate-y-0.5 sm:w-auto',
                )}
              >
                <LayoutGrid className="size-4" /> Mostrar todos los cuadros
              </Link>
            </Revelar>
          </>
        )}
      </section>

      {/* PILARES CON IDENTIDAD DE COLOR E INTERACCIÓN */}
      <section className="border-y border-stone-200/80 bg-gradient-to-r from-esmeralda-claro/35 via-white to-coral-claro/35">
        <div className="contenedor grid grid-cols-2 gap-3 py-7 sm:gap-4 sm:py-10 lg:grid-cols-4">
          {[
            {
              i: Layers,
              t: 'Diseños 2D y 3D',
              d: 'Estilos planos y con relieve LED',
              caja: 'hover:ring-esmeralda/45',
              icono: 'bg-esmeralda-claro text-esmeralda-oscuro group-hover:bg-esmeralda group-hover:text-white',
            },
            {
              i: Frame,
              t: 'Marcos de madera MDF',
              d: 'Estructura firme y duradera',
              caja: 'hover:ring-oro/50',
              icono: 'bg-ambar-claro text-oro-oscuro group-hover:bg-oro group-hover:text-white',
            },
            {
              i: ShieldCheck,
              t: 'Con vidrio frontal',
              d: 'Protección y brillo duradero',
              caja: 'hover:ring-sky-400/50',
              icono: 'bg-sky-100 text-sky-800 group-hover:bg-sky-600 group-hover:text-white',
            },
            {
              i: Heart,
              t: 'Realizados con dedicación',
              d: 'Cuidando cada detalle',
              caja: 'hover:ring-coral/50',
              icono: 'bg-coral-claro text-coral-oscuro group-hover:bg-coral group-hover:text-white',
            },
          ].map(({ i: Icono, t, d, caja, icono }, idx) => (
            <Revelar key={t} retraso={idx * 60}>
              <div
                className={`group flex h-full items-center gap-3 rounded-2xl bg-white/95 p-3.5 shadow-2xs ring-1 ring-stone-200/80 transition-all duration-300 hover:-translate-y-1 hover:shadow-md ${caja} sm:p-4`}
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl transition-all duration-300 group-hover:rotate-6 group-hover:scale-110 sm:size-11 ${icono}`}
                >
                  <Icono className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-tinta sm:text-sm">{t}</p>
                  <p className="mt-0.5 text-[11px] leading-snug text-stone-500 sm:text-xs">{d}</p>
                </div>
              </div>
            </Revelar>
          ))}
        </div>
      </section>

      {/* CUADROS MÁS VENDIDOS CON FILTRO INTERACTIVO */}
      <section className="relative overflow-hidden bg-gradient-to-b from-lienzo-2/80 via-amber-50/30 to-lienzo py-10 sm:py-16">
        <div className="pointer-events-none absolute -right-24 top-8 size-72 animate-flotar rounded-full bg-oro-claro/50 blur-3xl" />
        <div className="pointer-events-none absolute -left-24 bottom-8 size-72 animate-flotar rounded-full bg-coral-claro/50 blur-3xl" />

        <div className="contenedor relative">
          <Revelar className="mb-6 flex flex-col gap-4 sm:mb-9 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <span className="boton-destello inline-flex w-fit items-center gap-1.5 rounded-full border border-oro/35 bg-white/95 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-oro-oscuro shadow-2xs">
                <Award className="size-3.5 text-coral" /> Favoritos del público
              </span>
              <h2 className="mt-2 text-2xl font-semibold leading-snug sm:text-4xl">Cuadros más vendidos</h2>
              <p className="mt-1 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
                Los diseños preferidos por nuestros clientes para decorar o regalar.
              </p>
            </div>

            {categoriasVendidos.length > 1 && (
              <div className="sin-barra flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setFiltroVendidos('todos');
                    setVisiblesVendidos(PASO_VENDIDOS);
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                    filtroVendidos === 'todos'
                      ? 'bg-tinta text-white shadow-sm'
                      : 'bg-white/90 text-tinta-2 ring-1 ring-stone-200 hover:ring-oro/50'
                  }`}
                >
                  Todos ({masVendidos.length})
                </button>
                {categoriasVendidos.map((c) => {
                  const activo = filtroVendidos === String(c.id_categoria);
                  const es3D = c.nombre.toLowerCase().includes('3d');
                  const conteo = masVendidos.filter((p) => p.id_categoria === c.id_categoria).length;
                  return (
                    <button
                      key={c.id_categoria}
                      type="button"
                      onClick={() => {
                        setFiltroVendidos(String(c.id_categoria));
                        setVisiblesVendidos(PASO_VENDIDOS);
                      }}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:text-sm ${
                        activo
                          ? es3D
                            ? 'bg-ambar text-tinta shadow-sm'
                            : 'bg-esmeralda text-white shadow-sm'
                          : 'bg-white/90 text-tinta-2 ring-1 ring-stone-200 hover:ring-oro/50'
                      }`}
                    >
                      {c.nombre} ({conteo})
                    </button>
                  );
                })}
              </div>
            )}
          </Revelar>

          {destacadosQ.error ? (
            <EstadoError mensaje={destacadosQ.error} onReintentar={destacadosQ.recargar} />
          ) : destacadosQ.cargando || cargandoCat ? (
            <div className="grid gap-3.5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
              {[0, 1, 2].map((i) => (
                <EsqueletoProducto key={i} />
              ))}
            </div>
          ) : vendidosFiltrados.length === 0 ? (
            <EstadoVacio
              titulo="Pronto verás aquí nuestros cuadros más vendidos"
              texto="En cuanto marques productos con la estrella de destacado en el panel administrativo, aparecerán en esta vitrina."
              icono={<Award className="size-6" />}
            />
          ) : (
            <>
              <div className="columns-1 sm:columns-2 sm:gap-6 lg:columns-3">
                {vendidosFiltrados.slice(0, visiblesVendidos).map((p, i) => (
                  <div
                    key={p.id_producto}
                    className="mb-4 inline-block w-full break-inside-avoid align-top sm:mb-6"
                  >
                    <TarjetaMasVendido
                      producto={p}
                      indice={i % PASO_VENDIDOS}
                      onConsultar={consultar}
                      consultando={enviandoId === p.id_producto}
                    />
                  </div>
                ))}
              </div>

              {vendidosFiltrados.length > PASO_VENDIDOS && (
                <div className="mt-7 flex flex-wrap items-center justify-center gap-3 sm:mt-9">
                  {visiblesVendidos < vendidosFiltrados.length && (
                    <button
                      type="button"
                      onClick={() => setVisiblesVendidos((v) => v + PASO_VENDIDOS)}
                      className="group inline-flex h-11 items-center justify-center gap-2 rounded-full border border-oro/40 bg-white px-6 text-sm font-semibold text-tinta shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-oro hover:bg-lienzo-2/70 hover:shadow-md active:scale-95"
                    >
                      <span>Mostrar más</span>
                      <span className="grid size-6 place-items-center rounded-full bg-oro-claro/70 text-oro-oscuro transition-transform duration-200 group-hover:translate-y-0.5">
                        <ChevronDown className="size-4 animate-rebotar-suave" />
                      </span>
                    </button>
                  )}

                  {visiblesVendidos > PASO_VENDIDOS && (
                    <button
                      type="button"
                      onClick={() => setVisiblesVendidos(PASO_VENDIDOS)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold text-stone-500 transition hover:bg-white/80 hover:text-tinta active:scale-95 sm:text-sm"
                    >
                      <ChevronUp className="size-4" /> Mostrar menos
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}
