import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, RefreshCw, X } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { listarCategoriasAdmin } from '@/services/categorias';
import { listarConsultas } from '@/services/consultas';
import { listarProductosAdmin } from '@/services/productos';
import { obtenerSolicitud } from '@/services/solicitudes';
import { formatearBsAdmin, formatearFecha, recortar } from '@/utils/format';
import { calcularPrecio } from '@/utils/price';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Insignia } from '@/components/ui/Insignia';
import { Modal } from '@/components/ui/Modal';
import { EncabezadoAdmin, Paginacion } from '@/components/admin/ComponentesAdmin';
import type { Consulta, SolicitudPersonalizada, TipoConsulta } from '@/types';

const POR_PAGINA = 15;

export default function ConsultasAdminPage() {
  const [tipo, setTipo] = useState<TipoConsulta | ''>('');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [pagina, setPagina] = useState(1);
  const [seleccionada, setSeleccionada] = useState<Consulta | null>(null);
  const [solicitudDetalle, setSolicitudDetalle] = useState<SolicitudPersonalizada | null>(null);
  const [cargandoDetalle, setCargandoDetalle] = useState(false);

  useEffect(() => setPagina(1), [tipo, desde, hasta]);

  const catalogoRef = useAsync(async () => {
    const [productos, categorias] = await Promise.all([listarProductosAdmin(), listarCategoriasAdmin()]);
    return { productos, categorias };
  }, []);

  const consultasQ = useAsync(
    () => listarConsultas({ tipo, desde: desde || undefined, hasta: hasta || undefined, pagina, porPagina: POR_PAGINA }),
    [tipo, desde, hasta, pagina],
  );

  const mapaProd = useMemo(
    () => new Map((catalogoRef.datos?.productos ?? []).map((p) => [p.id_producto, p])),
    [catalogoRef.datos?.productos],
  );
  const mapaCat = useMemo(
    () => new Map((catalogoRef.datos?.categorias ?? []).map((c) => [c.id_categoria, c])),
    [catalogoRef.datos?.categorias],
  );

  async function abrirDetalle(c: Consulta) {
    setSeleccionada(c);
    setSolicitudDetalle(null);
    if (c.id_solicitud) {
      setCargandoDetalle(true);
      try {
        setSolicitudDetalle(await obtenerSolicitud(c.id_solicitud));
      } catch {
        setSolicitudDetalle(null);
      } finally {
        setCargandoDetalle(false);
      }
    }
  }

  const hayFiltros = Boolean(tipo || desde || hasta);

  return (
    <div>
      <EncabezadoAdmin
        titulo="Registro de consultas"
        texto="Historial de consultas iniciadas hacia WhatsApp (productos del catálogo y solicitudes personalizadas). No equivalen a ventas concretadas."
        acciones={
          <Boton variante="secundario" tamano="sm" icono={<RefreshCw className="size-4" />} onClick={consultasQ.recargar}>
            Actualizar
          </Boton>
        }
      />

      {/* Filtros por fecha y tipo */}
      <div className="tarjeta mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="f-tipo" className="etiqueta">Tipo de consulta</label>
          <select id="f-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoConsulta | '')} className="campo">
            <option value="">Todos los tipos</option>
            <option value="producto">Producto</option>
            <option value="personalizado">Personalizado</option>
          </select>
        </div>
        <div>
          <label htmlFor="f-desde" className="etiqueta">Desde</label>
          <input id="f-desde" type="date" value={desde} onChange={(e) => setDesde(e.target.value)} className="campo" />
        </div>
        <div>
          <label htmlFor="f-hasta" className="etiqueta">Hasta</label>
          <input id="f-hasta" type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} className="campo" />
        </div>
        <div className="flex items-end">
          {hayFiltros && (
            <Boton
              variante="secundario"
              icono={<X className="size-4" />}
              onClick={() => {
                setTipo('');
                setDesde('');
                setHasta('');
              }}
            >
              Limpiar filtros
            </Boton>
          )}
        </div>
      </div>

      <div className="tarjeta overflow-hidden">
        {consultasQ.cargando ? (
          <Cargando texto="Cargando consultas…" />
        ) : consultasQ.error ? (
          <div className="p-6">
            <EstadoError mensaje={consultasQ.error} onReintentar={consultasQ.recargar} />
          </div>
        ) : !consultasQ.datos || consultasQ.datos.filas.length === 0 ? (
          <EstadoVacio
            titulo="No se encontraron consultas"
            texto={hayFiltros ? 'Prueba ajustando el rango de fechas o el tipo seleccionado.' : 'Aún no se han registrado consultas.'}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">N.º</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Producto / Solicitud relacionada</th>
                    <th className="px-4 py-3">Fecha y hora</th>
                    <th className="px-4 py-3 text-right">Detalles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {consultasQ.datos.filas.map((c) => {
                    const prod = c.id_producto ? mapaProd.get(c.id_producto) : null;
                    const cat = prod ? mapaCat.get(prod.id_categoria) : null;
                    return (
                      <tr key={c.id_consulta} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-stone-500">#{c.id_consulta}</td>
                        <td className="px-4 py-3">
                          <Insignia color={c.tipo_consulta === 'personalizado' ? 'oro' : 'azul'}>
                            {c.tipo_consulta === 'personalizado' ? 'Personalizado' : 'Producto'}
                          </Insignia>
                        </td>
                        <td className="px-4 py-3">
                          {c.tipo_consulta === 'producto' ? (
                            <div>
                              <p className="font-medium text-tinta">
                                {prod ? prod.nombre : c.id_producto ? `Producto #${c.id_producto}` : 'Sin referencia'}
                              </p>
                              {cat && <p className="text-xs text-stone-400">{cat.nombre}</p>}
                            </div>
                          ) : (
                            <p className="font-medium text-tinta">
                              Solicitud personalizada {c.id_solicitud ? `#${c.id_solicitud}` : ''}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-stone-600">{formatearFecha(c.fecha_consulta)}</td>
                        <td className="px-4 py-3 text-right">
                          <Boton
                            variante="fantasma"
                            tamano="sm"
                            icono={<Eye className="size-4" />}
                            onClick={() => void abrirDetalle(c)}
                          >
                            Ver
                          </Boton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginacion pagina={pagina} total={consultasQ.datos.total} porPagina={POR_PAGINA} onCambiar={setPagina} />
          </>
        )}
      </div>

      {/* Modal de detalle */}
      <Modal
        abierto={Boolean(seleccionada)}
        onCerrar={() => setSeleccionada(null)}
        titulo={seleccionada ? `Detalle de consulta #${seleccionada.id_consulta}` : 'Detalle'}
      >
        {seleccionada && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-stone-50 p-4">
              <div>
                <p className="text-xs text-stone-400">Tipo</p>
                <p className="mt-0.5 font-semibold capitalize">{seleccionada.tipo_consulta}</p>
              </div>
              <div>
                <p className="text-xs text-stone-400">Fecha</p>
                <p className="mt-0.5 font-semibold">{formatearFecha(seleccionada.fecha_consulta)}</p>
              </div>
            </div>

            {seleccionada.tipo_consulta === 'producto' && seleccionada.id_producto && (
              <DetalleProductoRelacionado
                idProducto={seleccionada.id_producto}
                mapaProd={mapaProd}
                mapaCat={mapaCat}
              />
            )}

            {seleccionada.tipo_consulta === 'personalizado' && (
              <div className="rounded-xl border border-stone-200 p-4">
                {cargandoDetalle ? (
                  <p className="text-stone-500">Cargando solicitud asociada…</p>
                ) : solicitudDetalle ? (
                  <div className="space-y-2">
                    <p className="font-semibold">Solicitud #{solicitudDetalle.id_solicitud}</p>
                    <p><span className="text-stone-500">Tipo de cuadro:</span> {solicitudDetalle.tipo_cuadro}</p>
                    <p><span className="text-stone-500">Dimensiones:</span> {solicitudDetalle.dimensiones || '—'}</p>
                    <p><span className="text-stone-500">Colores:</span> {solicitudDetalle.colores || '—'}</p>
                    {solicitudDetalle.texto_personalizado && (
                      <p><span className="text-stone-500">Texto:</span> {solicitudDetalle.texto_personalizado}</p>
                    )}
                    <p><span className="text-stone-500">Descripción:</span> {recortar(solicitudDetalle.descripcion, 240)}</p>
                    <Link to="/admin/solicitudes" className="mt-2 inline-block text-xs font-semibold text-oro-oscuro hover:underline">
                      Ir a Solicitudes personalizadas →
                    </Link>
                  </div>
                ) : (
                  <p className="text-stone-500">
                    {seleccionada.id_solicitud
                      ? `Solicitud #${seleccionada.id_solicitud}`
                      : 'Consulta personalizada registrada.'}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function DetalleProductoRelacionado({
  idProducto,
  mapaProd,
  mapaCat,
}: {
  idProducto: number;
  mapaProd: Map<number, ReturnType<typeof listarProductosAdmin> extends Promise<(infer U)[]> ? U : never>;
  mapaCat: Map<number, ReturnType<typeof listarCategoriasAdmin> extends Promise<(infer U)[]> ? U : never>;
}) {
  const p = mapaProd.get(idProducto);
  if (!p) return <p className="text-stone-500">Producto #{idProducto}</p>;
  const cat = mapaCat.get(p.id_categoria) ?? null;
  return (
    <div className="rounded-xl border border-stone-200 p-4">
      <p className="font-semibold text-tinta">{p.nombre}</p>
      <p className="mt-1 text-xs text-stone-500">
        {cat?.nombre ?? 'Sin categoría'} · Precio vigente: {formatearBsAdmin(calcularPrecio(p, cat))}
      </p>
      {p.descripcion && <p className="mt-2 text-stone-600">{p.descripcion}</p>}
    </div>
  );
}
