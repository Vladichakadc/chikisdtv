import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import DashboardLayout from './layouts/DashboardLayout'

// Code-splitting por ruta: cada página se descarga solo cuando se visita.
// En móvil esto reduce la carga inicial de ~2MB a una fracción — el login y el
// shell cargan de inmediato y el resto llega bajo demanda.
const ChangePasswordPage = lazy(() => import('./pages/ChangePasswordPage'))
const PublicChangePasswordPage = lazy(() => import('./pages/PublicChangePasswordPage'))
const DashboardHome = lazy(() => import('./pages/admin/DashboardHome'))
const ClientsPage = lazy(() => import('./pages/admin/ClientsPage'))
const FichaClientePage = lazy(() => import('./pages/admin/FichaClientePage'))
const FallasPage = lazy(() => import('./pages/admin/FallasPage'))
const PlansPage = lazy(() => import('./pages/admin/PlansPage'))
const SubscriptionsPage = lazy(() => import('./pages/admin/SubscriptionsPage'))
const PaymentsPage = lazy(() => import('./pages/admin/PaymentsPage'))
const DevicesPage = lazy(() => import('./pages/admin/DevicesPage'))
const PlanificadorPage = lazy(() => import('./pages/admin/PlanificadorPage'))
const BajasPage = lazy(() => import('./pages/admin/BajasPage'))
const CostoPantallaPage = lazy(() => import('./pages/admin/CostoPantallaPage'))
const AnalisisCostoPantallaPage = lazy(() => import('./pages/admin/AnalisisCostoPantallaPage'))
const ProyeccionRecargasPage = lazy(() => import('./pages/admin/ProyeccionRecargasPage'))
const CuentasPadrePage = lazy(() => import('./pages/admin/CuentasPadrePage'))
const AnalisisRetencionPage = lazy(() => import('./pages/admin/AnalisisRetencionPage'))
const GastosMetasPage = lazy(() => import('./pages/admin/GastosMetasPage'))
const AnalisisFinancieroPage = lazy(() => import('./pages/admin/AnalisisFinancieroPage'))
const AnalisisDispositivosPage = lazy(() => import('./pages/admin/AnalisisDispositivosPage'))
const VentaDispositivosPage = lazy(() => import('./pages/admin/VentaDispositivosPage'))
const AnalisisPagosPage = lazy(() => import('./pages/admin/AnalisisPagosPage'))
const AnalisisClientesPage = lazy(() => import('./pages/admin/AnalisisClientesPage'))
const AnalisisInventarioPage = lazy(() => import('./pages/admin/AnalisisInventarioPage'))
const AnalisisBajasPage = lazy(() => import('./pages/admin/AnalisisBajasPage'))

function RequireAuth({ children }) {
  const token = localStorage.getItem('token')
  if (!token) return <Navigate to="/login" replace />
  return children
}

// Indicador de carga entre rutas — ligero y con la identidad de la marca
function PageLoader() {
  return (
    <div className="flex flex-col items-center justify-center py-24 gap-3">
      <div className="w-9 h-9 rounded-full border-[3px] border-orange-200 border-t-brand-primary animate-spin" />
      <p className="text-sm text-gray-400">Cargando…</p>
    </div>
  )
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/" element={<RequireAuth><Navigate to="/admin" replace /></RequireAuth>} />
        <Route path="/login" element={<Login />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/public-change-password" element={<PublicChangePasswordPage />} />

        <Route path="/admin" element={<RequireAuth><DashboardLayout /></RequireAuth>}>
          <Route index element={<DashboardHome />} />
          <Route path="clients" element={<ClientsPage />} />
          <Route path="clients/:customerId" element={<FichaClientePage />} />
          <Route path="fallas" element={<FallasPage />} />
          <Route path="plans" element={<PlansPage />} />
          <Route path="subscriptions" element={<SubscriptionsPage />} />
          <Route path="payments" element={<PaymentsPage />} />
          <Route path="ventas-dispositivos" element={<VentaDispositivosPage />} />
          <Route path="devices" element={<DevicesPage />} />
          <Route path="change-password" element={<ChangePasswordPage />} />
          <Route path="planificador" element={<PlanificadorPage />} />
          <Route path="bajas" element={<BajasPage />} />
          <Route path="costo-pantalla" element={<CostoPantallaPage />} />
          <Route path="analisis-costo-pantalla" element={<AnalisisCostoPantallaPage />} />
          <Route path="proyeccion-recargas" element={<ProyeccionRecargasPage />} />
          <Route path="cuentas-padre" element={<CuentasPadrePage />} />
          <Route path="retencion" element={<AnalisisRetencionPage />} />
          <Route path="gastos-y-metas" element={<GastosMetasPage />} />
          <Route path="analisis-financiero" element={<AnalisisFinancieroPage />} />
          <Route path="analisis-dispositivos" element={<AnalisisDispositivosPage />} />
          <Route path="analisis-pagos" element={<AnalisisPagosPage />} />
          <Route path="analisis-clientes" element={<AnalisisClientesPage />} />
          <Route path="analisis-inventario" element={<AnalisisInventarioPage />} />
          <Route path="analisis-bajas" element={<AnalisisBajasPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Suspense>
  )
}
