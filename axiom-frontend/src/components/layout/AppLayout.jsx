import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../context/AuthContext';
import { useAppStore } from '../../context/AppContext';
import { LayoutDashboard, FileText, BookOpen, Settings, LogOut, Plus } from 'lucide-react';
import './AppLayout.css';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'reports', label: 'My Reports', icon: FileText, path: '/reports' },
  { id: 'library', label: 'Brief Library', icon: BookOpen, path: '/briefs' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/settings' },
];

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { reportsGenerated, reportsLimit } = useAppStore();

  const handleNewReport = () => {
    navigate('/reports/new');
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getActiveNav = () => {
    return NAV_ITEMS.find(item => location.pathname.startsWith(item.path))?.id;
  };

  const activeNav = getActiveNav();
  const usagePercent = (reportsGenerated / reportsLimit) * 100;

  return (
    <div className="app-layout">
      <aside className="app-sidebar">
        {/* Logo */}
        <div className="sidebar-header">
          <h1 className="sidebar-logo">lorenth</h1>
        </div>

        {/* New Report Button */}
        <button className="sidebar-new-report-btn" onClick={handleNewReport}>
          <Plus size={18} />
          <span>New Report</span>
        </button>

        {/* Navigation */}
        <nav className="sidebar-nav">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const isActive = activeNav === item.id;
            return (
              <button
                key={item.id}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => navigate(item.path)}
                title={item.label}
              >
                <Icon size={20} />
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Divider */}
        <div className="sidebar-divider"></div>

        {/* Usage Section */}
        <div className="sidebar-usage">
          <div className="usage-label">USAGE THIS MONTH</div>

          <div className="usage-progress-container">
            <svg className="usage-circle" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="45"
                className="usage-circle-bg"
              />
              <circle
                cx="50"
                cy="50"
                r="45"
                className="usage-circle-progress"
                style={{
                  strokeDasharray: `${(usagePercent / 100) * 282.7} 282.7`,
                }}
              />
            </svg>
            <div className="usage-text">
              <div className="usage-number">{reportsGenerated}</div>
              <div className="usage-total">/ {reportsLimit}</div>
            </div>
          </div>

          <div className="usage-desc">reports</div>
        </div>

        {/* Upgrade Link */}
        <button className="sidebar-upgrade-link" onClick={() => navigate('/upgrade')}>
          Upgrade to Pro
        </button>

        {/* User Section */}
        <div className="sidebar-footer">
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

      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
