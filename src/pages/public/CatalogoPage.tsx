import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import {
  Heart,
  Layers,
  LayoutGrid,
  LayoutList,
  Lightbulb,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useAsync } from '@/hooks/useAsync';
import { useConsultaProducto } from '@/hooks/useConsultaProducto';
import { useFavoritos } from '@/hooks/useFavoritos';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { listarProductosActivos } from '@/services/productos';
import { conPrecio } from '@/utils/price';
import { esCategoriaPersonalizada, normalizar } from '@/utils/format';
import { Boton, clasesBoton } from '@/components/ui/Boton';
import { EstadoError, EstadoVacio } from '@/components/ui/Estados';
import {
  EsqueletoProducto,
  TarjetaProducto,
  type ModoTarjetaMovil,
} from '@/components/public/TarjetaProducto';

const POR_PAGINA = 12;
type Orden = 'recientes' | 'precio_asc' | 'precio_desc' | 'nombre';

export default function CatalogoPage() {
  const [params, setParams] = useSearchParams();
  const categoriaSel = params.get('categoria') ?? '';
  const soloFavoritos = params.get('favoritos') === '1';
  const orden = (params.get('orden') as Orden) || 'recientes';
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '');
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [modoMovil, setModoMovil] = useState<ModoTarjetaMovil>('horizontal');

  const { categorias, cargando: cargandoCat, error: errorCat } = useCatalogo();
  const productosQ = useAsync(listarProductosActivos, []);
  const { consultar, enviandoId } = useConsultaProducto();
  const { favoritos, totalFavoritos } = useFavoritos();

  // Solo categorías reales de catálogo (Personalizados es para encargar algo fuera del catálogo).
  const categoriasCatalogo = useMemo(
    () => categorias.filter((c) => !esCategoriaPersonalizada(c.nombre)),
    [categorias],
  );

  const categoriaSeleccionadaObj = categorias.find((c) => String(c.id_categoria) === categoriaSel);
  const redirigirAPersonalizados =
    categoriaSeleccionadaObj && esCategoriaPersonalizada(categoriaSeleccionadaObj.nombre);

  const categoriaActual = categoriasCatalogo.find((c) => String(c.id_categoria) === categoriaSel);
  useTituloPagina(soloFavoritos ? 'Mis favoritos' : (categoriaActual?.nombre ?? 'Catálogo'));

  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams(params);
      if (busqueda.trim()) p.set('q', busqueda.trim());
      else p.delete('q');
      if (p.toString() !== params.toString()) setParams(p, { replace: true });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busqueda]);

  useEffect(() => setVisibles(POR_PAGINA), [categoriaSel, soloFavoritos, orden, params]);

  const baseCatalogo = useMemo(() => {
    const ids = new Set(categoriasCatalogo.map((c) => c.id_categoria));
    return conPrecio(productosQ.datos ?? [], categorias).filter((p) => ids.has(p.id_categoria));
  }, [productosQ.datos, categorias, categoriasCatalogo]);

  const conteosPorCategoria = useMemo(() => {
    const mapa = new Map<number, number>();
    baseCatalogo.forEach((p) => {
      mapa.set(p.id_categoria, (mapa.get(p.id_categoria) ?? 0) + 1);
    });
    return mapa;
  }, [baseCatalogo]);

  const filtrados = useMemo(() => {
    let lista = baseCatalogo;
    if (soloFavoritos) {
      const setFav = new Set(favoritos);
      lista = lista.filter((p) => setFav.has(p.id_producto));
    } else if (categoriaSel) {
      lista = lista.filter((p) => String(p.id_categoria) === categoriaSel);
    }
    const q = normalizar(params.get('q') ?? '');
    if (q)
      lista = lista.filter(
        (p) => normalizar(p.nombre).includes(q) || normalizar(p.descripcion ?? '').includes(q),
      );
    const copia = [...lista];
    if (orden === 'precio_asc') copia.sort((a, b) => a.precio_final - b.precio_final);
    else if (orden === 'precio_desc') copia.sort((a, b) => b.precio_final - a.precio_final);
    else if (orden === 'nombre') copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    else copia.sort((a, b) => Number(b.destacado) - Number(a.destacado));
    return copia;
  }, [baseCatalogo, soloFavoritos, favoritos, categoriaSel, orden, params]);

  if (redirigirAPersonalizados) {
    return <Navigate to="/personalizados" replace />;
  }

  function seleccionarFiltroCategoria(idCat: string) {
    const p = new URLSearchParams(params);
    p.delete('favoritos');
    if (idCat) p.set('categoria', idCat);
    else p.delete('categoria');
    setParams(p, { replace: true });
  }

  function seleccionarFavoritos() {
    const p = new URLSearchParams(params);
    p.delete('categoria');
    if (soloFavoritos) p.delete('favoritos');
    else p.set('favoritos', '1');
    setParams(p, { replace: true });
  }

  function setParam(clave: string, valor: string) {
    const p = new URLSearchParams(params);
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParams(p, { replace: true });
  }

  const cargando = productosQ.cargando || cargandoCat;
  const error = productosQ.error ?? errorCat;
  const hayFiltros = Boolean(categoriaSel || soloFavoritos || params.get('q'));
  const es3DActual = (categoriaActual?.nombre ?? '').toLowerCase().includes('3d');

  // Tema visual dinámico para la cabecera del catálogo
  const estiloCabecera = soloFavoritos
    ? 'from-coral-claro/80 via-white to-amber-50/50 border-coral/25'
    : categoriaActual
      ? es3DActual
        ? 'from-ambar-claro/80 via-white to-orange-50/50 border-ambar/35'
        : 'from-esmeralda-claro/80 via-white to-emerald-50/40 border-esmeralda/30'
      : 'from-lienzo-2/90 via-white to-coral-claro/35 border-oro/25';

  const clasesGrilla =
    modoMovil === 'horizontal'
      ? 'columns-1 sm:columns-2 sm:gap-6 lg:columns-3 xl:columns-4'
      : 'columns-2 gap-3 sm:columns-2 sm:gap-6 lg:columns-3 xl:columns-4';

  return (
    <div className="contenedor py-4 sm:py-8 lg:py-12">
      {/* Cabecera dinámica con identidad cromática según la categoría elegida */}
      <div
        className={`relative mb-4 overflow-hidden rounded-2xl border bg-gradient-to-br p-4 shadow-2xs transition-colors duration-500 sm:mb-7 sm:rounded-3xl sm:p-7 ${estiloCabecera}`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.16em] sm:text-xs ${
              soloFavoritos
                ? 'bg-coral text-white'
                : categoriaActual
                  ? es3DActual
                    ? 'bg-ambar text-tinta'
                    : 'bg-esmeralda text-white'
                  : 'bg-tinta text-oro-claro'
            }`}
          >
            {soloFavoritos ? (
              <>
                <Heart className="size-3 fill-current" /> Selección guardada
              </>
            ) : es3DActual ? (
              <>
                <Lightbulb className="size-3" /> Relieve iluminado
              </>
            ) : (
              <>
                <Layers className="size-3" /> Catálogo disponible
              </>
            )}
          </span>
        </div>

        <h1 className="mt-2 text-2xl font-semibold text-tinta sm:text-4xl lg:text-5xl">
          {soloFavoritos
            ? 'Mis cuadros favoritos'
            : (categoriaActual?.nombre ?? 'Todos los cuadros')}
        </h1>
        <p className="mt-1 line-clamp-2 max-w-2xl text-xs leading-relaxed text-stone-600 sm:mt-2 sm:line-clamp-none sm:text-base">
          {soloFavoritos
            ? 'Aquí tienes los cuadros que marcaste con el corazón para compararlos y consultar por WhatsApp.'
            : (categoriaActual?.descripcion ??
              'Explora nuestros diseños listos para encargar, guarda tus preferidos y consulta al instante por WhatsApp.')}
        </p>
      </div>

      {/* Barra compacta de búsqueda, orden y categorías del catálogo */}
      <div className="sticky top-16 z-30 -mx-4 mb-5 border-y border-stone-200/90 bg-lienzo/95 px-4 py-2.5 shadow-2xs backdrop-blur-md sm:mx-0 sm:mb-8 sm:rounded-2xl sm:border sm:py-4 lg:top-20">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar cuadro, temática, profesión…"
              aria-label="Buscar productos por nombre"
              className="campo h-10 pl-9 pr-8 text-sm sm:h-11 sm:pl-10"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Borrar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-tinta"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <SlidersHorizontal className="hidden size-4 text-stone-400 sm:block" />
            <select
              value={orden}
              onChange={(e) => setParam('orden', e.target.value === 'recientes' ? '' : e.target.value)}
              aria-label="Ordenar productos"
              className="campo h-10 w-[124px] px-2.5 text-xs sm:h-11 sm:w-52 sm:px-3.5 sm:text-sm"
            >
              <option value="recientes">Más recientes</option>
              <option value="precio_asc">Menor precio</option>
              <option value="precio_desc">Mayor precio</option>
              <option value="nombre">Nombre (A-Z)</option>
            </select>

            <button
              type="button"
              onClick={() => setModoMovil((m) => (m === 'horizontal' ? 'cuadricula' : 'horizontal'))}
              aria-label={modoMovil === 'horizontal' ? 'Cambiar a vista de 2 columnas' : 'Cambiar a tarjetas horizontales'}
              title={modoMovil === 'horizontal' ? 'Ver en 2 columnas' : 'Ver como lista horizontal'}
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-stone-300 bg-white text-tinta-2 shadow-xs transition active:scale-95 active:bg-stone-100 sm:hidden"
            >
              {modoMovil === 'horizontal' ? <LayoutGrid className="size-4" /> : <LayoutList className="size-4" />}
            </button>
          </div>
        </div>

        <div
          className="sin-barra -mx-1 mt-2.5 flex gap-1.5 overflow-x-auto px-1 sm:mt-3 sm:gap-2"
          role="tablist"
          aria-label="Filtrar por categoría"
        >
          <button
            type="button"
            onClick={() => seleccionarFiltroCategoria('')}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 sm:text-sm ${
              !categoriaSel && !soloFavoritos
                ? 'bg-tinta text-white shadow-sm'
                : 'bg-white text-tinta-2 ring-1 ring-stone-200 hover:ring-oro/50'
            }`}
          >
            <span>Todas</span>
            <span className="rounded-full bg-stone-500/15 px-1.5 text-[10px]">{baseCatalogo.length}</span>
          </button>

          {categoriasCatalogo.map((c) => {
            const activo = !soloFavoritos && categoriaSel === String(c.id_categoria);
            const es3D = c.nombre.toLowerCase().includes('3d');
            const conteo = conteosPorCategoria.get(c.id_categoria) ?? 0;
            return (
              <button
                key={c.id_categoria}
                type="button"
                onClick={() => seleccionarFiltroCategoria(String(c.id_categoria))}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 sm:text-sm ${
                  activo
                    ? es3D
                      ? 'bg-ambar text-tinta shadow-sm'
                      : 'bg-esmeralda text-white shadow-sm'
                    : 'bg-white text-tinta-2 ring-1 ring-stone-200 hover:ring-oro/50'
                }`}
              >
                <span
                  className={`size-1.5 rounded-full ${
                    activo ? 'bg-current' : es3D ? 'bg-ambar' : 'bg-esmeralda'
                  }`}
                />
                <span>{c.nombre}</span>
                <span className="rounded-full bg-black/10 px-1.5 text-[10px]">{conteo}</span>
              </button>
            );
          })}

          {(totalFavoritos > 0 || soloFavoritos) && (
            <button
              type="button"
              onClick={seleccionarFavoritos}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:py-2 sm:text-sm ${
                soloFavoritos
                  ? 'bg-coral text-white shadow-sm'
                  : 'bg-coral-claro text-coral-oscuro ring-1 ring-coral/30 hover:bg-coral hover:text-white'
              }`}
            >
              <Heart className="size-3.5 fill-current" />
              <span>Favoritos</span>
              <span className="rounded-full bg-black/15 px-1.5 text-[10px]">{totalFavoritos}</span>
            </button>
          )}
        </div>
      </div>

      {error ? (
        <EstadoError mensaje={error} onReintentar={productosQ.recargar} />
      ) : cargando ? (
        <div className={clasesGrilla}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="mb-3 inline-block w-full break-inside-avoid align-top sm:mb-6">
              <EsqueletoProducto modoMovil={modoMovil} />
            </div>
          ))}
        </div>
      ) : filtrados.length === 0 ? (
        <EstadoVacio
          titulo={
            soloFavoritos
              ? 'Aún no tienes cuadros guardados en favoritos'
              : hayFiltros
                ? 'No encontramos ese diseño en el catálogo'
                : 'Aún no hay cuadros publicados aquí'
          }
          texto={
            soloFavoritos
              ? 'Toca el corazón en cualquier cuadro del catálogo para guardarlo aquí y compararlo fácilmente.'
              : hayFiltros
                ? 'Prueba con otra búsqueda o encarga tu propio diseño si no está en el catálogo.'
                : 'Pronto publicaremos nuevos diseños en esta categoría.'
          }
          accion={
            hayFiltros ? (
              <Boton
                variante="secundario"
                icono={<X className="size-4" />}
                onClick={() => {
                  setBusqueda('');
                  setParams(new URLSearchParams(), { replace: true });
                }}
              >
                Ver todos los cuadros
              </Boton>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-stone-500 sm:mb-5 sm:text-sm">
            <p className="font-medium">
              {filtrados.length} {filtrados.length === 1 ? 'cuadro disponible' : 'cuadros disponibles'}
            </p>
            <span className="sm:hidden">
              {modoMovil === 'horizontal' ? 'Vista lista' : 'Vista 2 columnas'}
            </span>
          </div>

          <div className={clasesGrilla}>
            {filtrados.slice(0, visibles).map((p, i) => (
              <div
                key={p.id_producto}
                className="mb-3.5 inline-block w-full break-inside-avoid align-top sm:mb-6"
              >
                <TarjetaProducto
                  producto={p}
                  indice={i % POR_PAGINA}
                  modoMovil={modoMovil}
                  onConsultar={consultar}
                  consultando={enviandoId === p.id_producto}
                />
              </div>
            ))}
          </div>

          {visibles < filtrados.length && (
            <div className="mt-8 flex justify-center sm:mt-10">
              <Boton variante="secundario" tamano="lg" onClick={() => setVisibles((v) => v + POR_PAGINA)}>
                Cargar más cuadros ({filtrados.length - visibles} restantes)
              </Boton>
            </div>
          )}
        </>
      )}

      {/* Aviso colorido al final: solo si el cliente busca algo que NO está en el catálogo */}
      <div className="mt-10 flex flex-col items-start justify-between gap-4 rounded-2xl border border-coral/25 bg-gradient-to-r from-coral-claro/55 via-white to-ambar-claro/55 p-4 shadow-sm sm:mt-14 sm:flex-row sm:items-center sm:rounded-3xl sm:p-6">
        <div className="flex items-start gap-3.5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-coral to-ambar text-white shadow-sm">
            <Sparkles className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-tinta sm:text-base">
              ¿Buscas un cuadro que no se encuentra en el catálogo?
            </p>
            <p className="mt-0.5 text-xs text-stone-600 sm:text-sm">
              Cuéntanos tu idea, temática o foto propia y lo elaboramos desde cero para ti.
            </p>
          </div>
        </div>
        <Link
          to="/personalizados"
          className={clasesBoton('oro', 'md', 'boton-destello w-full shrink-0 sm:w-auto')}
        >
          <Sparkles className="size-4" /> Pedir diseño propio
        </Link>
      </div>
    </div>
  );
}
