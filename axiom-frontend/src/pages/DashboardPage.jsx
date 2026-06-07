import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import { api } from '../lib/api';
import { formatRelativeDate, parseUTCDate } from '../lib/utils';
import { Plus, FileText, TrendingUp, Download, Award, Sparkles } from 'lucide-react';
import './DashboardPage.css';

const TYPE_COLORS = {
  market: '#c9a84c',
  competitive: '#4ade80',
  'due-diligence': '#60a5fa',
  policy: '#c084fc',
  financial: '#f97316',
  technical: '#22d3ee',
};

function getQualityTier(score) {
  if (score >= 85) return 'gold';
  if (score >= 70) return 'silver';
  return 'bronze';
}

// ── Skeleton card for loading state ─────────────────────────────────
function SkeletonStatCard() {
  return (
    <div className="stat-card skeleton-stat-card">
      <div className="skeleton sk-icon" />
      <div className="sk-text-group">
        <div className="skeleton sk-label" />
        <div className="skeleton sk-value" />
      </div>
    </div>
  );
}

function SkeletonReportCard() {
  return (
    <div className="report-card skeleton-report-card">
      <div className="skeleton sk-type" />
      <div className="skeleton sk-title" />
      <div className="skeleton sk-subtitle" />
      <div className="skeleton sk-subtitle short" />
      <div className="sk-meta-row">
        <div className="skeleton sk-meta" />
        <div className="skeleton sk-meta" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { addToast } = useAppStore();
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ total: 0, avgQuality: 0, totalWords: 0, exports: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      const data = await api.listReports({ limit: 12, offset: 0 });
      const reportList = data.reports || data || [];
      setReports(reportList);

      const total = reportList.length;
      const avgQuality = total > 0
        ? Math.round(reportList.reduce((sum, r) => sum + (r.quality_score || 0), 0) / total)
        : 0;
      const totalWords = reportList.reduce((sum, r) => sum + (r.word_count || 0), 0);
      setStats({ total, avgQuality, totalWords, exports: 0 });
    } catch (err) {
      console.error('Dashboard load error:', err);
      addToast('Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const formatWords = (n) => {
    if (n >= 1000) return `${(n / 1000).toFixed(0)}K`;
    return n.toString();
  };

  // ── Loading skeleton ──────────────────────────────────────────────
  if (loading) {
    return (
      <div className="dashboard-page">
        <div className="dash-header">
          <div>
            <div className="skeleton sk-greeting" />
            <div className="skeleton sk-subtitle-line" />
          </div>
          <div className="dash-loading-pill">
            <div className="loading-dot" />
            Loading
          </div>
        </div>

        <div className="stats-grid">
          {[...Array(4)].map((_, i) => <SkeletonStatCard key={i} />)}
        </div>

        <div className="dash-section">
          <div className="skeleton sk-section-title" style={{ marginBottom: '1.25rem' }} />
          <div className="reports-grid">
            {[...Array(8)].map((_, i) => <SkeletonReportCard key={i} />)}
          </div>
        </div>
      </div>
    );
  }

  // ── Empty state (no reports yet) ──────────────────────────────────
  if (reports.length === 0) {
    return (
      <div className="dashboard-page">
        <div className="dash-header">
          <div>
            <h1 className="dash-greeting">{getGreeting()}, {user?.name?.split(' ')[0] || 'there'}</h1>
            <p className="dash-subtitle">Here's your research intelligence overview.</p>
          </div>
          <button className="dash-new-btn" onClick={() => navigate('/')}>
            <Plus size={18} />
            <span>New Report</span>
          </button>
        </div>

        <div className="dash-welcome-empty">
          {/* Illustrated placeholder */}
          <div className="welcome-illustration">
            <div className="welcome-card-mock">
              <div className="wcm-line long" />
              <div className="wcm-line short" />
              <div className="wcm-add-circle">
                <Plus size={22} />
              </div>
            </div>
            <div className="welcome-sparkle s1"><Sparkles size={14} /></div>
            <div className="welcome-sparkle s2"><Sparkles size={10} /></div>
            <div className="welcome-sparkle s3">✦</div>
          </div>

          <h2 className="welcome-title">Welcome to Lorenth</h2>
          <p className="welcome-desc">
            Generate your first consulting-grade research report in minutes.<br />
            Just describe what you need to know.
          </p>

          <button className="welcome-cta-btn" onClick={() => navigate('/')}>
            Create Your First Report
          </button>

          <p className="welcome-or">Or try one of these:</p>
          <div className="welcome-chips">
            {['Market Analysis', 'Due Diligence', 'Competitive Intel'].map(chip => (
              <button key={chip} className="welcome-chip" onClick={() => navigate('/')}>
                {chip}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── Loaded with reports ────────────────────────────────────────────
  return (
    <div className="dashboard-page">
      <div className="dash-header">
        <div>
          <h1 className="dash-greeting">{getGreeting()}, {user?.name?.split(' ')[0] || 'there'}</h1>
          <p className="dash-subtitle">Here's your research intelligence overview.</p>
        </div>
        <button className="dash-new-btn" onClick={() => navigate('/')}>
          <Plus size={18} />
          <span>New Report</span>
        </button>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon"><FileText size={20} /></div>
          <div className="stat-info">
            <div className="stat-label">Reports Generated</div>
            <div className="stat-value">{stats.total}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon quality"><Award size={20} /></div>
          <div className="stat-info">
            <div className="stat-label">Avg Quality Score</div>
            <div className="stat-value">
              {stats.avgQuality}
              {stats.avgQuality > 0 && (
                <span className={`quality-tier ${getQualityTier(stats.avgQuality)}`}>
                  {getQualityTier(stats.avgQuality)}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon words"><TrendingUp size={20} /></div>
          <div className="stat-info">
            <div className="stat-label">Total Words</div>
            <div className="stat-value">{formatWords(stats.totalWords)}</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon exports"><Download size={20} /></div>
          <div className="stat-info">
            <div className="stat-label">Exports</div>
            <div className="stat-value">{stats.exports}</div>
          </div>
        </div>
      </div>

      <div className="dash-section">
        <div className="section-header">
          <h2 className="section-title">Recent Reports</h2>
        </div>

        <div className="reports-grid">
          {reports.map((report) => (
            <div key={report.id} className="report-card" onClick={() => navigate(`/reports/${report.id}`)}>
              <div className="card-top">
                <span className="type-badge" style={{ color: TYPE_COLORS[report.type] || '#c9a84c' }}>
                  {report.type?.replace(/-/g, ' ')}
                </span>
                {report.quality_score && (
                  <span className={`score-badge ${getQualityTier(report.quality_score)}`}>
                    {report.quality_score}
                  </span>
                )}
              </div>
              <h3 className="card-title">{report.title}</h3>
              {report.subtitle && typeof report.subtitle === 'string' && !report.subtitle.startsWith('{') && (
                <p className="card-subtitle">{report.subtitle}</p>
              )}
              <div className="card-meta">
                <span>{formatRelativeDate(parseUTCDate(report.created_at))}</span>
                {report.word_count && <span>{report.word_count.toLocaleString()} words</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
