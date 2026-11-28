-- =============================================================================
-- CONTADOR LIGERO Y SEGURO DE VISITAS (Bs. 0 · ~15 KB por año)
-- Instrucciones:
-- 1. Entra a tu proyecto en https://supabase.com/dashboard
-- 2. En el menú izquierdo abre "SQL Editor" -> "+ New query"
-- 3. Pega todo este bloque y pulsa "Run"
-- =============================================================================

create table if not exists public.visitas_diarias (
  fecha date primary key default (now() at time zone 'America/La_Paz')::date,
  visitantes integer not null default 0 check (visitantes >= 0),
  vistas integer not null default 0 check (vistas >= 0),
  actualizado_en timestamptz not null default now()
);

alter table public.visitas_diarias enable row level security;

-- Solo el administrador puede leer cuántas personas entraron
drop policy if exists "Lectura administrativa de visitas" on public.visitas_diarias;
create policy "Lectura administrativa de visitas"
  on public.visitas_diarias for select
  to authenticated
  using (public.es_administrador());

-- Función pública segura que suma 1 al día actual en hora de Bolivia (sin exponer datos ni llenar disco)
create or replace function public.registrar_visita(p_nuevo_visitante boolean default true)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_hoy date := (now() at time zone 'America/La_Paz')::date;
begin
  insert into public.visitas_diarias (fecha, visitantes, vistas, actualizado_en)
  values (
    v_hoy,
    case when coalesce(p_nuevo_visitante, true) then 1 else 0 end,
    1,
    now()
  )
  on conflict (fecha) do update
  set
    visitantes = public.visitas_diarias.visitantes + (case when coalesce(p_nuevo_visitante, true) then 1 else 0 end),
    vistas = public.visitas_diarias.vistas + 1,
    actualizado_en = now();
end;
$$;

revoke all on table public.visitas_diarias from anon;
grant select on table public.visitas_diarias to authenticated;
grant execute on function public.registrar_visita(boolean) to anon, authenticated;
