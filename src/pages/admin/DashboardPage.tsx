import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FolderTree,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { contarCategorias, listarCategoriasAdmin } from '@/services/categorias';
import { consultasRecientes, contarConsultas, todasLasConsultas } from '@/services/consultas';
import { contarProductos, listarProductosAdmin } from '@/services/productos';
import { contarSolicitudes } from '@/services/solicitudes';
import { formatearBsAdmin, formatearFecha } from '@/utils/format';
import { calcularPrecio } from '@/utils/price';
import { Boton, clasesBoton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Imagen } from '@/components/ui/Imagen';
import { Insignia } from '@/components/ui/Insignia';
import { EncabezadoAdmin, TarjetaKpi } from '@/components/admin/ComponentesAdmin';

async function cargarResumen() {
  const [
    totalProductos,
    productosActivos,
    totalCategorias,
    totalConsultas,
    totalSolicitudes,
    recientes,
    todas,
    productos,
    categorias,
  ] = await Promise.all([
    contarProductos(false),
    contarProductos(true),
    contarCategorias(),
    contarConsultas(),
    contarSolicitudes(),
    consultasRecientes(8),
    todasLasConsultas(),
    listarProductosAdmin(),
    listarCategoriasAdmin(),
  ]);

  const mapaProd = new Map(productos.map((p) => [p.id_producto, p]));
  const mapaCat = new Map(categorias.map((c) => [c.id_categoria, c]));

  const conteoPorProducto = new Map<number, number>();
  for (const c of todas) {
    if (c.tipo_consulta === 'producto' && c.id_producto !== null) {
      conteoPorProducto.set(c.id_producto, (conteoPorProducto.get(c.id_producto) ?? 0) + 1);
    }
  }

  const masConsultados = [...conteoPorProducto.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([id, cantidad]) => {
      const prod = mapaProd.get(id) ?? null;
      const cat = prod ? (mapaCat.get(prod.id_categoria) ?? null) : null;
      return {
        id_producto: id,
        producto: prod,
        categoria: cat,
        precio: prod ? calcularPrecio(prod, cat) : null,
        cantidad,
      };
    });

  return {
    totalProductos,
    productosActivos,
    totalCategorias,
    totalConsultas,
    totalSolicitudes,
    recientes,
    masConsultados,
    mapaProd,
  };
}

