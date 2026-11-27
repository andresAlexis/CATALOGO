import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check, Copy, Database, Save } from 'lucide-react';
import { useConfig } from '@/contexts/ConfigContext';
import { useToast } from '@/contexts/ToastContext';
import { guardarConfiguracion } from '@/services/configuracion';
import { mensajeError } from '@/utils/errors';
import { whatsappConfigurado } from '@/utils/whatsapp';
import { Boton } from '@/components/ui/Boton';
import { EncabezadoAdmin } from '@/components/admin/ComponentesAdmin';
import type { ConfiguracionNegocio } from '@/types';

const SQL_PROPUESTA = `-- PROPUESTA OPCIONAL (ejecutar en el SQL Editor de Supabase SOLO si autoriza persistir la configuración en BD)
create table if not exists public.configuracion (
  id smallint primary key default 1 check (id = 1),
  nombre_comercial text not null default 'Cuadros Decorativos',
  whatsapp text not null default '',
  email text not null default '',
  telefono text not null default '',
  ubicacion text not null default '',
  horario text not null default '',
  mapa_url text not null default '',
  hero_titulo text not null default 'Cuadros que cuentan tu historia',
  hero_subtitulo text not null default 'Cuadros decorativos 2D, 3D y personalizados para dar vida a tus espacios.',
  contacto_mensaje text not null default '¿Tienes una idea o una consulta? Escríbenos por WhatsApp.',
  fecha_actualizacion timestamptz not null default now()
);

insert into public.configuracion (id) values (1) on conflict (id) do nothing;

alter table public.configuracion enable row level security;

create policy "Lectura publica de configuracion"
  on public.configuracion for select
  to anon, authenticated
  using (true);

create policy "Edicion administrativa de configuracion"
  on public.configuracion for update
  to authenticated
  using (public.es_administrador())
  with check (public.es_administrador());`;

