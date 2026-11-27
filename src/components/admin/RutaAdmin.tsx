import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Boton } from '@/components/ui/Boton';
import { Cargando, EstadoError } from '@/components/ui/Estados';

/**
 * Protección de rutas del panel. Es solo una capa de interfaz:
 * la seguridad real la garantizan RLS y es_administrador() en Supabase.
 */
export function RutaAdmin() {
  const { session, estadoAdmin, inicializando, logout, reverificar } = useAuth();
  const loc = useLocation();

  if (inicializando || (session && estadoAdmin === 'verificando')) {
    return <Cargando texto="Verificando acceso…" className="min-h-dvh" />;
  }
  if (!session) return <Navigate to="/admin/login" replace state={{ desde: loc.pathname }} />;
  if (estadoAdmin === 'error') {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <EstadoError mensaje="No se pudo verificar tu perfil administrativo." onReintentar={reverificar} />
      </div>
    );
  }
  if (estadoAdmin !== 'si') {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="tarjeta max-w-md p-8 text-center">
          <ShieldAlert className="mx-auto size-10 text-red-500" />
          <h1 className="mt-4 text-2xl font-semibold">Acceso denegado</h1>
          <p className="mt-2 text-sm text-stone-500">Esta cuenta no tiene un perfil de administrador activo.</p>
          <Boton className="mt-6" onClick={() => void logout()}>Cerrar sesión</Boton>
        </div>
      </div>
    );
  }
  return <Outlet />;
}
