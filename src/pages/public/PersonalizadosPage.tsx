import { useRef, useState, type FormEvent } from 'react';
import { CheckCircle2, ChevronDown, ClipboardList, RotateCcw, Send } from 'lucide-react';
import { useConfig } from '@/contexts/ConfigContext';
import { useToast } from '@/contexts/ToastContext';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { registrarSolicitud } from '@/services/solicitudes';
import { intentarEliminarReferencia, subirReferencia } from '@/services/storage';
import { mensajeError } from '@/utils/errors';
import {
  cerrarVentana,
  construirEnlaceWhatsApp,
  dirigirVentana,
  mensajeSolicitud,
  prepararVentana,
  whatsappConfigurado,
} from '@/utils/whatsapp';
import { Boton, clasesBoton } from '@/components/ui/Boton';
import { SelectorImagen } from '@/components/ui/SelectorImagen';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';
import type { NuevaSolicitud, TipoCuadro } from '@/types';

const VACIO: NuevaSolicitud = {
  tipo_cuadro: '2D',
  dimensiones: '',
  colores: '',
  texto_personalizado: '',
  descripcion: '',
};

const MAX_DESCRIPCION = 1000;
type Paso = 'inactivo' | 'imagen' | 'registro' | 'whatsapp';

export default function PersonalizadosPage() {
  useTituloPagina('Cuadros personalizados');
  const { config } = useConfig();
  const { mostrar } = useToast();

  const [mostrarSistema, setMostrarSistema] = useState(false);
  const [tipoCuadro, setTipoCuadro] = useState<TipoCuadro>('2D');
  const [descripcion, setDescripcion] = useState('');
  const [imagen, setImagen] = useState<File | null>(null);
  const [errorDesc, setErrorDesc] = useState<string | null>(null);
  const [paso, setPaso] = useState<Paso>('inactivo');
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [exito, setExito] = useState<{ id: number | null; url: string | null } | null>(null);

  const enviando = useRef(false);
  const formRef = useRef<HTMLDivElement>(null);
  const waListo = whatsappConfigurado(config.whatsapp);

  const enlaceDirectoWhatsApp = waListo
    ? construirEnlaceWhatsApp(
        config.whatsapp,
        `Hola ${config.nombre_comercial}, quisiera cotizar un cuadro personalizado con una idea propia.`,
      )
    : null;

  function abrirFormularioSistema() {
    setMostrarSistema(true);
    setExito(null);
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  }

  async function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (enviando.current) return;
    setErrorEnvio(null);

    const texto = descripcion.trim();
    if (!texto) {
      setErrorDesc('Cuéntanos brevemente tu idea para el cuadro.');
      return;
    }
    if (texto.length < 6) {
      setErrorDesc('Escribe un poquito más de detalle (mínimo 6 caracteres).');
      return;
    }
    if (texto.length > MAX_DESCRIPCION) {
      setErrorDesc(`Máximo ${MAX_DESCRIPCION} caracteres.`);
      return;
    }
    setErrorDesc(null);

    const datosEnvio: NuevaSolicitud = {
      ...VACIO,
      tipo_cuadro: tipoCuadro,
      descripcion: texto,
    };

    enviando.current = true;
    const ventana = waListo ? prepararVentana() : null;
    let ruta: string | null = null;

    try {
      if (imagen) {
        setPaso('imagen');
        try {
          ruta = await subirReferencia(imagen);
        } catch (err) {
          throw new Error(`No se pudo subir la imagen de referencia: ${mensajeError(err)}`);
        }
      }

      setPaso('registro');
      let id: number | null;
      try {
        id = await registrarSolicitud(datosEnvio, ruta);
      } catch (err) {
        if (ruta) await intentarEliminarReferencia(ruta);
        throw new Error(`No se pudo registrar la solicitud: ${mensajeError(err)}`);
      }

      const resumen = mensajeSolicitud(datosEnvio, config.nombre_comercial, id, Boolean(ruta));
      let url: string | null = null;
      if (waListo) {
        setPaso('whatsapp');
        url = construirEnlaceWhatsApp(config.whatsapp, resumen);
        dirigirVentana(ventana, url);
      }

      setExito({ id, url });
      setDescripcion('');
      setImagen(null);
    } catch (err) {
      cerrarVentana(ventana);
      setErrorEnvio((err as Error).message);
      mostrar((err as Error).message, 'error');
    } finally {
      enviando.current = false;
      setPaso('inactivo');
    }
  }

  const ocupado = paso !== 'inactivo';
  const textoPaso: Record<Paso, string> = {
    inactivo: 'Enviar solicitud',
    imagen: 'Subiendo imagen…',
    registro: 'Registrando solicitud…',
    whatsapp: 'Abriendo WhatsApp…',
  };

  return (
    <>
      {/* Encabezado */}
      <section className="relative overflow-hidden bg-tinta text-white">
        <div className="pointer-events-none absolute -right-28 -top-28 size-80 rounded-full bg-oro/25 blur-3xl" />
        <div className="contenedor relative py-9 sm:py-14">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-oro-claro sm:text-xs">
            Diseño a tu medida
          </p>
          <h1 className="max-w-2xl text-2xl font-semibold leading-snug sm:text-5xl">
            ¿Cómo prefieres pedir tu cuadro personalizado?
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-stone-300 sm:mt-4 sm:text-base">
            Si buscas un diseño que no se encuentra en el catálogo, elige la forma que te resulte más cómoda: hablar directo por
            WhatsApp o dejar tu solicitud con foto de referencia aquí en el sistema.
          </p>
        </div>
      </section>

      {/* Selector de las 2 modalidades: Directo por WhatsApp vs Por el sistema */}
      <section className="contenedor py-7 sm:py-12">
        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-2 sm:gap-6">
          {/* OPCIÓN 1: Directo por WhatsApp */}
          <div className="tarjeta flex flex-col justify-between border-emerald-200/80 bg-gradient-to-b from-white to-emerald-50/35 p-5 shadow-sm sm:p-7">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-12 place-items-center rounded-2xl bg-whatsapp text-white shadow-sm shadow-whatsapp/30">
                  <IconoWhatsApp className="size-6" />
                </span>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                  Rápido y directo
                </span>
              </div>

              <h2 className="mt-4 text-xl font-semibold text-tinta sm:text-2xl">
                Pedir directo por WhatsApp
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Ideal si prefieres conversar directamente con nosotros, mandarnos tus fotos por el chat y acordar todos los
                detalles sin llenar formularios.
              </p>
            </div>

            <div className="mt-6">
              {enlaceDirectoWhatsApp ? (
                <a
                  href={enlaceDirectoWhatsApp}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={clasesBoton(
                    'whatsapp',
                    'lg',
                    'boton-destello w-full shadow-md shadow-whatsapp/25 active:scale-[0.985]',
                  )}
                >
                  <IconoWhatsApp className="size-5" /> Hablar por WhatsApp
                </a>
              ) : (
                <p className="text-xs text-amber-700">WhatsApp aún no configurado.</p>
              )}
            </div>
          </div>

          {/* OPCIÓN 2: Por el sistema */}
          <div
            className={`tarjeta flex flex-col justify-between p-5 transition sm:p-7 ${
              mostrarSistema ? 'ring-2 ring-oro bg-lienzo/60' : 'hover:border-oro/50'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-12 place-items-center rounded-2xl bg-lienzo-2 text-oro-oscuro">
                  <ClipboardList className="size-6" />
                </span>
                <span className="rounded-full bg-lienzo-2 px-2.5 py-0.5 text-[11px] font-semibold text-oro-oscuro">
                  Con foto de guía
                </span>
              </div>

              <h2 className="mt-4 text-xl font-semibold text-tinta sm:text-2xl">
                Pedir mediante el sistema
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                Deja registrada tu idea y sube una imagen de referencia en un formulario breve para que revisemos tu pedido y
                continuemos por WhatsApp.
              </p>
            </div>

            <div className="mt-6">
              <Boton
                variante={mostrarSistema ? 'oro' : 'primario'}
                tamano="lg"
                className="w-full active:scale-[0.985]"
                icono={<ChevronDown className={`size-4 transition duration-300 ${mostrarSistema ? 'rotate-180' : ''}`} />}
                onClick={() => (mostrarSistema ? setMostrarSistema(false) : abrirFormularioSistema())}
              >
                {mostrarSistema ? 'Ocultar formulario' : 'Usar el sistema'}
              </Boton>
            </div>
          </div>
        </div>

        {/* Formulario simplificado del sistema (sin Dimensiones, Colores ni Texto extra) */}
        {mostrarSistema && (
          <div ref={formRef} id="formulario" className="mx-auto mt-6 max-w-2xl scroll-mt-24 animate-aparecer sm:mt-8">
            {exito ? (
              <div className="tarjeta p-6 text-center sm:p-10" role="status">
                <CheckCircle2 className="mx-auto size-12 text-emerald-500" />
                <h2 className="mt-3 text-2xl font-semibold sm:text-3xl">Solicitud registrada</h2>
                <p className="mt-2.5 text-sm leading-relaxed text-stone-600 sm:text-base">
                  {exito.id ? (
                    <>Tu solicitud <strong>N.º {exito.id}</strong> quedó guardada. </>
                  ) : (
                    <>Tu solicitud quedó guardada. </>
                  )}
                  {exito.url && (
                    <>
                      Abrimos WhatsApp con tu resumen: <strong>recuerda confirmar el envío del mensaje</strong> en la aplicación.
                    </>
                  )}
                </p>
                <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
                  {exito.url && (
                    <a href={exito.url} target="_blank" rel="noopener noreferrer" className={clasesBoton('whatsapp', 'lg')}>
                      <IconoWhatsApp /> Abrir WhatsApp nuevamente
                    </a>
                  )}
                  <Boton variante="secundario" tamano="lg" icono={<RotateCcw className="size-4" />} onClick={() => setExito(null)}>
                    Nueva solicitud
                  </Boton>
                </div>
              </div>
            ) : (
              <form onSubmit={enviar} noValidate className="tarjeta p-5 sm:p-8">
                <h3 className="text-xl font-semibold sm:text-2xl">Cuéntanos tu idea</h3>
                <p className="mt-1 text-xs text-stone-500 sm:text-sm">
                  Solo necesitamos saber el tipo de cuadro, tu idea y, si deseas, una foto de referencia.
                </p>

                <fieldset className="mt-5" disabled={ocupado}>
                  <legend className="etiqueta">Tipo de cuadro</legend>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['2D', '3D', 'OTRO'] as TipoCuadro[]).map((t) => (
                      <label
                        key={t}
                        className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl border-2 px-3 py-3 text-center transition ${
                          tipoCuadro === t ? 'border-oro bg-oro-claro/25' : 'border-stone-200 hover:border-stone-300'
                        }`}
                      >
                        <input
                          type="radio"
                          name="tipo"
                          value={t}
                          checked={tipoCuadro === t}
                          onChange={() => setTipoCuadro(t)}
                          className="sr-only"
                        />
                        <span className="font-display text-lg font-semibold">{t === 'OTRO' ? 'Otro' : t}</span>
                        <span className="text-[11px] text-stone-500">
                          {t === '2D' ? 'Plano' : t === '3D' ? 'Con relieve' : 'Por definir'}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="mt-5">
                  <label htmlFor="desc" className="etiqueta">
                    ¿Cómo te gustaría tu cuadro? *
                  </label>
                  <textarea
                    id="desc"
                    className="campo min-h-28 resize-y"
                    value={descripcion}
                    maxLength={MAX_DESCRIPCION}
                    onChange={(e) => {
                      setDescripcion(e.target.value);
                      if (errorDesc) setErrorDesc(null);
                    }}
                    placeholder="Describe tu idea, temática, ocasión o cualquier detalle importante…"
                    disabled={ocupado}
                    aria-invalid={Boolean(errorDesc)}
                  />
                  <div className="mt-1 flex items-center justify-between gap-2">
                    {errorDesc ? (
                      <p className="text-xs text-red-600">{errorDesc}</p>
                    ) : (
                      <span />
                    )}
                    <p className="text-xs text-stone-400">
                      {descripcion.length}/{MAX_DESCRIPCION}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <SelectorImagen
                    etiqueta="Imagen de referencia (opcional)"
                    archivo={imagen}
                    onCambio={setImagen}
                    disabled={ocupado}
                    ayuda="Se guarda de forma privada únicamente para revisar tu pedido."
                  />
                </div>

                {errorEnvio && (
                  <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                    {errorEnvio}
                  </div>
                )}

                <div className="mt-6 border-t border-stone-100 pt-5">
                  <Boton
                    type="submit"
                    variante="whatsapp"
                    tamano="lg"
                    cargando={ocupado}
                    icono={<Send className="size-4" />}
                    className="boton-destello w-full"
                  >
                    {textoPaso[paso]}
                  </Boton>
                  <p className="mt-2.5 text-center text-xs text-stone-400">
                    Se guardará tu pedido y se abrirá WhatsApp para que confirmes el envío.
                  </p>
                </div>
              </form>
            )}
          </div>
        )}
      </section>
    </>
  );
}
