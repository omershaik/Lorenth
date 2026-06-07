import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, History, CheckCircle, RotateCcw, Eye, Presentation,
  Edit3, FileType, Clock, User, HardDrive, AlertTriangle
} from 'lucide-react';
import './Admin.css';
import './TemplateVersionHistory.css';

const VERSIONS = {
  pptx: [
    {
      id: 'v4',
      version: 'Version 4',
      filename: 'Lorenth_Template_v4_Final.pptx',
      uploadedBy: 'Sarah Johnson',
      uploadedAt: 'Mar 20, 2026 · 2:14 PM',
      size: '8.2 MB',
      slides: 24,
      status: 'active',
      note: 'Updated cover slide with new brand colours and refined typography',
    },
    {
      id: 'v3',
      version: 'Version 3',
      filename: 'Lorenth_Template_v3.pptx',
      uploadedBy: 'Michael Chen',
      uploadedAt: 'Feb 12, 2026 · 11:05 AM',
      size: '7.9 MB',
      slides: 24,
      status: 'previous',
      note: 'Added executive summary slide and improved chart placeholders',
    },
    {
      id: 'v2',
      version: 'Version 2',
      filename: 'Lorenth_Template_v2.pptx',
      uploadedBy: 'Sarah Johnson',
      uploadedAt: 'Jan 8, 2026 · 9:30 AM',
      size: '7.1 MB',
      slides: 22,
      status: 'previous',
      note: 'Initial rebrand from Axiom to Lorenth — new logo and colour scheme',
    },
    {
      id: 'v1',
      version: 'Version 1',
      filename: 'Axiom_Template_v1.pptx',
      uploadedBy: 'Sarah Johnson',
      uploadedAt: 'Nov 3, 2025 · 3:45 PM',
      size: '6.8 MB',
      slides: 20,
      status: 'previous',
      note: 'Original template — Axiom branding',
    },
  ],
  word: [
    {
      id: 'v3',
      version: 'Version 3',
      filename: 'Lorenth_Word_Template_v3.docx',
      uploadedBy: 'Emily Watson',
      uploadedAt: 'Mar 15, 2026 · 10:22 AM',
      size: '2.4 MB',
      slides: null,
      status: 'active',
      note: 'Updated header/footer with new wordmark and adjusted margins',
    },
    {
      id: 'v2',
      version: 'Version 2',
      filename: 'Lorenth_Word_Template_v2.docx',
      uploadedBy: 'Michael Chen',
      uploadedAt: 'Jan 20, 2026 · 4:11 PM',
      size: '2.1 MB',
      slides: null,
      status: 'previous',
      note: 'Added section divider pages and improved table styles',
    },
    {
      id: 'v1',
      version: 'Version 1',
      filename: 'Lorenth_Word_Template_v1.docx',
      uploadedBy: 'Sarah Johnson',
      uploadedAt: 'Dec 1, 2025 · 1:00 PM',
      size: '1.8 MB',
      slides: null,
      status: 'previous',
      note: 'Initial Word template upload',
    },
  ],
  pdf: [
    {
      id: 'v2',
      version: 'Version 2',
      filename: 'PDF Settings — Dark / A4',
      uploadedBy: 'Sarah Johnson',
      uploadedAt: 'Feb 28, 2026 · 9:15 AM',
      size: null,
      slides: null,
      status: 'active',
      note: 'Updated accent colour to warm gold, enabled watermark for confidential reports',
    },
    {
      id: 'v1',
      version: 'Version 1',
      filename: 'PDF Settings — Dark / A4',
      uploadedBy: 'Sarah Johnson',
      uploadedAt: 'Nov 20, 2025 · 11:45 AM',
      size: null,
      slides: null,
      status: 'previous',
      note: 'Initial PDF settings configuration',
    },
  ],
};

const TAB_META = {
  pptx: { label: 'PowerPoint', icon: Presentation, color: '#c9a84c' },
  word: { label: 'Word',        icon: Edit3,         color: '#60a5fa' },
  pdf:  { label: 'PDF',         icon: FileType,      color: '#4ade80' },
};

