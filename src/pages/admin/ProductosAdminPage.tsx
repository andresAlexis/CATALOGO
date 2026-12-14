import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Archive,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  DollarSign,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  Images,
  LayoutGrid,
  List,
  Loader2,
  Maximize2,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { listarCategoriasAdmin } from '@/services/categorias';
import { contarConsultasDeProducto } from '@/services/consultas';
import { ErrorConfiguracionIA, generarTextoCuadroConIA } from '@/services/ia';
import {
  actualizarPrecioProductosEnLote,
  actualizarProducto,
  crearProducto,
  eliminarProducto,
  listarProductosAdmin,
} from '@/services/productos';
import { eliminarImagenPublica, subirImagenPublica } from '@/services/storage';
import { mensajeError } from '@/utils/errors';
import { formatearBsAdmin, normalizar, recortar } from '@/utils/format';
import { idUnico } from '@/utils/image';
import {
  obtenerImagenesProducto,
  serializarImagenesProducto,
} from '@/utils/imagenesProducto';
import { calcularPrecio } from '@/utils/price';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Imagen } from '@/components/ui/Imagen';
import { Insignia } from '@/components/ui/Insignia';
import { Modal } from '@/components/ui/Modal';
import { EncabezadoAdmin, Interruptor, Paginacion } from '@/components/admin/ComponentesAdmin';
import {
  GestorImagenesProducto,
  type ItemImagenAdmin,
} from '@/components/admin/GestorImagenesProducto';
import { ModalPreciosMasivos } from '@/components/admin/ModalPreciosMasivos';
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

  const [listaProductos, setListaProductos] = useState<Producto[]>([]);
  const [listaCategorias, setListaCategorias] = useState<Categoria[]>([]);

  useEffect(() => {
    if (q.datos?.productos) setListaProductos(q.datos.productos);
    if (q.datos?.categorias) setListaCategorias(q.datos.categorias);
  }, [q.datos]);

  const [busqueda, setBusqueda] = useState('');
  const [filtroCat, setFiltroCat] = useState(() => params.get('categoria') ?? '');
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>('todos');
  const [orden, setOrden] = useState<OrdenAdmin>('recientes');
  const [modoVista, setModoVista] = useState<ModoVistaAdmin>('tarjetas');
  const [pagina, setPagina] = useState(1);

  // Selección múltiple de cuadros para cambio rápido de precios
  const [seleccionados, setSeleccionados] = useState<Set<number>>(new Set());
  const [precioRapidoBarra, setPrecioRapidoBarra] = useState('');
  const [aplicandoBarra, setAplicandoBarra] = useState(false);

  // Modal de precios masivos (por categoría o por selección)
  const [modalPrecios, setModalPrecios] = useState<{
    abierto: boolean;
    modo: 'categoria' | 'seleccion';
    catId: string;
  }>({ abierto: false, modo: 'categoria', catId: '' });

  // Visor rápido de fotografías a pantalla completa (soporta múltiples fotos)
  const [galeriaAmpliada, setGaleriaAmpliada] = useState<{
    urls: string[];
    indice: number;
    titulo: string;
    subtitulo: string;
  } | null>(null);

  // Modal crear/editar con soporte para múltiples imágenes
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState<Producto | null>(null);
  const [form, setForm] = useState<FormEstado>(FORM_INICIAL);
  const [imagenesForm, setImagenesForm] = useState<ItemImagenAdmin[]>([]);
  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [generandoIA, setGenerandoIA] = useState<'todo' | 'descripcion' | 'titulo' | null>(null);
  const [faltaClaveIA, setFaltaClaveIA] = useState(false);

  // Modal eliminar / desactivar
  const [confirmarBorrar, setConfirmarBorrar] = useState<{ producto: Producto; consultas: number } | null>(null);
  const [procesandoId, setProcesandoId] = useState<number | null>(null);

  const categorias = listaCategorias;
  const mapaCat = useMemo(() => new Map(categorias.map((c) => [c.id_categoria, c])), [categorias]);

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

  useEffect(() => {
    if (!galeriaAmpliada) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGaleriaAmpliada(null);
      if (e.key === 'ArrowRight') {
        setGaleriaAmpliada((g) => (g ? { ...g, indice: (g.indice + 1) % g.urls.length } : null));
      }
      if (e.key === 'ArrowLeft') {
        setGaleriaAmpliada((g) =>
          g ? { ...g, indice: (g.indice - 1 + g.urls.length) % g.urls.length } : null,
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [galeriaAmpliada]);

  function cambiarFiltroCategoria(idCat: string) {
    setFiltroCat(idCat);
    const sig = new URLSearchParams(params);
    if (idCat) sig.set('categoria', idCat);
    else sig.delete('categoria');
    setParams(sig, { replace: true });
  }

  function liberarUrlsLocales(items: ItemImagenAdmin[]) {
    for (const item of items) {
      if (item.tipo === 'nueva') URL.revokeObjectURL(item.urlVista);
    }
  }

  function cerrarModalProducto() {
    if (guardando) return;
    liberarUrlsLocales(imagenesForm);
    setImagenesForm([]);
    setModalAbierto(false);
  }

  function abrirCrear(idCatPreseleccionada: string = filtroCat, cats: Categoria[] = categorias) {
    liberarUrlsLocales(imagenesForm);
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
    setImagenesForm([]);
    setErrorForm(null);
    setFaltaClaveIA(false);
    setModalAbierto(true);
  }

  function abrirEditar(p: Producto) {
    liberarUrlsLocales(imagenesForm);
    setEditando(p);
    setForm({
      nombre: p.nombre,
      id_categoria: String(p.id_categoria),
      descripcion: p.descripcion ?? '',
      precio_especial: p.precio_especial !== null ? String(p.precio_especial) : '',
      destacado: p.destacado,
      estado: p.estado,
    });
    const urlsActuales = obtenerImagenesProducto(p.imagen_url);
    setImagenesForm(
      urlsActuales.map((u) => ({
        id: idUnico(),
        tipo: 'existente',
        urlVista: u,
      })),
    );
    setErrorForm(null);
    setFaltaClaveIA(false);
    setModalAbierto(true);
  }

  async function autogenerarConIA(alcance: 'todo' | 'descripcion' | 'titulo') {
    if (generandoIA || guardando) return;
    if (imagenesForm.length === 0) {
      setErrorForm('Primero sube al menos una fotografía del cuadro para generar con IA.');
      return;
    }

    setErrorForm(null);
    setFaltaClaveIA(false);
    setGenerandoIA(alcance);

    try {
      const catNombre = mapaCat.get(Number(form.id_categoria))?.nombre ?? 'Cuadros decorativos';
      const resultado = await generarTextoCuadroConIA({
        imagenes: imagenesForm,
        nombreCategoria: catNombre,
        tituloActual: alcance === 'descripcion' ? form.nombre : '',
      });

      setForm((f) => {
        const nuevoTitulo =
          alcance === 'titulo'
            ? resultado.titulo || f.nombre
            : alcance === 'todo'
              ? f.nombre.trim() || resultado.titulo
              : f.nombre;
        const nuevaDesc =
          alcance === 'titulo' ? f.descripcion : resultado.descripcionCompleta || f.descripcion;
        return {
          ...f,
          nombre: nuevoTitulo,
          descripcion: nuevaDesc,
        };
      });

      mostrar(
        alcance === 'titulo'
          ? 'Título sugerido con IA listo.'
          : 'Texto generado con IA según la foto. Puedes ajustarlo si deseas.',
        'exito',
      );
    } catch (err) {
      if (err instanceof ErrorConfiguracionIA && err.codigo === 'FALTA_API_KEY') {
        setFaltaClaveIA(true);
      }
      setErrorForm((err as Error).message);
    } finally {
      setGenerandoIA(null);
    }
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
    const recienSubidas: string[] = [];
    const urlsPrevias = editando ? obtenerImagenesProducto(editando.imagen_url) : [];

    try {
      const urlsFinales: string[] = [];
      for (const item of imagenesForm) {
        if (item.tipo === 'existente') {
          urlsFinales.push(item.urlVista);
        } else if (item.archivo) {
          const res = await subirImagenPublica(item.archivo, 'productos');
          recienSubidas.push(res.url);
          urlsFinales.push(res.url);
        }
      }

      const imagenSerializada = serializarImagenesProducto(urlsFinales);

      const payload: ProductoInput = {
        nombre,
        id_categoria: idCat,
        descripcion: form.descripcion.trim() || null,
        imagen_url: imagenSerializada,
        precio_especial: precioEspecial,
        destacado: form.destacado,
        estado: form.estado,
      };

      if (editando) {
        const actualizado = await actualizarProducto(editando.id_producto, payload);
        // Elimina del bucket solo las fotos anteriores que ya no siguen en la galería del producto
        const conservadas = new Set(urlsFinales);
        const obsoletas = urlsPrevias.filter((u) => !conservadas.has(u));
        if (obsoletas.length > 0) {
          await eliminarImagenPublica(obsoletas.join('\n'));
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

      liberarUrlsLocales(imagenesForm);
      setImagenesForm([]);
      setModalAbierto(false);
      recargarCatalogoPublico();
    } catch (err) {
      if (recienSubidas.length > 0) {
        await eliminarImagenPublica(recienSubidas.join('\n'));
      }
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

  async function aplicarPrecioDesdeBarra(nuevoPrecio: number | null) {
    const ids = [...seleccionados];
    if (ids.length === 0 || aplicandoBarra) return;
    setAplicandoBarra(true);
    try {
      const actualizados = await actualizarPrecioProductosEnLote(ids, nuevoPrecio);
      const mapaAct = new Map(actualizados.map((p) => [p.id_producto, p]));
      setListaProductos((prev) => prev.map((p) => mapaAct.get(p.id_producto) ?? p));
      recargarCatalogoPublico();
      setPrecioRapidoBarra('');
      setSeleccionados(new Set());
      mostrar(
        nuevoPrecio === null
          ? `${ids.length} cuadro(s) volvieron al precio base de su categoría.`
          : `Precio actualizado a ${formatearBsAdmin(nuevoPrecio)} en ${ids.length} cuadro(s).`,
        'exito',
      );
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setAplicandoBarra(false);
    }
  }

  function alternarSeleccion(id: number) {
    setSeleccionados((prev) => {
      const sig = new Set(prev);
      if (sig.has(id)) sig.delete(id);
      else sig.add(id);
      return sig;
    });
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
      setSeleccionados((prev) => {
        const sig = new Set(prev);
        sig.delete(producto.id_producto);
        return sig;
      });
      recargarCatalogoPublico();
      mostrar('Producto eliminado definitivamente.', 'exito');
      setConfirmarBorrar(null);
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setProcesandoId(null);
    }
  }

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
  const todosVisiblesMarcados =
    visibles.length > 0 && visibles.every((p) => seleccionados.has(p.id_producto));

  function alternarTodosVisibles() {
    setSeleccionados((prev) => {
      const sig = new Set(prev);
      if (todosVisiblesMarcados) {
        visibles.forEach((p) => sig.delete(p.id_producto));
      } else {
        visibles.forEach((p) => sig.add(p.id_producto));
      }
      return sig;
    });
  }

  function renderTarjetaProducto(p: Producto) {
    const cat = mapaCat.get(p.id_categoria) ?? null;
    const precio = calcularPrecio(p, cat);
    const ocupado = procesandoId === p.id_producto;
    const estiloCat = estiloBadgeCategoria(cat?.nombre);
    const fotos = obtenerImagenesProducto(p.imagen_url);
    const marcado = seleccionados.has(p.id_producto);

    return (
      <article
        key={p.id_producto}
        className={`group flex flex-col overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:shadow-md ${
          marcado
            ? 'border-oro ring-2 ring-oro/35'
            : p.estado
              ? 'border-stone-200/90'
              : 'border-dashed border-stone-300 bg-stone-50/70 opacity-85'
        }`}
      >
        {/* Fotografía grande y completa (horizontal o vertical sin recortar bordes) */}
        <div className="relative aspect-[11/10] overflow-hidden bg-stone-900/5">
          {fotos.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                setGaleriaAmpliada({
                  urls: fotos,
                  indice: 0,
                  titulo: `#${p.id_producto} · ${p.nombre}`,
                  subtitulo: `${cat?.nombre ?? 'Sin categoría'} · ${formatearBsAdmin(precio)}`,
                })
              }
              className="group/foto relative block size-full cursor-zoom-in text-left"
              title="Clic para ver fotografías en grande"
            >
              <Imagen
                src={fotos[0]}
                alt={p.nombre}
                etiquetaTemporal={false}
                ajuste="completo"
                className="size-full transition duration-500 group-hover/foto:scale-[1.03]"
              />
              <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-medium text-white opacity-90 backdrop-blur transition group-hover/foto:bg-black/85 sm:opacity-0 sm:group-hover/foto:opacity-100">
                <Maximize2 className="size-3" /> Ver grande
              </span>
            </button>
          ) : (
            <Imagen src={null} alt={p.nombre} etiquetaTemporal={false} className="size-full" />
          )}

          {/* Casilla de selección + Código # + estado */}
          <div className="absolute left-2.5 top-2.5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => alternarSeleccion(p.id_producto)}
              title={marcado ? 'Quitar de la selección' : 'Seleccionar para cambio masivo de precio'}
              aria-label={`Seleccionar ${p.nombre}`}
              className={`grid size-7 place-items-center rounded-lg shadow-xs backdrop-blur transition active:scale-90 ${
                marcado
                  ? 'bg-oro text-white ring-1 ring-white/60'
                  : 'bg-white/90 text-stone-700 hover:bg-white'
              }`}
            >
              {marcado ? <CheckSquare className="size-4" /> : <Square className="size-4" />}
            </button>

            <span className="pointer-events-none rounded-lg bg-tinta/85 px-2 py-1 text-xs font-bold text-white backdrop-blur">
              #{p.id_producto}
            </span>
            {!p.estado && (
              <span className="pointer-events-none inline-flex items-center gap-1 rounded-lg bg-stone-800/90 px-2 py-1 text-[11px] font-semibold text-stone-200 backdrop-blur">
                <EyeOff className="size-3" /> Oculto
              </span>
            )}
          </div>

          {/* Contador si tiene más de 1 imagen */}
          {fotos.length > 1 && (
            <span className="pointer-events-none absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-tinta/85 px-2.5 py-0.5 text-[11px] font-semibold text-oro-claro backdrop-blur">
              <Images className="size-3" /> {fotos.length} fotos
            </span>
          )}

          {/* Estrella rápida de Más vendido */}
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
    <div className={seleccionados.size > 0 ? 'pb-28' : ''}>
      <EncabezadoAdmin
        titulo="Mis cuadros publicados"
        texto="Sube varias fotos por cuadro (con giro y recorte), sepáralos por categoría o cambia precios en bloque."
        acciones={
          <>
            <Boton
              variante="secundario"
              icono={<DollarSign className="size-4 text-oro-oscuro" />}
              onClick={() =>
                setModalPrecios({
                  abierto: true,
                  modo: seleccionados.size > 0 ? 'seleccion' : 'categoria',
                  catId: filtroCat,
                })
              }
            >
              Cambiar precios
            </Boton>
            <Boton icono={<Plus className="size-4" />} onClick={() => abrirCrear(filtroCat)}>
              {catActivaFiltro ? `Nuevo en ${catActivaFiltro.nombre}` : 'Registrar cuadro'}
            </Boton>
          </>
        }
      />

      {/* Pestañas visuales por categoría con contadores */}
      <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
            1. Separar o filtrar por categoría
          </p>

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

      {/* Barra de búsqueda, filtro rápido de estado, orden y selección rápida */}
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

          <div className="flex flex-wrap items-center gap-3 text-xs text-stone-500">
            {visibles.length > 0 && (
              <button
                type="button"
                onClick={alternarTodosVisibles}
                className="inline-flex items-center gap-1.5 font-semibold text-tinta-2 hover:text-oro-oscuro"
              >
                {todosVisiblesMarcados ? (
                  <CheckSquare className="size-3.5 text-oro-oscuro" />
                ) : (
                  <Square className="size-3.5" />
                )}
                <span>{todosVisiblesMarcados ? 'Desmarcar visibles' : 'Seleccionar visibles'}</span>
              </button>
            )}

            <span>
              Mostrando <strong className="text-tinta">{filtrados.length}</strong>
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

                  <div className="flex flex-wrap gap-2">
                    <Boton
                      variante="secundario"
                      tamano="sm"
                      icono={<DollarSign className="size-3.5 text-oro-oscuro" />}
                      onClick={() =>
                        setModalPrecios({
                          abierto: true,
                          modo: 'categoria',
                          catId: String(c.id_categoria),
                        })
                      }
                    >
                      Cambiar precio de {c.nombre}
                    </Boton>
                    <Boton
                      variante="primario"
                      tamano="sm"
                      icono={<Plus className="size-4" />}
                      onClick={() => abrirCrear(String(c.id_categoria))}
                    >
                      Agregar cuadro
                    </Boton>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {productosDeCat.map((p) => renderTarjetaProducto(p))}
                </div>
              </section>
            );
          })}
        </div>
      ) : modoVista === 'tarjetas' ? (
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
        <div className="tarjeta overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="w-10 px-3 py-3 text-center">
                    <button
                      type="button"
                      onClick={alternarTodosVisibles}
                      aria-label="Seleccionar visibles"
                      className="text-stone-500 hover:text-tinta"
                    >
                      {todosVisiblesMarcados ? (
                        <CheckSquare className="size-4 text-oro-oscuro" />
                      ) : (
                        <Square className="size-4" />
                      )}
                    </button>
                  </th>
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
                  const fotos = obtenerImagenesProducto(p.imagen_url);
                  const marcado = seleccionados.has(p.id_producto);
                  return (
                    <tr
                      key={p.id_producto}
                      className={`hover:bg-stone-50/80 ${marcado ? 'bg-oro-claro/20' : !p.estado ? 'bg-stone-50/50 opacity-80' : ''}`}
                    >
                      <td className="px-3 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => alternarSeleccion(p.id_producto)}
                          aria-label={`Seleccionar ${p.nombre}`}
                          className="text-stone-500 hover:text-tinta"
                        >
                          {marcado ? (
                            <CheckSquare className="size-4.5 text-oro-oscuro" />
                          ) : (
                            <Square className="size-4.5" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3.5">
                          <button
                            type="button"
                            disabled={fotos.length === 0}
                            onClick={() =>
                              fotos.length > 0 &&
                              setGaleriaAmpliada({
                                urls: fotos,
                                indice: 0,
                                titulo: `#${p.id_producto} · ${p.nombre}`,
                                subtitulo: `${cat?.nombre ?? 'Sin categoría'} · ${formatearBsAdmin(precio)}`,
                              })
                            }
                            className="relative size-16 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-stone-100 disabled:cursor-default"
                            title={fotos.length > 0 ? 'Clic para ampliar fotos' : undefined}
                          >
                            <Imagen src={fotos[0]} alt={p.nombre} ajuste="completo" className="size-full" etiquetaTemporal={false} />
                            {fotos.length > 1 && (
                              <span className="absolute bottom-1 right-1 rounded bg-black/75 px-1 text-[10px] font-bold text-white">
                                +{fotos.length - 1}
                              </span>
                            )}
                          </button>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[11px] font-bold text-tinta-2">
                                #{p.id_producto}
                              </span>
                              <p className="truncate font-semibold text-tinta">{p.nombre}</p>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-stone-500">
                              {p.descripcion ? recortar(p.descripcion, 60) : 'Sin descripción'}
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

      {/* BARRA FLOTANTE RÁPIDA CUANDO HAY CUADROS SELECCIONADOS */}
      {seleccionados.size > 0 && (
        <div className="fixed inset-x-3 bottom-4 z-40 mx-auto max-w-3xl animate-aparecer rounded-2xl border border-oro/40 bg-tinta/95 p-3 text-white shadow-2xl backdrop-blur sm:inset-x-6 sm:p-4 lg:left-70">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-xs font-semibold sm:text-sm">
                <span className="grid size-6 place-items-center rounded-full bg-oro text-xs font-bold text-white">
                  {seleccionados.size}
                </span>
                {seleccionados.size === 1 ? 'cuadro seleccionado' : 'cuadros seleccionados'}
              </span>

              <button
                type="button"
                onClick={() => setSeleccionados(new Set())}
                className="text-xs text-stone-300 hover:text-white sm:ml-2"
              >
                Limpiar
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const num = Number(precioRapidoBarra);
                if (precioRapidoBarra.trim() === '' || Number.isNaN(num) || num < 0) {
                  mostrar('Ingresa un precio válido en Bs.', 'error');
                  return;
                }
                void aplicarPrecioDesdeBarra(Math.round(num * 100) / 100);
              }}
              className="flex flex-wrap items-center gap-2"
            >
              <div className="flex items-center rounded-xl bg-white/12 px-2.5 ring-1 ring-white/20 focus-within:ring-oro">
                <span className="text-xs font-semibold text-oro-claro">Bs.</span>
                <input
                  type="number"
                  min="0"
                  step="0.5"
                  value={precioRapidoBarra}
                  disabled={aplicandoBarra}
                  onChange={(e) => setPrecioRapidoBarra(e.target.value)}
                  placeholder="Nuevo precio"
                  className="h-9 w-28 bg-transparent px-2 text-sm font-semibold text-white placeholder:text-stone-400 focus:outline-none"
                />
              </div>

              <Boton
                type="submit"
                variante="oro"
                tamano="sm"
                cargando={aplicandoBarra}
              >
                Aplicar precio
              </Boton>

              <button
                type="button"
                disabled={aplicandoBarra}
                onClick={() => void aplicarPrecioDesdeBarra(null)}
                className="h-9 rounded-full border border-white/20 px-3 text-xs font-semibold text-stone-200 transition hover:bg-white/10"
                title="Quitar precio especial y usar el de su categoría"
              >
                Precio base
              </button>

              <button
                type="button"
                disabled={aplicandoBarra}
                onClick={() =>
                  setModalPrecios({
                    abierto: true,
                    modo: 'seleccion',
                    catId: filtroCat,
                  })
                }
                className="h-9 rounded-full border border-white/20 px-3 text-xs font-semibold text-oro-claro transition hover:bg-white/10"
              >
                +/- Ajustar
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal Crear / Editar con Galería Múltiple + Recorte/Rotación */}
      <Modal
        abierto={modalAbierto}
        onCerrar={cerrarModalProducto}
        titulo={editando ? `Editar cuadro #${editando.id_producto}` : 'Registrar nuevo cuadro'}
        ancho="lg"
        pie={
          <>
            <Boton variante="secundario" disabled={guardando} onClick={cerrarModalProducto}>
              Cancelar
            </Boton>
            <Boton type="submit" form="form-producto" cargando={guardando}>
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : 'Crear cuadro'}
            </Boton>
          </>
        }
      >
        <form id="form-producto" onSubmit={guardar} className="space-y-4">
          {/* 1. Categoría y Fotografías primero para que la IA pueda ver la imagen */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prod-cat" className="etiqueta">Categoría *</label>
              <select
                id="prod-cat"
                className="campo"
                value={form.id_categoria}
                onChange={(e) => setForm((f) => ({ ...f, id_categoria: e.target.value }))}
                disabled={guardando || Boolean(generandoIA)}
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
                    ? `Vacío = ${formatearBsAdmin(catSeleccionadaForm.precio_base)}`
                    : 'Vacío = usar precio base'
                }
                disabled={guardando}
              />
            </div>
          </div>

          {/* 2. Gestor de múltiples fotografías con recorte y rotación */}
          <GestorImagenesProducto
            items={imagenesForm}
            onCambio={setImagenesForm}
            disabled={guardando || Boolean(generandoIA)}
          />

          {/* 3. Asistente opcional de IA según la foto subida */}
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-oro/35 bg-gradient-to-r from-ambar-claro/55 via-white to-coral-claro/40 p-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-oro to-coral text-white shadow-2xs">
                <Sparkles className="size-4" />
              </span>
              <div>
                <p className="text-xs font-semibold text-tinta sm:text-sm">
                  Asistente con IA (opcional)
                </p>
                <p className="text-[11px] leading-snug text-stone-600 sm:text-xs">
                  Puedes escribir el título y la descripción manualmente, o generarlos con 1 clic a partir de la foto.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={guardando || Boolean(generandoIA) || imagenesForm.length === 0}
              onClick={() => void autogenerarConIA('todo')}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-tinta via-stone-800 to-tinta px-4 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
              title={
                imagenesForm.length === 0
                  ? 'Sube primero una fotografía para activar la IA'
                  : 'Analizar fotografía con Gemini y redactar textos'
              }
            >
              {generandoIA === 'todo' ? (
                <>
                  <Loader2 className="size-4 animate-spin text-oro-claro" />
                  <span>Analizando foto…</span>
                </>
              ) : (
                <>
                  <Sparkles className="size-4 text-oro-claro" />
                  <span>
                    {form.nombre.trim()
                      ? 'Generar descripción con IA'
                      : 'Generar título y descripción'}
                  </span>
                </>
              )}
            </button>
          </div>

          {faltaClaveIA && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-950">
              <p className="font-semibold">Cómo activar la IA gratis en 1 minuto:</p>
              <ol className="mt-1 list-decimal space-y-0.5 pl-4">
                <li>
                  Abre{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-oro-oscuro underline"
                  >
                    Google AI Studio (aistudio.google.com/apikey)
                  </a>{' '}
                  y pulsa <strong>Create API key</strong> (es gratis, sin tarjeta).
                </li>
                <li>
                  Pega esa clave en tu archivo <code>.env</code> en la línea{' '}
                  <code>GEMINI_API_KEY=tu_clave</code> y guarda el archivo.
                </li>
                <li>Vuelve a pulsar el botón de IA aquí mismo (no necesitas reiniciar nada).</li>
              </ol>
            </div>
          )}

          {/* 4. Nombre del cuadro (manual o con botón de sugerir título) */}
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="prod-nombre" className="text-sm font-medium text-tinta-2">
                Nombre del cuadro *
              </label>
              {imagenesForm.length > 0 && (
                <button
                  type="button"
                  disabled={guardando || Boolean(generandoIA)}
                  onClick={() => void autogenerarConIA('titulo')}
                  className="inline-flex items-center gap-1 rounded-full bg-oro-claro/60 px-2.5 py-0.5 text-xs font-semibold text-oro-oscuro transition hover:bg-oro hover:text-white disabled:opacity-50"
                >
                  {generandoIA === 'titulo' ? (
                    <Loader2 className="size-3 animate-spin" />
                  ) : (
                    <Sparkles className="size-3" />
                  )}
                  <span>{form.nombre.trim() ? 'Sugerir otro título con IA' : 'Sugerir título con IA'}</span>
                </button>
              )}
            </div>
            <input
              id="prod-nombre"
              className="campo"
              maxLength={140}
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej.: Temática Spider-Man o Profesión Derecho"
              disabled={guardando}
              required
            />
          </div>

          {/* 5. Descripción (manual, con plantillas rápidas o generada por IA) */}
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="prod-desc" className="text-sm font-medium text-tinta-2">Descripción</label>
              <div className="flex flex-wrap gap-1.5">
                {imagenesForm.length > 0 && (
                  <button
                    type="button"
                    disabled={guardando || Boolean(generandoIA)}
                    onClick={() => void autogenerarConIA('descripcion')}
                    className="inline-flex items-center gap-1 rounded-full bg-coral-claro px-2.5 py-0.5 text-xs font-semibold text-coral-oscuro transition hover:bg-coral hover:text-white disabled:opacity-50"
                  >
                    {generandoIA === 'descripcion' ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <Sparkles className="size-3" />
                    )}
                    <span>Generar descripción según foto</span>
                  </button>
                )}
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
                  + Ficha 2D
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
                  + Ficha 3D
                </button>
              </div>
            </div>
            <textarea
              id="prod-desc"
              className="campo min-h-28"
              maxLength={1200}
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              placeholder="Escribe manualmente la descripción o pulsa «Generar con IA» arriba tras subir la foto…"
              disabled={guardando}
            />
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

      {/* Modal de cambio masivo de precios (por Categoría o varios productos) */}
      <ModalPreciosMasivos
        abierto={modalPrecios.abierto}
        modoInicial={modalPrecios.modo}
        categoriaInicialId={modalPrecios.catId}
        idsSeleccionadosIniciales={[...seleccionados]}
        categorias={categorias}
        productos={listaProductos}
        onCerrar={() => setModalPrecios((m) => ({ ...m, abierto: false }))}
        onCompletado={(mensaje) => {
          setModalPrecios((m) => ({ ...m, abierto: false }));
          setSeleccionados(new Set());
          q.recargar();
          recargarCatalogoPublico();
          mostrar(mensaje, 'exito');
        }}
      />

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
              Cuadro:{' '}
              <strong className="text-tinta">
                #{confirmarBorrar.producto.id_producto} · {confirmarBorrar.producto.nombre}
              </strong>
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

      {/* Visor rápido de galería en grande para el administrador */}
      {galeriaAmpliada &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={galeriaAmpliada.titulo}
            onClick={() => setGaleriaAmpliada(null)}
            className="fixed inset-0 z-[120] flex h-dvh w-screen flex-col items-center justify-center bg-black/92 p-4 backdrop-blur-sm"
          >
            <button
              type="button"
              onClick={() => setGaleriaAmpliada(null)}
              className="fixed right-4 top-4 z-[130] inline-flex h-10 items-center gap-1.5 rounded-full bg-white/15 px-3.5 text-xs font-semibold text-white backdrop-blur hover:bg-white/25"
            >
              <X className="size-4" /> Cerrar
            </button>

            <div className="relative flex items-center justify-center">
              {galeriaAmpliada.urls.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGaleriaAmpliada((g) =>
                      g ? { ...g, indice: (g.indice - 1 + g.urls.length) % g.urls.length } : null,
                    );
                  }}
                  aria-label="Foto anterior"
                  className="mr-2 grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:mr-4"
                >
                  <ChevronLeft className="size-5" />
                </button>
              )}

              <img
                src={galeriaAmpliada.urls[galeriaAmpliada.indice]}
                alt={galeriaAmpliada.titulo}
                onClick={(e) => e.stopPropagation()}
                className="max-h-[76dvh] max-w-[80vw] rounded-xl object-contain shadow-2xl"
              />

              {galeriaAmpliada.urls.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGaleriaAmpliada((g) =>
                      g ? { ...g, indice: (g.indice + 1) % g.urls.length } : null,
                    );
                  }}
                  aria-label="Foto siguiente"
                  className="ml-2 grid size-10 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:ml-4"
                >
                  <ChevronRight className="size-5" />
                </button>
              )}
            </div>

            <p className="mt-3 text-center text-sm font-semibold text-white">
              {galeriaAmpliada.titulo}
              {galeriaAmpliada.urls.length > 1 && (
                <span className="ml-2 rounded-full bg-white/15 px-2 py-0.5 text-xs">
                  {galeriaAmpliada.indice + 1} / {galeriaAmpliada.urls.length}
                </span>
              )}
            </p>
            <p className="text-center text-xs text-stone-300">{galeriaAmpliada.subtitulo}</p>
          </div>,
          document.body,
        )}
    </div>
  );
}
