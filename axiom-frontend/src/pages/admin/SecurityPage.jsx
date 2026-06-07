import React from 'react';
import { Shield, Lock, Eye } from 'lucide-react';
import './Admin.css';

const AUDIT_LOG = [
  { user: 'Sarah Johnson', action: 'exported report', time: '2 min ago', avatar: 'SJ' },
  { user: 'Michael Chen', action: 'generated report', time: '1 hour ago', avatar: 'MC' },
  { user: 'System', action: 'SSO configuration updated', time: '5 hours ago', avatar: 'SY' },
  { user: 'Emily Watson', action: 'invited new member', time: 'Yesterday', avatar: 'EW' },
];

export default function SecurityPage() {
  return (
    <div className="admin-content">
      <h1 className="admin-title">Security and Compliance</h1>
      <p className="admin-subtitle">Manage authentication, access controls, and compliance settings</p>

      <div className="security-grid">
        <div className="settings-card">
          <div className="card-header-row">
            <h3 className="settings-card-title">Single Sign-On (SSO)</h3>
            <span className="enabled-badge">Enabled</span>
          </div>
          <p className="card-desc">Configure SAML 2.0 for enterprise authentication</p>
          <div className="settings-field">
            <label className="settings-label">Identity Provider</label>
            <div className="provider-badge">Okta</div>
          </div>
          <div className="settings-field">
            <label className="settings-label">SSO URL</label>
            <input type="text" className="settings-input" value="https://acme.okta.com/app/lorenth/sso/saml" readOnly />
          </div>
          <div className="sso-actions">
            <button className="admin-primary-btn">Configure SSO</button>
            <button className="admin-secondary-btn">Test Connection</button>
          </div>
        </div>

        <div className="settings-card">
          <h3 className="settings-card-title">Compliance Certifications</h3>
          <div className="cert-grid">
            <div className="cert-card">
              <Shield size={24} className="cert-icon soc" />
              <div className="cert-name">SOC 2</div>
              <div className="cert-detail">Type II Certified</div>
            </div>
            <div className="cert-card">
              <Shield size={24} className="cert-icon gdpr" />
              <div className="cert-name">GDPR</div>
              <div className="cert-detail">EU Compliant</div>
            </div>
            <div className="cert-card">
              <Shield size={24} className="cert-icon hipaa" />
              <div className="cert-name">HIPAA</div>
              <div className="cert-detail">BAA Available</div>
            </div>
          </div>
        </div>

        <div className="settings-card">
          <div className="card-header-row">
            <h3 className="settings-card-title">Audit Log</h3>
            <button className="admin-ghost-btn">Export Log</button>
          </div>
          <div className="audit-list">
            {AUDIT_LOG.map((entry, i) => (
              <div key={i} className="audit-entry">
                <div className="audit-avatar">{entry.avatar}</div>
                <div className="audit-info">
                  <span className="audit-user">{entry.user}</span> {entry.action}
                </div>
                <span className="audit-time">{entry.time}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="settings-card">
          <h3 className="settings-card-title">Data Security</h3>
          <div className="security-list">
            <div className="security-item"><Lock size={14} /> AES-256 encryption at rest</div>
            <div className="security-item"><Lock size={14} /> TLS 1.3 encryption in transit</div>
            <div className="security-item"><Eye size={14} /> Data residency options (US, EU, APAC)</div>
          </div>

          <h3 className="settings-card-title" style={{ marginTop: '1.5rem' }}>Access Controls</h3>
          <div className="settings-toggle-row">
            <span>Require 2FA for all users</span>
            <div className="toggle"><div className="toggle-handle" /></div>
          </div>
          <div className="settings-toggle-row">
            <span>Enforce SSO login only</span>
            <div className="toggle active"><div className="toggle-handle" /></div>
          </div>
          <div className="settings-toggle-row">
            <span>Session timeout (30 min)</span>
            <div className="toggle active"><div className="toggle-handle" /></div>
          </div>
        </div>
      </div>
    </div>
  );
}
