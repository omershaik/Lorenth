import React, { useState } from 'react';
import { UserPlus, MoreVertical, Mail, Edit2, Trash2, Users, Activity, Clock, Layers } from 'lucide-react';
import './Admin.css';

const MEMBERS = [
  { name: 'Sarah Johnson', email: 'sarah.johnson@acmecorp.com', role: 'Admin',  reports: 47, quality: 92, status: 'active', lastActive: '2 hours ago',  avatar: 'SJ' },
  { name: 'Michael Chen',  email: 'm.chen@acmecorp.com',         role: 'Editor', reports: 32, quality: 88, status: 'active', lastActive: '5 hours ago',  avatar: 'MC' },
  { name: 'Emily Watson',  email: 'e.watson@acmecorp.com',        role: 'Viewer', reports: 28, quality: 84, status: 'active', lastActive: '1 day ago',    avatar: 'EW' },
  { name: 'Robert Park',   email: 'r.park@acmecorp.com',          role: 'Viewer', reports: 0,  quality: 0,  status: 'active', lastActive: '3 days ago',   avatar: 'RP' },
  { name: 'Pending Invitation', email: 'alex.rivera@clientco.com', role: 'Editor', reports: 0, quality: 0, status: 'invited', lastActive: 'Invited 2 days ago', avatar: null },
];

const ROLE_COLORS = {
  Admin:  { bg: 'rgba(239,68,68,0.1)',   text: '#ef4444' },
  Editor: { bg: 'rgba(74,222,128,0.1)',  text: '#4ade80' },
  Viewer: { bg: 'rgba(148,163,184,0.1)', text: '#94a3b8' },
};

export default function TeamManagement() {
  const [members, setMembers] = useState(MEMBERS);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Editor');
  const [openMenu, setOpenMenu] = useState(null);

  const stats = {
    total: members.length,
    active: members.filter(m => m.status === 'active').length,
    pending: members.filter(m => m.status === 'invited').length,
    seatsUsed: members.filter(m => m.status === 'active').length,
    seatTotal: 20,
  };

  const handleSendInvite = () => {
    if (!inviteEmail.trim()) return;
    setMembers(prev => [
      ...prev,
      {
        name: 'Pending Invitation',
        email: inviteEmail.trim(),
        role: inviteRole,
        reports: 0, quality: 0,
        status: 'invited',
        lastActive: 'Just invited',
        avatar: null,
      },
    ]);
    setInviteEmail('');
    setShowInvite(false);
  };

  const handleRemove = (email) => {
    setMembers(prev => prev.filter(m => m.email !== email));
    setOpenMenu(null);
  };

  return (
    <div className="admin-content">
      <div className="admin-header-row">
        <div>
          <h1 className="admin-title">Team Management</h1>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>Manage team members, roles, and permissions</p>
        </div>
        <button className="admin-primary-btn" onClick={() => setShowInvite(!showInvite)}>
          <UserPlus size={16} /> Invite Member
        </button>
      </div>

      {/* Stats row */}
      <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: '1.5rem' }}>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(201,168,76,0.1)', color: '#c9a84c' }}>
            <Users size={18} />
          </div>
          <div className="admin-stat-value" style={{ marginTop: '0.5rem' }}>{stats.total}</div>
          <div className="admin-stat-label">Total Members</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(74,222,128,0.1)', color: '#4ade80' }}>
            <Activity size={18} />
          </div>
          <div className="admin-stat-value" style={{ marginTop: '0.5rem' }}>{stats.active}</div>
          <div className="admin-stat-label">Active This Week</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(251,191,36,0.1)', color: '#fbbf24' }}>
            <Clock size={18} />
          </div>
          <div className="admin-stat-value" style={{ marginTop: '0.5rem' }}>{stats.pending}</div>
          <div className="admin-stat-label">Pending Invites</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(96,165,250,0.1)', color: '#60a5fa' }}>
            <Layers size={18} />
          </div>
          <div className="admin-stat-value" style={{ marginTop: '0.5rem' }}>{stats.seatsUsed} / {stats.seatTotal}</div>
          <div className="admin-stat-label">Seat Usage</div>
        </div>
      </div>

      {/* Invite form */}
      {showInvite && (
        <div className="invite-card">
          <div className="invite-row">
            <div className="invite-input-wrap">
              <Mail size={16} />
              <input
                type="email"
                placeholder="email@company.com"
                className="invite-input"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleSendInvite()}
              />
            </div>
            <select
              className="invite-role-select"
              value={inviteRole}
              onChange={e => setInviteRole(e.target.value)}
            >
              <option>Admin</option>
              <option>Editor</option>
              <option>Viewer</option>
            </select>
            <button className="admin-primary-btn" onClick={handleSendInvite}>Send Invite</button>
            <button className="admin-ghost-btn" onClick={() => setShowInvite(false)}>Cancel</button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="admin-table">
        <div className="table-header team-table-header">
          <span>Member</span>
          <span>Role</span>
          <span>Reports</span>
          <span>Last Active</span>
          <span>Actions</span>
        </div>
        {members.map((member, i) => {
          const roleStyle = ROLE_COLORS[member.role] || {};
          return (
            <div key={i} className={`table-row team-table-row ${member.status === 'invited' ? 'invited-row' : ''}`}>
              <div className="member-info">
                <div className={`member-avatar ${member.status === 'invited' ? 'invited' : ''}`}>
                  {member.avatar || member.email.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="member-name">{member.name}</div>
                  <div className="member-role">{member.email}</div>
                </div>
              </div>

              <span
                className="role-badge"
                style={{ background: roleStyle.bg, color: roleStyle.text }}
              >
                {member.role}
              </span>

              <span className="table-value">{member.reports > 0 ? `${member.reports} reports` : '—'}</span>
              <span className="table-value subtle">{member.lastActive}</span>

              <div className="team-actions" style={{ position: 'relative' }}>
                {member.status === 'invited' ? (
                  <button className="admin-ghost-btn" style={{ fontSize: '0.75rem', padding: '4px 10px' }}>
                    Resend
                  </button>
                ) : (
                  <>
                    <button className="table-action-btn" title="Edit">
                      <Edit2 size={15} />
                    </button>
                    <button
                      className="table-action-btn danger"
                      title="Remove"
                      onClick={() => handleRemove(member.email)}
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