export default function ConfiguracionAdminPage() {
  const { config, origen, recargar } = useConfig();
  const { mostrar } = useToast();
  const [form, setForm] = useState<ConfiguracionNegocio>(config);
  const [guardando, setGuardando] = useState(false);
  const [copiado, setCopiado] = useState<'env' | 'sql' | null>(null);
  const [mostrarSql, setMostrarSql] = useState(false);

  useEffect(() => setForm(config), [config]);

  const enTabla = origen === 'tabla';
  const bloqueEnv = [
    `VITE_NOMBRE_COMERCIAL=${form.nombre_comercial}`,
    `VITE_WHATSAPP_NUMERO=${form.whatsapp.replace(/\D/g, '')}`,
    `VITE_CONTACTO_EMAIL=${form.email}`,
    `VITE_CONTACTO_TELEFONO=${form.telefono}`,
    `VITE_UBICACION=${form.ubicacion}`,
    `VITE_HORARIO=${form.horario}`,
    `VITE_MAPA_URL=${form.mapa_url}`,
  ].join('\n');

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    if (!enTabla) return;
    const limpio = form.whatsapp.replace(/\D/g, '');
    if (limpio && !whatsappConfigurado(limpio)) {
      mostrar('El número de WhatsApp debe incluir el código de país sin "+" (8 a 15 dígitos, ej. 59170000000).', 'error');
      return;
    }
    setGuardando(true);
    try {
      await guardarConfiguracion({ ...form, whatsapp: limpio });
      await recargar();
      mostrar('Configuración guardada en Supabase.', 'exito');
    } catch (err) {
      mostrar(mensajeError(err), 'error');
    } finally {
      setGuardando(false);
    }
  }

  async function copiar(texto: string, tipo: 'env' | 'sql') {
    await navigator.clipboard.writeText(texto);
    setCopiado(tipo);
    mostrar('Copiado al portapapeles.', 'exito');
    setTimeout(() => setCopiado(null), 2500);
  }

  const set = (k: keyof ConfiguracionNegocio, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div>
      <EncabezadoAdmin
        titulo="Configuración comercial"
        texto="Datos visibles en el encabezado, contacto, portada y enlaces de WhatsApp."
      />

      {!enTabla && (
        <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div className="space-y-2">
              <p className="font-semibold">Modo variables de entorno activo (sin modificar la base de datos existente)</p>
              <p className="text-amber-900/90">
                La base de datos actual cuenta únicamente con las 5 tablas originales (<code>categorias</code>, <code>productos</code>,{' '}
                <code>solicitudes_personalizadas</code>, <code>consultas</code> y <code>administradores</code>). Siguiendo las reglas de
                infraestructura, <strong>no se creó ninguna tabla adicional sin autorización</strong>.
              </p>
              <p className="text-amber-900/90">
                Puedes definir estos valores gratis en <code>.env</code> / Cloudflare Pages usando el generador inferior, o si autorizas
                guardar y editar estos textos directamente desde este panel, revisa la propuesta técnica SQL incluida más abajo: en cuanto
                se cree <code>public.configuracion</code>, este formulario pasará automáticamente a modo editable en tiempo real.
              </p>
            </div>
          </div>
        </div>
      )}

      <form onSubmit={guardar} className="space-y-6">
        <section className="tarjeta space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold">Identidad y WhatsApp</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cfg-nombre" className="etiqueta">Nombre comercial</label>
              <input
                id="cfg-nombre"
                className="campo"
                value={form.nombre_comercial}
                onChange={(e) => set('nombre_comercial', e.target.value)}
              />
            </div>
            <div>
              <label htmlFor="cfg-wa" className="etiqueta">Número de WhatsApp (con código de país, sin +)</label>
              <input
                id="cfg-wa"
                className="campo"
                value={form.whatsapp}
                onChange={(e) => set('whatsapp', e.target.value)}
                placeholder="Ej.: 59170000000"
              />
              <p className="mt-1 text-xs text-stone-500">
                Estado actual:{' '}
                {whatsappConfigurado(form.whatsapp.replace(/\D/g, '')) ? (
                  <span className="font-semibold text-emerald-700">Formato válido (+{form.whatsapp.replace(/\D/g, '')})</span>
                ) : (
                  <span className="font-semibold text-amber-700">Pendiente de configurar</span>
                )}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cfg-tel" className="etiqueta">Teléfono visible (opcional)</label>
              <input id="cfg-tel" className="campo" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} />
            </div>
            <div>
              <label htmlFor="cfg-mail" className="etiqueta">Correo de contacto (opcional)</label>
              <input id="cfg-mail" type="email" className="campo" value={form.email} onChange={(e) => set('email', e.target.value)} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cfg-ubi" className="etiqueta">Ubicación / ciudad</label>
              <input id="cfg-ubi" className="campo" value={form.ubicacion} onChange={(e) => set('ubicacion', e.target.value)} />
            </div>
            <div>
              <label htmlFor="cfg-hor" className="etiqueta">Horario de atención</label>
              <input id="cfg-hor" className="campo" value={form.horario} onChange={(e) => set('horario', e.target.value)} />
            </div>
          </div>

          <div>
            <label htmlFor="cfg-mapa" className="etiqueta">Enlace a Google Maps (opcional)</label>
            <input
              id="cfg-mapa"
              type="url"
              className="campo"
              value={form.mapa_url}
              onChange={(e) => set('mapa_url', e.target.value)}
              placeholder="https://maps.google.com/..."
            />
          </div>
        </section>

        <section className="tarjeta space-y-4 p-6">
          <h2 className="font-display text-lg font-semibold">Textos principales del catálogo</h2>
          <div>
            <label htmlFor="cfg-ht" className="etiqueta">Título principal de portada</label>
            <input id="cfg-ht" className="campo" value={form.hero_titulo} onChange={(e) => set('hero_titulo', e.target.value)} />
          </div>
          <div>
            <label htmlFor="cfg-hs" className="etiqueta">Subtítulo de portada</label>
            <textarea
              id="cfg-hs"
              className="campo min-h-20"
              value={form.hero_subtitulo}
              onChange={(e) => set('hero_subtitulo', e.target.value)}
            />
          </div>
          <div>
            <label htmlFor="cfg-cm" className="etiqueta">Mensaje de la sección Contacto</label>
            <textarea
              id="cfg-cm"
              className="campo min-h-20"
              value={form.contacto_mensaje}
              onChange={(e) => set('contacto_mensaje', e.target.value)}
            />
          </div>

          {enTabla ? (
            <div className="flex justify-end pt-2">
              <Boton type="submit" icono={<Save className="size-4" />} cargando={guardando}>
                Guardar configuración
              </Boton>
            </div>
          ) : (
            <div className="rounded-xl bg-stone-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                  Variables listas para .env o Cloudflare Pages
                </p>
                <Boton
                  variante="secundario"
                  tamano="sm"
                  icono={copiado === 'env' ? <Check className="size-4" /> : <Copy className="size-4" />}
                  onClick={() => void copiar(bloqueEnv, 'env')}
                >
                  {copiado === 'env' ? 'Copiado' : 'Copiar variables'}
                </Boton>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-tinta p-3 text-xs text-stone-200">{bloqueEnv}</pre>
            </div>
          )}
        </section>
      </form>

      {!enTabla && (
        <section className="tarjeta mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Database className="size-5 text-oro-oscuro" />
              <div>
                <h2 className="font-display text-lg font-semibold">Propuesta opcional de tabla «configuracion»</h2>
                <p className="text-xs text-stone-500">
                  Solo si deseas editar los textos y el WhatsApp desde este panel sin tocar variables de entorno.
                </p>
              </div>
            </div>
            <Boton variante="secundario" tamano="sm" onClick={() => setMostrarSql((v) => !v)}>
              {mostrarSql ? 'Ocultar SQL propuesto' : 'Ver SQL propuesto'}
            </Boton>
          </div>
          {mostrarSql && (
            <div className="mt-4">
              <div className="mb-2 flex justify-end">
                <Boton
                  variante="secundario"
                  tamano="sm"
                  icono={copiado === 'sql' ? <Check className="size-4" /> : <Copy className="size-4" />}
                  onClick={() => void copiar(SQL_PROPUESTA, 'sql')}
                >
                  {copiado === 'sql' ? 'Copiado' : 'Copiar SQL'}
                </Boton>
              </div>
              <pre className="max-h-80 overflow-auto rounded-xl bg-tinta p-4 text-xs text-stone-200">{SQL_PROPUESTA}</pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
