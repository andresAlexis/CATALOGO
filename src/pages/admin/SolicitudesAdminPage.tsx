import { useEffect, useState } from 'react';
import { ExternalLink, Eye, ImageIcon, Lock, RefreshCw } from 'lucide-react';
import { useAsync } from '@/hooks/useAsync';
import { listarSolicitudes } from '@/services/solicitudes';
import { rutaDeReferencia, urlsFirmadas } from '@/services/storage';
import { formatearFecha, recortar } from '@/utils/format';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError, EstadoVacio } from '@/components/ui/Estados';
import { Insignia } from '@/components/ui/Insignia';
import { Modal } from '@/components/ui/Modal';
import { EncabezadoAdmin, Paginacion } from '@/components/admin/ComponentesAdmin';
import type { SolicitudPersonalizada, TipoCuadro } from '@/types';

const POR_PAGINA = 12;

export default function SolicitudesAdminPage() {
  const [tipo, setTipo] = useState<TipoCuadro | ''>('');
  const [pagina, setPagina] = useState(1);
  const [firmadas, setFirmadas] = useState<Record<string, string>>({});
  const [detalle, setDetalle] = useState<SolicitudPersonalizada | null>(null);

  useEffect(() => setPagina(1), [tipo]);

  const q = useAsync(() => listarSolicitudes({ tipo, pagina, porPagina: POR_PAGINA }), [tipo, pagina]);

  // Genera URLs firmadas temporales (10 min) para las imágenes privadas de la página actual.
  useEffect(() => {
    const filas = q.datos?.filas ?? [];
    const rutas = filas
      .map((s) => rutaDeReferencia(s.imagen_referencia_url))
      .filter((r): r is string => Boolean(r));
    if (!rutas.length) {
      setFirmadas({});
      return;
    }
    let activo = true;
    urlsFirmadas(rutas, 600)
      .then((m) => {
        if (activo) setFirmadas(m);
      })
      .catch(() => {
        if (activo) setFirmadas({});
      });
    return () => {
      activo = false;
    };
  }, [q.datos?.filas]);

  function urlFirmadaDe(s: SolicitudPersonalizada): string | null {
    const r = rutaDeReferencia(s.imagen_referencia_url);
    return r ? (firmadas[r] ?? null) : null;
  }

  return (
    <div>
      <EncabezadoAdmin
        titulo="Solicitudes personalizadas"
        texto="Pedidos de diseño recibidos desde el formulario público. Las imágenes de referencia provienen del bucket privado mediante URLs firmadas temporales."
        acciones={
          <Boton variante="secundario" tamano="sm" icono={<RefreshCw className="size-4" />} onClick={q.recargar}>
            Actualizar
          </Boton>
        }
      />

      <div className="tarjeta mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2">
          <label htmlFor="sol-tipo" className="text-sm font-medium text-stone-600">Tipo de cuadro:</label>
          <select
            id="sol-tipo"
            value={tipo}
            onChange={(e) => setTipo(e.target.value as TipoCuadro | '')}
            className="campo w-44"
          >
            <option value="">Todos</option>
            <option value="2D">2D</option>
            <option value="3D">3D</option>
            <option value="OTRO">Otro</option>
          </select>
        </div>
        <p className="inline-flex items-center gap-1.5 text-xs text-stone-500">
          <Lock className="size-3.5 text-oro-oscuro" /> Acceso privado con URL firmada de 10 minutos
        </p>
      </div>

      <div className="tarjeta overflow-hidden">
        {q.cargando ? (
          <Cargando texto="Cargando solicitudes…" />
        ) : q.error ? (
          <div className="p-6">
            <EstadoError mensaje={q.error} onReintentar={q.recargar} />
          </div>
        ) : !q.datos || q.datos.filas.length === 0 ? (
          <EstadoVacio
            titulo="No hay solicitudes registradas"
            texto="Cuando un cliente complete el formulario de cuadros personalizados aparecerá aquí."
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-sm">
                <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">N.º</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Descripción de la idea</th>
                    <th className="px-4 py-3">Referencia</th>
                    <th className="px-4 py-3">Fecha</th>
                    <th className="px-4 py-3 text-right">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {q.datos.filas.map((s) => {
                    const url = urlFirmadaDe(s);
                    return (
                      <tr key={s.id_solicitud} className="hover:bg-stone-50/70">
                        <td className="px-4 py-3 font-mono text-xs text-stone-500">#{s.id_solicitud}</td>
                        <td className="px-4 py-3">
                          <Insignia color={s.tipo_cuadro === '3D' ? 'oro' : s.tipo_cuadro === '2D' ? 'azul' : 'gris'}>
                            {s.tipo_cuadro}
                          </Insignia>
                        </td>
                        <td className="max-w-md px-4 py-3">
                          {s.texto_personalizado && (
                            <p className="truncate text-xs font-semibold text-oro-oscuro">«{s.texto_personalizado}»</p>
                          )}
                          <p className="text-stone-600">{recortar(s.descripcion, 100) || '—'}</p>
                        </td>
                        <td className="px-4 py-3">
                          {s.imagen_referencia_url ? (
                            url ? (
                              <button
                                type="button"
                                onClick={() => setDetalle(s)}
                                className="group relative block size-12 overflow-hidden rounded-lg border border-stone-200"
                                title="Ver referencia privada"
                              >
                                <img src={url} alt={`Referencia solicitud #${s.id_solicitud}`} className="size-full object-cover" />
                              </button>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-xs text-stone-400">
                                <ImageIcon className="size-4" /> Cargando…
                              </span>
                            )
                          ) : (
                            <span className="text-xs text-stone-400">Sin imagen</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-stone-500">{formatearFecha(s.fecha_solicitud)}</td>
                        <td className="px-4 py-3 text-right">
                          <Boton variante="fantasma" tamano="sm" icono={<Eye className="size-4" />} onClick={() => setDetalle(s)}>
                            Abrir
                          </Boton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginacion pagina={pagina} total={q.datos.total} porPagina={POR_PAGINA} onCambiar={setPagina} />
          </>
        )}
      </div>

      {/* Modal con vista completa */}
      <Modal
        abierto={Boolean(detalle)}
        onCerrar={() => setDetalle(null)}
        titulo={detalle ? `Solicitud personalizada #${detalle.id_solicitud}` : 'Solicitud'}
        ancho="lg"
      >
        {detalle && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-3 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <Insignia color="oro">Cuadro {detalle.tipo_cuadro}</Insignia>
                <span className="text-xs text-stone-500">{formatearFecha(detalle.fecha_solicitud)}</span>
              </div>
              {detalle.dimensiones && <Dato etiqueta="Dimensiones" valor={detalle.dimensiones} />}
              {detalle.colores && <Dato etiqueta="Colores solicitados" valor={detalle.colores} />}
              {detalle.texto_personalizado && <Dato etiqueta="Texto o nombre" valor={detalle.texto_personalizado} />}
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Descripción de la idea</p>
                <p className="mt-1 whitespace-pre-line rounded-xl bg-stone-50 p-3.5 text-stone-700">
                  {detalle.descripcion || '—'}
                </p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-stone-400">Imagen de referencia</p>
              {detalle.imagen_referencia_url ? (
                urlFirmadaDe(detalle) ? (
                  <div className="space-y-2">
                    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 p-2">
                      <img
                        src={urlFirmadaDe(detalle)!}
                        alt={`Referencia #${detalle.id_solicitud}`}
                        className="max-h-80 w-full rounded-xl object-contain"
                      />
                    </div>
                    <a
                      href={urlFirmadaDe(detalle)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-oro-oscuro hover:underline"
                    >
                      Abrir imagen original en pestaña nueva <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                ) : (
                  <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
                    Generando enlace firmado seguro…
                  </p>
                )
              ) : (
                <div className="flex h-48 flex-col items-center justify-center rounded-2xl border border-dashed border-stone-200 text-stone-400">
                  <ImageIcon className="size-8" />
                  <p className="mt-2 text-xs">El cliente no adjuntó imagen de referencia</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">{etiqueta}</p>
      <p className="mt-0.5 font-medium text-tinta">{valor || '—'}</p>
    </div>
  );
}
