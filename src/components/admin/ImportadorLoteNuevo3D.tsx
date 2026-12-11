import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Images, Sparkles, UploadCloud } from 'lucide-react';
import { crearProducto } from '@/services/productos';
import { subirImagenPublica } from '@/services/storage';
import { mensajeError } from '@/utils/errors';
import { normalizar } from '@/utils/format';
import { serializarImagenesProducto } from '@/utils/imagenesProducto';
import { Boton } from '@/components/ui/Boton';
import type { Categoria, Producto } from '@/types';

const FICHA_3D = [
  '💡 Cuadro 3D con relieve en capas e iluminación LED cálida integrada.',
  '• Caja profunda de madera MDF con vidrio protector frontal',
  '• Personalizable con nombres, fotos, dedicatoria o temática especial',
].join('\n');

interface ItemNuevo3D {
  archivos: string[];
  nombre: string;
  resumen: string;
  destacado: boolean;
}

const LOTE_NUEVO_3D: ItemNuevo3D[] = [
  {
    archivos: ['/lote3d_nuevo/p1_02_frente.jpg', '/lote3d_nuevo/p1_01_led.jpg'],
    nombre: 'Cuadro 3D Día del Minero con Letras de Fotos',
    resumen:
      'Homenaje personalizado para el Día del Minero con nombre en relieve 3D relleno de fotografías, emblema temático, retrato especial y carta dedicada en marco negro.',
    destacado: true,
  },
  {
    archivos: ['/lote3d_nuevo/p2_01_led.jpg', '/lote3d_nuevo/p2_02_frente.jpg'],
    nombre: 'Cuadro 3D Graduación & Promoción Elegante Dorado',
    resumen:
      'Elegante cuadro conmemorativo de graduación y promoción en tonos dorados con birrete, diploma y libros en relieve 3D, retrato central, galería de etapas y placa de valores.',
    destacado: true,
  },
  {
    archivos: ['/lote3d_nuevo/p3_01_led.jpg', '/lote3d_nuevo/p3_02_frente.jpg'],
    nombre: 'Cuadro 3D Mi Graduación Vertical con Luz Cálida',
    resumen:
      'Diseño vertical de graduación en relieve 3D con retrato del graduado, birrete, diplomas, traje académico, medalla y mensajes de felicitación en marco tono madera.',
    destacado: false,
  },
  {
    archivos: ['/lote3d_nuevo/p4_01_led.jpg'],
    nombre: 'Cuadro 3D Día del Minero Estilo Chibi Iluminado',
    resumen:
      'Creativo diseño 3D para el Día del Minero con personaje ilustrado estilo chibi en relieve, nombre personalizado en gran formato y pergamino con dedicatoria en marco negro.',
    destacado: false,
  },
  {
    archivos: ['/lote3d_nuevo/p5_01_led.jpg'],
    nombre: 'Cuadro 3D Promoción Infantil «Mis Primeras Etapas»',
    resumen:
      'Tierno recuerdo de promoción infantil en relieve 3D con recorrido fotográfico («Mi primer día», «Mis primeros pasos», «Mi etapa inicial»), retrato de graduación, osito y globo aerostático en marco blanco.',
    destacado: false,
  },
];

interface Props {
  categorias: Categoria[];
  productosActuales: Producto[];
  onCompletado: () => void;
}

