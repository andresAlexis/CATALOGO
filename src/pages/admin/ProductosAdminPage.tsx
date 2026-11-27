import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Archive, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { listarCategoriasAdmin } from '@/services/categorias';
import { contarConsultasDeProducto } from '@/services/consultas';
import {
  actualizarProducto,
  crearProducto,
  eliminarProducto,
  listarProductosAdmin,
} from '@/services/productos';
import { eliminarImagenPublica, subirImagenPublica } from '@/services/storage';
import { mensajeError } from '@/utils/errors';
import { formatearBsAdmin, normalizar, recortar } from '@/utils/format';
import { calcularPrecio } from '@/utils/price';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Imagen } from '@/components/ui/Imagen';
import { Insignia } from '@/components/ui/Insignia';
import { Modal } from '@/components/ui/Modal';
import { SelectorImagen } from '@/components/ui/SelectorImagen';
import { EncabezadoAdmin, Interruptor, Paginacion } from '@/components/admin/ComponentesAdmin';
import type { Categoria, Producto, ProductoInput } from '@/types';

const POR_PAGINA = 10;

interface FormEstado {
  nombre: string;
  id_categoria: string;
  descripcion: string;
  precio_especial: string;
  destacado: boolean;
  estado: boolean;
}

const FORM_INICIAL: FormEstado = {
  nombre: '',
  id_categoria: '',
  descripcion: '',
  precio_especial: '',
  destacado: false,
  estado: true,
};

