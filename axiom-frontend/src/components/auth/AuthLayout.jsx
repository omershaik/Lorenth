import { Shield, Zap, FileText } from 'lucide-react';
import './AuthLayout.css';

export default function AuthLayout({ children }) {
  const features = [
    {
      icon: Shield,
      label: 'Bank-grade security',
    },
    {
      icon: Zap,
      label: '50+ live data sources',
    },
    {
      icon: FileText,
      label: 'Big 4 quality reports',
    },
  ];

  return (
    <div className="auth-layout">
      {/* Left Panel */}
      <div className="auth-left">
        <div className="auth-branding">
          <div className="auth-logo">
            <svg
              viewBox="0 0 24 24"
              width="48"
              height="48"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M12 2L2 7V17L12 22L22 17V7L12 2Z" />
            </svg>
          </div>
          <h1 className="auth-title">LORENTH</h1>
          <p className="auth-tagline">Intelligence for everyone.</p>
        </div>

        <div className="auth-features">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <div key={idx} className="feature-item">
                <Icon size={20} className="feature-icon" />
                <span className="feature-label">{feature.label}</span>
              </div>
            );
          })}
        </div>

        <div className="auth-accent-line" />
      </div>

      {/* Right Panel */}
      <div className="auth-right">
        <div className="auth-form-container">{children}</div>
      </div>
    </div>
  );
}
