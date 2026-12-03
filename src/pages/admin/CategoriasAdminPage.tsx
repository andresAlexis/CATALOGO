import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Pencil, Plus } from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { actualizarCategoria, crearCategoria, listarCategoriasAdmin } from '@/services/categorias';
import { limpiarPreciosEspecialesDeCategoria, listarProductosAdmin } from '@/services/productos';
import { eliminarImagenPublica, subirImagenPublica } from '@/services/storage';
import { mensajeError } from '@/utils/errors';
import { formatearBsAdmin, imagenCategoria } from '@/utils/format';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Imagen } from '@/components/ui/Imagen';
import { Insignia } from '@/components/ui/Insignia';
import { Modal } from '@/components/ui/Modal';
import { SelectorImagen } from '@/components/ui/SelectorImagen';
import { EncabezadoAdmin, Interruptor } from '@/components/admin/ComponentesAdmin';
import type { Categoria, CategoriaInput } from '@/types';

interface FormCategoria {
  nombre: string;
  descripcion: string;
  precio_base: string;
  estado: boolean;
}

const FORM_VACIO: FormCategoria = { nombre: '', descripcion: '', precio_base: '0', estado: true };

export default function CategoriasAdminPage() {
  const { mostrar } = useToast();
  const { recargar: recargarPublico } = useCatalogo();

  const q = useAsync(async () => {
    const [categorias, productos] = await Promise.all([listarCategoriasAdmin(), listarProductosAdmin()]);
    const conteo = new Map<number, number>();
    for (const p of productos) conteo.set(p.id_categoria, (conteo.get(p.id_categoria) ?? 0) + 1);
    return { categorias, conteo };
  }, []);

  const [abierto, setAbierto] = useState(false);
  const [editando, setEditando] = useState<Categoria | null>(null);
  const [form, setForm] = useState<FormCategoria>(FORM_VACIO);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [quitarImagen, setQuitarImagen] = useState(false);
  const [unificarPreciosCat, setUnificarPreciosCat] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  function abrirCrear() {
    setEditando(null);
    setForm(FORM_VACIO);
    setArchivo(null);
    setQuitarImagen(false);
    setUnificarPreciosCat(false);
    setErrorForm(null);
    setAbierto(true);
  }

  function abrirEditar(c: Categoria) {
    setEditando(c);
    setForm({
      nombre: c.nombre,
      descripcion: c.descripcion ?? '',
      precio_base: String(c.precio_base ?? 0),
      estado: c.estado,
    });
    setArchivo(null);
    setQuitarImagen(false);
    setUnificarPreciosCat(false);
    setErrorForm(null);
    setAbierto(true);
  }

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    if (guardando) return;
    setErrorForm(null);

    const nombre = form.nombre.trim();
    if (!nombre || nombre.length < 2) return setErrorForm('El nombre de la categoría es obligatorio.');
    const precio = Number(form.precio_base);
    if (Number.isNaN(precio) || precio < 0) return setErrorForm('El precio base debe ser un número mayor o igual a 0.');

    setGuardando(true);
    let subidaNueva: { url: string; ruta: string } | null = null;
    const urlAnterior = editando?.imagen_url ?? null;

    try {
      let imagenUrl = quitarImagen ? null : urlAnterior;
      if (archivo) {
        subidaNueva = await subirImagenPublica(archivo, 'categorias');
        imagenUrl = subidaNueva.url;
      }

      const payload: CategoriaInput = {
        nombre,
        descripcion: form.descripcion.trim() || null,
        imagen_url: imagenUrl,
        precio_base: Math.round(precio * 100) / 100,
        estado: form.estado,
      };

      if (editando) {
        await actualizarCategoria(editando.id_categoria, payload);
        if (unificarPreciosCat) {
          await limpiarPreciosEspecialesDeCategoria(editando.id_categoria);
        }
        if ((subidaNueva || quitarImagen) && urlAnterior && urlAnterior !== imagenUrl) {
          await eliminarImagenPublica(urlAnterior);
        }
        mostrar(
          unificarPreciosCat
            ? 'Categoría y precios de todos sus cuadros actualizados.'
            : 'Categoría actualizada.',
          'exito',
        );
      } else {
        await crearCategoria(payload);
        mostrar('Categoría creada.', 'exito');
      }

      setAbierto(false);
      q.recargar();
      recargarPublico();
    } catch (err) {
      if (subidaNueva) await eliminarImagenPublica(subidaNueva.url);
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function alternarEstado(c: Categoria, estado: boolean) {
    setProcesandoId(c.id_categoria);
    try {
      await actualizarCategoria(c.id_categoria, { estado });
      mostrar(estado ? 'Categoría activada.' : 'Categoría ocultada del catálogo público.', 'exito');
      q.recargar();
      recargarPublico();
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setProcesandoId(null);
    }
  }

  if (q.cargando) return <Cargando texto="Cargando categorías…" className="min-h-[60vh]" />;
  if (q.error || !q.datos) return <EstadoError mensaje={q.error ?? 'Error al cargar.'} onReintentar={q.recargar} />;

  const { categorias, conteo } = q.datos;

  return (
    <div>
      <EncabezadoAdmin
        titulo="Gestión de categorías"
        texto="Configura nombres, imágenes de portada, precios base en bolivianos y visibilidad pública. Las categorías inactivas no se muestran en el catálogo."
        acciones={
          <Boton icono={<Plus className="size-4" />} onClick={abrirCrear}>
            Nueva categoría
          </Boton>
        }
      />

      {categorias.length === 0 ? (
        <div className="tarjeta">
          <EstadoVacio
            titulo="No hay categorías registradas"
            accion={
              <Boton icono={<Plus className="size-4" />} onClick={abrirCrear}>
                Crear categoría
              </Boton>
            }
          />
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categorias.map((c) => {
            const totalProd = conteo.get(c.id_categoria) ?? 0;
            return (
              <article key={c.id_categoria} className="tarjeta flex flex-col overflow-hidden">
                <div className="relative aspect-[16/10] bg-lienzo-2">
                  <Imagen src={imagenCategoria(c.nombre, c.imagen_url)} alt={c.nombre} className="size-full" />
                  <div className="absolute left-3 top-3">
                    <Insignia color={c.estado ? 'verde' : 'gris'}>{c.estado ? 'Activa' : 'Inactiva'}</Insignia>
                  </div>
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-display text-xl font-semibold">{c.nombre}</h2>
                    <span className="shrink-0 rounded-lg bg-lienzo-2 px-2.5 py-1 text-sm font-bold text-tinta">
                      {formatearBsAdmin(c.precio_base)}
                    </span>
                  </div>
                  <p className="mt-2 flex-1 text-sm text-stone-500">
                    {c.descripcion || 'Sin descripción registrada.'}
                  </p>
                  <div className="mt-4 space-y-3 border-t border-stone-100 pt-4 text-xs text-stone-500">
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={`/admin/productos?categoria=${c.id_categoria}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-lienzo-2 px-3 py-1.5 text-xs font-semibold text-oro-oscuro transition hover:bg-oro hover:text-white"
                      >
                        <span>
                          Ver {totalProd} {totalProd === 1 ? 'cuadro' : 'cuadros'}
                        </span>
                        <ArrowRight className="size-3.5" />
                      </Link>

                      <Link
                        to={`/admin/productos?categoria=${c.id_categoria}&nuevo=1`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs font-semibold text-tinta-2 transition hover:border-oro/60 hover:text-tinta"
                      >
                        <Plus className="size-3.5" /> Agregar aquí
                      </Link>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span>{c.estado ? 'Visible en tienda' : 'Oculta en tienda'}</span>
                      <div className="flex items-center gap-3">
                        <Interruptor
                          activo={c.estado}
                          disabled={procesandoId === c.id_categoria}
                          etiqueta={`Cambiar visibilidad de ${c.nombre}`}
                          onCambiar={(v) => void alternarEstado(c, v)}
                        />
                        <Boton variante="secundario" tamano="sm" icono={<Pencil className="size-3.5" />} onClick={() => abrirEditar(c)}>
                          Editar
                        </Boton>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        abierto={abierto}
        onCerrar={() => !guardando && setAbierto(false)}
        titulo={editando ? `Editar «${editando.nombre}»` : 'Nueva categoría'}
        pie={
          <>
            <Boton variante="secundario" disabled={guardando} onClick={() => setAbierto(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form="form-categoria" cargando={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Boton>
          </>
        }
      >
        <form id="form-categoria" onSubmit={guardar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cat-nombre" className="etiqueta">Nombre *</label>
              <input
                id="cat-nombre"
                className="campo"
                maxLength={80}
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                disabled={guardando}
                required
              />
            </div>
            <div>
              <label htmlFor="cat-precio" className="etiqueta">Precio base (Bs.) *</label>
              <input
                id="cat-precio"
                type="number"
                min="0"
                step="0.5"
                className="campo"
                value={form.precio_base}
                onChange={(e) => setForm((f) => ({ ...f, precio_base: e.target.value }))}
                disabled={guardando}
                required
              />
              <p className="mt-1 text-xs text-stone-400">Usa 0 para mostrar «A cotizar» (ej. Personalizados).</p>
              {editando && (
                <label className="mt-2 flex cursor-pointer items-start gap-2 rounded-lg bg-amber-50/80 p-2.5 text-xs text-stone-700 ring-1 ring-oro/25">
                  <input
                    type="checkbox"
                    checked={unificarPreciosCat}
                    disabled={guardando}
                    onChange={(e) => setUnificarPreciosCat(e.target.checked)}
                    className="mt-0.5 rounded accent-oro"
                  />
                  <span>Aplicar este nuevo precio también a los cuadros que tenían precio especial en esta categoría</span>
                </label>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="cat-desc" className="etiqueta">Descripción</label>
            <textarea
              id="cat-desc"
              className="campo min-h-24"
              maxLength={400}
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              disabled={guardando}
            />
          </div>

          <div>
            <SelectorImagen
              etiqueta="Imagen representativa"
              archivo={archivo}
              permitirEditar
              onCambio={(f) => {
                setArchivo(f);
                if (f) setQuitarImagen(false);
              }}
              urlActual={quitarImagen ? null : editando?.imagen_url}
              disabled={guardando}
              ayuda="Opcional. Se almacena en el bucket público «productos»."
            />
            {editando?.imagen_url && !archivo && !quitarImagen && (
              <button
                type="button"
                onClick={() => setQuitarImagen(true)}
                className="mt-2 text-xs font-medium text-red-600 hover:underline"
              >
                Quitar imagen actual
              </button>
            )}
          </div>

          <label className="flex items-center justify-between rounded-xl bg-stone-50 p-4 text-sm font-medium">
            <span>Categoría activa en el catálogo público</span>
            <Interruptor
              activo={form.estado}
              disabled={guardando}
              etiqueta="Estado de categoría"
              onCambiar={(estado) => setForm((f) => ({ ...f, estado }))}
            />
          </label>

          {errorForm && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {errorForm}
            </p>
          )}
        </form>
      </Modal>
    </div>
  );
}
