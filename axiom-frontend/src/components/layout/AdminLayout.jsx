import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/AuthContext';
import {
  LayoutDashboard,
  FileText,
  Users,
  Settings,
  Shield,
  CreditCard,
  LogOut,
  ArrowLeft,
  Layout,
} from 'lucide-react';
import './AdminLayout.css';

const ADMIN_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/admin' },
  { id: 'reports', label: 'Reports', icon: FileText, path: '/admin/reports' },
  { id: 'team', label: 'Team', icon: Users, path: '/admin/team' },
  { id: 'workspace', label: 'Workspace Settings', icon: Settings, path: '/admin/workspace' },
  { id: 'security', label: 'Security', icon: Shield, path: '/admin/security' },
  { id: 'billing',          label: 'Billing',           icon: CreditCard, path: '/admin/billing' },
  { id: 'export-templates', label: 'Export Templates',  icon: Layout,     path: '/admin/export-templates' },
];

export default function AdminLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getActiveNav = () => {
    // Exact match for /admin dashboard
    if (location.pathname === '/admin') return 'dashboard';
    // Treat version history page as part of export-templates
    if (location.pathname.startsWith('/admin/export-templates')) return 'export-templates';
    return ADMIN_NAV.find(
      (item) => item.path !== '/admin' && location.pathname.startsWith(item.path)
    )?.id;
  };

  const activeNav = getActiveNav();

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        {/* Logo */}
        <div className="admin-sidebar-header">
          <h1 className="sidebar-logo">lorenth</h1>
          <span className="admin-badge">Admin</span>
        </div>

        {/* Back to App */}
        <button className="admin-back-btn" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} />
          <span>Back to App</span>
        </button>

        {/* Navigation */}
        <nav className="admin-sidebar-nav">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                className={`admin-nav-item ${isActive ? 'active' : ''}`}
                onClick={() => navigate(item.path)}
                title={item.label}
              >
                <Icon size={18} />
                <span className="admin-nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* User Section */}
        <div className="admin-sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">
              {user?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="user-details">
              <div className="user-name">{user?.name || 'User'}</div>
              <div className="user-email">{user?.email || ''}</div>
            </div>
          </div>
          <button
            className="logout-btn"
            onClick={handleLogout}
            title="Logout"
            aria-label="Logout"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <Outlet />
      </main>
    </div>
  );
}