export default function TemplateVersionHistoryPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('pptx');
  const [restoreTarget, setRestoreTarget] = useState(null); // version object to restore
  const [restoredId, setRestoredId] = useState(null);

  const versions = VERSIONS[activeTab];

  const handleRestore = () => {
    if (!restoreTarget) return;
    setRestoredId(restoreTarget.id);
    setRestoreTarget(null);
  };

  return (
    <div className="admin-content">
      {/* Header */}
      <div className="admin-header-row">
        <div>
          <button className="tvh-back-btn" onClick={() => navigate('/admin/export-templates')}>
            <ArrowLeft size={15} /> Export Templates
          </button>
          <h1 className="admin-title" style={{ marginTop: '0.5rem' }}>Version History</h1>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>View and restore previous template versions</p>
        </div>
      </div>

      {/* Tab pills */}
      <div className="tvh-tabs">
        {Object.entries(TAB_META).map(([id, meta]) => {
          const Icon = meta.icon;
          return (
            <button
              key={id}
              className={`tvh-tab ${activeTab === id ? 'active' : ''}`}
              style={activeTab === id ? { borderColor: meta.color, color: meta.color } : {}}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={14} />
              {meta.label}
            </button>
          );
        })}
      </div>

      {/* Active version banner */}
      {versions.filter(v => v.status === 'active').map(v => (
        <div key={v.id} className="tvh-active-banner">
          <div className="tvh-active-left">
            <div className="tvh-active-badge">
              <CheckCircle size={14} /> Active Version
            </div>
            <div className="tvh-active-info">
              <span className="tvh-active-name">{v.filename}</span>
              <span className="tvh-active-meta">
                <Clock size={12} /> {v.uploadedAt} &nbsp;·&nbsp;
                <User size={12} /> {v.uploadedBy}
                {v.size && <> &nbsp;·&nbsp; <HardDrive size={12} /> {v.size}</>}
                {v.slides && <> &nbsp;·&nbsp; {v.slides} slides</>}
              </span>
            </div>
          </div>
          <button className="admin-ghost-btn tvh-preview-btn">
            <Eye size={14} /> Preview
          </button>
        </div>
      ))}

      {/* Version list */}
      <div className="tvh-list">
        <div className="tvh-list-header">
          <span>Version</span>
          <span>Uploaded By</span>
          <span>Date</span>
          <span>Size</span>
          <span>Actions</span>
        </div>

        {versions.map((v) => {
          const isActive = v.id === restoredId || (v.status === 'active' && restoredId === null);
          const wasJustRestored = v.id === restoredId;
          return (
            <div key={v.id} className={`tvh-row ${isActive ? 'active-row' : ''}`}>
              {/* Version + note */}
              <div className="tvh-version-cell">
                <div className="tvh-version-label">
                  {v.version}
                  {isActive && <span className="tvh-row-active-tag">Active</span>}
                  {wasJustRestored && <span className="tvh-restored-tag">Restored</span>}
                </div>
                <div className="tvh-version-note">{v.note}</div>
                <div className="tvh-version-file">{v.filename}</div>
              </div>

              {/* Uploaded by */}
              <div className="tvh-cell">
                <div className="tvh-user">
                  <div className="tvh-avatar">{v.uploadedBy.split(' ').map(n => n[0]).join('')}</div>
                  <span>{v.uploadedBy}</span>
                </div>
              </div>

              {/* Date */}
              <div className="tvh-cell subtle">{v.uploadedAt}</div>

              {/* Size */}
              <div className="tvh-cell subtle">{v.size || '—'}</div>

              {/* Actions */}
              <div className="tvh-actions-cell">
                <button className="admin-ghost-btn tvh-action-btn">
                  <Eye size={14} /> Preview
                </button>
                {!isActive && (
                  <button
                    className="admin-ghost-btn tvh-action-btn restore"
                    onClick={() => setRestoreTarget(v)}
                  >
                    <RotateCcw size={14} /> Restore
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Restore confirmation modal */}
      {restoreTarget && (
        <div className="tvh-modal-overlay" onClick={() => setRestoreTarget(null)}>
          <div className="tvh-modal" onClick={e => e.stopPropagation()}>
            <div className="tvh-modal-icon">
              <AlertTriangle size={22} />
            </div>
            <h3 className="tvh-modal-title">Restore Previous Version?</h3>
            <p className="tvh-modal-desc">
              You are about to restore <strong>{restoreTarget.version}</strong> ({restoreTarget.filename}).
              This will replace the current active template. The current version will be preserved in history.
            </p>
            <div className="tvh-modal-detail">
              <div className="tvh-modal-detail-row">
                <span>Restoring to:</span>
                <span>{restoreTarget.version} — {restoreTarget.filename}</span>
              </div>
              <div className="tvh-modal-detail-row">
                <span>Originally uploaded:</span>
                <span>{restoreTarget.uploadedAt}</span>
              </div>
              <div className="tvh-modal-detail-row">
                <span>By:</span>
                <span>{restoreTarget.uploadedBy}</span>
              </div>
            </div>
            <div className="tvh-modal-actions">
              <button className="admin-secondary-btn" onClick={() => setRestoreTarget(null)}>
                Cancel
              </button>
              <button className="admin-primary-btn tvh-restore-confirm-btn" onClick={handleRestore}>
                <RotateCcw size={14} /> Restore Version
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
