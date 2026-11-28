import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Database,
  FolderTree,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { contarCategorias, listarCategoriasAdmin } from '@/services/categorias';
import { consultasRecientes, contarConsultas, todasLasConsultas } from '@/services/consultas';
import { contarProductos, listarProductosAdmin } from '@/services/productos';
import { contarSolicitudes } from '@/services/solicitudes';
import { obtenerResumenVisitas, SQL_VISITAS } from '@/services/visitas';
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
    visitas,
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
    obtenerResumenVisitas(),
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
    visitas,
  };
}

export default function DashboardPage() {
  const q = useAsync(cargarResumen, []);
  const { mostrar } = useToast();
  const [copiadoSql, setCopiadoSql] = useState(false);
  const [verSql, setVerSql] = useState(false);

  if (q.cargando) return <Cargando texto="Cargando indicadores del negocio…" className="min-h-[60vh]" />;
  if (q.error || !q.datos) {
    return <EstadoError mensaje={q.error ?? 'No se pudo cargar el resumen.'} onReintentar={q.recargar} />;
  }

  const d = q.datos;
  const inactivos = Math.max(0, d.totalProductos - d.productosActivos);

  async function copiarSql() {
    await navigator.clipboard.writeText(SQL_VISITAS);
    setCopiadoSql(true);
    mostrar('SQL copiado al portapapeles.', 'exito');
    setTimeout(() => setCopiadoSql(false), 2500);
  }

  return (
    <div>
      <EncabezadoAdmin
        titulo="Dashboard"
        texto="Resumen en tiempo real conectado directamente a Supabase."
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

      {/* BLOQUE DE PERSONAS QUE ENTRARON A LA PÁGINA */}
      <section className="mb-6 rounded-2xl border border-esmeralda/25 bg-gradient-to-br from-esmeralda-claro/55 via-white to-ambar-claro/35 p-4 shadow-2xs sm:p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-xl bg-esmeralda text-white">
              <Users className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-semibold text-tinta sm:text-lg">
                Personas que entraron a la página
              </h2>
              <p className="text-xs text-stone-500">
                Visitantes reales en tienda pública (no cuenta tus ingresos como administrador).
              </p>
            </div>
          </div>

          {d.visitas.instalado && (
            <Link
              to="/admin/estadisticas"
              className="inline-flex items-center gap-1 text-xs font-semibold text-esmeralda-oscuro hover:underline"
            >
              Ver gráfica por día y mes <ArrowRight className="size-3.5" />
            </Link>
          )}
        </div>

        {d.visitas.instalado ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-white/80 bg-white/95 p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Hoy</p>
              <p className="mt-1 font-display text-2xl font-bold text-tinta sm:text-3xl">
                {d.visitas.hoyVisitantes}
              </p>
              <p className="mt-0.5 text-[11px] text-emerald-700">
                {d.visitas.hoyVistas} {d.visitas.hoyVistas === 1 ? 'apertura hoy' : 'aperturas hoy'}
              </p>
            </div>

            <div className="rounded-xl border border-white/80 bg-white/95 p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Esta semana</p>
              <p className="mt-1 font-display text-2xl font-bold text-tinta sm:text-3xl">
                {d.visitas.semanaVisitantes}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-400">Desde el lunes</p>
            </div>

            <div className="rounded-xl border border-white/80 bg-white/95 p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Este mes</p>
              <p className="mt-1 font-display text-2xl font-bold text-tinta sm:text-3xl">
                {d.visitas.mesVisitantes}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-400">Mes en curso</p>
            </div>

            <div className="rounded-xl border border-white/80 bg-white/95 p-3.5 shadow-2xs">
              <p className="text-xs font-medium text-stone-500">Total histórico</p>
              <p className="mt-1 font-display text-2xl font-bold text-tinta sm:text-3xl">
                {d.visitas.totalVisitantes}
              </p>
              <p className="mt-0.5 text-[11px] text-stone-400">{d.visitas.totalVistas} sesiones totales</p>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200 bg-white/95 p-4 text-sm">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-2.5">
                <Database className="mt-0.5 size-4 shrink-0 text-oro-oscuro" />
                <p className="text-xs leading-relaxed text-stone-600 sm:text-sm">
                  <strong>Falta 1 paso único en Supabase:</strong> copia el SQL y ejecútalo en{' '}
                  <strong>Supabase → SQL Editor → Run</strong> para activar la tabla <code>visitas_diarias</code>.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Boton
                  variante="oro"
                  tamano="sm"
                  icono={copiadoSql ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  onClick={() => void copiarSql()}
                >
                  {copiadoSql ? 'SQL copiado' : 'Copiar SQL'}
                </Boton>
                <Boton variante="secundario" tamano="sm" onClick={() => setVerSql((v) => !v)}>
                  {verSql ? 'Ocultar SQL' : 'Ver SQL'}
                </Boton>
                <Boton variante="secundario" tamano="sm" icono={<Calendar className="size-3.5" />} onClick={q.recargar}>
                  Ya lo ejecuté
                </Boton>
              </div>
            </div>
            {verSql && (
              <pre className="mt-3 max-h-60 overflow-auto rounded-xl bg-tinta p-3.5 text-xs text-stone-200">
                {SQL_VISITAS}
              </pre>
            )}
          </div>
        )}
      </section>

      {/* Indicadores principales del catálogo */}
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
