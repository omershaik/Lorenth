import { useEffect } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from './context/AuthContext';
import { useAppStore } from './context/AppContext';

// Layout
import AppLayout from './components/layout/AppLayout';
import AdminLayout from './components/layout/AdminLayout';

// Pages
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import GeneratingPage from './pages/GeneratingPage';
import DashboardPage from './pages/DashboardPage';
import ReportPage from './pages/ReportPage';
import SettingsPage from './pages/SettingsPage';
import PricingPage from './pages/PricingPage';
import OnboardingPage from './pages/OnboardingPage';
import EnterprisePage from './pages/EnterprisePage';
import MyReportsPage from './pages/MyReportsPage';
import ExportPage from './pages/ExportPage';
import ContactPage from './pages/ContactPage';
import ViewDemoPage from './pages/ViewDemoPage';
import NotFoundPage from './pages/NotFoundPage';
import BriefLibraryPage from './pages/BriefLibraryPage';
import DocumentationPage from './pages/DocumentationPage';
import RefinePage from './pages/RefinePage';

// Admin Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminReportsPage from './pages/admin/AdminReportsPage';
import TeamManagement from './pages/admin/TeamManagement';
import WorkspaceSettings from './pages/admin/WorkspaceSettings';
import SecurityPage from './pages/admin/SecurityPage';
import BillingPage from './pages/admin/BillingPage';
import ExportTemplatesPage from './pages/admin/ExportTemplatesPage';
import TemplateVersionHistoryPage from './pages/admin/TemplateVersionHistoryPage';

// Shared
import ToastContainer from './components/shared/ToastContainer';
import UpgradeModal from './components/shared/UpgradeModal';
import LoadingScreen from './components/shared/LoadingScreen';

// DEV_BYPASS: route guards are disabled for end-to-end testing
const DEV_BYPASS = true;

function ProtectedRoute({ children }) {
  if (DEV_BYPASS) return children;
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);
  const location = useLocation();

  if (!initialized) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  return children;
}

function PublicRoute({ children }) {
  if (DEV_BYPASS) return children;
  const user = useAuthStore((s) => s.user);
  const initialized = useAuthStore((s) => s.initialized);

  if (!initialized) return <LoadingScreen />;
  if (user) return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  const initialize = useAuthStore((s) => s.initialize);
  const showUpgradeModal = useAppStore((s) => s.showUpgradeModal);

  useEffect(() => {
    initialize();
  }, []);

  return (
    <>
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<PublicRoute><AuthPage mode="login" /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><AuthPage mode="register" /></PublicRoute>} />
        <Route path="/generate" element={<GeneratingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/enterprise" element={<EnterprisePage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/demo" element={<ViewDemoPage />} />
        <Route path="/briefs" element={<BriefLibraryPage />} />
        <Route path="/docs" element={<DocumentationPage />} />

        {/* Semi-public route (viewable without auth but with signup gate) */}
        <Route path="/reports/:id" element={<ReportPage />} />

        {/* Protected routes */}
        <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/reports" element={<MyReportsPage />} />
          <Route path="/export/:id" element={<ExportPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/reports/:id/refine" element={<RefinePage />} />
        </Route>

        {/* Admin routes */}
        <Route element={<ProtectedRoute><AdminLayout /></ProtectedRoute>}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />
          <Route path="/admin/team" element={<TeamManagement />} />
          <Route path="/admin/workspace" element={<WorkspaceSettings />} />
          <Route path="/admin/security" element={<SecurityPage />} />
          <Route path="/admin/billing" element={<BillingPage />} />
          <Route path="/admin/export-templates" element={<ExportTemplatesPage />} />
          <Route path="/admin/export-templates/history" element={<TemplateVersionHistoryPage />} />
        </Route>

        {/* Redirects */}
        <Route path="/new" element={<Navigate to="/" replace />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>

      <ToastContainer />
      {showUpgradeModal && <UpgradeModal />}
    </>
  );
}
