import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useConfig } from '@/contexts/ConfigContext';
import { mensajeError } from '@/utils/errors';
import { Boton } from '@/components/ui/Boton';
import { Cargando } from '@/components/ui/Estados';
import { LogoMarca } from '@/components/ui/LogoMarca';

export default function LoginPage() {
  const { session, estadoAdmin, inicializando, login, logout } = useAuth();
  const { config } = useConfig();
  const navegar = useNavigate();
  const loc = useLocation();
  const destino = (loc.state as { desde?: string } | null)?.desde ?? '/admin';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  if (inicializando) return <Cargando className="min-h-dvh" />;
  if (session && estadoAdmin === 'si') return <Navigate to={destino} replace />;

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (cargando) return;
    setError(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Ingresa un correo electrónico válido.');
    if (!password) return setError('Ingresa tu contraseña.');
    setCargando(true);
    try {
      const estado = await login(email.trim(), password);
      if (estado === 'si') {
        navegar(destino, { replace: true });
        return;
      }
      await logout();
      setError(
        estado === 'error'
          ? 'No se pudo verificar el perfil administrativo. Inténtalo nuevamente.'
          : 'Esta cuenta no tiene permisos de administrador.',
      );
    } catch (err) {
      setError(mensajeError(err));
    } finally {
      setCargando(false);
      setPassword('');
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-tinta lg:block">
        <div className="absolute -left-20 -top-20 size-96 rounded-full bg-oro/30 blur-3xl" />
        <div className="absolute bottom-0 right-0 size-80 rounded-full bg-oro-claro/10 blur-3xl" />
        <div className="relative flex h-full flex-col justify-between p-12 text-white">
          <div className="flex items-center gap-3">
            <LogoMarca nombre={config.nombre_comercial} invertir className="h-14" />
          </div>
          <div>
            <h2 className="max-w-md text-4xl font-semibold leading-tight">Gestiona tu catálogo de cuadros desde un solo lugar.</h2>
            <p className="mt-4 max-w-md text-stone-400">Productos, categorías, consultas, solicitudes personalizadas y estadísticas.</p>
          </div>
          <p className="text-xs text-stone-500">Acceso exclusivo para administradores autorizados.</p>
        </div>
      </div>

      <div className="flex items-center justify-center bg-lienzo p-6">
        <div className="w-full max-w-sm">
          <Link to="/" className="mb-6 inline-flex items-center gap-2 text-sm text-stone-500 hover:text-tinta">
            <ArrowLeft className="size-4" /> Volver al sitio
          </Link>
          <div className="mb-5 lg:hidden">
            <LogoMarca nombre={config.nombre_comercial} className="h-12" />
          </div>
          <h1 className="text-3xl font-semibold">Iniciar sesión</h1>
          <p className="mt-2 text-sm text-stone-500">Ingresa con tu cuenta de administrador.</p>

          {session && estadoAdmin === 'no' && !error && (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              La sesión actual no tiene permisos de administrador.{' '}
              <button className="font-semibold underline" onClick={() => void logout()}>Cerrar sesión</button>
            </div>
          )}

          <form onSubmit={enviar} className="mt-8 space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="etiqueta">Correo electrónico</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  className="campo h-12 pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={cargando}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="password" className="etiqueta">Contraseña</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  className="campo h-12 pl-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={cargando}
                  required
                />
              </div>
            </div>
            {error && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>
            )}
            <Boton type="submit" tamano="lg" className="w-full" cargando={cargando}>
              {cargando ? 'Verificando…' : 'Ingresar'}
            </Boton>
          </form>
        </div>
      </div>
    </div>
  );
}
