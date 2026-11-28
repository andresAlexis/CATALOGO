import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronRight, Heart, Menu, X } from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useConfig } from '@/contexts/ConfigContext';
import { useFavoritos } from '@/hooks/useFavoritos';
import { esCategoriaPersonalizada } from '@/utils/format';
import { LogoMarca } from '@/components/ui/LogoMarca';

export interface EnlaceNav {
  a: string;
  texto: string;
  acento: string;
}

function acentoDeEnlace(texto: string): string {
  const t = texto.toLowerCase();
  if (t.includes('3d')) return 'bg-ambar';
  if (t.includes('2d')) return 'bg-esmeralda';
  if (t.includes('personal')) return 'bg-coral';
  return 'bg-oro';
}

export function useEnlacesNavegacion(): EnlaceNav[] {
  const { categorias } = useCatalogo();
  const enlaces: EnlaceNav[] = [{ a: '/', texto: 'Inicio', acento: 'bg-oro' }];

  categorias
    .filter((c) => !esCategoriaPersonalizada(c.nombre))
    .forEach((c) =>
      enlaces.push({
        a: `/catalogo?categoria=${c.id_categoria}`,
        texto: c.nombre,
        acento: acentoDeEnlace(c.nombre),
      }),
    );

  enlaces.push({ a: '/personalizados', texto: 'Personalizados', acento: 'bg-coral' });
  return enlaces;
}

