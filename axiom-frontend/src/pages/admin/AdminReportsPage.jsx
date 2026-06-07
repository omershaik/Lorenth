import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText, Search, Filter, Download, ExternalLink,
  Award, Clock, ChevronDown, TrendingUp, Users, BarChart2
} from 'lucide-react';
import { api } from '../../lib/api';
import { formatRelativeDate, parseUTCDate } from '../../lib/utils';
import './Admin.css';

const TYPE_COLORS = {
  market: '#c9a84c',
  competitive: '#4ade80',
  'due-diligence': '#60a5fa',
  policy: '#c084fc',
  financial: '#f97316',
  technical: '#22d3ee',
};

const TYPE_LABELS = {
  market: 'Market Analysis',
  competitive: 'Competitive Intel',
  'due-diligence': 'Due Diligence',
  policy: 'Policy Brief',
  financial: 'Financial',
  technical: 'Technical',
};

function getQualityTier(score) {
  if (score >= 85) return 'gold';
  if (score >= 70) return 'silver';
  return 'bronze';
}

const MOCK_REPORTS = [
  { id: '1', title: 'AI Chip Competitive Landscape Analysis', type: 'competitive', quality_score: 92, word_count: 4257, created_at: '2026-03-20T10:00:00Z', user_name: 'Sarah Johnson', exports: 3 },
  { id: '2', title: 'Series B Target: Anthropic Investment Memo', type: 'due-diligence', quality_score: 88, word_count: 5532, created_at: '2026-03-20T08:00:00Z', user_name: 'Michael Chen', exports: 1 },
  { id: '3', title: 'EU AI Act: Compliance Implications for Enterprise', type: 'policy', quality_score: 85, word_count: 3845, created_at: '2026-03-19T14:00:00Z', user_name: 'Sarah Johnson', exports: 2 },
  { id: '4', title: 'Healthcare AI Diagnostic Imaging Market Deep Dive', type: 'market', quality_score: 79, word_count: 4821, created_at: '2026-03-18T09:00:00Z', user_name: 'Emily Watson', exports: 0 },
  { id: '5', title: 'Southeast Asia EV Market Entry Analysis', type: 'market', quality_score: 91, word_count: 5100, created_at: '2026-03-17T11:00:00Z', user_name: 'Michael Chen', exports: 4 },
  { id: '6', title: 'Semiconductor Supply Chain Risk Assessment', type: 'technical', quality_score: 83, word_count: 3920, created_at: '2026-03-16T15:00:00Z', user_name: 'Sarah Johnson', exports: 1 },
  { id: '7', title: 'Fintech Regulatory Landscape: 2026 Outlook', type: 'policy', quality_score: 76, word_count: 3200, created_at: '2026-03-15T13:00:00Z', user_name: 'Robert Park', exports: 2 },
  { id: '8', title: 'Global Data Center Infrastructure Investment Thesis', type: 'financial', quality_score: 89, word_count: 4600, created_at: '2026-03-14T10:00:00Z', user_name: 'Emily Watson', exports: 3 },
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'quality', label: 'Quality score' },
  { value: 'words', label: 'Word count' },
];

