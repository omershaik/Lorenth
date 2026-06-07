import React, { useState } from 'react';
import { X, Share2, Copy, Check, Send, Link } from 'lucide-react';
import './ShareReportModal.css';

const MOCK_PEOPLE = [
  { id: '1', name: 'John Smith', email: 'john.smith@acmecorp.com', role: 'Owner', avatar: 'JS' },
  { id: '2', name: 'Sarah Chen', email: 'sarah.chen@acmecorp.com', role: 'can edit', avatar: 'SC' },
  { id: '3', name: 'Mike Johnson', email: 'mike.js@partner.com', role: 'can view', avatar: 'MJ' },
  { id: '4', name: null, email: 'analyst@clientco.com', role: 'pending', avatar: null },
];

export default function ShareReportModal({ report, onClose }) {
  const [linkEnabled, setLinkEnabled] = useState(true);
  const [copied, setCopied] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [people, setPeople] = useState(MOCK_PEOPLE);

  const shareUrl = `lorenth.ai/share/${report?.id?.slice(0, 8) || 'rpt-a8f2c4e9'}...`;

  const handleCopy = () => {
    navigator.clipboard.writeText(`https://${shareUrl}`).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleInvite = () => {
    if (!inviteEmail.trim()) return;
    setPeople(prev => [
      ...prev,
      {
        id: String(Date.now()),
        name: null,
        email: inviteEmail.trim(),
        role: 'pending',
        avatar: null,
      },
    ]);
    setInviteEmail('');
  };

  const handleRoleChange = (id, role) => {
    setPeople(prev => prev.map(p => p.id === id ? { ...p, role } : p));
  };

  const roleColor = {
    Owner: 'owner',
    'can edit': 'editor',
    'can view': 'viewer',
    pending: 'pending',
  };

  return (
    <div className="share-overlay" onClick={onClose}>
      <div className="share-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="share-header">
          <div className="share-header-left">
            <Share2 size={18} />
            <h2>Share Report</h2>
          </div>
          <button className="share-close-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Report info */}
        <div className="share-report-info">
          <div className="share-report-icon">
            <Share2 size={16} />
          </div>
          <div>
            <div className="share-report-name">{report?.title || 'Report'}</div>
            <div className="share-report-date">
              Created {report?.created_at ? new Date(report.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently'}
            </div>
          </div>
        </div>

        {/* Share link */}
        <div className="share-section">
          <div className="share-link-row">
            <span className="share-label">Share link</span>
            <div className="share-link-toggle-row">
              <span className="share-link-desc">Anyone with link can view</span>
              <button
                className={`share-toggle ${linkEnabled ? 'on' : 'off'}`}
                onClick={() => setLinkEnabled(!linkEnabled)}
              >
                <div className="share-toggle-handle" />
              </button>
            </div>
          </div>
          <div className="share-link-input-row">
            <div className={`share-link-input ${!linkEnabled ? 'disabled' : ''}`}>
              <Link size={14} />
              <span>{shareUrl}</span>
            </div>
            <button
              className={`share-copy-btn ${copied ? 'copied' : ''}`}
              onClick={handleCopy}
              disabled={!linkEnabled}
            >
              {copied ? <><Check size={14} /> Copied</> : <><Copy size={14} /> Copy</>}
            </button>
          </div>
        </div>

        {/* Invite people */}
        <div className="share-section">
          <div className="share-label">Invite people</div>
          <div className="share-invite-row">
            <input
              type="email"
              className="share-invite-input"
              placeholder="Enter email addresses..."
              value={inviteEmail}
              onChange={e => setInviteEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleInvite()}
            />
            <button className="share-invite-btn" onClick={handleInvite}>
              <Send size={14} /> Invite
            </button>
          </div>
        </div>

        {/* People with access */}
        <div className="share-section">
          <div className="share-label">People with access</div>
          <div className="share-people-list">
            {people.map(person => (
              <div key={person.id} className="share-person-row">
                <div className={`share-avatar ${!person.name ? 'pending' : ''}`}>
                  {person.avatar || person.email.charAt(0).toUpperCase()}
                </div>
                <div className="share-person-info">
                  {person.name && <div className="share-person-name">{person.name}</div>}
                  <div className={`share-person-email ${!person.name ? 'pending-email' : ''}`}>
                    {person.email}
                    {person.role === 'pending' && <span className="share-pending-tag">Pending invite</span>}
                  </div>
                </div>
                <div className="share-person-role">
                  {person.role === 'Owner' ? (
                    <span className="share-role-tag owner">Owner</span>
                  ) : person.role === 'pending' ? (
                    <button className="share-resend-btn">Resend</button>
                  ) : (
                    <select
                      className="share-role-select"
                      value={person.role}
                      onChange={e => handleRoleChange(person.id, e.target.value)}
                    >
                      <option value="can edit">Can edit</option>
                      <option value="can view">Can view</option>
                      <option value="remove">Remove</option>
                    </select>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Done */}
        <div className="share-footer">
          <button className="share-done-btn" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
