import React, { useState } from 'react';
import { Copy, ExternalLink } from 'lucide-react';
import './Admin.css';

const INTEGRATIONS = [
  { id: 'slack',        name: 'Slack',        desc: 'Get report notifications',    connected: true,  logo: 'S',  color: '#4a154b' },
  { id: 'gdrive',       name: 'Google Drive', desc: 'Auto-save reports to Drive',  connected: false, logo: 'G',  color: '#34a853' },
  { id: 'notion',       name: 'Notion',       desc: 'Export to Notion pages',      connected: false, logo: 'N',  color: '#ffffff' },
  { id: 'salesforce',   name: 'Salesforce',   desc: 'Sync with CRM records',       connected: true,  logo: 'SF', color: '#0176d3' },
];

const RETENTION_OPTIONS = ['Indefinite', '1 Year', '90 Days'];

export default function WorkspaceSettings() {
  const [orgName, setOrgName]           = useState('Acme Corp');
  const [workspaceUrl, setWorkspaceUrl] = useState('acme.lorenth.corp');
  const [defaultFormat, setDefaultFormat] = useState('Full Report');
  const [brandColor, setBrandColor]     = useState('#d4a674');
  const [coverStyle, setCoverStyle]     = useState('Dark Theme');
  const [retention, setRetention]       = useState('Indefinite');
  const [apiKeyCopied, setApiKeyCopied] = useState(false);
  const [integrations, setIntegrations] = useState(INTEGRATIONS);

  const apiKey = 'lrn_sk_11us_••••••••••••••••••';
  const fullApiKey = 'lrn_sk_11us_a8f2c4e99b1d3f72e045c6a8b2d1e4f7';

  const toggleIntegration = (id) => {
    setIntegrations(prev => prev.map(i => i.id === id ? { ...i, connected: !i.connected } : i));
  };

  const handleCopyApiKey = () => {
    navigator.clipboard.writeText(fullApiKey).catch(() => {});
    setApiKeyCopied(true);
    setTimeout(() => setApiKeyCopied(false), 2000);
  };

  return (
    <div className="admin-content">
      <h1 className="admin-title">Workspace Settings</h1>
      <p className="admin-subtitle">Configure your workspace preferences and integrations</p>

      <div className="ws-grid">
        {/* General Settings */}
        <div className="settings-card">
          <h3 className="settings-card-title">⚙ General Settings</h3>
          <div className="settings-field">
            <label className="settings-label">Workspace Name</label>
            <input
              type="text"
              className="settings-input"
              value={orgName}
              onChange={e => setOrgName(e.target.value)}
            />
          </div>
          <div className="settings-field">
            <label className="settings-label">Workspace URL</label>
            <input
              type="text"
              className="settings-input"
              value={workspaceUrl}
              onChange={e => setWorkspaceUrl(e.target.value)}
            />
          </div>
          <div className="settings-field">
            <label className="settings-label">Default Report Format</label>
            <select
              className="settings-input"
              value={defaultFormat}
              onChange={e => setDefaultFormat(e.target.value)}
            >
              <option>Full Report</option>
              <option>Executive Brief</option>
              <option>Board Memo</option>
            </select>
          </div>
        </div>

        {/* Integrations */}
        <div className="settings-card">
          <h3 className="settings-card-title">🔗 Integrations</h3>
          <p className="card-desc">Connect your workspace with third-party tools.</p>
          <div className="integrations-list">
            {integrations.map(intg => (
              <div key={intg.id} className="integration-row">
                <div
                  className="integration-logo"
                  style={{ background: intg.id === 'notion' ? '#1a1a1a' : `${intg.color}22`, color: intg.id === 'notion' ? '#fff' : intg.color, border: intg.id === 'notion' ? '1px solid rgba(255,255,255,0.12)' : 'none' }}
                >
                  {intg.logo}
                </div>
                <div className="integration-info">
                  <div className="integration-name">{intg.name}</div>
                  <div className="integration-desc">{intg.desc}</div>
                </div>
                <button
                  className={`integration-btn ${intg.connected ? 'connected' : 'connect'}`}
                  onClick={() => toggleIntegration(intg.id)}
                >
                  {intg.connected ? 'Connected' : 'Connect'}
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Export Branding */}
        <div className="settings-card">
          <h3 className="settings-card-title">🎨 Export Branding</h3>
          <p className="card-desc">Customise how your exported reports appear with your company branding.</p>
          <div className="branding-row">
            <div className="branding-logo-upload">
              <div className="logo-placeholder">Logo</div>
              <button className="admin-ghost-btn">Upload Logo</button>
            </div>
            <div className="branding-fields">
              <div className="settings-field">
                <label className="settings-label">Brand Color</label>
                <div className="color-picker-row">
                  <input
                    type="color"
                    className="color-picker"
                    value={brandColor}
                    onChange={e => setBrandColor(e.target.value)}
                  />
                  <span className="color-hex">{brandColor.toUpperCase()}</span>
                </div>
              </div>
              <div className="settings-field">
                <label className="settings-label">Cover Style</label>
                <div className="cover-style-row">
                  {['Dark Theme', 'Light Theme', 'Brand Color'].map(s => (
                    <button
                      key={s}
                      className={`cover-style-btn ${coverStyle === s ? 'active' : ''}`}
                      onClick={() => setCoverStyle(s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* API Access */}
        <div className="settings-card">
          <h3 className="settings-card-title">🔑 API Access</h3>
          <p className="card-desc">Programmatically generate reports via REST API.</p>
          <div className="settings-field">
            <label className="settings-label">API Key</label>
            <div className="api-key-row">
              <code className="api-key-display">{apiKey}</code>
              <button
                className={`admin-ghost-btn ${apiKeyCopied ? 'copied' : ''}`}
                onClick={handleCopyApiKey}
              >
                <Copy size={14} /> {apiKeyCopied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>
          <button className="admin-ghost-btn" style={{ marginTop: '0.5rem' }}>
            <ExternalLink size={14} /> View API Docs →
          </button>
        </div>

        {/* Data Retention */}
        <div className="settings-card">
          <h3 className="settings-card-title">⏱ Data Retention</h3>
          <p className="card-desc">Configure how long reports and data are stored.</p>
          <div className="retention-options">
            {RETENTION_OPTIONS.map(opt => (
              <button
                key={opt}
                className={`retention-btn ${retention === opt ? 'active' : ''}`}
                onClick={() => setRetention(opt)}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '2rem' }}>
        <button className="admin-secondary-btn">Discard Changes</button>
        <button className="admin-primary-btn">Save Settings</button>
      </div>
    </div>
  );
}
