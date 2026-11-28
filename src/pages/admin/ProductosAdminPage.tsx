import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  LayoutGrid,
  List,
  Maximize2,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  X,
} from 'lucide-react';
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

const POR_PAGINA_TARJETAS = 18;
const POR_PAGINA_LISTA = 15;

type ModoVistaAdmin = 'tarjetas' | 'categorias' | 'lista';
type FiltroEstado = 'todos' | 'activos' | 'inactivos' | 'destacados' | 'precio_especial';
type OrdenAdmin = 'recientes' | 'antiguos' | 'nombre' | 'precio_asc' | 'precio_desc' | 'destacados';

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

function estiloBadgeCategoria(nombre?: string) {
  const n = (nombre ?? '').toLowerCase();
  if (n.includes('3d')) {
    return {
      chip: 'bg-ambar-claro text-oro-oscuro ring-1 ring-ambar/35',
      punto: 'bg-ambar',
      tabActiva: 'bg-ambar text-tinta shadow-sm ring-1 ring-ambar',
      cabecera: 'from-ambar-claro/70 via-white to-amber-50/40 border-ambar/35',
    };
  }
  if (n.includes('personal')) {
    return {
      chip: 'bg-coral-claro text-coral-oscuro ring-1 ring-coral/30',
      punto: 'bg-coral',
      tabActiva: 'bg-coral text-white shadow-sm ring-1 ring-coral',
      cabecera: 'from-coral-claro/65 via-white to-rose-50/35 border-coral/30',
    };
  }
  return {
    chip: 'bg-esmeralda-claro text-esmeralda-oscuro ring-1 ring-esmeralda/30',
    punto: 'bg-esmeralda',
    tabActiva: 'bg-esmeralda text-white shadow-sm ring-1 ring-esmeralda',
    cabecera: 'from-esmeralda-claro/70 via-white to-emerald-50/35 border-esmeralda/30',
  };
}

