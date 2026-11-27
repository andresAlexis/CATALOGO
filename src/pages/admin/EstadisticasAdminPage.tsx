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
import { BarChart3, Calendar, Info, MessageSquare, Package, RefreshCw, Sparkles } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { listarCategoriasAdmin } from '@/services/categorias';
import { todasLasConsultas } from '@/services/consultas';
import { listarProductosAdmin } from '@/services/productos';
import { esCategoriaPersonalizada, formatearBsAdmin } from '@/utils/format';
import { calcularPrecio } from '@/utils/price';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { EncabezadoAdmin, TarjetaKpi } from '@/components/admin/ComponentesAdmin';
import type { Consulta } from '@/types';

type Granularidad = 'diario' | 'semanal' | 'mensual';

const COLORES = ['#b8893e', '#1c1917', '#57534e', '#d6b370', '#78716c', '#a8a29e'];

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

function construirSerieTemporal(consultas: Consulta[], modo: Granularidad) {
  const ahora = new Date();
  const puntos: { clave: string; etiqueta: string; producto: number; personalizado: number; total: number }[] = [];
  const indice = new Map<string, number>();

  if (modo === 'diario') {
    for (let i = 13; i >= 0; i--) {
      const d = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() - i);
      const clave = claveDia(d);
      const etiqueta = d.toLocaleDateString('es-BO', { day: '2-digit', month: 'short' });
      indice.set(clave, puntos.length);
      puntos.push({ clave, etiqueta, producto: 0, personalizado: 0, total: 0 });
    }
    for (const c of consultas) {
      const pos = indice.get(claveDia(new Date(c.fecha_consulta)));
      if (pos !== undefined) {
        if (c.tipo_consulta === 'personalizado') puntos[pos].personalizado += 1;
        else puntos[pos].producto += 1;
        puntos[pos].total += 1;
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
      puntos.push({ clave, etiqueta, producto: 0, personalizado: 0, total: 0 });
    }
    for (const c of consultas) {
      const pos = indice.get(claveDia(inicioSemanaLunes(new Date(c.fecha_consulta))));
      if (pos !== undefined) {
        if (c.tipo_consulta === 'personalizado') puntos[pos].personalizado += 1;
        else puntos[pos].producto += 1;
        puntos[pos].total += 1;
      }
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 1);
      const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const etiqueta = d.toLocaleDateString('es-BO', { month: 'short', year: '2-digit' });
      indice.set(clave, puntos.length);
      puntos.push({ clave, etiqueta, producto: 0, personalizado: 0, total: 0 });
    }
    for (const c of consultas) {
      const f = new Date(c.fecha_consulta);
      const clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`;
      const pos = indice.get(clave);
      if (pos !== undefined) {
        if (c.tipo_consulta === 'personalizado') puntos[pos].personalizado += 1;
        else puntos[pos].producto += 1;
        puntos[pos].total += 1;
      }
    }
  }

  return puntos;
}

export default function EstadisticasAdminPage() {
  const [granularidad, setGranularidad] = useState<Granularidad>('diario');

  const q = useAsync(async () => {
    const [consultas, productos, categorias] = await Promise.all([
      todasLasConsultas(),
      listarProductosAdmin(),
      listarCategoriasAdmin(),
    ]);
    return { consultas, productos, categorias };
  }, []);

  const analisis = useMemo(() => {
    if (!q.datos) return null;
    const { consultas, productos, categorias } = q.datos;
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

    return {
      total: consultas.length,
      deProducto,
      personalizadas,
      hoy,
      estaSemana,
      esteMes,
      rankingProductos,
      serieCategorias,
    };
  }, [q.datos]);

  const serieTemporal = useMemo(
    () => (q.datos ? construirSerieTemporal(q.datos.consultas, granularidad) : []),
    [q.datos, granularidad],
  );

  if (q.cargando) return <Cargando texto="Calculando estadísticas reales…" className="min-h-[60vh]" />;
  if (q.error || !analisis) {
    return <EstadoError mensaje={q.error ?? 'Error al obtener datos.'} onReintentar={q.recargar} />;
  }

  return (
    <div>
      <EncabezadoAdmin
        titulo="Estadísticas de consultas"
        texto="Métricas reales calculadas a partir de la tabla «consultas»."
        acciones={
          <Boton variante="secundario" tamano="sm" icono={<RefreshCw className="size-4" />} onClick={q.recargar}>
            Actualizar datos
          </Boton>
        }
      />

      {/* Nota metodológica transparente */}
      <div className="mb-6 flex items-start gap-3 rounded-2xl border border-stone-200 bg-white p-4 text-xs text-stone-600">
        <Info className="mt-0.5 size-4 shrink-0 text-oro-oscuro" />
        <p>
          <strong>Alcance de los datos:</strong> cada registro representa una intención de consulta iniciada hacia WhatsApp (de un
          producto del catálogo o de una solicitud personalizada), <strong>no una venta concretada ni un cobro realizado</strong>, dado que
          el cierre comercial ocurre directamente en WhatsApp sin pasarela de pagos.
        </p>
      </div>

      {/* KPIs de totales y periodos */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
        <TarjetaKpi titulo="Consultas totales" valor={analisis.total} icono={BarChart3} color="gris" />
        <TarjetaKpi titulo="Por productos" valor={analisis.deProducto} icono={Package} color="azul" />
        <TarjetaKpi titulo="Personalizadas" valor={analisis.personalizadas} icono={Sparkles} color="oro" />
        <TarjetaKpi titulo="Hoy (diarias)" valor={analisis.hoy} icono={Calendar} color="verde" />
        <TarjetaKpi titulo="Esta semana" valor={analisis.estaSemana} icono={Calendar} color="violeta" />
        <TarjetaKpi titulo="Este mes" valor={analisis.esteMes} icono={MessageSquare} color="oro" />
      </div>

      {analisis.total === 0 ? (
        <div className="tarjeta mt-6">
          <EstadoVacio
            titulo="Aún no hay consultas para graficar"
            texto="En cuanto los visitantes consulten productos o envíen solicitudes personalizadas, los gráficos se poblarán automáticamente."
          />
        </div>
      ) : (
        <>
          {/* Serie temporal diaria / semanal / mensual */}
          <section className="tarjeta mt-6 p-5 sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-lg font-semibold">Evolución de consultas</h2>
                <p className="text-xs text-stone-500">
                  {granularidad === 'diario' && 'Últimos 14 días'}
                  {granularidad === 'semanal' && 'Últimas 12 semanas (inicio lunes)'}
                  {granularidad === 'mensual' && 'Últimos 12 meses'}
                </p>
              </div>
              <div className="inline-flex rounded-full bg-stone-100 p-1 text-xs font-semibold">
                {(
                  [
                    ['diario', 'Diarias'],
                    ['semanal', 'Semanales'],
                    ['mensual', 'Mensuales'],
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
                    <linearGradient id="colorProd" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#1c1917" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#1c1917" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorPers" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#b8893e" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#b8893e" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="etiqueta" tick={{ fontSize: 12, fill: '#78716c' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#78716c' }} />
                  <Tooltip
                    contentStyle={{ borderRadius: '12px', borderColor: '#e7e5e4', fontSize: '13px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="producto"
                    name="Productos"
                    stroke="#1c1917"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorProd)"
                  />
                  <Area
                    type="monotone"
                    dataKey="personalizado"
                    name="Personalizados"
                    stroke="#b8893e"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorPers)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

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
                      <Bar dataKey="consultas" name="Consultas" fill="#b8893e" radius={[0, 8, 8, 0]} />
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
