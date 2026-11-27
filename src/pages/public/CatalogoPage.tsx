import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { LayoutGrid, LayoutList, Search, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useAsync } from '@/hooks/useAsync';
import { useConsultaProducto } from '@/hooks/useConsultaProducto';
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
  const orden = (params.get('orden') as Orden) || 'recientes';
  const [busqueda, setBusqueda] = useState(params.get('q') ?? '');
  const [visibles, setVisibles] = useState(POR_PAGINA);
  const [modoMovil, setModoMovil] = useState<ModoTarjetaMovil>('horizontal');

  const { categorias, cargando: cargandoCat, error: errorCat } = useCatalogo();
  const productosQ = useAsync(listarProductosActivos, []);
  const { consultar, enviandoId } = useConsultaProducto();

  // Solo categorías reales de catálogo (Personalizados es para encargar algo fuera del catálogo).
  const categoriasCatalogo = useMemo(
    () => categorias.filter((c) => !esCategoriaPersonalizada(c.nombre)),
    [categorias],
  );

  const categoriaSeleccionadaObj = categorias.find((c) => String(c.id_categoria) === categoriaSel);
  const redirigirAPersonalizados =
    categoriaSeleccionadaObj && esCategoriaPersonalizada(categoriaSeleccionadaObj.nombre);

  const categoriaActual = categoriasCatalogo.find((c) => String(c.id_categoria) === categoriaSel);
  useTituloPagina(categoriaActual?.nombre ?? 'Catálogo');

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

  useEffect(() => setVisibles(POR_PAGINA), [categoriaSel, orden, params]);

  const filtrados = useMemo(() => {
    const ids = new Set(categoriasCatalogo.map((c) => c.id_categoria));
    let lista = conPrecio(productosQ.datos ?? [], categorias).filter((p) => ids.has(p.id_categoria));
    if (categoriaSel) lista = lista.filter((p) => String(p.id_categoria) === categoriaSel);
    const q = normalizar(params.get('q') ?? '');
    if (q) lista = lista.filter((p) => normalizar(p.nombre).includes(q) || normalizar(p.descripcion ?? '').includes(q));
    const copia = [...lista];
    if (orden === 'precio_asc') copia.sort((a, b) => a.precio_final - b.precio_final);
    else if (orden === 'precio_desc') copia.sort((a, b) => b.precio_final - a.precio_final);
    else if (orden === 'nombre') copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    else copia.sort((a, b) => Number(b.destacado) - Number(a.destacado));
    return copia;
  }, [productosQ.datos, categorias, categoriasCatalogo, categoriaSel, orden, params]);

  if (redirigirAPersonalizados) {
    return <Navigate to="/personalizados" replace />;
  }

  function setParam(clave: string, valor: string) {
    const p = new URLSearchParams(params);
    if (valor) p.set(clave, valor);
    else p.delete(clave);
    setParams(p, { replace: true });
  }

  const cargando = productosQ.cargando || cargandoCat;
  const error = productosQ.error ?? errorCat;
  const hayFiltros = Boolean(categoriaSel || params.get('q'));

  const clasesGrilla =
    modoMovil === 'horizontal'
      ? 'grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4'
      : 'grid grid-cols-2 gap-3 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 xl:grid-cols-4';

  return (
    <div className="contenedor py-5 sm:py-10 lg:py-14">
      <div className="mb-4 sm:mb-8">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-oro-oscuro sm:mb-2 sm:text-xs">
          Catálogo disponible
        </p>
        <h1 className="text-2xl font-semibold sm:text-4xl lg:text-5xl">
          {categoriaActual?.nombre ?? 'Todos los cuadros'}
        </h1>
        <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-stone-500 sm:mt-2.5 sm:line-clamp-none sm:text-base">
          {categoriaActual?.descripcion ??
            'Explora nuestros diseños listos para encargar y consulta al instante por WhatsApp.'}
        </p>
      </div>

      {/* Barra compacta de búsqueda, orden y categorías del catálogo */}
      <div className="sticky top-16 z-30 -mx-4 mb-5 border-y border-stone-200/90 bg-lienzo/95 px-4 py-2.5 backdrop-blur sm:mx-0 sm:mb-8 sm:rounded-2xl sm:border sm:py-4 lg:top-20">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar cuadro…"
              aria-label="Buscar productos por nombre"
              className="campo h-10 pl-9 pr-3 text-sm sm:h-11 sm:pl-10"
            />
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
              className="grid size-10 shrink-0 place-items-center rounded-xl border border-stone-300 bg-white text-tinta-2 shadow-xs active:bg-stone-100 sm:hidden"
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
            onClick={() => setParam('categoria', '')}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:px-4 sm:py-2 sm:text-sm ${
              !categoriaSel ? 'bg-tinta text-white shadow-xs' : 'bg-white text-tinta-2 ring-1 ring-stone-200 hover:ring-stone-300'
            }`}
          >
            Todas
          </button>
          {categoriasCatalogo.map((c) => (
            <button
              key={c.id_categoria}
              type="button"
              onClick={() => setParam('categoria', String(c.id_categoria))}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition sm:px-4 sm:py-2 sm:text-sm ${
                categoriaSel === String(c.id_categoria)
                  ? 'bg-tinta text-white shadow-xs'
                  : 'bg-white text-tinta-2 ring-1 ring-stone-200 hover:ring-stone-300'
              }`}
            >
              {c.nombre}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <EstadoError mensaje={error} onReintentar={productosQ.recargar} />
      ) : cargando ? (
        <div className={clasesGrilla}>
          {Array.from({ length: 6 }).map((_, i) => (
            <EsqueletoProducto key={i} modoMovil={modoMovil} />
          ))}
        </div>
      ) : filtrados.length === 0 ? (
        <EstadoVacio
          titulo={hayFiltros ? 'No encontramos ese diseño en el catálogo' : 'Aún no hay cuadros publicados aquí'}
          texto={
            hayFiltros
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
                Limpiar filtros
              </Boton>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-xs text-stone-500 sm:mb-5 sm:text-sm">
            <p>
              {filtrados.length} {filtrados.length === 1 ? 'cuadro disponible' : 'cuadros disponibles'}
            </p>
            <span className="sm:hidden">
              {modoMovil === 'horizontal' ? 'Vista lista' : 'Vista 2 columnas'}
            </span>
          </div>

          <div className={clasesGrilla}>
            {filtrados.slice(0, visibles).map((p, i) => (
              <TarjetaProducto
                key={p.id_producto}
                producto={p}
                indice={i % POR_PAGINA}
                modoMovil={modoMovil}
                onConsultar={consultar}
                consultando={enviandoId === p.id_producto}
              />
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

      {/* Aviso discreto al final: solo si el cliente busca algo que NO está en el catálogo */}
      <div className="mt-10 flex flex-col items-start justify-between gap-3 rounded-2xl border border-oro/25 bg-white p-4 shadow-2xs sm:mt-14 sm:flex-row sm:items-center sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lienzo-2 text-oro-oscuro">
            <Sparkles className="size-5" />
          </span>
          <div>
            <p className="text-sm font-semibold text-tinta sm:text-base">
              ¿Buscas un cuadro que no se encuentra en el catálogo?
            </p>
            <p className="mt-0.5 text-xs text-stone-500 sm:text-sm">
              Cuéntanos tu idea, temática o foto propia y lo elaboramos desde cero para ti.
            </p>
          </div>
        </div>
        <Link to="/personalizados" className={clasesBoton('primario', 'sm', 'w-full shrink-0 sm:w-auto')}>
          Pedir diseño propio
        </Link>
      </div>
    </div>
  );
}