export function ImportadorLoteNuevo3D({ categorias, productosActuales, onCompletado }: Props) {
  const [subiendo, setSubiendo] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [finalizado, setFinalizado] = useState(false);
  const enCursoRef = useRef(false);

  const categoria3D = useMemo(
    () => categorias.find((c) => normalizar(c.nombre).includes('3d')) ?? null,
    [categorias],
  );

  const pendientes = useMemo(() => {
    const nombresExistentes = new Set(productosActuales.map((p) => normalizar(p.nombre)));
    return LOTE_NUEVO_3D.filter((item) => !nombresExistentes.has(normalizar(item.nombre)));
  }, [productosActuales]);

  if (!categoria3D || (pendientes.length === 0 && !finalizado)) {
    return null;
  }

  async function publicarLote() {
    if (!categoria3D || enCursoRef.current || pendientes.length === 0) return;
    enCursoRef.current = true;
    setSubiendo(true);
    setError(null);
    setProgreso(0);

    try {
      let completados = 0;
      for (const item of pendientes) {
        const urlsSubidas: string[] = [];
        for (let i = 0; i < item.archivos.length; i++) {
          const rutaLocal = item.archivos[i];
          const respuesta = await fetch(rutaLocal);
          if (!respuesta.ok) {
            throw new Error(`No se encontró la imagen preparada (${rutaLocal}).`);
          }
          const blob = await respuesta.blob();
          const archivo = new File([blob], `cuadro-3d-lote-${Date.now()}-${i + 1}.jpg`, {
            type: 'image/jpeg',
          });
          const subida = await subirImagenPublica(archivo, 'productos');
          urlsSubidas.push(subida.url);
        }

        await crearProducto({
          nombre: item.nombre,
          id_categoria: categoria3D.id_categoria,
          descripcion: `${item.resumen}\n\n${FICHA_3D}`,
          imagen_url: serializarImagenesProducto(urlsSubidas),
          precio_especial: null,
          destacado: item.destacado,
          estado: true,
        });

        completados += 1;
        setProgreso(completados);
      }

      setFinalizado(true);
      onCompletado();
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setSubiendo(false);
      enCursoRef.current = false;
    }
  }

  return (
    <section className="mb-5 overflow-hidden rounded-2xl border border-ambar/45 bg-gradient-to-br from-ambar-claro/70 via-white to-orange-50/50 p-4 shadow-sm sm:p-5">
      {finalizado ? (
        <div className="flex items-center gap-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />
          <span>
            ¡Listo! Los 5 nuevos Cuadros 3D (con sus galerías de 2 fotos agrupadas) ya quedaron guardados en Supabase y publicados en tu catálogo.
          </span>
        </div>
      ) : (
        <>
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-ambar px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-tinta">
                <Sparkles className="size-3" /> Lote nuevo listo para publicar
              </span>
              <h2 className="mt-1.5 font-display text-lg font-semibold text-tinta sm:text-xl">
                {pendientes.length} nuevos {categoria3D.nombre} preparados (8 fotos enderezadas y agrupadas)
              </h2>
              <p className="mt-0.5 text-xs text-stone-600 sm:text-sm">
                3 diseños incluyen galería de <strong>2 fotos</strong> (con luz LED + detalle frontal) y 2 diseños incluyen foto individual recortada. Todos tomarán el precio de <strong>{categoria3D.nombre}</strong>.
              </p>
            </div>

            <Boton
              variante="oro"
              cargando={subiendo}
              icono={<UploadCloud className="size-4" />}
              onClick={() => void publicarLote()}
              className="shrink-0"
            >
              {subiendo
                ? `Subiendo ${progreso}/${pendientes.length}…`
                : `Publicar los ${pendientes.length} cuadros 3D ahora`}
            </Boton>
          </div>

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {pendientes.map((item) => (
              <div
                key={item.nombre}
                className="flex items-center gap-2.5 rounded-xl border border-stone-200/80 bg-white/95 p-2 shadow-2xs sm:flex-col sm:items-stretch"
              >
                <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-stone-100 sm:aspect-[4/3] sm:size-auto">
                  <img src={item.archivos[0]} alt={item.nombre} className="size-full object-cover" />
                  {item.archivos.length > 1 && (
                    <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/75 px-2 py-0.5 text-[10px] font-bold text-oro-claro">
                      <Images className="size-3" /> {item.archivos.length} fotos
                    </span>
                  )}
                </div>
                <p className="line-clamp-2 text-xs font-semibold leading-snug text-tinta">
                  {item.nombre}
                </p>
              </div>
            ))}
          </div>

          {error && (
            <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
