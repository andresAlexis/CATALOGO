import { useRef, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Layers,
  Lightbulb,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react';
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

const IDEAS_RAPIDAS = [
  { etiqueta: 'Regalo de pareja / aniversario', texto: 'Es para un regalo de pareja/aniversario, con fotos y nombres.' },
  { etiqueta: 'Profesión / graduación', texto: 'Quisiera temática de profesión o graduación personalizada.' },
  { etiqueta: 'Mascota', texto: 'Me gustaría un cuadro homenaje/retrato de mi mascota.' },
  { etiqueta: 'Familiar', texto: 'Quiero un recuerdo familiar especial con dedicatoria.' },
  { etiqueta: 'Anime / Autos / Música', texto: 'Busco un diseño temático (anime, autos o artista favorito).' },
];

const TIPOS_OPCIONES: {
  valor: TipoCuadro;
  titulo: string;
  subtitulo: string;
  acentoActivo: string;
  Icono: typeof Layers;
}[] = [
  {
    valor: '2D',
    titulo: '2D',
    subtitulo: 'Plano con vidrio',
    acentoActivo: 'border-esmeralda bg-esmeralda-claro/65 text-esmeralda-oscuro ring-2 ring-esmeralda/20',
    Icono: Layers,
  },
  {
    valor: '3D',
    titulo: '3D',
    subtitulo: 'Relieve + LED',
    acentoActivo: 'border-ambar bg-ambar-claro/75 text-oro-oscuro ring-2 ring-ambar/25',
    Icono: Lightbulb,
  },
  {
    valor: 'OTRO',
    titulo: 'Otro',
    subtitulo: 'Por definir',
    acentoActivo: 'border-coral bg-coral-claro/70 text-coral-oscuro ring-2 ring-coral/20',
    Icono: Sparkles,
  },
];

const MAX_DESCRIPCION = 1000;
type Paso = 'inactivo' | 'imagen' | 'registro' | 'whatsapp';

export default function PersonalizadosPage() {
  useTituloPagina('Cuadros personalizados');
  const { config } = useConfig();
  const { mostrar } = useToast();

  const [tipoCuadro, setTipoCuadro] = useState<TipoCuadro>('2D');
  const [descripcion, setDescripcion] = useState('');
  const [imagen, setImagen] = useState<File | null>(null);
  const [errorDesc, setErrorDesc] = useState<string | null>(null);
  const [paso, setPaso] = useState<Paso>('inactivo');
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [exito, setExito] = useState<{ id: number | null; url: string | null } | null>(null);

  const enviando = useRef(false);
  const waListo = whatsappConfigurado(config.whatsapp);

  const enlaceDirectoWhatsApp = waListo
    ? construirEnlaceWhatsApp(
        config.whatsapp,
        `Hola ${config.nombre_comercial}, quisiera cotizar un cuadro personalizado con una idea propia.`,
      )
    : null;

  function agregarIdeaRapida(frase: string) {
    setErrorDesc(null);
    setDescripcion((prev) => {
      const limpio = prev.trim();
      if (limpio.includes(frase)) return prev;
      const combinado = limpio ? `${limpio} ${frase}` : frase;
      return combinado.slice(0, MAX_DESCRIPCION);
    });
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
      {/* Encabezado artístico multicolor */}
      <section className="relative overflow-hidden bg-gradient-to-br from-tinta via-[#2b1d17] to-[#172826] text-white">
        <div className="pointer-events-none absolute -right-24 -top-24 size-80 animate-flotar rounded-full bg-coral/30 blur-3xl" />
        <div
          className="pointer-events-none absolute -bottom-24 left-10 size-72 animate-flotar rounded-full bg-ambar/25 blur-3xl"
          style={{ animationDelay: '-4s' }}
        />

        <div className="contenedor relative py-9 sm:py-14">
          <span className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-oro-claro ring-1 ring-white/15 backdrop-blur sm:text-xs">
            <Sparkles className="size-3.5 text-coral" /> Diseño a tu medida
          </span>
          <h1 className="max-w-2xl text-2xl font-semibold leading-snug sm:text-5xl">
            ¿Cómo prefieres pedir tu cuadro personalizado?
          </h1>
          <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-stone-200/90 sm:mt-4 sm:text-base">
            Si buscas un diseño que no se encuentra en el catálogo, puedes escribirnos directo por WhatsApp o llenar aquí mismo tu
            solicitud con imagen de referencia.
          </p>

          {/* Mini ruta visual de 3 pasos */}
          <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-stone-200 sm:mt-8 sm:gap-3">
            {[
              { n: '1', t: 'Cuéntanos tu idea', c: 'bg-coral text-white' },
              { n: '2', t: 'Coordinamos detalles', c: 'bg-ambar text-tinta' },
              { n: '3', t: 'Creamos tu cuadro', c: 'bg-esmeralda text-white' },
            ].map((p) => (
              <span
                key={p.n}
                className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 backdrop-blur"
              >
                <span className={`grid size-5 place-items-center rounded-full text-[11px] font-bold ${p.c}`}>
                  {p.n}
                </span>
                <span className="font-medium">{p.t}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Bloque 1 (WhatsApp directo) + Bloque 2 (Formulario integrado directamente) */}
      <section className="contenedor py-7 sm:py-12">
        <div className="mx-auto grid max-w-5xl items-start gap-5 lg:grid-cols-[0.88fr_1.12fr] lg:gap-7">
          {/* OPCIÓN 1: Directo por WhatsApp */}
          <div className="group tarjeta relative flex flex-col justify-between overflow-hidden border-emerald-200/90 bg-gradient-to-br from-white via-emerald-50/35 to-esmeralda-claro/40 p-5 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-marco sm:p-7 lg:sticky lg:top-24">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-whatsapp to-emerald-600 text-white shadow-sm shadow-whatsapp/30 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
                  <IconoWhatsApp className="size-6" />
                </span>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-semibold text-emerald-800">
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
                    'boton-destello w-full shadow-md shadow-whatsapp/25 hover:-translate-y-0.5',
                  )}
                >
                  <IconoWhatsApp className="size-5" /> Hablar por WhatsApp
                </a>
              ) : (
                <p className="text-xs text-amber-700">WhatsApp aún no configurado.</p>
              )}
            </div>
          </div>

          {/* OPCIÓN 2: Formulario directo integrado en la tarjeta */}
          <div
            id="formulario"
            className="tarjeta relative overflow-hidden border-oro/30 bg-gradient-to-br from-white via-lienzo/65 to-coral-claro/20 p-5 shadow-marco sm:p-8"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-oro via-ambar to-coral text-white shadow-sm shadow-oro/25">
                <ClipboardList className="size-6" />
              </span>
              <span className="rounded-full bg-coral-claro px-3 py-1 text-[11px] font-semibold text-coral-oscuro">
                Con foto de guía
              </span>
            </div>

            <h2 className="mt-4 text-xl font-semibold text-tinta sm:text-2xl">
              Cuéntanos tu idea aquí
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-stone-600">
              Elige el tipo de cuadro, escríbenos cómo lo imaginas y sube una foto de muestra si deseas.
            </p>

            <div className="my-5 h-px bg-gradient-to-r from-oro/35 via-stone-200 to-transparent" />

            {exito ? (
              <div
                className="rounded-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50/70 to-white p-6 text-center sm:p-8"
                role="status"
              >
                <CheckCircle2 className="mx-auto size-12 animate-latido text-emerald-500" />
                <h3 className="mt-3 text-xl font-semibold sm:text-2xl">Solicitud registrada</h3>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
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
                <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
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
              <form onSubmit={enviar} noValidate>
                <fieldset disabled={ocupado}>
                  <legend className="etiqueta">Tipo de cuadro</legend>
                  <div className="grid grid-cols-3 gap-2.5">
                    {TIPOS_OPCIONES.map(({ valor, titulo, subtitulo, acentoActivo, Icono }) => {
                      const activo = tipoCuadro === valor;
                      return (
                        <label
                          key={valor}
                          className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 px-3 py-3 text-center transition-all duration-200 active:scale-95 ${
                            activo
                              ? acentoActivo
                              : 'border-stone-200 bg-white text-tinta hover:border-stone-300 hover:bg-stone-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="tipo"
                            value={valor}
                            checked={activo}
                            onChange={() => setTipoCuadro(valor)}
                            className="sr-only"
                          />
                          <Icono className={`size-5 ${activo ? '' : 'text-stone-400'}`} />
                          <span className="font-display text-lg font-semibold leading-none">{titulo}</span>
                          <span className="text-[11px] opacity-80">{subtitulo}</span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="mt-5">
                  <label htmlFor="desc" className="etiqueta">
                    ¿Cómo te gustaría tu cuadro? *
                  </label>

                  {/* Etiquetas interactivas de inspiración rápida */}
                  <div className="mb-2.5 flex flex-wrap gap-1.5">
                    {IDEAS_RAPIDAS.map((idea) => (
                      <button
                        key={idea.etiqueta}
                        type="button"
                        disabled={ocupado}
                        onClick={() => agregarIdeaRapida(idea.texto)}
                        className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-tinta-2 transition hover:border-coral/50 hover:bg-coral-claro/60 hover:text-coral-oscuro active:scale-95"
                      >
                        <Plus className="size-3" /> {idea.etiqueta}
                      </button>
                    ))}
                  </div>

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

                <div className="mt-6 border-t border-stone-200/70 pt-5">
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
        </div>
      </section>
    </>
  );
}
