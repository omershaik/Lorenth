import React, { useState } from 'react';
import { CreditCard, Download, AlertTriangle, Plus, CheckCircle, XCircle } from 'lucide-react';
import './Admin.css';

const INVOICES = [
  { id: 'INV-2026-003', date: 'Mar 15, 2026', desc: 'Enterprise Plan', amount: '$4,800.00', status: 'paid' },
  { id: 'INV-2026-002', date: 'Feb 15, 2026', desc: 'Enterprise Plan', amount: '$4,800.00', status: 'paid' },
  { id: 'INV-2026-001', date: 'Jan 15, 2026', desc: 'Enterprise Plan', amount: '$4,800.00', status: 'paid' },
  { id: 'INV-2025-012', date: 'Dec 15, 2025', desc: 'Enterprise Plan', amount: '$4,800.00', status: 'paid' },
  { id: 'INV-2025-011', date: 'Nov 15, 2025', desc: 'Enterprise Plan', amount: '$4,800.00', status: 'paid' },
];

// Try: 'normal' | 'failed' | 'suspended' | 'success'
export default function BillingPage() {
  const [billingState, setBillingState] = useState('normal');

  const isNormal    = billingState === 'normal';
  const isFailed    = billingState === 'failed';
  const isSuspended = billingState === 'suspended';
  const isSuccess   = billingState === 'success';

  return (
    <div className="admin-content">
      <div className="admin-header-row">
        <div>
          <h1 className="admin-title">Billing Management</h1>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>Manage your subscription, payment methods, and invoices</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="admin-secondary-btn">Billing Portal</button>
          <button className="admin-primary-btn">Upgrade Plan</button>
        </div>
      </div>

      {/* Payment Failed Banner */}
      {isFailed && (
        <div className="billing-alert failed">
          <AlertTriangle size={18} />
          <div>
            <strong>Payment Failed – Action Required</strong>
            <p>Your payment of $4,800.00 on Mar 15, 2026 was declined. Please update your payment method to continue service.</p>
          </div>
          <button className="alert-action-btn failed">Retry Payment</button>
        </div>
      )}

      {/* Suspended Banner */}
      {isSuspended && (
        <div className="billing-alert suspended">
          <XCircle size={18} />
          <div>
            <strong>Service Suspended</strong>
            <p>Your account has been suspended due to non-payment. Restore access by updating your payment method.</p>
          </div>
          <button className="alert-action-btn suspended">Restore Access</button>
        </div>
      )}

      {/* Payment Success Banner */}
      {isSuccess && (
        <div className="billing-alert success">
          <CheckCircle size={18} />
          <div>
            <strong>Payment Successful</strong>
            <p>Your payment of $4,800.00 was processed successfully. Thank you!</p>
          </div>
          <button className="alert-action-btn success" onClick={() => setBillingState('normal')}>Dismiss</button>
        </div>
      )}

      {/* State demo buttons — remove in production */}
      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
        {['normal', 'failed', 'suspended', 'success'].map(s => (
          <button
            key={s}
            className={billingState === s ? 'admin-primary-btn' : 'admin-ghost-btn'}
            style={{ fontSize: '0.75rem', padding: '4px 10px' }}
            onClick={() => setBillingState(s)}
          >
            {s}
          </button>
        ))}
        <span style={{ fontSize: '0.7rem', color: 'var(--on-surface-subtle)', alignSelf: 'center' }}>← Preview billing states</span>
      </div>

      {/* Top cards row */}
      <div className="billing-top-row">
        {/* Current Plan */}
        <div className="settings-card billing-plan-card">
          <div className="card-header-row">
            <h3 className="settings-card-title">Current Plan</h3>
            <span className="plan-active-badge">Active</span>
          </div>
          <div className="billing-plan-display">
            <div className="plan-icon">🏢</div>
            <div>
              <div className="billing-plan-name">Enterprise</div>
              <div className="billing-plan-detail">Custom pricing · Billed annually</div>
            </div>
          </div>
          <div className="plan-meta-grid">
            <div className="plan-meta-item">
              <div className="plan-meta-label">Seats</div>
              <div className="plan-meta-value">12 / 20</div>
            </div>
            <div className="plan-meta-item">
              <div className="plan-meta-label">Reports</div>
              <div className="plan-meta-value">Unlimited</div>
            </div>
            <div className="plan-meta-item">
              <div className="plan-meta-label">Renewal Date</div>
              <div className="plan-meta-value">Apr 15, 2026</div>
            </div>
          </div>
        </div>

        {/* Payment Methods */}
        <div className="settings-card billing-payment-card">
          <div className="card-header-row">
            <h3 className="settings-card-title">Payment Methods</h3>
            <button className="admin-ghost-btn"><Plus size={14} /> Add New</button>
          </div>
          <div className={`payment-method-row ${isFailed ? 'failed' : ''}`}>
            <div className="pm-icon visa">VISA</div>
            <div className="pm-info">
              <div className="pm-name">Visa ending in 4242</div>
              <div className={`pm-status ${isFailed ? 'error' : 'ok'}`}>
                {isFailed ? 'Payment declined – Card expired' : 'Expires 09/2027'}
              </div>
            </div>
            <button className={`pm-action-btn ${isFailed ? 'urgent' : ''}`}>
              {isFailed ? 'Update Card' : 'Primary'}
            </button>
          </div>
          <div className="payment-method-row">
            <div className="pm-icon mc">MC</div>
            <div className="pm-info">
              <div className="pm-name">Mastercard ending in 8888</div>
              <div className="pm-status ok">Expires 12/2026</div>
            </div>
            <button className="pm-action-btn secondary">Set Primary</button>
          </div>
        </div>
      </div>

      {/* Metrics row */}
      <div className="billing-metrics-row">
        <div className={`billing-metric ${isFailed ? 'error' : ''}`}>
          <div className="billing-metric-label">Current Period</div>
          <div className="billing-metric-value">$4,800</div>
          <div className="billing-metric-sub">Mar 15 – Apr 15, 2026</div>
        </div>
        <div className="billing-metric">
          <div className="billing-metric-label">Year to Date</div>
          <div className="billing-metric-value">$14,400</div>
          <div className="billing-metric-sub">3 invoices paid</div>
        </div>
        <div className={`billing-metric ${isFailed ? 'error' : isSuccess ? 'success' : ''}`}>
          <div className="billing-metric-label">Payment Status</div>
          <div className={`billing-metric-status ${isFailed ? 'error' : isSuspended ? 'suspended' : 'current'}`}>
            {isFailed ? 'Failed' : isSuspended ? 'Suspended' : isSuccess ? 'Paid' : 'Current'}
          </div>
          <div className="billing-metric-sub">
            {isFailed ? 'Action required' : isSuspended ? 'Service halted' : 'No outstanding balance'}
          </div>
        </div>
        <div className={`billing-metric ${isSuspended ? 'warning' : ''}`}>
          <div className="billing-metric-label">
            {isFailed ? 'Grace Period' : isSuspended ? 'Service Status' : 'Additional Seats'}
          </div>
          <div className={`billing-metric-value ${isFailed ? 'warning' : ''}`}>
            {isFailed ? '7 days left' : isSuspended ? 'Suspended' : '$0'}
          </div>
          <div className="billing-metric-sub">
            {isFailed ? 'Due Mar 22, 2026' : isSuspended ? 'Restore to continue' : '8 seats available'}
          </div>
        </div>
      </div>

      {/* Invoice History */}
      <div className="settings-card" style={{ marginTop: '1.5rem' }}>
        <div className="card-header-row">
          <h3 className="settings-card-title">Invoice History</h3>
          <button className="admin-ghost-btn"><Download size={14} /> Download All</button>
        </div>
        <div className="admin-table no-bg">
          <div className="table-header" style={{ gridTemplateColumns: '1fr 1fr 1.5fr 1fr 1fr 1fr' }}>
            <span>Invoice</span>
            <span>Date</span>
            <span>Description</span>
            <span>Amount</span>
            <span>Status</span>
            <span>Actions</span>
          </div>
          {INVOICES.map((inv, i) => (
            <div key={i} className="table-row" style={{ gridTemplateColumns: '1fr 1fr 1.5fr 1fr 1fr 1fr' }}>
              <span className={`table-value ${i === 0 && isFailed ? 'error-text' : ''}`}>{inv.id}</span>
              <span className="table-value subtle">{inv.date}</span>
              <span className="table-value">{inv.desc}</span>
              <span className={`table-value ${i === 0 && isFailed ? 'error-text bold' : ''}`}>{inv.amount}</span>
              <span className={`status-pill ${i === 0 && isFailed ? 'failed' : 'paid'}`}>
                {i === 0 && isFailed ? 'Failed' : 'Paid'}
              </span>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {i === 0 && isFailed ? (
                  <button className="admin-primary-btn" style={{ fontSize: '0.75rem', padding: '4px 12px' }}>Pay Now</button>
                ) : (
                  <>
                    <button className="admin-ghost-btn"><Download size={14} /></button>
                    <button className="admin-ghost-btn">View</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
