import React, { useState } from 'react';
import { FileText, Award, Users, Download, DollarSign, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import './Admin.css';

const STATS = [
  { icon: FileText,   label: 'Total Reports',   value: '247',  sub: '+18%',  subPositive: true,  color: '#c9a84c' },
  { icon: Award,      label: 'Quality Score',   value: '87',   sub: '+2 pts',subPositive: true,  color: '#94a3b8' },
  { icon: Users,      label: 'Active Users',    value: '9',    sub: 'of 12', subPositive: false, color: '#4ade80' },
  { icon: Download,   label: 'Total Exports',   value: '412',  sub: '+34%',  subPositive: true,  color: '#60a5fa' },
  { icon: DollarSign, label: 'Est. Value Gen.', value: '$124K',sub: 'equiv.',subPositive: false, color: '#c9a84c' },
];

const BAR_DATA = [
  { month: 'Oct', cur: 18, prev: 12 },
  { month: 'Nov', cur: 22, prev: 15 },
  { month: 'Dec', cur: 19, prev: 18 },
  { month: 'Jan', cur: 26, prev: 14 },
  { month: 'Feb', cur: 24, prev: 20 },
  { month: 'Mar', cur: 32, prev: 22 },
  { month: 'Apr', cur: 28, prev: 19 },
  { month: 'May', cur: 35, prev: 24 },
  { month: 'Jun', cur: 30, prev: 21 },
  { month: 'Jul', cur: 38, prev: 26 },
  { month: 'Aug', cur: 34, prev: 23 },
  { month: 'Sep', cur: 41, prev: 28 },
];

const MAX_BAR = Math.max(...BAR_DATA.map(d => Math.max(d.cur, d.prev)));

const QUALITY_DIST = [
  { tier: 'Gold (85+)',    pct: 37, count: 91,  color: '#c9a84c' },
  { tier: 'Silver (70-84)',pct: 48, count: 119, color: '#94a3b8' },
  { tier: 'Bronze (<70)', pct: 15, count: 37,  color: '#b87333' },
];

const TOP_CONTRIBUTORS = [
  { name: 'Sarah Johnson', email: 'sarah.j@acmecorp.com', reports: 47, avgQ: 92, category: 'Due Diligence', exports: 68, lastActive: '2 hours ago', avatar: 'SJ', tier: 'gold' },
  { name: 'Michael Chen',  email: 'm.chen@acmecorp.com',  reports: 32, avgQ: 88, category: 'Market Analysis', exports: 54, lastActive: '5 hours ago', avatar: 'MC', tier: 'silver' },
  { name: 'Emily Watson',  email: 'e.watson@acmecorp.com',reports: 28, avgQ: 84, category: 'Policy Brief', exports: 41, lastActive: '1 day ago', avatar: 'EW', tier: 'silver' },
];

function DonutChart({ data }) {
  const circumference = 2 * Math.PI * 38;
  let offset = 0;
  const segments = data.map(d => {
    const len = (d.pct / 100) * circumference;
    const dashOffset = -offset;
    offset += len;
    return { ...d, len, dashOffset };
  });

  return (
    <div className="donut-wrap">
      <div className="donut-svg-wrap">
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="38" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="14" />
          {segments.map((seg, i) => (
            <circle
              key={i}
              cx="50" cy="50" r="38"
              fill="none"
              stroke={seg.color}
              strokeWidth="14"
              strokeDasharray={`${seg.len} ${circumference - seg.len}`}
              strokeDashoffset={seg.dashOffset}
              transform="rotate(-90, 50, 50)"
            />
          ))}
          <text x="50" y="46" textAnchor="middle" fill="#c9a84c" fontSize="13" fontWeight="700">
            {data[0]?.pct}%
          </text>
          <text x="50" y="59" textAnchor="middle" fill="#6b6560" fontSize="7">
            Gold
          </text>
        </svg>
      </div>
      <div className="donut-legend">
        {data.map((d, i) => (
          <div key={i} className="donut-item">
            <div className="donut-dot" style={{ background: d.color }} />
            <div>
              <div className="donut-tier">{d.tier}</div>
              <div className="donut-count">{d.count} reports ({d.pct}%)</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [period, setPeriod] = useState('This Month');

  return (
    <div className="admin-content">
      <div className="admin-header-row">
        <div>
          <h1 className="admin-title">Admin Dashboard</h1>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>Team usage analytics and billing overview</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div className="period-toggle">
            {['This Month', 'Last Month'].map(p => (
              <button key={p} className={`period-btn ${period === p ? 'active' : ''}`} onClick={() => setPeriod(p)}>
                {p}
              </button>
            ))}
          </div>
          <button className="admin-primary-btn">
            <Download size={15} /> Download Report
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
        {STATS.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <div key={i} className="admin-stat-card">
              <div className="admin-stat-icon" style={{ background: `${stat.color}15`, color: stat.color }}>
                <Icon size={18} />
              </div>
              <div className="admin-stat-value" style={{ marginTop: '0.75rem', fontSize: '1.5rem' }}>{stat.value}</div>
              <div className="admin-stat-label">{stat.label}</div>
              <div className="admin-stat-sub" style={{ color: stat.subPositive ? '#4ade80' : 'var(--on-surface-subtle)' }}>
                {stat.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts */}
      <div className="admin-charts-row">
        {/* Bar Chart */}
        <div className="admin-chart-card bar-chart-card">
          <div className="chart-card-header">
            <h3 className="chart-title">Reports Generated</h3>
            <div className="chart-legend">
              <span className="legend-swatch" style={{ background: '#c9a84c' }} /><span className="legend-lbl">This Year</span>
              <span className="legend-swatch" style={{ background: '#333' }} /><span className="legend-lbl">Last Year</span>
            </div>
          </div>
          <div className="bar-chart-body">
            {BAR_DATA.map((d, i) => (
              <div key={i} className="bar-col">
                <div className="bar-pair-wrap">
                  <div className="bar bar-cur"  style={{ height: `${(d.cur  / MAX_BAR) * 100}%` }} title={`${d.cur}`} />
                  <div className="bar bar-prev" style={{ height: `${(d.prev / MAX_BAR) * 100}%` }} title={`${d.prev}`} />
                </div>
                <span className="bar-month">{d.month}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Donut Chart */}
        <div className="admin-chart-card donut-chart-card">
          <div className="chart-card-header">
            <h3 className="chart-title">Quality Distribution</h3>
          </div>
          <DonutChart data={QUALITY_DIST} />
        </div>
      </div>

      {/* Top Contributors */}
      <div className="admin-section">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
          <h2 className="section-heading" style={{ margin: 0 }}>Top Contributors</h2>
          <button className="admin-ghost-btn" onClick={() => navigate('/admin/team')}>
            View All <ChevronRight size={14} />
          </button>
        </div>
        <div className="admin-table">
          <div className="table-header" style={{ gridTemplateColumns: '2fr 0.8fr 0.8fr 1.2fr 0.8fr 1fr' }}>
            <span>Member</span>
            <span>Reports</span>
            <span>Avg Quality</span>
            <span>Top Category</span>
            <span>Exports</span>
            <span>Last Active</span>
          </div>
          {TOP_CONTRIBUTORS.map((user, i) => (
            <div key={i} className="table-row" style={{ gridTemplateColumns: '2fr 0.8fr 0.8fr 1.2fr 0.8fr 1fr' }}>
              <div className="member-info">
                <div className="member-avatar">{user.avatar}</div>
                <div>
                  <div className="member-name">{user.name}</div>
                  <div className="member-role">{user.email}</div>
                </div>
              </div>
              <span className="table-value">{user.reports}</span>
              <span className={`quality-badge ${user.tier}`}>{user.avgQ}</span>
              <span className="table-value subtle">{user.category}</span>
              <span className="table-value">{user.exports}</span>
              <span className="table-value subtle">{user.lastActive}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