export function Encabezado() {
  const { config } = useConfig();
  const enlaces = useEnlacesNavegacion();
  const { totalFavoritos } = useFavoritos();
  const [abierto, setAbierto] = useState(false);
  const [scroll, setScroll] = useState(false);
  const [progreso, setProgreso] = useState(0);
  const loc = useLocation();

  useEffect(() => setAbierto(false), [loc.pathname, loc.search]);
  useEffect(() => {
    const f = () => {
      const y = window.scrollY;
      setScroll(y > 8);
      const altoTotal = document.documentElement.scrollHeight - window.innerHeight;
      setProgreso(altoTotal > 20 ? Math.min(100, Math.max(0, (y / altoTotal) * 100)) : 0);
    };
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, [loc.pathname]);

  const activo = (a: string) => {
    const [ruta, qs] = a.split('?');
    if (qs) return loc.pathname === ruta && loc.search === `?${qs}`;
    return ruta === '/' ? loc.pathname === '/' : loc.pathname.startsWith(ruta);
  };

  const enFavoritos = loc.pathname === '/catalogo' && loc.search.includes('favoritos=1');

  return (
    <>
      <header
        className={`sticky top-0 z-50 border-b transition-all duration-300 ${
          scroll || abierto
            ? 'border-stone-200/90 bg-lienzo/95 shadow-sm backdrop-blur-md'
            : 'border-transparent bg-lienzo/85 backdrop-blur-sm'
        }`}
      >
        <div className="contenedor relative flex h-16 items-center justify-between gap-3 lg:h-20">
          <Link
            to="/"
            className="group flex items-center transition duration-200 active:scale-95"
            aria-label={`${config.nombre_comercial} - inicio`}
          >
            <LogoMarca
              nombre={config.nombre_comercial}
              className="h-10 transition duration-300 group-hover:scale-[1.03] sm:h-12"
            />
          </Link>

          {/* Navegación escritorio */}
          <nav className="hidden items-center gap-1.5 lg:flex" aria-label="Navegación principal">
            {enlaces.map((e) => {
              const esActivo = activo(e.a) && !enFavoritos;
              return (
                <NavLink
                  key={e.a}
                  to={e.a}
                  className={`group inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all duration-200 ${
                    esActivo
                      ? 'bg-gradient-to-r from-tinta to-stone-800 text-white shadow-sm'
                      : 'text-tinta-2 hover:bg-white hover:text-tinta hover:shadow-2xs'
                  }`}
                >
                  <span
                    className={`size-1.5 rounded-full transition-transform duration-200 ${e.acento} ${
                      esActivo ? 'scale-125 ring-2 ring-white/30' : 'opacity-70 group-hover:scale-125 group-hover:opacity-100'
                    }`}
                  />
                  {e.texto}
                </NavLink>
              );
            })}

            {totalFavoritos > 0 && (
              <Link
                to="/catalogo?favoritos=1"
                className={`ml-1 inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-all duration-200 ${
                  enFavoritos
                    ? 'bg-coral text-white shadow-sm'
                    : 'bg-coral-claro text-coral-oscuro ring-1 ring-coral/25 hover:bg-coral hover:text-white'
                }`}
                aria-label={`Ver mis ${totalFavoritos} cuadros favoritos`}
              >
                <Heart className="size-3.5 fill-current animate-latido" />
                <span>Favoritos</span>
                <span className="rounded-full bg-white/25 px-1.5 py-0.2 text-[11px] font-bold">
                  {totalFavoritos}
                </span>
              </Link>
            )}
          </nav>

          {/* Acciones móvil: acceso rápido a favoritos + botón menú */}
          <div className="flex items-center gap-2 lg:hidden">
            {totalFavoritos > 0 && (
              <Link
                to="/catalogo?favoritos=1"
                aria-label={`Ver mis ${totalFavoritos} cuadros favoritos`}
                className={`relative inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-bold shadow-2xs transition active:scale-95 ${
                  enFavoritos
                    ? 'border-coral bg-coral text-white'
                    : 'border-coral/30 bg-coral-claro/85 text-coral-oscuro'
                }`}
              >
                <Heart className="size-4 fill-current animate-latido" />
                <span>{totalFavoritos}</span>
              </Link>
            )}

            <button
              type="button"
              className={`grid size-10 place-items-center rounded-xl border transition-all duration-200 active:scale-95 ${
                abierto
                  ? 'border-tinta bg-tinta text-white shadow-sm'
                  : 'border-stone-200/90 bg-white/90 text-tinta shadow-2xs hover:border-oro/50'
              }`}
              onClick={() => setAbierto((v) => !v)}
              aria-expanded={abierto}
              aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
            >
              {abierto ? (
                <X className="size-5 rotate-0 transition-transform duration-200" />
              ) : (
                <Menu className="size-5 transition-transform duration-200" />
              )}
            </button>
          </div>

          {/* Menú desplegable flotante y colorido para celulares */}
          {abierto && (
            <nav
              aria-label="Navegación móvil"
              className="absolute right-4 top-[calc(100%+8px)] z-50 w-60 animate-aparecer overflow-hidden rounded-2xl border border-stone-200/90 bg-white/98 p-2 shadow-2xl backdrop-blur-md lg:hidden"
            >
              <ul className="space-y-1">
                {enlaces.map((e, idx) => {
                  const esActivo = activo(e.a) && !enFavoritos;
                  return (
                    <li
                      key={e.a}
                      className="animate-aparecer"
                      style={{ animationDelay: `${idx * 35}ms` }}
                    >
                      <NavLink
                        to={e.a}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition-all ${
                          esActivo
                            ? 'bg-gradient-to-r from-lienzo-2 to-amber-50/70 font-semibold text-tinta ring-1 ring-oro/25'
                            : 'font-medium text-tinta-2 hover:bg-stone-100/80 active:bg-stone-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`size-2 rounded-full ${e.acento} ${
                              esActivo ? 'scale-125 ring-2 ring-oro/30' : 'opacity-75'
                            }`}
                          />
                          {e.texto}
                        </span>
                        <ChevronRight
                          className={`size-4 transition-transform ${
                            esActivo ? 'translate-x-0.5 text-oro-oscuro' : 'text-stone-300'
                          }`}
                        />
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>

        {/* Barra sutil de progreso de lectura multicolor */}
        <div className="h-[2.5px] w-full bg-transparent" aria-hidden="true">
          <div
            className="h-full bg-gradient-to-r from-esmeralda via-oro to-coral transition-[width] duration-150 ease-out"
            style={{ width: `${progreso}%`, opacity: progreso > 1 ? 1 : 0 }}
          />
        </div>
      </header>

      {/* Fondo sutil para cerrar el menú móvil al tocar fuera */}
      {abierto && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1.5px] lg:hidden"
          onClick={() => setAbierto(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
