-- =============================================================================
-- PROPUESTA OPCIONAL DE BASE DE DATOS: TABLA public.configuracion
-- IMPORTANTE: Este script NO fue ejecutado automáticamente para respetar la
-- infraestructura existente. Ejecútelo en el SQL Editor de Supabase únicamente
-- si autoriza almacenar y editar la configuración comercial desde /admin/configuracion.
-- =============================================================================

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
  with check (public.es_administrador());
