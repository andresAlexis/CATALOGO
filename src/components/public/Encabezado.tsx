import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { ChevronRight, Menu, X } from 'lucide-react';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useConfig } from '@/contexts/ConfigContext';
import { esCategoriaPersonalizada } from '@/utils/format';
import { LogoMarca } from '@/components/ui/LogoMarca';

export function useEnlacesNavegacion() {
  const { categorias } = useCatalogo();
  const enlaces: { a: string; texto: string }[] = [{ a: '/', texto: 'Inicio' }];

  categorias
    .filter((c) => !esCategoriaPersonalizada(c.nombre))
    .forEach((c) => enlaces.push({ a: `/catalogo?categoria=${c.id_categoria}`, texto: c.nombre }));

  enlaces.push({ a: '/personalizados', texto: 'Personalizados' });
  return enlaces;
}

export function Encabezado() {
  const { config } = useConfig();
  const enlaces = useEnlacesNavegacion();
  const [abierto, setAbierto] = useState(false);
  const [scroll, setScroll] = useState(false);
  const loc = useLocation();

  useEffect(() => setAbierto(false), [loc.pathname, loc.search]);
  useEffect(() => {
    const f = () => setScroll(window.scrollY > 8);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);

  const activo = (a: string) => {
    const [ruta, qs] = a.split('?');
    if (qs) return loc.pathname === ruta && loc.search === `?${qs}`;
    return ruta === '/' ? loc.pathname === '/' : loc.pathname.startsWith(ruta);
  };

  return (
    <>
      <header
        className={`sticky top-0 z-50 border-b transition-all ${
          scroll || abierto
            ? 'border-stone-200/90 bg-lienzo/95 shadow-xs backdrop-blur'
            : 'border-transparent bg-lienzo/85 backdrop-blur'
        }`}
      >
        <div className="contenedor relative flex h-16 items-center justify-between gap-4 lg:h-20">
          <Link to="/" className="flex items-center" aria-label={`${config.nombre_comercial} - inicio`}>
            <LogoMarca nombre={config.nombre_comercial} className="h-10 sm:h-12" />
          </Link>

          {/* Navegación escritorio */}
          <nav className="hidden items-center gap-1.5 lg:flex" aria-label="Navegación principal">
            {enlaces.map((e) => (
              <NavLink
                key={e.a}
                to={e.a}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                  activo(e.a)
                    ? 'bg-tinta text-white shadow-xs'
                    : 'text-tinta-2 hover:bg-stone-200/60 hover:text-tinta'
                }`}
              >
                {e.texto}
              </NavLink>
            ))}
          </nav>

          {/* Botón menú móvil */}
          <button
            type="button"
            className="grid size-10 place-items-center rounded-xl border border-stone-200/80 bg-white/80 text-tinta shadow-2xs transition active:scale-95 lg:hidden"
            onClick={() => setAbierto((v) => !v)}
            aria-expanded={abierto}
            aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
          >
            {abierto ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>

          {/* Menú desplegable flotante y limpio para celulares */}
          {abierto && (
            <nav
              aria-label="Navegación móvil"
              className="absolute right-4 top-[calc(100%+8px)] z-50 w-56 animate-aparecer overflow-hidden rounded-2xl border border-stone-200 bg-white p-1.5 shadow-xl lg:hidden"
            >
              <ul className="divide-y divide-stone-100">
                {enlaces.map((e) => {
                  const esActivo = activo(e.a);
                  return (
                    <li key={e.a}>
                      <NavLink
                        to={e.a}
                        className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm transition ${
                          esActivo
                            ? 'bg-lienzo-2 font-semibold text-tinta'
                            : 'font-medium text-tinta-2 active:bg-stone-100'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span
                            className={`size-1.5 rounded-full ${
                              esActivo ? 'bg-oro' : 'bg-transparent'
                            }`}
                          />
                          {e.texto}
                        </span>
                        <ChevronRight
                          className={`size-4 ${esActivo ? 'text-oro-oscuro' : 'text-stone-300'}`}
                        />
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </nav>
          )}
        </div>
      </header>

      {/* Fondo sutil para cerrar el menú móvil al tocar fuera */}
      {abierto && (
        <div
          className="fixed inset-0 z-40 bg-black/15 backdrop-blur-[1px] lg:hidden"
          onClick={() => setAbierto(false)}
          aria-hidden="true"
        />
      )}
    </>
  );
}