export default function ProductosAdminPage() {
  const [params, setParams] = useSearchParams();
  const { mostrar } = useToast();
  const { recargar: recargarCatalogoPublico } = useCatalogo();

  const q = useAsync(async () => {
    const [productos, categorias] = await Promise.all([listarProductosAdmin(), listarCategoriasAdmin()]);
    return { productos, categorias };
  }, []);

  // Lista local sincronizada para que activar/destacar sea instantáneo sin perder la posición de scroll
  const [listaProductos, setListaProductos] = useState<Producto[]>([]);
  useEffect(() => {
    if (q.datos?.productos) setListaProductos(q.datos.productos);
  }, [q.datos?.productos]);

  const [busqueda, setBusqueda] = useState('');
  const [filtroCat, setFiltroCat] = useState(() => params.get('categoria') ?? '');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [orden, setOrden] = useState<OrdenAdmin>('recientes');
  const [modoVista, setModoVista] = useState<ModoVistaAdmin>('tarjetas');
  const [pagina, setPagina] = useState(1);

  // Visor rápido de fotografía a pantalla completa
  const [fotoAmpliada, setFotoAmpliada] = useState<{ url: string; titulo: string; subtitulo: string } | null>(null);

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

  // Sincroniza ?categoria= y ?nuevo=1 desde enlaces externos
  useEffect(() => {
    const catUrl = params.get('categoria');
    if (catUrl !== null && catUrl !== filtroCat) {
      setFiltroCat(catUrl);
    }
    if (params.get('nuevo') === '1' && categorias.length > 0) {
      abrirCrear(catUrl || filtroCat, categorias);
      const limpio = new URLSearchParams(params);
      limpio.delete('nuevo');
      setParams(limpio, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, categorias.length]);

  // Bloqueo de scroll y tecla Escape cuando se amplía una foto
  useEffect(() => {
    if (!fotoAmpliada) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFotoAmpliada(null);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [fotoAmpliada]);

  function cambiarFiltroCategoria(idCat: string) {
    setFiltroCat(idCat);
    const sig = new URLSearchParams(params);
    if (idCat) sig.set('categoria', idCat);
    else sig.delete('categoria');
    setParams(sig, { replace: true });
  }

  function abrirCrear(idCatPreseleccionada: string = filtroCat, cats: Categoria[] = categorias) {
    setEditando(null);
    const idInicial =
      idCatPreseleccionada && cats.some((c) => String(c.id_categoria) === idCatPreseleccionada)
        ? idCatPreseleccionada
        : cats[0]
          ? String(cats[0].id_categoria)
          : '';
    setForm({
      ...FORM_INICIAL,
      id_categoria: idInicial,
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
        const actualizado = await actualizarProducto(editando.id_producto, payload);
        if ((subidaNueva || quitarImagen) && urlAnterior && urlAnterior !== imagenUrl) {
          await eliminarImagenPublica(urlAnterior);
        }
        setListaProductos((prev) =>
          prev.map((item) => (item.id_producto === actualizado.id_producto ? actualizado : item)),
        );
        mostrar('Cuadro actualizado correctamente.', 'exito');
      } else {
        const creado = await crearProducto(payload);
        setListaProductos((prev) => [creado, ...prev]);
        mostrar('Cuadro registrado correctamente.', 'exito');
      }

      setModalAbierto(false);
      recargarCatalogoPublico();
    } catch (err) {
      if (subidaNueva) await eliminarImagenPublica(subidaNueva.url);
      setErrorForm(mensajeError(err));
    } finally {
      setGuardando(false);
    }
  }

  async function alternarCampo(p: Producto, cambios: Partial<ProductoInput>, aviso: string) {
    setProcesandoId(p.id_producto);
    try {
      const actualizado = await actualizarProducto(p.id_producto, cambios);
      setListaProductos((prev) =>
        prev.map((item) => (item.id_producto === p.id_producto ? actualizado : item)),
      );
      recargarCatalogoPublico();
      mostrar(aviso, 'exito');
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
      setListaProductos((prev) => prev.filter((item) => item.id_producto !== producto.id_producto));
      recargarCatalogoPublico();
      mostrar('Producto eliminado definitivamente.', 'exito');
      setConfirmarBorrar(null);
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setProcesandoId(null);
    }
  }

  // Contadores globales y por categoría para orientarse de un vistazo
  const resumen = useMemo(() => {
    const porCat = new Map<number, number>();
    let activos = 0;
    let inactivos = 0;
    let destacados = 0;
    let conPrecioEspecial = 0;

    for (const p of listaProductos) {
      porCat.set(p.id_categoria, (porCat.get(p.id_categoria) ?? 0) + 1);
      if (p.estado) activos++;
      else inactivos++;
      if (p.destacado) destacados++;
      if (p.precio_especial !== null) conPrecioEspecial++;
    }
    return { porCat, activos, inactivos, destacados, conPrecioEspecial, total: listaProductos.length };
  }, [listaProductos]);

  const filtrados = useMemo(() => {
    const crudo = busqueda.trim();
    const texto = normalizar(crudo.replace(/^#/, ''));
    const filtrada = listaProductos.filter((p) => {
      if (filtroCat && String(p.id_categoria) !== filtroCat) return false;
      if (filtroEstado === 'activos' && !p.estado) return false;
      if (filtroEstado === 'inactivos' && p.estado) return false;
      if (filtroEstado === 'destacados' && !p.destacado) return false;
      if (filtroEstado === 'precio_especial' && p.precio_especial === null) return false;
      if (texto) {
        const coincideId = String(p.id_producto) === texto || `#${p.id_producto}`.includes(texto);
        const coincideNombre = normalizar(p.nombre).includes(texto);
        const coincideDesc = normalizar(p.descripcion ?? '').includes(texto);
        if (!coincideId && !coincideNombre && !coincideDesc) return false;
      }
      return true;
    });

    const copia = [...filtrada];
    copia.sort((a, b) => {
      if (orden === 'antiguos') return a.id_producto - b.id_producto;
      if (orden === 'nombre') return a.nombre.localeCompare(b.nombre, 'es');
      if (orden === 'precio_asc') {
        return calcularPrecio(a, mapaCat.get(a.id_categoria) ?? null) - calcularPrecio(b, mapaCat.get(b.id_categoria) ?? null);
      }
      if (orden === 'precio_desc') {
        return calcularPrecio(b, mapaCat.get(b.id_categoria) ?? null) - calcularPrecio(a, mapaCat.get(a.id_categoria) ?? null);
      }
      if (orden === 'destacados') {
        return Number(b.destacado) - Number(a.destacado) || b.id_producto - a.id_producto;
      }
      return b.id_producto - a.id_producto;
    });
    return copia;
  }, [listaProductos, busqueda, filtroCat, filtroEstado, orden, mapaCat]);

  useEffect(() => setPagina(1), [busqueda, filtroCat, filtroEstado, orden, modoVista]);

  if (q.cargando && listaProductos.length === 0) {
    return <Cargando texto="Cargando cuadros publicados…" className="min-h-[60vh]" />;
  }
  if (q.error && listaProductos.length === 0) {
    return <EstadoError mensaje={q.error} onReintentar={q.recargar} />;
  }

  const porPagina = modoVista === 'tarjetas' ? POR_PAGINA_TARJETAS : POR_PAGINA_LISTA;
  const inicio = (pagina - 1) * porPagina;
  const visibles = modoVista === 'categorias' ? filtrados : filtrados.slice(inicio, inicio + porPagina);
  const catActivaFiltro = filtroCat ? mapaCat.get(Number(filtroCat)) : undefined;
  const catSeleccionadaForm = mapaCat.get(Number(form.id_categoria));
  const hayFiltrosActivos = Boolean(busqueda.trim() || filtroCat || filtroEstado !== 'todos');

  function renderTarjetaProducto(p: Producto) {
    const cat = mapaCat.get(p.id_categoria) ?? null;
    const precio = calcularPrecio(p, cat);
    const ocupado = procesandoId === p.id_producto;
    const estiloCat = estiloBadgeCategoria(cat?.nombre);

    return (
      <article
        key={p.id_producto}
        className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:shadow-md ${
          p.estado ? 'border-stone-200/90' : 'border-dashed border-stone-300 bg-stone-50/70 opacity-85'
        }`}
      >
        {/* Fotografía grande para identificar el cuadro al instante */}
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-900/5">
          {p.imagen_url ? (
            <button
              type="button"
              onClick={() =>
                setFotoAmpliada({
                  url: p.imagen_url!,
                  titulo: `#${p.id_producto} · ${p.nombre}`,
                  subtitulo: `${cat?.nombre ?? 'Sin categoría'} · ${formatearBsAdmin(precio)}`,
                })
              }
              className="group/foto relative block size-full cursor-zoom-in text-left"
              title="Clic para ver la fotografía en grande"
            >
              <Imagen
                src={p.imagen_url}
                alt={p.nombre}
                etiquetaTemporal={false}
                className="size-full transition duration-500 group-hover/foto:scale-105"
              />
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white opacity-90 backdrop-blur transition group-hover/foto:bg-black/85 sm:opacity-0 sm:group-hover/foto:opacity-100">
                <Maximize2 className="size-3" /> Ver grande
              </span>
            </button>
          ) : (
            <Imagen src={null} alt={p.nombre} etiquetaTemporal={false} className="size-full" />
          )}

          {/* Código # e indicador de estado arriba a la izquierda */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
            <span className="rounded-lg bg-tinta/85 px-2 py-0.5 text-xs font-bold text-white backdrop-blur">
              #{p.id_producto}
            </span>
            {!p.estado && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-stone-800/90 px-2 py-0.5 text-[11px] font-semibold text-stone-200 backdrop-blur">
                <EyeOff className="size-3" /> Oculto
              </span>
            )}
          </div>

          {/* Estrella rápida de Más vendido arriba a la derecha */}
          <button
            type="button"
            disabled={ocupado}
            onClick={() =>
              void alternarCampo(
                p,
                { destacado: !p.destacado },
                p.destacado ? 'Quitado de «Más vendidos».' : 'Agregado a «Más vendidos».',
              )
            }
            title={p.destacado ? 'Quitar de Más vendidos (Inicio)' : 'Mostrar en Más vendidos (Inicio)'}
            aria-label={p.destacado ? 'Quitar destacado' : 'Marcar destacado'}
            className={`absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-xs backdrop-blur transition active:scale-95 disabled:opacity-50 ${
              p.destacado
                ? 'bg-amber-400 text-tinta ring-1 ring-amber-500/50'
                : 'bg-black/45 text-white/90 hover:bg-white hover:text-tinta'
            }`}
          >
            <Star className={`size-3.5 ${p.destacado ? 'fill-current' : ''}`} />
            <span>{p.destacado ? 'Destacado' : 'Destacar'}</span>
          </button>
        </div>

        {/* Datos claros del cuadro */}
        <div className="flex flex-1 flex-col justify-between p-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${estiloCat.chip}`}>
                <span className={`size-1.5 rounded-full ${estiloCat.punto}`} />
                {cat?.nombre ?? 'Sin categoría'}
              </span>

              <div className="text-right">
                <span className="text-base font-bold text-tinta">{formatearBsAdmin(precio)}</span>
                {p.precio_especial !== null && (
                  <span className="ml-1 rounded bg-oro-claro/60 px-1.5 py-0.5 text-[10px] font-semibold text-oro-oscuro">
                    Especial
                  </span>
                )}
              </div>
            </div>

            <h3 className="mt-2 line-clamp-2 font-display text-base font-semibold leading-snug text-tinta">
              {p.nombre}
            </h3>

            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-500">
              {p.descripcion || 'Sin descripción adicional.'}
            </p>
          </div>

          {/* Controles cómodos al pie de la tarjeta */}
          <div className="mt-4 space-y-2.5 border-t border-stone-100 pt-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className={`inline-flex items-center gap-1.5 font-medium ${p.estado ? 'text-emerald-700' : 'text-stone-500'}`}>
                {p.estado ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
                {p.estado ? 'Visible en catálogo' : 'Oculto al público'}
              </span>
              <Interruptor
                activo={p.estado}
                disabled={ocupado}
                etiqueta={`Cambiar visibilidad de ${p.nombre}`}
                onCambiar={(estado) =>
                  void alternarCampo(
                    p,
                    { estado },
                    estado ? 'Cuadro visible en el catálogo.' : 'Cuadro ocultado del catálogo.',
                  )
                }
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => abrirEditar(p)}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-tinta px-3 text-xs font-semibold text-white transition hover:bg-stone-800 active:scale-[0.98]"
              >
                <Pencil className="size-3.5" /> Editar cuadro
              </button>

              {p.estado && (
                <Link
                  to={`/producto/${p.id_producto}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Ver ficha pública"
                  aria-label={`Ver ${p.nombre} en la tienda`}
                  className="grid size-9 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-stone-600 transition hover:border-oro/60 hover:text-tinta"
                >
                  <ExternalLink className="size-4" />
                </Link>
              )}

              <button
                type="button"
                disabled={ocupado}
                onClick={() => void solicitarEliminar(p)}
                title="Desactivar o eliminar"
                aria-label={`Dar de baja ${p.nombre}`}
                className="grid size-9 shrink-0 place-items-center rounded-xl border border-stone-200 bg-white text-stone-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div>
      <EncabezadoAdmin
        titulo="Mis cuadros publicados"
        texto="Visualiza las fotos en grande, sepáralos por categoría, márcalos en «Más vendidos» o edítalos en un clic."
        acciones={
          <Boton
            icono={<Plus className="size-4" />}
            onClick={() => abrirCrear(filtroCat)}
          >
            {catActivaFiltro ? `Nuevo en ${catActivaFiltro.nombre}` : 'Registrar cuadro'}
          </Boton>
        }
      />

      {/* Pestañas visuales por categoría con contadores */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            1. Separar o filtrar por categoría
          </p>

          {/* Selector de modo de visualización */}
          <div className="inline-flex rounded-xl bg-stone-100 p-1" role="group" aria-label="Modo de vista">
            <button
              type="button"
              onClick={() => setModoVista('tarjetas')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                modoVista === 'tarjetas' ? 'bg-white text-tinta shadow-2xs' : 'text-stone-600 hover:text-tinta'
              }`}
            >
              <LayoutGrid className="size-3.5" /> Tarjetas
            </button>
            <button
              type="button"
              onClick={() => {
                setModoVista('categorias');
                cambiarFiltroCategoria('');
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                modoVista === 'categorias' ? 'bg-white text-tinta shadow-2xs' : 'text-stone-600 hover:text-tinta'
              }`}
            >
              <FolderKanban className="size-3.5" /> Por secciones
            </button>
            <button
              type="button"
              onClick={() => setModoVista('lista')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                modoVista === 'lista' ? 'bg-white text-tinta shadow-2xs' : 'text-stone-600 hover:text-tinta'
              }`}
            >
              <List className="size-3.5" /> Lista
            </button>
          </div>
        </div>

        {/* Pestañas de categorías */}
        <div className="sin-barra flex gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => cambiarFiltroCategoria('')}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              !filtroCat
                ? 'bg-tinta text-white shadow-sm'
                : 'bg-stone-100/80 text-tinta-2 hover:bg-stone-200/70'
            }`}
          >
            <span>Todas las categorías</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold">
              {resumen.total}
            </span>
          </button>

          {categorias.map((c) => {
            const activa = filtroCat === String(c.id_categoria);
            const estilo = estiloBadgeCategoria(c.nombre);
            const cant = resumen.porCat.get(c.id_categoria) ?? 0;
            return (
              <button
                key={c.id_categoria}
                type="button"
                onClick={() => {
                  if (modoVista === 'categorias') setModoVista('tarjetas');
                  cambiarFiltroCategoria(String(c.id_categoria));
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                  activa
                    ? estilo.tabActiva
                    : 'bg-stone-100/80 text-tinta-2 hover:bg-stone-200/70'
                }`}
              >
                <span className={`size-2 rounded-full ${activa ? 'bg-current' : estilo.punto}`} />
                <span>{c.nombre}</span>
                {!c.estado && <span className="text-[10px] opacity-75">(oculta)</span>}
                <span className="rounded-full bg-black/10 px-2 py-0.5 text-[11px] font-bold">
                  {cant}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Barra de búsqueda, filtro rápido de estado y orden */}
      <div className="tarjeta mb-5 space-y-3 p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre, descripción o código (ej. #18)…"
              className="campo h-10 pl-10 pr-9"
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                aria-label="Limpiar búsqueda"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-stone-400 hover:bg-stone-100 hover:text-tinta"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <SlidersHorizontal className="hidden size-4 text-stone-400 sm:block" />
            <select
              value={orden}
              onChange={(e) => setOrden(e.target.value as OrdenAdmin)}
              aria-label="Ordenar cuadros"
              className="campo h-10 w-full sm:w-52"
            >
              <option value="recientes">Más recientes primero</option>
              <option value="antiguos">Más antiguos primero</option>
              <option value="destacados">Más vendidos primero ★</option>
              <option value="nombre">Nombre (A - Z)</option>
              <option value="precio_asc">Menor precio</option>
              <option value="precio_desc">Mayor precio</option>
            </select>
          </div>
        </div>

        {/* Chips rápidos de estado */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <div className="sin-barra flex gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'todos', texto: `Todos (${resumen.total})` },
                { id: 'activos', texto: `Publicados (${resumen.activos})` },
                { id: 'inactivos', texto: `Ocultos (${resumen.inactivos})` },
                { id: 'destacados', texto: `Más vendidos ★ (${resumen.destacados})` },
                { id: 'precio_especial', texto: `Precio especial (${resumen.conPrecioEspecial})` },
              ] as { id: FiltroEstado; texto: string }[]
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltroEstado(f.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filtroEstado === f.id
                    ? 'bg-oro text-white shadow-2xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200/70'
                }`}
              >
                {f.texto}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs text-stone-500">
            <span>
              Mostrando <strong className="text-tinta">{filtrados.length}</strong>{' '}
              {filtrados.length === 1 ? 'cuadro' : 'cuadros'}
            </span>
            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={() => {
                  setBusqueda('');
                  cambiarFiltroCategoria('');
                  setFiltroEstado('todos');
                }}
                className="font-semibold text-coral hover:underline"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Contenido según modo de vista */}
      {filtrados.length === 0 ? (
        <div className="tarjeta">
          <EstadoVacio
            titulo="No encontramos cuadros con esos filtros"
            texto="Prueba limpiando la búsqueda o registra un nuevo cuadro en esta categoría."
            accion={
              <div className="flex flex-wrap justify-center gap-2">
                {hayFiltrosActivos && (
                  <Boton
                    variante="secundario"
                    onClick={() => {
                      setBusqueda('');
                      cambiarFiltroCategoria('');
                      setFiltroEstado('todos');
                    }}
                  >
                    Ver todos
                  </Boton>
                )}
                <Boton icono={<Plus className="size-4" />} onClick={() => abrirCrear(filtroCat)}>
                  Registrar cuadro
                </Boton>
              </div>
            }
          />
        </div>
      ) : modoVista === 'categorias' ? (
        /* VISTA SEPARADA POR SECCIONES DE CATEGORÍA */
        <div className="space-y-8">
          {categorias.map((c) => {
            const productosDeCat = filtrados.filter((p) => p.id_categoria === c.id_categoria);
            if (productosDeCat.length === 0) return null;
            const estilo = estiloBadgeCategoria(c.nombre);
            const activosCat = productosDeCat.filter((p) => p.estado).length;
            const destacadosCat = productosDeCat.filter((p) => p.destacado).length;

            return (
              <section key={c.id_categoria} className="space-y-4">
                <div
                  className={`flex flex-col justify-between gap-3 rounded-2xl border bg-gradient-to-r p-4 sm:flex-row sm:items-center sm:p-5 ${estilo.cabecera}`}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`size-2.5 rounded-full ${estilo.punto}`} />
                      <h2 className="font-display text-xl font-semibold text-tinta sm:text-2xl">
                        {c.nombre}
                      </h2>
                      <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-xs font-bold text-tinta ring-1 ring-stone-200">
                        Precio base: {formatearBsAdmin(c.precio_base)}
                      </span>
                      {!c.estado && <Insignia color="gris">Categoría inactiva</Insignia>}
                    </div>
                    <p className="mt-1 text-xs text-stone-600 sm:text-sm">
                      {productosDeCat.length} {productosDeCat.length === 1 ? 'cuadro' : 'cuadros'} ·{' '}
                      {activosCat} publicados · {destacadosCat} en Más vendidos ★
                    </p>
                  </div>

                  <Boton
                    variante="primario"
                    tamano="sm"
                    icono={<Plus className="size-4" />}
                    onClick={() => abrirCrear(String(c.id_categoria))}
                  >
                    Agregar a {c.nombre}
                  </Boton>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {productosDeCat.map((p) => renderTarjetaProducto(p))}
                </div>
              </section>
            );
          })}
        </div>
      ) : modoVista === 'tarjetas' ? (
        /* VISTA DE TARJETAS VISUALES GRANDES */
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibles.map((p) => renderTarjetaProducto(p))}
          </div>
          {filtrados.length > porPagina && (
            <div className="tarjeta mt-6 overflow-hidden">
              <Paginacion pagina={pagina} total={filtrados.length} porPagina={porPagina} onCambiar={setPagina} />
            </div>
          )}
        </>
      ) : (
        /* VISTA DE LISTA COMPACTA MEJORADA */
        <div className="tarjeta overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-3">Cuadro</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Precio</th>
                  <th className="px-4 py-3 text-center">Más vendido</th>
                  <th className="px-4 py-3 text-center">Visible</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {visibles.map((p) => {
                  const cat = mapaCat.get(p.id_categoria) ?? null;
                  const precio = calcularPrecio(p, cat);
                  const ocupado = procesandoId === p.id_producto;
                  const estiloCat = estiloBadgeCategoria(cat?.nombre);
                  return (
                    <tr key={p.id_producto} className={`hover:bg-stone-50/80 ${!p.estado ? 'bg-stone-50/50 opacity-80' : ''}`}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3.5">
                          <button
                            type="button"
                            disabled={!p.imagen_url}
                            onClick={() =>
                              p.imagen_url &&
                              setFotoAmpliada({
                                url: p.imagen_url,
                                titulo: `#${p.id_producto} · ${p.nombre}`,
                                subtitulo: `${cat?.nombre ?? 'Sin categoría'} · ${formatearBsAdmin(precio)}`,
                              })
                            }
                            className="size-16 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 disabled:cursor-default"
                            title={p.imagen_url ? 'Clic para ampliar foto' : undefined}
                          >
                            <Imagen src={p.imagen_url} alt={p.nombre} className="size-full" etiquetaTemporal={false} />
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[11px] font-bold text-tinta-2">
                                #{p.id_producto}
                              </span>
                              <p className="truncate font-semibold text-tinta">{p.nombre}</p>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-stone-500">
                              {p.descripcion ? recortar(p.descripcion, 65) : 'Sin descripción'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${estiloCat.chip}`}>
                          <span className={`size-1.5 rounded-full ${estiloCat.punto}`} />
                          {cat?.nombre ?? '—'}
                        </span>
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
                              p.destacado ? 'Quitado de «Más vendidos».' : 'Agregado a «Más vendidos».',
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
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => abrirEditar(p)}
                            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-tinta hover:bg-tinta hover:text-white"
                          >
                            <Pencil className="size-3.5" /> Editar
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
          <Paginacion pagina={pagina} total={filtrados.length} porPagina={porPagina} onCambiar={setPagina} />
        </div>
      )}

      {/* Modal Crear / Editar con plantillas rápidas para 2D y 3D */}
      <Modal
        abierto={modalAbierto}
        onCerrar={() => !guardando && setModalAbierto(false)}
        titulo={editando ? `Editar cuadro #${editando.id_producto}` : 'Registrar nuevo cuadro'}
        ancho="lg"
        pie={
          <>
            <Boton variante="secundario" disabled={guardando} onClick={() => setModalAbierto(false)}>
              Cancelar
            </Boton>
            <Boton type="submit" form="form-producto" cargando={guardando}>
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear cuadro'}
            </Boton>
          </>
        }
      >
        <form id="form-producto" onSubmit={guardar} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-nombre" className="etiqueta">Nombre del cuadro *</label>
              <input
                id="prod-nombre"
                className="campo"
                maxLength={140}
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Ej.: Cuadro 3D Profesión Derecho"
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
                  ? `Vacío = usar precio base de ${catSeleccionadaForm.nombre} (${formatearBsAdmin(catSeleccionadaForm.precio_base)})`
                  : 'Vacío = usar precio base de la categoría'
              }
              disabled={guardando}
            />
            <p className="mt-1 text-xs text-stone-500">
              Déjalo vacío si este cuadro cuesta el precio normal de su categoría.
            </p>
          </div>

          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="prod-desc" className="text-sm font-medium text-tinta-2">Descripción</label>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    const ficha2D =
                      '✨ Personalizable con tus fotos, nombres, fechas o frase favorita.\n• Medida: 25 × 34 cm\n• Marco de madera MDF con vidrio protector frontal\n• Incluye brazo de apoyo para mesa y gancho trasero para colgar';
                    setForm((f) => ({
                      ...f,
                      descripcion: f.descripcion.trim() ? `${f.descripcion.trim()}\n\n${ficha2D}` : ficha2D,
                    }));
                  }}
                  className="rounded-full bg-esmeralda-claro px-2.5 py-0.5 text-xs font-semibold text-esmeralda-oscuro hover:bg-esmeralda/20"
                >
                  + Ficha 2D (25×34 MDF)
                </button>
                <button
                  type="button"
                  disabled={guardando}
                  onClick={() => {
                    const ficha3D =
                      '💡 Cuadro 3D con relieve en capas e iluminación LED cálida integrada.\n• Caja profunda de madera MDF con vidrio protector frontal\n• Personalizable con nombres, fotos, dedicatoria o temática especial';
                    setForm((f) => ({
                      ...f,
                      descripcion: f.descripcion.trim() ? `${f.descripcion.trim()}\n\n${ficha3D}` : ficha3D,
                    }));
                  }}
                  className="rounded-full bg-ambar-claro px-2.5 py-0.5 text-xs font-semibold text-oro-oscuro hover:bg-ambar/30"
                >
                  + Ficha 3D (Relieve + LED)
                </button>
              </div>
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
              etiqueta="Fotografía del cuadro"
              archivo={archivo}
              onCambio={(f) => {
                setArchivo(f);
                if (f) setQuitarImagen(false);
              }}
              urlActual={quitarImagen ? null : editando?.imagen_url}
              disabled={guardando}
              ayuda="JPEG, PNG o WEBP hasta 5 MB. Si subes una nueva foto, reemplaza automáticamente a la anterior."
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
              <span>Mostrar en «Más vendidos» ★</span>
              <Interruptor
                activo={form.destacado}
                disabled={guardando}
                etiqueta="Destacado"
                onCambiar={(destacado) => setForm((f) => ({ ...f, destacado }))}
              />
            </label>
            <label className="flex items-center justify-between gap-3 text-sm font-medium">
              <span>Cuadro visible al público</span>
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
        titulo="Gestionar baja de cuadro"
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
                    await alternarCampo(confirmarBorrar.producto, { estado: false }, 'Cuadro ocultado del catálogo.');
                    setConfirmarBorrar(null);
                  }}
                >
                  Ocultar (recomendado)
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
              Cuadro: <strong className="text-tinta">#{confirmarBorrar.producto.id_producto} · {confirmarBorrar.producto.nombre}</strong>
            </p>
            {confirmarBorrar.consultas > 0 ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900">
                Este cuadro tiene <strong>{confirmarBorrar.consultas}</strong>{' '}
                {confirmarBorrar.consultas === 1 ? 'consulta registrada' : 'consultas registradas'}. Para conservar tus estadísticas,
                no se borra de raíz; puedes <strong>ocultarlo</strong> para que ya no aparezca en el catálogo público.
              </div>
            ) : (
              <p>
                Recomendamos <strong>ocultar</strong> el cuadro por si deseas volver a publicarlo más adelante. Como aún no tiene
                consultas, también puedes eliminarlo definitivamente.
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Visor rápido de fotografía en grande para el administrador */}
      {fotoAmpliada &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={fotoAmpliada.titulo}
            onClick={() => setFotoAmpliada(null)}
            className="fixed inset-0 z-[120] flex h-dvh w-screen flex-col items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setFotoAmpliada(null)}
              className="fixed right-4 top-4 z-[130] inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/25"
            >
              <X className="size-4" /> Cerrar
            </button>
            <img
              src={fotoAmpliada.url}
              alt={fotoAmpliada.titulo}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[80dvh] max-w-[94vw] rounded-xl object-contain shadow-2xl"
            />
            <p className="mt-3 text-center text-sm font-semibold text-white">{fotoAmpliada.titulo}</p>
            <p className="text-center text-xs text-stone-300">{fotoAmpliada.subtitulo}</p>
          </div>,
          document.body,
        )}
    </div>
  );
}
