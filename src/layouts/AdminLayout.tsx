import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useCatalogo } from '@/contexts/CatalogoContext';
import { useConfig } from '@/contexts/ConfigContext';
import { useToast } from '@/contexts/ToastContext';
import { sincronizarTitulosLimpiosEnBD } from '@/services/productos';
import { LogoMarca } from '@/components/ui/LogoMarca';

const MENU = [
  { a: '/admin', texto: 'Dashboard', icono: LayoutDashboard, fin: true },
  { a: '/admin/productos', texto: 'Mis cuadros', icono: Package },
  { a: '/admin/categorias', texto: 'Categorías', icono: FolderTree },
  { a: '/admin/consultas', texto: 'Consultas', icono: MessageSquare },
  { a: '/admin/solicitudes', texto: 'Solicitudes', icono: Sparkles },
  { a: '/admin/estadisticas', texto: 'Estadísticas', icono: BarChart3 },
  { a: '/admin/configuracion', texto: 'Configuración', icono: Settings },
];

export function AdminLayout() {
  const { session, perfil, logout } = useAuth();
  const { recargar: recargarCatalogo } = useCatalogo();
  const { config } = useConfig();
  const { mostrar } = useToast();
  const navegar = useNavigate();
  const loc = useLocation();
  const [abierto, setAbierto] = useState(false);
  const [saliendo, setSaliendo] = useState(false);
  const titulosSincronizados = useRef(false);

  useEffect(() => setAbierto(false), [loc.pathname]);
  useEffect(() => {
    document.title = `Panel | ${config.nombre_comercial}`;
  }, [config.nombre_comercial, loc.pathname]);

  useEffect(() => {
    if (titulosSincronizados.current || !session) return;
    titulosSincronizados.current = true;
    sincronizarTitulosLimpiosEnBD()
      .then((actualizados) => {
        if (actualizados > 0) {
          recargarCatalogo();
          mostrar(`Se renovaron ${actualizados} títulos del catálogo (sin «Cuadro 2D/3D»).`, 'exito');
        }
      })
      .catch(() => {
        // Ignora silenciosamente si ya estaban actualizados
      });
  }, [session, recargarCatalogo, mostrar]);

  async function salir() {
    setSaliendo(true);
    try {
      await logout();
      mostrar('Sesión cerrada correctamente.', 'exito');
    } catch {
      mostrar('La sesión se cerró en este dispositivo.', 'info');
    } finally {
      navegar('/admin/login', { replace: true });
    }
  }

  const menu = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between gap-2.5 border-b border-white/10 px-5">
        <LogoMarca nombre={config.nombre_comercial} invertir className="h-9" />
        <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-oro-claro">
          Admin
        </span>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Menú administrativo">
        {MENU.map(({ a, texto, icono: Icono, fin }) => (
          <NavLink
            key={a}
            to={a}
            end={fin}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                isActive ? 'bg-white/10 text-white shadow-inner' : 'text-stone-400 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icono className={`size-[18px] ${isActive ? 'text-oro' : ''}`} />
                {texto}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-2 border-t border-white/10 p-3">
        <Link to="/" target="_blank" className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm text-stone-400 hover:bg-white/5 hover:text-white">
          <ExternalLink className="size-[18px]" /> Ver sitio público
        </Link>
        <div className="rounded-xl bg-white/5 px-3.5 py-3">
          <p className="truncate text-sm font-medium text-white">{perfil?.nombre || 'Administrador'}</p>
          <p className="truncate text-xs text-stone-400">{session?.user.email}</p>
        </div>
        <button
          onClick={salir}
          disabled={saliendo}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-60"
        >
          <LogOut className="size-[18px]" /> {saliendo ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-stone-100">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-tinta lg:block">{menu}</aside>

      {abierto && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setAbierto(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 w-72 animate-aparecer bg-tinta shadow-2xl">
            <button onClick={() => setAbierto(false)} className="absolute right-3 top-4 rounded-lg p-1.5 text-stone-400 hover:text-white" aria-label="Cerrar menú">
              <X className="size-5" />
            </button>
            {menu}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-stone-200 bg-white/95 px-4 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5">
            <button onClick={() => setAbierto(true)} className="rounded-lg p-2 hover:bg-stone-100" aria-label="Abrir menú">
              <Menu className="size-5" />
            </button>
            <p className="font-display font-semibold">Panel AVG Detalles</p>
          </div>
          <Link
            to="/admin/productos"
            className="inline-flex items-center gap-1.5 rounded-full bg-tinta px-3 py-1.5 text-xs font-semibold text-white"
          >
            <Package className="size-3.5 text-oro-claro" /> Mis cuadros
          </Link>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
