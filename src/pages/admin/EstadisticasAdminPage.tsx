import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  Database,
  Info,
  MessageSquare,
  Package,
  Percent,
  RefreshCw,
  Sparkles,
  Users,
} from 'lucide-react';
import { useToast } from '@/contexts/ToastContext';
import { useAsync } from '@/hooks/useAsync';
import { listarCategoriasAdmin } from '@/services/categorias';
import { todasLasConsultas } from '@/services/consultas';
import { listarProductosAdmin } from '@/services/productos';
import { obtenerResumenVisitas, SQL_VISITAS, type VisitaDiaria } from '@/services/visitas';
import { esCategoriaPersonalizada, formatearBsAdmin } from '@/utils/format';
import { calcularPrecio } from '@/utils/price';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { EncabezadoAdmin, TarjetaKpi } from '@/components/admin/ComponentesAdmin';
import type { Consulta } from '@/types';

type Granularidad = 'diario' | 'semanal' | 'mensual';

const COLORES = ['#c58b32', '#1c7c72', '#d96543', '#1c1917', '#78716c', '#a8a29e'];

function claveDia(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dia}`;
}

function inicioSemanaLunes(fecha: Date): Date {
  const d = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
  const dia = d.getDay();
  const ajuste = dia === 0 ? -6 : 1 - dia;
  d.setDate(d.getDate() + ajuste);
  return d;
}

function fechaDesdeIsoLocal(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

function construirSerieTemporal(consultas: Consulta[], visitas: VisitaDiaria[], modo: Granularidad) {
  const ahora = new Date();
  const puntos: {
    clave: string;
    etiqueta: string;
    visitantes: number;
    producto: number;
    personalizado: number;
    totalConsultas: number;
  }[] = [];
  const indice = new Map<string, number>();

  if (modo === 'diario') {
    for (let i = 13; i >= 0; i--) {
      const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - i);
      const clave = claveDia(d);
      const etiqueta = d.toLocaleDateString('es-BO', { day: '2-digit', month: 'short' });
      indice.set(clave, puntos.length);
      puntos.push({ clave, etiqueta, visitantes: 0, producto: 0, personalizado: 0, totalConsultas: 0 });
    }
    for (const v of visitas) {
      const pos = indice.get(v.fecha.slice(0, 10));
      if (pos !== undefined) puntos[pos].visitantes += v.visitantes;
    }
    for (const c of consultas) {
      const pos = indice.get(claveDia(new Date(c.fecha_consulta)));
      if (pos !== undefined) {
        if (c.tipo_consulta === 'personalizado') puntos[pos].personalizado += 1;
        else puntos[pos].producto += 1;
        puntos[pos].totalConsultas += 1;
      }
    }
  } else if (modo === 'semanal') {
    const lunesActual = inicioSemanaLunes(ahora);
    for (let i = 11; i >= 0; i--) {
      const d = new Date(lunesActual);
      d.setDate(d.getDate() - i * 7);
      const clave = claveDia(d);
      const etiqueta = `Sem ${d.toLocaleDateString('es-BO', { day: '2-digit', month: 'short' })}`;
      indice.set(clave, puntos.length);
      puntos.push({ clave, etiqueta, visitantes: 0, producto: 0, personalizado: 0, totalConsultas: 0 });
    }
    for (const v of visitas) {
      const pos = indice.get(claveDia(inicioSemanaLunes(fechaDesdeIsoLocal(v.fecha))));
      if (pos !== undefined) puntos[pos].visitantes += v.visitantes;
    }
    for (const c of consultas) {
      const pos = indice.get(claveDia(inicioSemanaLunes(new Date(c.fecha_consulta))));
      if (pos !== undefined) {
        if (c.tipo_consulta === 'personalizado') puntos[pos].personalizado += 1;
        else puntos[pos].producto += 1;
        puntos[pos].totalConsultas += 1;
      }
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const etiqueta = d.toLocaleDateString('es-BO', { month: 'short', year: '2-digit' });
      indice.set(clave, puntos.length);
      puntos.push({ clave, etiqueta, visitantes: 0, producto: 0, personalizado: 0, totalConsultas: 0 });
    }
    for (const v of visitas) {
      const pos = indice.get(v.fecha.slice(0, 7));
      if (pos !== undefined) puntos[pos].visitantes += v.visitantes;
    }
    for (const c of consultas) {
      const f = new Date(c.fecha_consulta);
      const clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
      const pos = indice.get(clave);
      if (pos !== undefined) {
        if (c.tipo_consulta === 'personalizado') puntos[pos].personalizado += 1;
        else puntos[pos].producto += 1;
        puntos[pos].totalConsultas += 1;
      }
    }
  }

  return puntos;
}

export default function EstadisticasAdminPage() {
  const [granularidad, setGranularidad] = useState<Granularidad>('diario');
  const { mostrar } = useToast();
  const [copiadoSql, setCopiadoSql] = useState(false);

  const q = useAsync(async () => {
    const [consultas, productos, categorias, visitas] = await Promise.all([
      todasLasConsultas(),
      listarProductosAdmin(),
      listarCategoriasAdmin(),
      obtenerResumenVisitas(),
    ]);
    return { consultas, productos, categorias, visitas };
  }, []);

  const analisis = useMemo(() => {
    if (!q.datos) return null;
    const { consultas, productos, categorias, visitas } = q.datos;
    const mapaProd = new Map(productos.map((p) => [p.id_producto, p]));
    const mapaCat = new Map(categorias.map((c) => [c.id_categoria, c]));

    const ahora = new Date();
    const hoyClave = claveDia(ahora);
    const inicioSemana = inicioSemanaLunes(ahora);
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);

    let deProducto = 0;
    let personalizadas = 0;
    let hoy = 0;
    let estaSemana = 0;
    let esteMes = 0;

    const porProducto = new Map<number, number>();
    const porCategoria = new Map<string, number>();

    const catPersonalizada = categorias.find((c) => esCategoriaPersonalizada(c.nombre));

    for (const c of consultas) {
      const fecha = new Date(c.fecha_consulta);
      if (claveDia(fecha) === hoyClave) hoy += 1;
      if (fecha >= inicioSemana) estaSemana += 1;
      if (fecha >= inicioMes) esteMes += 1;

      if (c.tipo_consulta === 'personalizado') {
        personalizadas += 1;
        const nombreCat = catPersonalizada?.nombre ?? 'Personalizados (solicitudes)';
        porCategoria.set(nombreCat, (porCategoria.get(nombreCat) ?? 0) + 1);
      } else {
        deProducto += 1;
        if (c.id_producto !== null) {
          porProducto.set(c.id_producto, (porProducto.get(c.id_producto) ?? 0) + 1);
          const prod = mapaProd.get(c.id_producto);
          const cat = prod ? mapaCat.get(prod.id_categoria) : null;
          const etiquetaCat = cat?.nombre ?? 'Sin categoría';
          porCategoria.set(etiquetaCat, (porCategoria.get(etiquetaCat) ?? 0) + 1);
        }
      }
    }

    const rankingProductos = [...porProducto.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, total]) => {
        const p = mapaProd.get(id) ?? null;
        const cat = p ? (mapaCat.get(p.id_categoria) ?? null) : null;
        return {
          id_producto: id,
          nombre: p?.nombre ?? `Producto #${id}`,
          categoria: cat?.nombre ?? '—',
          precio: p ? calcularPrecio(p, cat) : null,
          consultas: total,
        };
      });

    const serieCategorias = [...porCategoria.entries()]
      .map(([nombre, valor]) => ({ nombre, valor }))
      .sort((a, b) => b.valor - a.valor);

    const tasaMes =
      visitas.mesVisitantes > 0
        ? `${Math.min(100, Math.round((esteMes / visitas.mesVisitantes) * 100))}%`
        : '—';

    return {
      total: consultas.length,
      deProducto,
      personalizadas,
      hoy,
      estaSemana,
      esteMes,
      rankingProductos,
      serieCategorias,
      visitas,
      tasaMes,
    };
  }, [q.datos]);

  const serieTemporal = useMemo(
    () =>
      q.datos
        ? construirSerieTemporal(q.datos.consultas, q.datos.visitas.historial, granularidad)
        : [],
    [q.datos, granularidad],
  );

  async function copiarSql() {
    await navigator.clipboard.writeText(SQL_VISITAS);
    setCopiadoSql(true);
    mostrar('SQL copiado al portapapeles.', 'exito');
    setTimeout(() => setCopiadoSql(false), 2500);
  }

  if (q.cargando) return <Cargando texto="Calculando estadísticas reales…" className="min-h-[60vh]" />;
  if (q.error || !analisis) {
    return <EstadoError mensaje={q.error ?? 'Error al obtener datos.'} onReintentar={q.recargar} />;
  }

  return (
    <div>
      <EncabezadoAdmin
        titulo="Visitas y estadísticas"
        texto="Cuántas personas entraron a tu página por día, semana y mes, y qué cuadros generan más interés."
        acciones={
          <Boton variante="secundario" tamano="sm" icono={<RefreshCw className="size-4" />} onClick={q.recargar}>
            Actualizar datos
          </Boton>
        }
      />

      {/* BLOQUE 1: VISITAS DE PERSONAS A LA PÁGINA */}
      {analisis.visitas.instalado ? (
        <div className="mb-6">
          <h2 className="mb-3 font-display text-base font-semibold text-tinta sm:text-lg">
            1. Personas que entraron a tu tienda
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <TarjetaKpi
              titulo="Personas hoy"
              valor={analisis.visitas.hoyVisitantes}
              detalle={`${analisis.visitas.hoyVistas} aperturas hoy`}
              icono={Users}
              color="verde"
            />
            <TarjetaKpi
              titulo="Esta semana"
              valor={analisis.visitas.semanaVisitantes}
              detalle="Desde el lunes"
              icono={Calendar}
              color="azul"
            />
            <TarjetaKpi
              titulo="Este mes"
              valor={analisis.visitas.mesVisitantes}
              detalle="Visitantes del mes"
              icono={Calendar}
              color="oro"
            />
            <TarjetaKpi
              titulo="Total histórico"
              valor={analisis.visitas.totalVisitantes}
              detalle={`${analisis.visitas.totalVistas} sesiones`}
              icono={Users}
              color="gris"
            />
            <TarjetaKpi
              titulo="Interés del mes"
              valor={analisis.tasaMes}
              detalle="Consultas / visitantes"
              icono={Percent}
              color="violeta"
            />
          </div>
        </div>
      ) : (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm sm:flex-row sm:items-center">
          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <p className="text-amber-950">
              Para activar el conteo diario y mensual de personas, copia el SQL y ejecútalo una sola vez en{' '}
              <strong>Supabase → SQL Editor → Run</strong>.
            </p>
          </div>
          <div className="flex shrink-0 gap-2">
            <Boton
              variante="oro"
              tamano="sm"
              icono={copiadoSql ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              onClick={() => void copiarSql()}
            >
              {copiadoSql ? 'Copiado' : 'Copiar SQL'}
            </Boton>
            <Boton variante="secundario" tamano="sm" onClick={q.recargar}>
              Reintentar
            </Boton>
          </div>
        </div>
      )}

      {/* BLOQUE 2: CONSULTAS DE WHATSAPP */}
      <h2 className="mb-3 font-display text-base font-semibold text-tinta sm:text-lg">
        2. Consultas iniciadas hacia WhatsApp
      </h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <TarjetaKpi titulo="Consultas totales" valor={analisis.total} icono={BarChart3} color="gris" />
        <TarjetaKpi titulo="Por productos" valor={analisis.deProducto} icono={Package} color="azul" />
        <TarjetaKpi titulo="Personalizadas" valor={analisis.personalizadas} icono={Sparkles} color="oro" />
        <TarjetaKpi titulo="Consultas hoy" valor={analisis.hoy} icono={Calendar} color="verde" />
        <TarjetaKpi titulo="Esta semana" valor={analisis.estaSemana} icono={Calendar} color="violeta" />
        <TarjetaKpi titulo="Este mes" valor={analisis.esteMes} icono={MessageSquare} color="oro" />
      </div>

      {/* Nota metodológica transparente */}
      <div className="mt-5 flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-xs text-stone-600">
        <Info className="mt-0.5 size-4 shrink-0 text-oro-oscuro" />
        <p>
          <strong>Cómo leer estos números:</strong> «Personas» mide cuántos dispositivos reales abrieron el catálogo público (sin contar
          tus sesiones de administrador ni recargas repetidas). «Consultas» mide cuántos botones hacia WhatsApp se pulsaron.
        </p>
      </div>

      {/* GRÁFICA PRINCIPAL: EVOLUCIÓN DIARIA / SEMANAL / MENSUAL DE PERSONAS Y CONSULTAS */}
      <section className="tarjeta mt-6 p-5 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold">
              Personas que entraron vs. Consultas
            </h2>
            <p className="text-xs text-stone-500">
              {granularidad === 'diario' && 'Evolución día por día (últimos 14 días)'}
              {granularidad === 'semanal' && 'Evolución por semana (últimas 12 semanas)'}
              {granularidad === 'mensual' && 'Evolución mes a mes (últimos 12 meses)'}
            </p>
          </div>
          <div className="inline-flex rounded-full bg-stone-100 p-1 text-xs font-semibold">
            {(
              [
                ['diario', 'Por día'],
                ['semanal', 'Por semana'],
                ['mensual', 'Por mes'],
              ] as [Granularidad, string][]
            ).map(([clave, texto]) => (
              <button
                key={clave}
                type="button"
                onClick={() => setGranularidad(clave)}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  granularidad === clave ? 'bg-tinta text-white shadow-sm' : 'text-stone-600 hover:text-tinta'
                }`}
              >
                {texto}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={serieTemporal} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="colorVisitas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1c7c72" stopOpacity={0.32} />
                  <stop offset="95%" stopColor="#1c7c72" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorConsultas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#c58b32" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#c58b32" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
              <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#78716c' }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#78716c' }} />
              <Tooltip contentStyle={{ borderRadius: '12px', borderColor: '#e7e5e4', fontSize: '13px' }} />
              <Area
                type="monotone"
                dataKey="visitantes"
                name="Personas que entraron"
                stroke="#1c7c72"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorVisitas)"
              />
              <Area
                type="monotone"
                dataKey="totalConsultas"
                name="Consultas WhatsApp"
                stroke="#c58b32"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorConsultas)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      {analisis.total === 0 ? (
        <div className="tarjeta mt-6">
          <EstadoVacio
            titulo="Aún no hay consultas de productos para desglosar"
            texto="En cuanto los visitantes consulten productos o envíen solicitudes personalizadas, verás aquí el ranking de cuadros más pedidos."
          />
        </div>
      ) : (
        <>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {/* Consultas por categoría */}
            <section className="tarjeta p-5 sm:p-6">
              <h2 className="font-display text-lg font-semibold">Consultas por categoría</h2>
              <p className="mb-4 text-xs text-stone-500">Distribución acumulada según línea de cuadros.</p>
              {analisis.serieCategorias.length === 0 ? (
                <p className="py-12 text-center text-sm text-stone-400">Sin datos por categoría.</p>
              ) : (
                <div className="grid items-center gap-4 sm:grid-cols-2">
                  <div className="h-56">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analisis.serieCategorias}
                          dataKey="valor"
                          nameKey="nombre"
                          innerRadius={52}
                          outerRadius={82}
                          paddingAngle={3}
                        >
                          {analisis.serieCategorias.map((e, idx) => (
                            <Cell key={e.nombre} fill={COLORES[idx % COLORES.length]} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '13px' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <ul className="space-y-2.5 text-sm">
                    {analisis.serieCategorias.map((c, idx) => {
                      const pct = Math.round((c.valor / analisis.total) * 100);
                      return (
                        <li key={c.nombre} className="flex items-center justify-between gap-2">
                          <span className="flex items-center gap-2 truncate">
                            <span
                              className="size-3 shrink-0 rounded-full"
                              style={{ backgroundColor: COLORES[idx % COLORES.length] }}
                            />
                            <span className="truncate">{c.nombre}</span>
                          </span>
                          <span className="font-semibold">
                            {c.valor} <span className="text-xs font-normal text-stone-400">({pct}%)</span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </section>

            {/* Gráfico de barras: Productos más consultados */}
            <section className="tarjeta p-5 sm:p-6">
              <h2 className="font-display text-lg font-semibold">Top productos más consultados</h2>
              <p className="mb-4 text-xs text-stone-500">Comparativa de interés entre productos del catálogo.</p>
              {analisis.rankingProductos.length === 0 ? (
                <p className="py-12 text-center text-sm text-stone-400">Aún no se registran consultas sobre productos específicos.</p>
              ) : (
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={analisis.rankingProductos.slice(0, 6)}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12, fill: '#78716c' }} />
                      <YAxis
                        type="category"
                        dataKey="nombre"
                        width={130}
                        tick={{ fontSize: 12, fill: '#44403c' }}
                      />
                      <Tooltip contentStyle={{ borderRadius: '12px', fontSize: '13px' }} />
                      <Bar dataKey="consultas" name="Consultas" fill="#c58b32" radius={[0, 8, 8, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>
          </div>

          {/* Tabla detallada de consultas por producto */}
          <section className="tarjeta mt-6 overflow-hidden">
            <div className="border-b border-stone-200 px-5 py-4">
              <h2 className="font-display text-lg font-semibold">Detalle de consultas por producto</h2>
            </div>
            {analisis.rankingProductos.length === 0 ? (
              <p className="p-8 text-center text-sm text-stone-500">No hay consultas asociadas a productos individuales.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-5 py-3">Posición</th>
                      <th className="px-5 py-3">Producto</th>
                      <th className="px-5 py-3">Categoría</th>
                      <th className="px-5 py-3">Precio actual</th>
                      <th className="px-5 py-3 text-right">Consultas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {analisis.rankingProductos.map((r, i) => (
                      <tr key={r.id_producto} className="hover:bg-stone-50/70">
                        <td className="px-5 py-3 font-semibold text-oro-oscuro">#{i + 1}</td>
                        <td className="px-5 py-3 font-medium">{r.nombre}</td>
                        <td className="px-5 py-3 text-stone-500">{r.categoria}</td>
                        <td className="px-5 py-3">{r.precio !== null ? formatearBsAdmin(r.precio) : '—'}</td>
                        <td className="px-5 py-3 text-right font-bold">{r.consultas}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
