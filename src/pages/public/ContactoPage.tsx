import { Link } from 'react-router-dom';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useConfig } from '@/contexts/ConfigContext';
import { useTituloPagina } from '@/hooks/useTituloPagina';
import { construirEnlaceWhatsApp, formatearWhatsAppVisible, mensajeContacto, whatsappConfigurado } from '@/utils/whatsapp';
import { clasesBoton } from '@/components/ui/Boton';
import { IconoWhatsApp } from '@/components/ui/IconoWhatsApp';

export default function ContactoPage() {
  useTituloPagina('Contacto');
  const { config } = useConfig();
  const wa = whatsappConfigurado(config.whatsapp);

  const datos = [
    config.telefono && { icono: Phone, titulo: 'Teléfono', valor: config.telefono, href: `tel:${config.telefono.replace(/\s/g, '')}` },
    config.email && { icono: Mail, titulo: 'Correo electrónico', valor: config.email, href: `mailto:${config.email}` },
    config.ubicacion && { icono: MapPin, titulo: 'Ubicación', valor: config.ubicacion, href: config.mapa_url || undefined },
    config.horario && { icono: Clock, titulo: 'Horario de atención', valor: config.horario },
  ].filter(Boolean) as { icono: typeof Phone; titulo: string; valor: string; href?: string }[];

  return (
    <div className="contenedor py-12 lg:py-20">
      <div className="mx-auto max-w-3xl text-center">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-oro-oscuro">Contacto</p>
        <h1 className="text-4xl font-semibold sm:text-5xl">Hablemos de tu próximo cuadro</h1>
        <p className="mt-4 text-lg text-stone-500">{config.contacto_mensaje}</p>
      </div>

      <div className="mx-auto mt-12 grid max-w-5xl gap-6 lg:grid-cols-[1.2fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl bg-tinta p-8 text-white sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-16 size-64 rounded-full bg-whatsapp/25 blur-3xl" />
          <div className="relative">
            <span className="grid size-14 place-items-center rounded-2xl bg-whatsapp text-white">
              <IconoWhatsApp className="size-7" />
            </span>
            <h2 className="mt-6 text-2xl font-semibold sm:text-3xl">WhatsApp</h2>
            {wa ? (
              <>
                <p className="mt-3 text-stone-300">
                  Es nuestro canal principal. Te responderemos con precios, disponibilidad y detalles de elaboración.
                </p>
                <p className="mt-4 text-xl font-semibold text-oro-claro">{formatearWhatsAppVisible(config.whatsapp)}</p>
                <a
                  href={construirEnlaceWhatsApp(config.whatsapp, mensajeContacto(config.nombre_comercial))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={clasesBoton('whatsapp', 'lg', 'mt-8 w-full sm:w-auto')}
                >
                  <IconoWhatsApp /> Abrir WhatsApp
                </a>
                <p className="mt-3 text-xs text-stone-400">Se abrirá WhatsApp con un mensaje listo para que confirmes el envío.</p>
              </>
            ) : (
              <p className="mt-3 text-stone-300">
                Nuestro número de WhatsApp se publicará muy pronto. Mientras tanto, puedes registrar tu idea en el formulario de
                cuadros personalizados.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {datos.length > 0 ? (
            datos.map(({ icono: Icono, titulo, valor, href }) => (
              <div key={titulo} className="tarjeta flex items-start gap-4 p-5">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-lienzo-2 text-oro-oscuro">
                  <Icono className="size-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{titulo}</p>
                  {href ? (
                    <a href={href} target={href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="break-words text-stone-600 hover:text-oro-oscuro">
                      {valor}
                    </a>
                  ) : (
                    <p className="break-words text-stone-600">{valor}</p>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className="tarjeta flex h-full flex-col items-start justify-center gap-3 p-6">
              <MessageCircle className="size-6 text-oro" />
              <p className="text-sm text-stone-600">La información comercial adicional (dirección, horario y otros medios) se publicará próximamente.</p>
            </div>
          )}
          <div className="tarjeta p-5">
            <p className="text-sm font-semibold">¿Buscas algo único?</p>
            <p className="mt-1 text-sm text-stone-500">Describe tu idea y adjunta una imagen de referencia.</p>
            <Link to="/personalizados" className={clasesBoton('oro', 'sm', 'mt-4')}>Solicitar cuadro personalizado</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
