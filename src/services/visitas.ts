import { supabase } from '@/lib/supabase';

export interface VisitaDiaria {
  fecha: string; // YYYY-MM-DD (hora de Bolivia)
  visitantes: number;
  vistas: number;
}

export interface ResumenVisitas {
  instalado: boolean;
  hoyVisitantes: number;
  hoyVistas: number;
  semanaVisitantes: number;
  mesVisitantes: number;
  totalVisitantes: number;
  totalVistas: number;
  historial: VisitaDiaria[];
}

const CLAVE_DIA_LOCAL = 'avg_visita_dia_v1';
const CLAVE_SESION = 'avg_visita_sesion_v1';

export const SQL_VISITAS = `create table if not exists public.visitas_diarias (
  fecha date primary key default (now() at time zone 'America/La_Paz')::date,
  visitantes integer not null default 0 check (visitantes >= 0),
  vistas integer not null default 0 check (vistas >= 0),
  actualizado_en timestamptz not null default now()
);

alter table public.visitas_diarias enable row level security;

drop policy if exists "Lectura administrativa de visitas" on public.visitas_diarias;
create policy "Lectura administrativa de visitas"
  on public.visitas_diarias for select
  to authenticated
  using (public.es_administrador());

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
grant execute on function public.registrar_visita(boolean) to anon, authenticated;`;

/** Fecha actual en zona horaria de Bolivia (YYYY-MM-DD). */
export function fechaHoyBolivia(): string {
  try {
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/La_Paz',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = partes.find((p) => p.type === 'year')?.value;
    const m = partes.find((p) => p.type === 'month')?.value;
    const d = partes.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Respaldo a fecha local del dispositivo
  }
  const ahora = new Date();
  return `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`;
}

function esBotProbable(): boolean {
  if (typeof navigator === 'undefined') return true;
  if (navigator.webdriver) return true;
  const ua = (navigator.userAgent || '').toLowerCase();
  return /bot|crawl|spider|slurp|whatsapp|facebookexternalhit|preview|headless/.test(ua);
}

/**
 * Registra silenciosamente la entrada de un visitante real en la tienda pública:
 * - No cuenta robots ni vistas previas de enlaces.
 * - No vuelve a dispararse mientras la pestaña siga abierta (evita inflar al navegar o recargar).
 * - Distingue si es la primera vez que esa persona entra en el día (`visitantes`) o una nueva sesión en el mismo día (`vistas`).
 */
export async function registrarEntradaSitio(): Promise<void> {
  if (typeof window === 'undefined' || esBotProbable()) return;
  try {
    if (window.sessionStorage.getItem(CLAVE_SESION) === '1') return;

    const hoy = fechaHoyBolivia();
    const ultimoDia = window.localStorage.getItem(CLAVE_DIA_LOCAL);
    const esNuevoHoy = ultimoDia !== hoy;

    const { error } = await supabase.rpc('registrar_visita', {
      p_nuevo_visitante: esNuevoHoy,
    });

    if (!error) {
      window.sessionStorage.setItem(CLAVE_SESION, '1');
      window.localStorage.setItem(CLAVE_DIA_LOCAL, hoy);
    }
  } catch {
    // Falla silenciosa para no afectar jamás la experiencia del visitante
  }
}

function inicioSemanaIso(fechaIso: string): string {
  const [y, m, d] = fechaIso.split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  const dia = fecha.getDay();
  const ajuste = dia === 0 ? -6 : 1 - dia;
  fecha.setDate(fecha.getDate() + ajuste);
  return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
}

/** Obtiene las métricas de visitas para el panel administrativo. Detecta si falta crear la tabla. */
export async function obtenerResumenVisitas(): Promise<ResumenVisitas> {
  const vacio: ResumenVisitas = {
    instalado: false,
    hoyVisitantes: 0,
    hoyVistas: 0,
    semanaVisitantes: 0,
    mesVisitantes: 0,
    totalVisitantes: 0,
    totalVistas: 0,
    historial: [],
  };

  const { data, error } = await supabase
    .from('visitas_diarias')
    .select('fecha, visitantes, vistas')
    .order('fecha', { ascending: true })
    .limit(400);

  if (error) {
    const msg = `${error.code ?? ''} ${error.message ?? ''}`.toLowerCase();
    if (
      error.code === '42P01' ||
      error.code === 'PGRST205' ||
      msg.includes('visitas_diarias') ||
      msg.includes('schema cache') ||
      msg.includes('does not exist')
    ) {
      return vacio;
    }
    throw error;
  }

  const filas = ((data ?? []) as VisitaDiaria[]).map((f) => ({
    fecha: String(f.fecha).slice(0, 10),
    visitantes: Number(f.visitantes) || 0,
    vistas: Number(f.vistas) || 0,
  }));

  const hoy = fechaHoyBolivia();
  const prefijoMes = hoy.slice(0, 7); // YYYY-MM
  const lunesSemana = inicioSemanaIso(hoy);

  let hoyVisitantes = 0;
  let hoyVistas = 0;
  let semanaVisitantes = 0;
  let mesVisitantes = 0;
  let totalVisitantes = 0;
  let totalVistas = 0;

  for (const f of filas) {
    totalVisitantes += f.visitantes;
    totalVistas += f.vistas;
    if (f.fecha === hoy) {
      hoyVisitantes += f.visitantes;
      hoyVistas += f.vistas;
    }
    if (f.fecha >= lunesSemana && f.fecha <= hoy) {
      semanaVisitantes += f.visitantes;
    }
    if (f.fecha.startsWith(prefijoMes)) {
      mesVisitantes += f.visitantes;
    }
  }

  return {
    instalado: true,
    hoyVisitantes,
    hoyVistas,
    semanaVisitantes,
    mesVisitantes,
    totalVisitantes,
    totalVistas,
    historial: filas,
  };
}