export default function AdminReportsPage() {
  const navigate = useNavigate();
  const [reports, setReports] = useState(MOCK_REPORTS);
  const [filtered, setFiltered] = useState(MOCK_REPORTS);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [showSort, setShowSort] = useState(false);
  const [activeType, setActiveType] = useState('All');

  const stats = {
    total: reports.length,
    avgQuality: Math.round(reports.reduce((s, r) => s + r.quality_score, 0) / reports.length),
    totalExports: reports.reduce((s, r) => s + r.exports, 0),
    totalWords: reports.reduce((s, r) => s + r.word_count, 0),
  };

  useEffect(() => {
    let result = [...reports];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(r =>
        r.title?.toLowerCase().includes(q) ||
        r.user_name?.toLowerCase().includes(q)
      );
    }
    if (activeType !== 'All') result = result.filter(r => r.type === activeType);
    result.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.created_at) - new Date(a.created_at);
      if (sortBy === 'quality') return b.quality_score - a.quality_score;
      if (sortBy === 'words') return b.word_count - a.word_count;
      return 0;
    });
    setFiltered(result);
  }, [reports, searchQuery, activeType, sortBy]);

  const currentSort = SORT_OPTIONS.find(s => s.value === sortBy);

  return (
    <div className="admin-content">
      <div className="admin-header-row">
        <div>
          <h1 className="admin-title">Reports</h1>
          <p className="admin-subtitle">All research reports generated across your organization</p>
        </div>
        <button className="admin-primary-btn" onClick={() => navigate('/generate')}>
          <FileText size={16} /> New Report
        </button>
      </div>

      {/* Stats row */}
      <div className="admin-stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: '2rem' }}>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(201,168,76,0.1)', color: '#c9a84c' }}>
            <FileText size={18} />
          </div>
          <div className="admin-stat-label">Total Reports</div>
          <div className="admin-stat-value">{stats.total}</div>
          <div className="admin-stat-sub">This workspace</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(74,222,128,0.1)', color: '#4ade80' }}>
            <Award size={18} />
          </div>
          <div className="admin-stat-label">Avg Quality</div>
          <div className="admin-stat-value">{stats.avgQuality}</div>
          <div className="admin-stat-sub">Silver tier avg</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(96,165,250,0.1)', color: '#60a5fa' }}>
            <Download size={18} />
          </div>
          <div className="admin-stat-label">Total Exports</div>
          <div className="admin-stat-value">{stats.totalExports}</div>
          <div className="admin-stat-sub">PDF, DOCX, PPTX</div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon" style={{ background: 'rgba(249,115,22,0.1)', color: '#f97316' }}>
            <TrendingUp size={18} />
          </div>
          <div className="admin-stat-label">Total Words</div>
          <div className="admin-stat-value">{(stats.totalWords / 1000).toFixed(0)}K</div>
          <div className="admin-stat-sub">Across all reports</div>
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1rem', alignItems: 'center' }}>
        <div className="ar-search">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search reports or members..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Type filter pills */}
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          {['All', 'market', 'competitive', 'due-diligence', 'policy'].map(type => (
            <button
              key={type}
              className={`ar-type-btn ${activeType === type ? 'active' : ''}`}
              onClick={() => setActiveType(type)}
              style={activeType === type && type !== 'All' ? { borderColor: TYPE_COLORS[type], color: TYPE_COLORS[type] } : {}}
            >
              {type === 'All' ? 'All' : (TYPE_LABELS[type] || type)}
            </button>
          ))}
        </div>

        {/* Sort */}
        <div style={{ position: 'relative', marginLeft: 'auto' }}>
          <button className="admin-ghost-btn ar-sort-btn" onClick={() => setShowSort(!showSort)}>
            <Filter size={14} /> {currentSort?.label} <ChevronDown size={14} />
          </button>
          {showSort && (
            <div className="ar-sort-menu">
              {SORT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  className={`ar-sort-option ${sortBy === opt.value ? 'active' : ''}`}
                  onClick={() => { setSortBy(opt.value); setShowSort(false); }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="admin-table">
        <div className="table-header ar-table-header">
          <span>Report</span>
          <span>Author</span>
          <span>Type</span>
          <span>Quality</span>
          <span>Words</span>
          <span>Created</span>
          <span>Exports</span>
          <span></span>
        </div>

        {filtered.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--on-surface-muted)' }}>
            No reports match your search
          </div>
        ) : filtered.map(report => (
          <div key={report.id} className="table-row ar-table-row"
            onClick={() => navigate(`/reports/${report.id}`)}>
            <div className="member-info">
              <div className="report-row-icon-sm">
                <FileText size={14} />
              </div>
              <div>
                <div className="member-name ar-report-name">{report.title}</div>
              </div>
            </div>

            <div className="ar-author">{report.user_name}</div>

            <span className="ar-type-tag" style={{ color: TYPE_COLORS[report.type] || '#c9a84c' }}>
              {TYPE_LABELS[report.type] || report.type}
            </span>

            <span className={`quality-badge ${getQualityTier(report.quality_score)}`}>
              {report.quality_score}
            </span>

            <span className="table-value subtle">
              {(report.word_count / 1000).toFixed(1)}K
            </span>

            <span className="table-value subtle" style={{ fontSize: 'var(--text-xs)' }}>
              {formatRelativeDate(parseUTCDate(report.created_at))}
            </span>

            <span className="table-value">{report.exports || 0}</span>

            <div className="ar-row-actions" onClick={e => e.stopPropagation()}>
              <button className="admin-ghost-btn ar-action" onClick={() => navigate(`/export/${report.id}`)}>
                <Download size={14} />
              </button>
              <button className="admin-ghost-btn ar-action" onClick={() => navigate(`/reports/${report.id}`)}>
                <ExternalLink size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
