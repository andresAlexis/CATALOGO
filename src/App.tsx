import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { CatalogoProvider } from '@/contexts/CatalogoContext';
import { ConfigProvider } from '@/contexts/ConfigContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { PublicLayout } from '@/layouts/PublicLayout';
import { RutaAdmin } from '@/components/admin/RutaAdmin';
import { Cargando } from '@/components/ui/Estados';
import { ErrorBoundary } from '@/components/ui/ErrorBoundary';

// Páginas públicas principales
import InicioPage from '@/pages/public/InicioPage';
import CatalogoPage from '@/pages/public/CatalogoPage';
import ProductoPage from '@/pages/public/ProductoPage';
import PersonalizadosPage from '@/pages/public/PersonalizadosPage';
import ContactoPage from '@/pages/public/ContactoPage';
import NoEncontradaPage from '@/pages/public/NoEncontradaPage';

// Carga diferida del área administrativa (mantiene ligero el catálogo público)
const LoginPage = lazy(() => import('@/pages/admin/LoginPage'));
const AdminLayout = lazy(() => import('@/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const DashboardPage = lazy(() => import('@/pages/admin/DashboardPage'));
const ProductosAdminPage = lazy(() => import('@/pages/admin/ProductosAdminPage'));
const CategoriasAdminPage = lazy(() => import('@/pages/admin/CategoriasAdminPage'));
const ConsultasAdminPage = lazy(() => import('@/pages/admin/ConsultasAdminPage'));
const SolicitudesAdminPage = lazy(() => import('@/pages/admin/SolicitudesAdminPage'));
const EstadisticasAdminPage = lazy(() => import('@/pages/admin/EstadisticasAdminPage'));
const ConfiguracionAdminPage = lazy(() => import('@/pages/admin/ConfiguracionAdminPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <ConfigProvider>
        <ToastProvider>
          <AuthProvider>
            <CatalogoProvider>
              <BrowserRouter>
                <Suspense fallback={<Cargando texto="Cargando módulo…" className="min-h-dvh" />}>
                  <Routes>
                    {/* Catálogo público */}
                    <Route element={<PublicLayout />}>
                      <Route index element={<InicioPage />} />
                      <Route path="catalogo" element={<CatalogoPage />} />
                      <Route path="producto/:id" element={<ProductoPage />} />
                      <Route path="personalizados" element={<PersonalizadosPage />} />
                      <Route path="contacto" element={<ContactoPage />} />
                      <Route path="*" element={<NoEncontradaPage />} />
                    </Route>

                    {/* Autenticación y panel administrativo */}
                    <Route path="admin/login" element={<LoginPage />} />
                    <Route path="admin" element={<RutaAdmin />}>
                      <Route element={<AdminLayout />}>
                        <Route index element={<DashboardPage />} />
                        <Route path="productos" element={<ProductosAdminPage />} />
                        <Route path="categorias" element={<CategoriasAdminPage />} />
                        <Route path="consultas" element={<ConsultasAdminPage />} />
                        <Route path="solicitudes" element={<SolicitudesAdminPage />} />
                        <Route path="estadisticas" element={<EstadisticasAdminPage />} />
                        <Route path="configuracion" element={<ConfiguracionAdminPage />} />
                        <Route path="*" element={<Navigate to="/admin" replace />} />
                      </Route>
                    </Route>
                  </Routes>
                </Suspense>
              </BrowserRouter>
            </CatalogoProvider>
          </AuthProvider>
        </ToastProvider>
      </ConfigProvider>
    </ErrorBoundary>
  );
}
