import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Shield, Settings, Headphones, BarChart3, Code } from 'lucide-react';
import './EnterprisePage.css';

const FEATURES = [
  { icon: Users, title: 'Team Workspaces', description: 'Organize teams with shared report libraries, custom briefs, and collaborative refinement workflows.' },
  { icon: Shield, title: 'Enterprise Security', description: 'SSO/SAML, SOC 2 Type II certified, role-based access controls, and audit logging.' },
  { icon: Settings, title: 'Custom Configurations', description: 'Tailored research frameworks, custom data integrations, branded export templates.' },
  { icon: Headphones, title: 'Dedicated Support', description: 'Named account manager, priority SLA, direct Slack channel for real-time assistance.' },
  { icon: BarChart3, title: 'Usage Analytics', description: 'Team-wide dashboards, quality trending, ROI reporting, and usage optimization.' },
  { icon: Code, title: 'API Access', description: 'Programmatic report generation via API for workflow automation and custom integrations.' },
];

export default function EnterprisePage() {
  const navigate = useNavigate();

  return (
    <div className="enterprise-page">
      <nav className="ent-nav">
        <div className="ent-nav-inner">
          <span className="nav-logo" onClick={() => navigate('/')}>lorenth</span>
          <div className="nav-links">
            <span className="nav-link" onClick={() => navigate('/pricing')}>Pricing</span>
            <span className="nav-link active" onClick={() => navigate('/enterprise')}>Enterprise</span>
            <span className="nav-link">Docs</span>
          </div>
          <div className="nav-actions">
            <span className="nav-link" onClick={() => navigate('/login')}>Sign in</span>
            <button className="ent-contact-btn">Contact Sales</button>
          </div>
        </div>
      </nav>

      <section className="ent-hero">
        <div className="ent-hero-content">
          <div className="ent-hero-left">
            <div className="ent-label">ENTERPRISE</div>
            <h1 className="ent-headline">Intelligence infrastructure for the enterprise</h1>
            <p className="ent-subtitle">
              Deploy Lorenth across your organization with advanced security,
              team collaboration, custom configurations, and dedicated support.
            </p>
            <div className="ent-ctas">
              <button className="ent-primary-btn">Contact Sales</button>
              <button className="ent-secondary-btn">View Demo</button>
            </div>
            <div className="ent-stats">
              <div className="ent-stat">
                <div className="ent-stat-value">500+</div>
                <div className="ent-stat-label">Enterprise clients</div>
              </div>
              <div className="ent-stat">
                <div className="ent-stat-value">99.9%</div>
                <div className="ent-stat-label">Uptime SLA</div>
              </div>
              <div className="ent-stat">
                <div className="ent-stat-value">SOC 2</div>
                <div className="ent-stat-label">Type II Certified</div>
              </div>
            </div>
          </div>

          <div className="ent-hero-right">
            <div className="ent-features-grid">
              {FEATURES.map((feature, idx) => {
                const Icon = feature.icon;
                return (
                  <div key={idx} className="ent-feature-card">
                    <Icon size={24} className="ent-feature-icon" />
                    <h3 className="ent-feature-title">{feature.title}</h3>
                    <p className="ent-feature-desc">{feature.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      <section className="ent-cta-section">
        <div className="ent-cta-inner">
          <h2 className="ent-cta-headline">Ready to scale intelligence across your organization?</h2>
          <p className="ent-cta-subtitle">Get a personalized demo and custom pricing for your team.</p>
          <div className="ent-cta-buttons">
            <button className="ent-primary-btn">Schedule Demo</button>
            <button className="ent-secondary-btn">Download PDF</button>
          </div>
        </div>
      </section>
    </div>
  );
}