export default function DashboardPage() {
  const q = useAsync(cargarResumen, []);

  if (q.cargando) return <Cargando texto="Cargando indicadores del negocio…" className="min-h-[60vh]" />;
  if (q.error || !q.datos) {
    return <EstadoError mensaje={q.error ?? 'No se pudo cargar el resumen.'} onReintentar={q.recargar} />;
  }

  const d = q.datos;
  const inactivos = Math.max(0, d.totalProductos - d.productosActivos);

  return (
    <div>
      <EncabezadoAdmin
        titulo="Dashboard"
        texto="Resumen en tiempo real conectado directamente a Supabase. Las consultas reflejan intención de contacto por WhatsApp, no ventas concretadas."
        acciones={
          <>
            <Boton variante="secundario" tamano="sm" icono={<RefreshCw className="size-4" />} onClick={q.recargar}>
              Actualizar
            </Boton>
            <Link to="/admin/productos" className={clasesBoton('secundario', 'sm')}>
              <Package className="size-4" /> Ver mis cuadros
            </Link>
            <Link to="/admin/productos?nuevo=1" className={clasesBoton('primario', 'sm')}>
              <Plus className="size-4" /> Nuevo cuadro
            </Link>
          </>
        }
      />

      {/* Indicadores principales */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <TarjetaKpi
          titulo="Total de productos"
          valor={d.totalProductos}
          detalle={`${inactivos} inactivo${inactivos === 1 ? '' : 's'}`}
          icono={Package}
          color="gris"
        />
        <TarjetaKpi
          titulo="Productos activos"
          valor={d.productosActivos}
          detalle="Visibles en catálogo"
          icono={CheckCircle2}
          color="verde"
        />
        <TarjetaKpi
          titulo="Categorías"
          valor={d.totalCategorias}
          detalle="Registradas en sistema"
          icono={FolderTree}
          color="oro"
        />
        <TarjetaKpi
          titulo="Consultas"
          valor={d.totalConsultas}
          detalle="Contactos iniciados"
          icono={MessageSquare}
          color="azul"
        />
        <TarjetaKpi
          titulo="Solicitudes personalizadas"
          valor={d.totalSolicitudes}
          detalle="Formularios recibidos"
          icono={Sparkles}
          color="violeta"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Productos más consultados */}
        <section className="tarjeta flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-5 text-oro-oscuro" />
              <h2 className="font-display text-lg font-semibold">Productos más consultados</h2>
            </div>
            <Link to="/admin/estadisticas" className="inline-flex items-center gap-1 text-xs font-semibold text-oro-oscuro hover:underline">
              Ver estadísticas <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {d.masConsultados.length === 0 ? (
            <EstadoVacio
              titulo="Sin consultas de productos aún"
              texto="Cuando los visitantes consulten productos por WhatsApp aparecerán aquí."
              icono={<BarChart3 className="size-6" />}
            />
          ) : (
            <ul className="divide-y divide-stone-100">
              {d.masConsultados.map((item, idx) => (
                <li key={item.id_producto} className="flex items-center gap-3.5 px-5 py-3.5">
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-lienzo-2 text-xs font-bold text-oro-oscuro">
                    {idx + 1}
                  </span>
                  <div className="size-12 shrink-0 overflow-hidden rounded-lg border border-stone-200">
                    <Imagen src={item.producto?.imagen_url} alt={item.producto?.nombre ?? `Producto #${item.id_producto}`} className="size-full" etiquetaTemporal={false} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {item.producto?.nombre ?? `Producto #${item.id_producto}`}
                    </p>
                    <p className="text-xs text-stone-500">
                      {item.categoria?.nombre ?? 'Sin categoría'}
                      {item.precio !== null ? ` · ${formatearBsAdmin(item.precio)}` : ''}
                    </p>
                  </div>
                  <Insignia color="azul">
                    {item.cantidad} {item.cantidad === 1 ? 'consulta' : 'consultas'}
                  </Insignia>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Consultas recientes */}
        <section className="tarjeta flex flex-col overflow-hidden">
          <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <MessageSquare className="size-5 text-oro-oscuro" />
              <h2 className="font-display text-lg font-semibold">Consultas recientes</h2>
            </div>
            <Link to="/admin/consultas" className="inline-flex items-center gap-1 text-xs font-semibold text-oro-oscuro hover:underline">
              Ver todas <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {d.recientes.length === 0 ? (
            <EstadoVacio
              titulo="Aún no hay consultas registradas"
              texto="Aquí verás cada consulta de catálogo o solicitud personalizada en tiempo real."
            />
          ) : (
            <ul className="divide-y divide-stone-100">
              {d.recientes.map((c) => {
                const prod = c.id_producto ? d.mapaProd.get(c.id_producto) : null;
                return (
                  <li key={c.id_consulta} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Insignia color={c.tipo_consulta === 'personalizado' ? 'oro' : 'azul'}>
                          {c.tipo_consulta === 'personalizado' ? 'Personalizado' : 'Producto'}
                        </Insignia>
                        <span className="truncate text-sm font-medium">
                          {c.tipo_consulta === 'producto'
                            ? prod?.nombre ?? `Producto #${c.id_producto ?? '—'}`
                            : `Solicitud #${c.id_solicitud ?? '—'}`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-stone-400">{formatearFecha(c.fecha_consulta)}</p>
                    </div>
                    <span className="text-xs text-stone-400">#{c.id_consulta}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
