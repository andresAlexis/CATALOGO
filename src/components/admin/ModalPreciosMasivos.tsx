import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CheckSquare, DollarSign, FolderTree, Search, Square, Tag } from 'lucide-react';
import { actualizarCategoria } from '@/services/categorias';
import {
  actualizarPrecioProductosEnLote,
  actualizarProducto,
  limpiarPreciosEspecialesDeCategoria,
} from '@/services/productos';
import { mensajeError } from '@/utils/errors';
import { formatearBsAdmin, normalizar } from '@/utils/format';
import { imagenPrincipalProducto } from '@/utils/imagenesProducto';
import { calcularPrecio } from '@/utils/price';
import { Boton } from '@/components/ui/Boton';
import { Modal } from '@/components/ui/Modal';
import type { Categoria, Producto } from '@/types';

type ModoTab = 'categoria' | 'seleccion';
type OperacionSeleccion = 'fijo' | 'ajuste' | 'base';

interface Props {
  abierto: boolean;
  modoInicial?: ModoTab;
  categoriaInicialId?: string;
  idsSeleccionadosIniciales?: number[];
  categorias: Categoria[];
  productos: Producto[];
  onCerrar: () => void;
  onCompletado: (mensaje: string) => void;
}

export function ModalPreciosMasivos({
  abierto,
  modoInicial = 'categoria',
  categoriaInicialId = '',
  idsSeleccionadosIniciales = [],
  categorias,
  productos,
  onCerrar,
  onCompletado,
}: Props) {
  const [tab, setTab] = useState<ModoTab>(modoInicial);

  // Estado Pestaña 1: Por Categoría
  const [idCategoria, setIdCategoria] = useState<string>('');
  const [precioCategoria, setPrecioCategoria] = useState<string>('');
  const [unificarEspeciales, setUnificarEspeciales] = useState(true);

  // Estado Pestaña 2: Varios productos seleccionados
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [busqueda, setBusqueda] = useState('');
  const [filtroCatSel, setFiltroCatSel] = useState('');
  const [operacion, setOperacion] = useState<OperacionSeleccion>('fijo');
  const [montoSeleccion, setMontoSeleccion] = useState('');

  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mapaCat = useMemo(() => new Map(categorias.map((c) => [c.id_categoria, c])), [categorias]);

  // Inicializar cada vez que se abre el modal
  useEffect(() => {
    if (!abierto) return;
    setError(null);
    const usarSeleccion = idsSeleccionadosIniciales.length > 0 && modoInicial === 'seleccion';
    setTab(usarSeleccion ? 'seleccion' : modoInicial);

    const catInicial =
      (categoriaInicialId && categorias.find((c) => String(c.id_categoria) === categoriaInicialId)) ||
      categorias[0];
    if (catInicial) {
      setIdCategoria(String(catInicial.id_categoria));
      setPrecioCategoria(String(catInicial.precio_base ?? 0));
    }
    setUnificarEspeciales(true);

    setSeleccionados(new Set(idsSeleccionadosIniciales));
    setBusqueda('');
    setFiltroCatSel(categoriaInicialId || '');
    setOperacion('fijo');
    setMontoSeleccion('');
  }, [abierto, modoInicial, categoriaInicialId, idsSeleccionadosIniciales, categorias]);

  const catElegida = mapaCat.get(Number(idCategoria)) ?? null;
  const productosDeCatElegida = useMemo(
    () => productos.filter((p) => String(p.id_categoria) === idCategoria),
    [productos, idCategoria],
  );
  const conEspecialEnCat = useMemo(
    () => productosDeCatElegida.filter((p) => p.precio_especial !== null).length,
    [productosDeCatElegida],
  );

  // Lista filtrada dentro del selector múltiple
  const productosFiltrados = useMemo(() => {
    const q = normalizar(busqueda.replace(/^#/, ''));
    return productos.filter((p) => {
      if (filtroCatSel && String(p.id_categoria) !== filtroCatSel) return false;
      if (q) {
        const porId = String(p.id_producto) === q;
        const porNombre = normalizar(p.nombre).includes(q);
        if (!porId && !porNombre) return false;
      }
      return true;
    });
  }, [productos, filtroCatSel, busqueda]);

  function alternarUno(id: number) {
    setSeleccionados((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });
  }

  function marcarTodosFiltrados() {
    setSeleccionados((prev) => {
      const sig = new Set(prev);
      productosFiltrados.forEach((p) => sig.add(p.id_producto));
      return sig;
    });
  }

  async function aplicarCambioCategoria(e: FormEvent) {
    e.preventDefault();
    if (guardando || !catElegida) return;
    setError(null);

    const nuevo = Number(precioCategoria);
    if (precioCategoria.trim() === '' || Number.isNaN(nuevo) || nuevo < 0) {
      return setError('Ingresa un precio válido mayor o igual a 0.');
    }
    const redondeado = Math.round(nuevo * 100) / 100;

    setGuardando(true);
    try {
      await actualizarCategoria(catElegida.id_categoria, { precio_base: redondeado });
      if (unificarEspeciales && conEspecialEnCat > 0) {
        await limpiarPreciosEspecialesDeCategoria(catElegida.id_categoria);
      }
      onCompletado(
        `Precio de «${catElegida.nombre}» actualizado a ${formatearBsAdmin(redondeado)} (${productosDeCatElegida.length} cuadros).`,
      );
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function aplicarCambioSeleccion(e: FormEvent) {
    e.preventDefault();
    if (guardando) return;
    setError(null);

    const ids = [...seleccionados];
    if (ids.length === 0) {
      return setError('Marca al menos un cuadro de la lista para cambiarle el precio.');
    }

    setGuardando(true);
    try {
      if (operacion === 'base') {
        await actualizarPrecioProductosEnLote(ids, null);
        onCompletado(
          `${ids.length} ${ids.length === 1 ? 'cuadro volvió' : 'cuadros volvieron'} al precio base de su categoría.`,
        );
        return;
      }

      const valor = Number(montoSeleccion);
      if (montoSeleccion.trim() === '' || Number.isNaN(valor)) {
        setGuardando(false);
        return setError('Ingresa un monto numérico válido en Bs.');
      }

      if (operacion === 'fijo') {
        if (valor < 0) {
          setGuardando(false);
          return setError('El precio fijo no puede ser negativo.');
        }
        const redondeado = Math.round(valor * 100) / 100;
        await actualizarPrecioProductosEnLote(ids, redondeado);
        onCompletado(
          `Se fijó el precio de ${formatearBsAdmin(redondeado)} en ${ids.length} ${ids.length === 1 ? 'cuadro' : 'cuadros'}.`,
        );
      } else {
        // Ajuste sumando o restando (+/- Bs.) respecto al precio vigente de cada cuadro seleccionado
        const elegidos = productos.filter((p) => seleccionados.has(p.id_producto));
        await Promise.all(
          elegidos.map((p) => {
            const actual = calcularPrecio(p, mapaCat.get(p.id_categoria) ?? null);
            const nuevo = Math.max(0, Math.round((actual + valor) * 100) / 100);
            return actualizarProducto(p.id_producto, { precio_especial: nuevo });
          }),
        );
        const signo = valor >= 0 ? `+${valor}` : `${valor}`;
        onCompletado(
          `Se aplicó el ajuste (${signo} Bs.) a ${elegidos.length} ${elegidos.length === 1 ? 'cuadro' : 'cuadros'}.`,
        );
      }
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Modal
      abierto={abierto}
      onCerrar={() => !guardando && onCerrar()}
      titulo="Cambiar precios de forma rápida"
      ancho="lg"
      pie={
        <>
          <Boton variante="secundario" disabled={guardando} onClick={onCerrar}>
            Cancelar
          </Boton>
          {tab === 'categoria' ? (
            <Boton
              variante="oro"
              type="submit"
              form="form-precio-cat"
              cargando={guardando}
              icono={<DollarSign className="size-4" />}
            >
              {guardando ? 'Actualizando…' : 'Aplicar a la categoría'}
            </Boton>
          ) : (
            <Boton
              variante="oro"
              type="submit"
              form="form-precio-sel"
              cargando={guardando}
              icono={<DollarSign className="size-4" />}
            >
              {guardando
                ? 'Actualizando…'
                : `Aplicar a ${seleccionados.size} ${seleccionados.size === 1 ? 'cuadro' : 'cuadros'}`}
            </Boton>
          )}
        </>
      }
    >
      {/* Pestañas para elegir entre Categoría completa o Selección de productos */}
      <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl bg-stone-100 p-1.5">
        <button
          type="button"
          onClick={() => {
            setTab('categoria');
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
            tab === 'categoria' ? 'bg-white text-tinta shadow-xs' : 'text-stone-600 hover:text-tinta'
          }`}
        >
          <FolderTree className="size-4 text-oro-oscuro" />
          <span>Toda una categoría</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab('seleccion');
            setError(null);
          }}
          className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-semibold transition sm:text-sm ${
            tab === 'seleccion' ? 'bg-white text-tinta shadow-xs' : 'text-stone-600 hover:text-tinta'
          }`}
        >
          <CheckSquare className="size-4 text-esmeralda" />
          <span>Varios productos ({seleccionados.size})</span>
        </button>
      </div>

      {tab === 'categoria' ? (
        /* PESTAÑA 1: CAMBIAR PRECIO A TODA UNA CATEGORÍA */
        <form id="form-precio-cat" onSubmit={aplicarCambioCategoria} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="masivo-cat" className="etiqueta">
                Categoría a actualizar *
              </label>
              <select
                id="masivo-cat"
                value={idCategoria}
                disabled={guardando}
                onChange={(e) => {
                  const id = e.target.value;
                  setIdCategoria(id);
                  const c = mapaCat.get(Number(id));
                  if (c) setPrecioCategoria(String(c.precio_base ?? 0));
                }}
                className="campo"
              >
                {categorias.map((c) => (
                  <option key={c.id_categoria} value={c.id_categoria}>
                    {c.nombre} (actual: {formatearBsAdmin(c.precio_base)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="masivo-precio-cat" className="etiqueta">
                Nuevo precio en Bs. *
              </label>
              <input
                id="masivo-precio-cat"
                type="number"
                min="0"
                step="0.5"
                value={precioCategoria}
                disabled={guardando}
                onChange={(e) => setPrecioCategoria(e.target.value)}
                placeholder="Ej.: 115"
                className="campo font-semibold"
                required
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-4">
            <input
              type="checkbox"
              checked={unificarEspeciales}
              disabled={guardando}
              onChange={(e) => setUnificarEspeciales(e.target.checked)}
              className="mt-0.5 size-4 rounded accent-oro"
            />
            <div className="text-sm">
              <p className="font-semibold text-tinta">
                Igualar TODOS los cuadros de esta categoría al nuevo precio
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-500">
                {conEspecialEnCat > 0
                  ? `Actualmente ${conEspecialEnCat} cuadro(s) de «${catElegida?.nombre}» tienen un precio especial individual. Al dejar marcada esta opción, también pasarán al nuevo precio.`
                  : `Todos los cuadros de «${catElegida?.nombre ?? 'esta categoría'}» adoptarán este nuevo precio automáticamente.`}
              </p>
            </div>
          </label>

          {catElegida && (
            <div className="rounded-2xl border border-oro/30 bg-ambar-claro/35 p-4 text-xs text-tinta-2 sm:text-sm">
              <span className="font-semibold text-tinta">Resumen:</span> la categoría{' '}
              <strong>{catElegida.nombre}</strong> pasará de{' '}
              <strong>{formatearBsAdmin(catElegida.precio_base)}</strong> a{' '}
              <strong>{formatearBsAdmin(Number(precioCategoria) || 0)}</strong> afectando a{' '}
              <strong>
                {unificarEspeciales
                  ? productosDeCatElegida.length
                  : productosDeCatElegida.length - conEspecialEnCat}{' '}
                cuadros
              </strong>
              .
            </div>
          )}
        </form>
      ) : (
        /* PESTAÑA 2: CAMBIAR PRECIO A VARIOS PRODUCTOS ELEGIDOS */
        <form id="form-precio-sel" onSubmit={aplicarCambioSeleccion} className="space-y-4">
          {/* Tipo de ajuste + monto */}
          <div className="grid gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-3.5 sm:grid-cols-2 sm:p-4">
            <div>
              <label htmlFor="op-sel" className="etiqueta">
                ¿Qué cambio deseas aplicar?
              </label>
              <select
                id="op-sel"
                value={operacion}
                disabled={guardando}
                onChange={(e) => setOperacion(e.target.value as OperacionSeleccion)}
                className="campo"
              >
                <option value="fijo">Fijar un nuevo precio exacto (Bs.)</option>
                <option value="ajuste">Subir o bajar monto (+/- Bs.)</option>
                <option value="base">Volver al precio base de su categoría</option>
              </select>
            </div>

            {operacion !== 'base' && (
              <div>
                <label htmlFor="monto-sel" className="etiqueta">
                  {operacion === 'fijo' ? 'Nuevo precio (Bs.) *' : 'Monto a sumar o restar (ej. 10 o -5) *'}
                </label>
                <input
                  id="monto-sel"
                  type="number"
                  step="0.5"
                  min={operacion === 'fijo' ? '0' : undefined}
                  value={montoSeleccion}
                  disabled={guardando}
                  onChange={(e) => setMontoSeleccion(e.target.value)}
                  placeholder={operacion === 'fijo' ? 'Ej.: 85' : 'Ej.: 10 para subir, -5 para bajar'}
                  className="campo font-semibold"
                  required
                />
              </div>
            )}
          </div>

          {/* Buscador y filtro para marcar/desmarcar cuadros cómodamente */}
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar cuadro o #código…"
                  className="campo h-9 pl-9 text-xs sm:text-sm"
                />
              </div>
              <select
                value={filtroCatSel}
                onChange={(e) => setFiltroCatSel(e.target.value)}
                className="campo h-9 text-xs sm:w-48 sm:text-sm"
              >
                <option value="">Todas las categorías</option>
                {categorias.map((c) => (
                  <option key={c.id_categoria} value={c.id_categoria}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-stone-600">
                <strong>{seleccionados.size}</strong> seleccionados
              </span>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={marcarTodosFiltrados}
                  className="font-semibold text-esmeralda-oscuro hover:underline"
                >
                  Marcar todos los de abajo ({productosFiltrados.length})
                </button>
                {seleccionados.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSeleccionados(new Set())}
                    className="font-semibold text-coral hover:underline"
                  >
                    Desmarcar todos
                  </button>
                )}
              </div>
            </div>

            {/* Lista visual desplazable de cuadros con miniatura y precio */}
            <div className="max-h-60 divide-y divide-stone-100 overflow-y-auto rounded-2xl border border-stone-200 bg-white">
              {productosFiltrados.length === 0 ? (
                <p className="p-6 text-center text-xs text-stone-400">
                  No hay cuadros que coincidan con ese filtro.
                </p>
              ) : (
                productosFiltrados.map((p) => {
                  const marcado = seleccionados.has(p.id_producto);
                  const cat = mapaCat.get(p.id_categoria) ?? null;
                  const precioActual = calcularPrecio(p, cat);
                  const miniatura = imagenPrincipalProducto(p.imagen_url);
                  return (
                    <button
                      key={p.id_producto}
                      type="button"
                      onClick={() => alternarUno(p.id_producto)}
                      className={`flex w-full items-center gap-3 px-3 py-2 text-left transition ${
                        marcado ? 'bg-oro-claro/25' : 'hover:bg-stone-50'
                      }`}
                    >
                      {marcado ? (
                        <CheckSquare className="size-4.5 shrink-0 text-oro-oscuro" />
                      ) : (
                        <Square className="size-4.5 shrink-0 text-stone-300" />
                      )}

                      <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-stone-200 bg-stone-100">
                        {miniatura ? (
                          <img src={miniatura} alt="" className="size-full object-cover" />
                        ) : null}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold text-tinta sm:text-sm">
                          #{p.id_producto} · {p.nombre}
                        </p>
                        <p className="inline-flex items-center gap-1 text-[11px] text-stone-500">
                          <Tag className="size-3" /> {cat?.nombre ?? '—'}
                        </p>
                      </div>

                      <div className="shrink-0 text-right">
                        <p className="text-xs font-bold text-tinta sm:text-sm">
                          {formatearBsAdmin(precioActual)}
                        </p>
                        {p.precio_especial !== null && (
                          <span className="text-[10px] font-medium text-oro-oscuro">Especial</span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </form>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}
    </Modal>
  );
}
