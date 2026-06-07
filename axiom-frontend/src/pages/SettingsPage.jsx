import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import { api } from '../lib/api';
import { Camera, Shield, CreditCard, Bell, User, ChevronRight, LogOut, Trash2 } from 'lucide-react';
import './SettingsPage.css';

const TABS = [
  { id: 'account',       label: 'Account',       icon: User },
  { id: 'security',      label: 'Security',       icon: Shield },
  { id: 'billing',       label: 'Billing',        icon: CreditCard },
  { id: 'notifications', label: 'Notifications',  icon: Bell },
];

const TIMEZONES = ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'Europe/London', 'Europe/Paris', 'Asia/Tokyo'];
const EXPORT_FORMATS = ['PDF', 'Word', 'PowerPoint'];

export default function SettingsPage() {
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user) || { id: '', name: 'John Smith', email: 'john.smith@acmecorp.com', tier: 'professional' };
  const updateUser = useAuthStore(s => s.updateUser);
  const logout = useAuthStore(s => s.logout);
  const { addToast } = useAppStore();

  const [activeTab, setActiveTab] = useState('account');
  const [saving, setSaving] = useState(false);

  const nameParts = (user.name || 'John Smith').split(' ');
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName]   = useState(nameParts.slice(1).join(' ') || '');
  const [jobTitle, setJobTitle]   = useState('Managing Partner');
  const [avatarUrl, setAvatarUrl] = useState(null);
  const fileRef = useRef(null);

  const [exportFormat, setExportFormat] = useState('PDF');
  const [timezone, setTimezone]         = useState('America/New_York');
  const [emailUpdates, setEmailUpdates] = useState(true);

  const [currentPwd, setCurrentPwd]   = useState('');
  const [newPwd, setNewPwd]           = useState('');
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm]     = useState('');

  const handleAvatarChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setAvatarUrl(URL.createObjectURL(file));
  };

  const handleSaveAccount = async () => {
    setSaving(true);
    try {
      const fullName = `${firstName} ${lastName}`.trim();
      await api.updateProfile(fullName);
      updateUser({ name: fullName });
      addToast('Settings saved', 'success');
    } catch (err) {
      addToast(err.detail || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== user.email) return;
    try {
      await api.deleteAccount();
      logout();
    } catch (err) {
      addToast(err.detail || 'Failed to delete', 'error');
    }
  };

  return (
    <div className="settings-page">
      <div className="settings-inner">
        {/* Sidebar */}
        <aside className="settings-sidebar">
          {TABS.map(tab => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={`settings-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={17} />
                <span>{tab.label}</span>
              </button>
            );
          })}
          <div className="settings-tab-divider" />
          <button className="settings-tab-btn logout" onClick={() => { logout(); navigate('/login'); }}>
            <LogOut size={17} />
            <span>Sign out</span>
          </button>
        </aside>

        {/* Content */}
        <div className="settings-content">
          {activeTab === 'account' && (
            <div className="settings-save-bar">
              <button className="settings-save-btn" onClick={handleSaveAccount} disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
            </div>
          )}

          {/* ACCOUNT */}
          {activeTab === 'account' && (
            <div className="settings-tab-content">
              <h2 className="settings-section-title">Account Settings</h2>

              <div className="settings-card-section">
                <h3 className="settings-card-heading">Profile</h3>

                <div className="profile-photo-row">
                  <div className="profile-avatar-wrap">
                    {avatarUrl ? (
                      <img src={avatarUrl} alt="Avatar" className="profile-avatar-img" />
                    ) : (
                      <div className="profile-avatar-placeholder">
                        {firstName.charAt(0)}{lastName.charAt(0)}
                      </div>
                    )}
                  </div>
                  <div>
                    <button className="photo-upload-btn" onClick={() => fileRef.current?.click()}>
                      <Camera size={14} /> Upload photo
                    </button>
                    <p className="photo-hint">JPG, PNG, GIF · Max 2MB</p>
                    <input type="file" ref={fileRef} accept="image/*" style={{ display: 'none' }} onChange={handleAvatarChange} />
                  </div>
                </div>

                <div className="settings-form-row">
                  <div className="settings-form-field">
                    <label>First name</label>
                    <input type="text" value={firstName} onChange={e => setFirstName(e.target.value)} />
                  </div>
                  <div className="settings-form-field">
                    <label>Last name</label>
                    <input type="text" value={lastName} onChange={e => setLastName(e.target.value)} />
                  </div>
                </div>

                <div className="settings-form-field">
                  <label>Email address</label>
                  <input type="email" value={user.email} readOnly className="readonly" />
                </div>

                <div className="settings-form-field">
                  <label>Job title</label>
                  <input type="text" value={jobTitle} onChange={e => setJobTitle(e.target.value)} placeholder="e.g. Managing Partner" />
                </div>
              </div>

              <div className="settings-card-section">
                <h3 className="settings-card-heading">Preferences</h3>

                <div className="settings-form-field">
                  <label>Default export format</label>
                  <p className="settings-field-hint">Choose your preferred format for downloading reports</p>
                  <select value={exportFormat} onChange={e => setExportFormat(e.target.value)}>
                    {EXPORT_FORMATS.map(f => <option key={f}>{f}</option>)}
                  </select>
                </div>

                <div className="settings-form-field">
                  <label>Timezone</label>
                  <p className="settings-field-hint">Used for scheduling and report timestamps</p>
                  <select value={timezone} onChange={e => setTimezone(e.target.value)}>
                    {TIMEZONES.map(tz => <option key={tz}>{tz}</option>)}
                  </select>
                </div>

                <div className="settings-toggle-field">
                  <div>
                    <label>Email updates</label>
                    <p className="settings-field-hint">Receive product updates and tips via email</p>
                  </div>
                  <button className={`settings-toggle ${emailUpdates ? 'on' : 'off'}`} onClick={() => setEmailUpdates(!emailUpdates)}>
                    <div className="toggle-knob" />
                  </button>
                </div>
              </div>

              <div className="settings-card-section danger">
                <h3 className="settings-card-heading danger-heading">Danger Zone</h3>
                <div className="danger-row">
                  <div>
                    <div className="danger-action-title">Delete account</div>
                    <div className="danger-action-desc">Permanently delete your account and all data. This action cannot be undone.</div>
                  </div>
                  <button className="danger-delete-btn" onClick={() => setShowDeleteModal(true)}>
                    <Trash2 size={15} /> Delete account
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECURITY */}
          {activeTab === 'security' && (
            <div className="settings-tab-content">
              <h2 className="settings-section-title">Security</h2>

              <div className="settings-card-section">
                <h3 className="settings-card-heading">Change Password</h3>
                <div className="settings-form-field">
                  <label>Current password</label>
                  <input type="password" value={currentPwd} onChange={e => setCurrentPwd(e.target.value)} placeholder="••••••••" />
                </div>
                <div className="settings-form-field">
                  <label>New password</label>
                  <input type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)} placeholder="••••••••" />
                </div>
                <button className="settings-action-btn" onClick={() => addToast('Password updated', 'success')}>
                  Update password
                </button>
              </div>

              <div className="settings-card-section">
                <h3 className="settings-card-heading">Two-Factor Authentication</h3>
                <div className="settings-toggle-field">
                  <div>
                    <label>Enable 2FA</label>
                    <p className="settings-field-hint">Add an extra layer of security using an authenticator app</p>
                  </div>
                  <button className={`settings-toggle ${twoFaEnabled ? 'on' : 'off'}`} onClick={() => setTwoFaEnabled(!twoFaEnabled)}>
                    <div className="toggle-knob" />
                  </button>
                </div>
              </div>

              <div className="settings-card-section">
                <h3 className="settings-card-heading">Active Sessions</h3>
                <div className="session-row">
                  <div>
                    <div className="session-device">MacBook Pro · Chrome 121</div>
                    <div className="session-meta">San Francisco, CA · Active now</div>
                  </div>
                  <span className="session-current-tag">Current</span>
                </div>
                <button className="settings-action-btn danger" style={{ marginTop: '1rem' }}>Sign out all other sessions</button>
              </div>
            </div>
          )}

          {/* BILLING */}
          {activeTab === 'billing' && (
            <div className="settings-tab-content">
              <h2 className="settings-section-title">Billing</h2>
              <div className="settings-card-section">
                <h3 className="settings-card-heading">Current Plan</h3>
                <div className="billing-plan-row">
                  <div>
                    <div className="billing-plan-name-lg">Professional</div>
                    <div className="billing-plan-price">$79 / month</div>
                    <div className="billing-plan-renew">Renews Apr 1, 2026</div>
                  </div>
                  <button className="settings-action-btn" onClick={() => navigate('/pricing')}>
                    Upgrade Plan <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'notifications' && (
            <div className="settings-tab-content">
              <h2 className="settings-section-title">Notifications</h2>
              <div className="settings-card-section">
                <h3 className="settings-card-heading">Email Notifications</h3>
                {[
                  { label: 'Report generation complete', hint: 'Notify when your report is ready', val: true },
                  { label: 'Export ready to download', hint: 'Notify when your export file is ready', val: true },
                  { label: 'Refinement complete', hint: 'Notify when report refinement finishes', val: false },
                  { label: 'Weekly digest', hint: 'Summary of your research activity each week', val: false },
                ].map((notif, i) => {
                  const [checked, setChecked] = useState(notif.val);
                  return (
                    <div key={i} className="settings-toggle-field">
                      <div>
                        <label>{notif.label}</label>
                        <p className="settings-field-hint">{notif.hint}</p>
                      </div>
                      <button className={`settings-toggle ${checked ? 'on' : 'off'}`} onClick={() => setChecked(!checked)}>
                        <div className="toggle-knob" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="settings-modal-overlay" onClick={() => setShowDeleteModal(false)}>
          <div className="settings-modal-box" onClick={e => e.stopPropagation()}>
            <h3>Delete Account</h3>
            <p>This is permanent. All reports, exports, and data will be permanently deleted and cannot be recovered.</p>
            <p className="modal-confirm-label">To confirm, type your email address:</p>
            <input
              type="email"
              value={deleteConfirm}
              onChange={e => setDeleteConfirm(e.target.value)}
              placeholder={user.email}
            />
            <div className="modal-actions">
              <button className="modal-cancel-btn" onClick={() => { setShowDeleteModal(false); setDeleteConfirm(''); }}>Cancel</button>
              <button className="modal-delete-btn" disabled={deleteConfirm !== user.email} onClick={handleDeleteAccount}>
                Delete Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