export default function ProductosAdminPage() {
  const [params, setParams] = useSearchParams();
  const { mostrar } = useToast();
  const { recargar: recargarCatalogoPublico } = useCatalogo();

  const q = useAsync(async () => {
    const [productos, categorias] = await Promise.all([listarProductosAdmin(), listarCategoriasAdmin()]);
    return { productos, categorias };
  }, []);

  const [busqueda, setBusqueda] = useState('');
  const [filtroCat, setFiltroCat] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'activos' | 'inactivos' | 'destacados'>('todos');
  const [pagina, setPagina] = useState(1);

  // Modal crear/editar
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Producto | null>(null);
  const [form, setForm] = useState<FormEstado>(FORM_INICIAL);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [quitarImagen, setQuitarImagen] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  // Modal eliminar / desactivar
  const [confirmarBorrar, setConfirmarBorrar] = useState<{ producto: Producto; consultas: number } | null>(null);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const categorias = q.datos?.categorias ?? [];
  const mapaCat = useMemo(() => new Map(categorias.map((c) => [c.id_categoria, c])), [categorias]);

  useEffect(() => {
    if (params.get('nuevo') === '1' && categorias.length > 0) {
      abrirCrear(categorias);
      const limpio = new URLSearchParams(params);
      limpio.delete('nuevo');
      setParams(limpio, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, categorias.length]);

  function abrirCrear(cats: Categoria[] = categorias) {
    setEditando(null);
    setForm({
      ...FORM_INICIAL,
      id_categoria: cats[0] ? String(cats[0].id_categoria) : '',
    });
    setArchivo(null);
    setQuitarImagen(false);
    setErrorForm(null);
    setModalAbierto(true);
  }

  function abrirEditar(p: Producto) {
    setEditando(p);
    setForm({
      nombre: p.nombre,
      id_categoria: String(p.id_categoria),
      descripcion: p.descripcion ?? '',
      precio_especial: p.precio_especial !== null ? String(p.precio_especial) : '',
      destacado: p.destacado,
      estado: p.estado,
    });
    setArchivo(null);
    setQuitarImagen(false);
    setErrorForm(null);
    setModalAbierto(true);
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    if (guardando) return;
    setErrorForm(null);

    const nombre = form.nombre.trim();
    const idCat = Number(form.id_categoria);
    if (!nombre || nombre.length < 2) return setErrorForm('Ingresa un nombre válido (mínimo 2 caracteres).');
    if (!Number.isInteger(idCat) || idCat <= 0) return setErrorForm('Selecciona una categoría.');

    let precioEspecial: number | null = null;
    if (form.precio_especial.trim() !== '') {
      const n = Number(form.precio_especial);
      if (Number.isNaN(n) || n < 0) return setErrorForm('El precio especial debe ser un número mayor o igual a 0.');
      precioEspecial = Math.round(n * 100) / 100;
    }

    setGuardando(true);
    let subidaNueva: { url: string; ruta: string } | null = null;
    const urlAnterior = editando?.imagen_url ?? null;

    try {
      let imagenUrl = quitarImagen ? null : urlAnterior;
      if (archivo) {
        subidaNueva = await subirImagenPublica(archivo, 'productos');
        imagenUrl = subidaNueva.url;
      }

      const payload: ProductoInput = {
        nombre,
        id_categoria: idCat,
        descripcion: form.descripcion.trim() || null,
        imagen_url: imagenUrl,
        precio_especial: precioEspecial,
        destacado: form.destacado,
        estado: form.estado,
      };

      if (editando) {
        await actualizarProducto(editando.id_producto, payload);
        // Solo se elimina la imagen anterior cuando la nueva ya se subió y el producto actualizó su referencia.
        if ((subidaNueva || quitarImagen) && urlAnterior && urlAnterior !== imagenUrl) {
          await eliminarImagenPublica(urlAnterior);
        }
        mostrar('Producto actualizado correctamente.', 'exito');
      } else {
        await crearProducto(payload);
        mostrar('Producto registrado correctamente.', 'exito');
      }

      setModalAbierto(false);
      q.recargar();
      recargarCatalogoPublico();
    } catch (err) {
      // Si la actualización en BD falló tras subir una imagen nueva, limpiamos el archivo huérfano.
      if (subidaNueva) await eliminarImagenPublica(subidaNueva.url);
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function alternarCampo(p: Producto, cambios: Partial<ProductoInput>, aviso: string) {
    setProcesandoId(p.id_producto);
    try {
      await actualizarProducto(p.id_producto, cambios);
      mostrar(aviso, 'exito');
      q.recargar();
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setProcesandoId(null);
    }
  }

  async function solicitarEliminar(p: Producto) {
    setProcesandoId(p.id_producto);
    try {
      const consultas = await contarConsultasDeProducto(p.id_producto);
      setConfirmarBorrar({ producto: p, consultas });
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setProcesandoId(null);
    }
  }

  async function confirmarEliminacionDefinitiva() {
    if (!confirmarBorrar) return;
    const { producto } = confirmarBorrar;
    setProcesandoId(producto.id_producto);
    try {
      await eliminarProducto(producto.id_producto);
      if (producto.imagen_url) await eliminarImagenPublica(producto.imagen_url);
      mostrar('Producto eliminado definitivamente.', 'exito');
      setConfirmarBorrar(null);
      q.recargar();
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setProcesandoId(null);
    }
  }

  const filtrados = useMemo(() => {
    const lista = q.datos?.productos ?? [];
    const texto = normalizar(busqueda);
    return lista.filter((p) => {
      if (filtroCat && String(p.id_categoria) !== filtroCat) return false;
      if (filtroEstado === 'activos' && !p.estado) return false;
      if (filtroEstado === 'inactivos' && p.estado) return false;
      if (filtroEstado === 'destacados' && !p.destacado) return false;
      if (texto && !normalizar(p.nombre).includes(texto) && !normalizar(p.descripcion ?? '').includes(texto)) {
        return false;
      }
      return true;
    });
  }, [q.datos?.productos, busqueda, filtroCat, filtroEstado]);

  useEffect(() => setPagina(1), [busqueda, filtroCat, filtroEstado]);

  if (q.cargando) return <Cargando texto="Cargando productos…" className="min-h-[60vh]" />;
  if (q.error) return <EstadoError mensaje={q.error} onReintentar={q.recargar} />;

  const inicio = (pagina - 1) * POR_PAGINA;
  const visibles = filtrados.slice(inicio, inicio + POR_PAGINA);
  const catSeleccionadaForm = mapaCat.get(Number(form.id_categoria));

  return (
    <div>
      <EncabezadoAdmin
        titulo="Gestión de productos"
        texto="Administra el catálogo, fotografías, precios especiales y productos destacados. Prioriza desactivar frente a eliminar para conservar el historial de consultas."
        acciones={
          <Boton icono={<Plus className="size-4" />} onClick={() => abrirCrear()}>
            Registrar producto
          </Boton>
        }
      />

      {/* Barra de filtros */}
      <div className="tarjeta mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre o descripción…"
            className="campo pl-10"
          />
        </div>
        <select value={filtroCat} onChange={(e) => setFiltroCat(e.target.value)} className="campo" aria-label="Filtrar por categoría">
          <option value="">Todas las categorías</option>
          {categorias.map((c) => (
            <option key={c.id_categoria} value={c.id_categoria}>
              {c.nombre} {!c.estado ? '(inactiva)' : ''}
            </option>
          ))}
        </select>
        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as typeof filtroEstado)}
          className="campo"
          aria-label="Filtrar por estado"
        >
          <option value="todos">Todos los estados</option>
          <option value="activos">Solo activos</option>
          <option value="inactivos">Solo inactivos</option>
          <option value="destacados">Destacados</option>
        </select>
      </div>

      {/* Tabla */}
      <div className="tarjeta overflow-hidden">
        {filtrados.length === 0 ? (
          <EstadoVacio
            titulo="No hay productos para mostrar"
            texto="Registra tu primer cuadro o ajusta los filtros seleccionados."
            accion={
              <Boton icono={<Plus className="size-4" />} onClick={() => abrirCrear()}>
                Registrar producto
              </Boton>
            }
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Producto</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Precio vigente</th>
                    <th className="px-4 py-3 text-center">Destacado</th>
                    <th className="px-4 py-3 text-center">Activo</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {visibles.map((p) => {
                    const cat = mapaCat.get(p.id_categoria) ?? null;
                    const precio = calcularPrecio(p, cat);
                    const ocupado = procesandoId === p.id_producto;
                    return (
                      <tr key={p.id_producto} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-stone-200">
                              <Imagen src={p.imagen_url} alt={p.nombre} className="size-full" etiquetaTemporal={false} />
                            </div>
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-tinta">{p.nombre}</p>
                              <p className="truncate text-xs text-stone-500">
                                #{p.id_producto} {p.descripcion ? `· ${recortar(p.descripcion, 55)}` : ''}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-col gap-1">
                            <span>{cat?.nombre ?? '—'}</span>
                            {cat && !cat.estado && <Insignia color="gris">Categoría inactiva</Insignia>}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold">{formatearBsAdmin(precio)}</p>
                          <p className="text-xs text-stone-400">
                            {p.precio_especial !== null ? 'Precio especial' : `Base (${formatearBsAdmin(cat?.precio_base ?? 0)})`}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            disabled={ocupado}
                            onClick={() =>
                              void alternarCampo(
                                p,
                                { destacado: !p.destacado },
                                p.destacado ? 'Quitado de destacados.' : 'Marcado como destacado.',
                              )
                            }
                            aria-label={p.destacado ? 'Quitar destacado' : 'Marcar destacado'}
                            className={`inline-grid size-8 place-items-center rounded-full transition ${
                              p.destacado ? 'bg-amber-100 text-amber-600' : 'text-stone-300 hover:bg-stone-100 hover:text-stone-500'
                            }`}
                          >
                            <Star className={`size-4 ${p.destacado ? 'fill-current' : ''}`} />
                          </button>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Interruptor
                            activo={p.estado}
                            disabled={ocupado}
                            etiqueta={`Cambiar estado de ${p.nombre}`}
                            onCambiar={(estado) =>
                              void alternarCampo(p, { estado }, estado ? 'Producto activado.' : 'Producto desactivado.')
                            }
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => abrirEditar(p)}
                              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 hover:text-tinta"
                              title="Editar producto"
                            >
                              <Pencil className="size-4" />
                            </button>
                            <button
                              type="button"
                              disabled={ocupado}
                              onClick={() => void solicitarEliminar(p)}
                              className="rounded-lg p-2 text-stone-500 hover:bg-red-50 hover:text-red-600"
                              title="Desactivar o eliminar"
                            >
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginacion pagina={pagina} total={filtrados.length} porPagina={POR_PAGINA} onCambiar={setPagina} />
          </>
        )}
      </div>

      {/* Modal Crear / Editar */}
      <Modal
        abierto={modalAbierto}
        onCerrar={() => !guardando && setModalAbierto(false)}
        titulo={editando ? `Editar producto #${editando.id_producto}` : 'Registrar nuevo producto'}
        ancho="lg"
        pie={
          <>
            <Boton variante="secundario" disabled={guardando} onClick={() => setModalAbierto(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form="form-producto" cargando={guardando}>
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear producto'}
            </Boton>
          </>
        }
      >
        <form id="form-producto" onSubmit={guardar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-nombre" className="etiqueta">Nombre del producto *</label>
              <input
                id="prod-nombre"
                className="campo"
                maxLength={140}
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Ej.: Cuadro 3D Árbol de la Vida"
                disabled={guardando}
                required
              />
            </div>
            <div>
              <label htmlFor="prod-cat" className="etiqueta">Categoría *</label>
              <select
                id="prod-cat"
                className="campo"
                value={form.id_categoria}
                onChange={(e) => setForm((f) => ({ ...f, id_categoria: e.target.value }))}
                disabled={guardando}
                required
              >
                <option value="">Selecciona…</option>
                {categorias.map((c) => (
                  <option key={c.id_categoria} value={c.id_categoria}>
                    {c.nombre} (base: {formatearBsAdmin(c.precio_base)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prod-precio" className="etiqueta">Precio especial en Bs. (opcional)</label>
            <input
              id="prod-precio"
              type="number"
              min="0"
              step="0.5"
              className="campo"
              value={form.precio_especial}
              onChange={(e) => setForm((f) => ({ ...f, precio_especial: e.target.value }))}
              placeholder={
                catSeleccionadaForm
                  ? `Vacío = usar precio base (${formatearBsAdmin(catSeleccionadaForm.precio_base)})`
                  : 'Vacío = usar precio base de la categoría'
              }
              disabled={guardando}
            />
            <p className="mt-1 text-xs text-stone-500">
              Si se deja vacío, el catálogo mostrará automáticamente el precio base de su categoría.
            </p>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="prod-desc" className="text-sm font-medium text-tinta-2">Descripción</label>
              <button
                type="button"
                disabled={guardando}
                onClick={() => {
                  const ficha =
                    '✨ Personalizable con tus fotos, nombres, fechas o frase favorita.\n• Medida: 25 × 34 cm\n• Marco de madera MDF con vidrio protector frontal\n• Incluye brazo de apoyo para mesa y gancho trasero para colgar';
                  setForm((f) => ({
                    ...f,
                    descripcion: f.descripcion.trim() ? `${f.descripcion.trim()}\n\n${ficha}` : ficha,
                  }));
                }}
                className="rounded-full bg-lienzo-2 px-2.5 py-0.5 text-xs font-semibold text-oro-oscuro hover:bg-oro-claro/40"
              >
                + Insertar ficha 25×34 MDF
              </button>
            </div>
            <textarea
              id="prod-desc"
              className="campo min-h-28"
              maxLength={1200}
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              placeholder="Materiales, estilo, medidas sugeridas, acabados…"
              disabled={guardando}
            />
          </div>

          <div>
            <SelectorImagen
              etiqueta="Fotografía principal"
              archivo={archivo}
              onCambio={(f) => {
                setArchivo(f);
                if (f) setQuitarImagen(false);
              }}
              urlActual={quitarImagen ? null : editando?.imagen_url}
              disabled={guardando}
              ayuda="Bucket público «productos» · JPEG, PNG o WEBP hasta 5 MB. Al reemplazar se elimina la anterior tras guardar."
            />
            {editando?.imagen_url && !archivo && !quitarImagen && (
              <button
                type="button"
                onClick={() => setQuitarImagen(true)}
                className="mt-2 text-xs font-medium text-red-600 hover:underline"
              >
                Quitar fotografía actual
              </button>
            )}
          </div>

          <div className="grid gap-3 rounded-xl bg-stone-50 p-4 sm:grid-cols-2">
            <label className="flex items-center justify-between gap-3 text-sm font-medium">
              <span>Mostrar en destacados</span>
              <Interruptor
                activo={form.destacado}
                disabled={guardando}
                etiqueta="Destacado"
                onCambiar={(destacado) => setForm((f) => ({ ...f, destacado }))}
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-medium">
              <span>Producto activo (visible)</span>
              <Interruptor
                activo={form.estado}
                disabled={guardando}
                etiqueta="Activo"
                onCambiar={(estado) => setForm((f) => ({ ...f, estado }))}
              />
            </label>
          </div>

          {errorForm && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorForm}
            </p>
          )}
        </form>
      </Modal>

      {/* Modal confirmar desactivación / eliminación */}
      <Modal
        abierto={Boolean(confirmarBorrar)}
        onCerrar={() => !procesandoId && setConfirmarBorrar(null)}
        titulo="Gestionar baja de producto"
        ancho="sm"
        pie={
          confirmarBorrar && (
            <>
              <Boton variante="secundario" onClick={() => setConfirmarBorrar(null)}>
                Cancelar
              </Boton>
              {confirmarBorrar.producto.estado && (
                <Boton
                  variante="oro"
                  icono={<Archive className="size-4" />}
                  cargando={procesandoId === confirmarBorrar.producto.id_producto}
                  onClick={async () => {
                    await alternarCampo(confirmarBorrar.producto, { estado: false }, 'Producto desactivado.');
                    setConfirmarBorrar(null);
                  }}
                >
                  Desactivar (recomendado)
                </Boton>
              )}
              {confirmarBorrar.consultas === 0 && (
                <Boton
                  variante="peligro"
                  cargando={procesandoId === confirmarBorrar.producto.id_producto}
                  onClick={() => void confirmarEliminacionDefinitiva()}
                >
                  Eliminar definitivamente
                </Boton>
              )}
            </>
          )
        }
      >
        {confirmarBorrar && (
          <div className="space-y-3 text-sm text-stone-600">
            <p>
              Producto: <strong className="text-tinta">{confirmarBorrar.producto.nombre}</strong>
            </p>
            {confirmarBorrar.consultas > 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
                Este producto tiene <strong>{confirmarBorrar.consultas}</strong>{' '}
                {confirmarBorrar.consultas === 1 ? 'consulta registrada' : 'consultas registradas'}. Para conservar el historial
                estadístico, no se elimina de forma definitiva; puedes <strong>desactivarlo</strong> para ocultarlo del catálogo público.
              </div>
            ) : (
              <p>
                Recomendamos <strong>desactivar</strong> el producto para poder reactivarlo cuando lo necesites. Como aún no registra
                consultas, también puedes eliminarlo definitivamente.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
