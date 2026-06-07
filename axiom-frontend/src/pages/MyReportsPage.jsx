import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import { api } from '../lib/api';
import { formatRelativeDate, parseUTCDate } from '../lib/utils';
import {
  Plus, FileText, Search, Filter, Download, Trash2, ExternalLink,
  Award, Clock, ChevronDown, Globe, BookOpen, RefreshCw, Target
} from 'lucide-react';
import './MyReportsPage.css';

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

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'quality', label: 'Quality score' },
  { value: 'words', label: 'Word count' },
];

const TYPE_FILTERS = ['All', 'market', 'competitive', 'due-diligence', 'policy', 'financial', 'technical'];

export default function MyReportsPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { addToast } = useAppStore();

  const [reports, setReports] = useState([]);
  const [filtered, setFiltered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeType, setActiveType] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [showSort, setShowSort] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => { loadReports(); }, []);

  useEffect(() => {
    let result = [...reports];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(r =>
        r.title?.toLowerCase().includes(q) ||
        r.type?.toLowerCase().includes(q)
      );
    }
    if (activeType !== 'All') {
      result = result.filter(r => r.type === activeType);
    }
    result.sort((a, b) => {
      if (sortBy === 'newest') return new Date(b.created_at) - new Date(a.created_at);
      if (sortBy === 'oldest') return new Date(a.created_at) - new Date(b.created_at);
      if (sortBy === 'quality') return (b.quality_score || 0) - (a.quality_score || 0);
      if (sortBy === 'words') return (b.word_count || 0) - (a.word_count || 0);
      return 0;
    });
    setFiltered(result);
  }, [reports, searchQuery, activeType, sortBy]);

  const loadReports = async () => {
    try {
      const data = await api.listReports({ limit: 100, offset: 0 });
      setReports(data.reports || data || []);
    } catch (err) {
      addToast('Failed to load reports', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    if (!window.confirm('Delete this report? This cannot be undone.')) return;
    setDeletingId(id);
    try {
      await api.deleteReport(id);
      setReports(prev => prev.filter(r => r.id !== id));
      addToast('Report deleted', 'success');
    } catch (err) {
      addToast('Failed to delete report', 'error');
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async (e, id) => {
    e.stopPropagation();
    navigate(`/export/${id}`);
  };

  const currentSort = SORT_OPTIONS.find(s => s.value === sortBy);

  return (
    <div className="my-reports-page">
      {/* Header */}
      <div className="reports-header">
        <div>
          <h1 className="reports-title">My Reports</h1>
          <p className="reports-subtitle">
            {reports.length > 0 ? `${reports.length} report${reports.length !== 1 ? 's' : ''} generated` : 'Your research library'}
          </p>
        </div>
        <button className="reports-new-btn" onClick={() => navigate('/')}>
          <Plus size={18} />
          New Report
        </button>
      </div>

      {/* Controls */}
      <div className="reports-controls">
        {/* Search */}
        <div className="reports-search">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search reports..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Sort */}
        <div className="sort-dropdown" style={{ position: 'relative' }}>
          <button className="sort-btn" onClick={() => setShowSort(!showSort)}>
            <Filter size={14} />
            {currentSort?.label}
            <ChevronDown size={14} />
          </button>
          {showSort && (
            <div className="sort-menu">
              {SORT_OPTIONS.map(opt => (
                <button
                  key={opt.value}
                  className={`sort-option ${sortBy === opt.value ? 'active' : ''}`}
                  onClick={() => { setSortBy(opt.value); setShowSort(false); }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Type filters */}
      <div className="type-filters">
        {TYPE_FILTERS.map(type => (
          <button
            key={type}
            className={`type-filter-btn ${activeType === type ? 'active' : ''}`}
            onClick={() => setActiveType(type)}
            style={activeType === type && type !== 'All'
              ? { borderColor: TYPE_COLORS[type], color: TYPE_COLORS[type] }
              : {}
            }
          >
            {type === 'All' ? 'All Types' : (TYPE_LABELS[type] || type)}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="reports-loading">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="report-skeleton" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="reports-empty">
          {reports.length === 0 ? (
            <>
              {/* Globe illustration */}
              <div className="empty-globe-wrap">
                <div className="empty-globe">
                  <Globe size={52} strokeWidth={0.8} />
                </div>
                <div className="empty-globe-dot d1" />
                <div className="empty-globe-dot d2" />
                <div className="empty-globe-dot d3" />
              </div>

              <h3 className="empty-heading">No reports yet</h3>
              <p className="empty-body">
                Your generated reports will appear here. Create your first report<br />
                to get started with AI-powered research.
              </p>

              <button className="empty-generate-btn" onClick={() => navigate('/')}>
                Generate Report
              </button>

              <div className="empty-quick-tips">
                <p className="quick-tips-label">QUICK TIPS</p>
                <div className="quick-tips-grid">
                  <div className="quick-tip-card">
                    <Target size={18} className="tip-icon" />
                    <div className="tip-name">Be Specific</div>
                    <div className="tip-desc">Include industry, geography, and timeframe for better results.</div>
                  </div>
                  <div className="quick-tip-card">
                    <BookOpen size={18} className="tip-icon" />
                    <div className="tip-name">Use Briefs</div>
                    <div className="tip-desc">Browse our Brief Library for proven research frameworks.</div>
                  </div>
                  <div className="quick-tip-card">
                    <RefreshCw size={18} className="tip-icon" />
                    <div className="tip-name">Refine Later</div>
                    <div className="tip-desc">You can always go deeper or adjust after generation.</div>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              <Search size={32} strokeWidth={1} />
              <h3>No results found</h3>
              <p>Try a different search term or filter.</p>
              <button className="clear-filters-btn" onClick={() => { setSearchQuery(''); setActiveType('All'); }}>
                Clear filters
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="reports-table-wrap">
          {/* Table Header */}
          <div className="reports-table-header">
            <span>Report</span>
            <span>Type</span>
            <span>Quality</span>
            <span>Words</span>
            <span>Created</span>
            <span></span>
          </div>

          {/* Rows */}
          {filtered.map(report => (
            <div
              key={report.id}
              className={`report-row ${deletingId === report.id ? 'deleting' : ''}`}
              onClick={() => navigate(`/reports/${report.id}`)}
            >
              <div className="report-row-title">
                <div className="report-row-icon">
                  <FileText size={16} />
                </div>
                <div>
                  <div className="report-row-name">{report.title}</div>
                  {report.subtitle && typeof report.subtitle === 'string' && !report.subtitle.startsWith('{') && (
                    <div className="report-row-sub">{report.subtitle}</div>
                  )}
                </div>
              </div>

              <div className="report-row-type">
                <span className="type-tag" style={{ color: TYPE_COLORS[report.type] || '#c9a84c' }}>
                  {TYPE_LABELS[report.type] || report.type?.replace(/-/g, ' ') || '—'}
                </span>
              </div>

              <div className="report-row-quality">
                {report.quality_score ? (
                  <span className={`quality-chip ${getQualityTier(report.quality_score)}`}>
                    <Award size={12} />
                    {report.quality_score}
                  </span>
                ) : <span className="quality-chip none">—</span>}
              </div>

              <div className="report-row-words">
                {report.word_count ? `${(report.word_count / 1000).toFixed(1)}K` : '—'}
              </div>

              <div className="report-row-date">
                <Clock size={12} />
                {formatRelativeDate(parseUTCDate(report.created_at))}
              </div>

              <div className="report-row-actions" onClick={e => e.stopPropagation()}>
                <button
                  className="row-action-btn"
                  title="Export report"
                  onClick={e => handleExport(e, report.id)}
                >
                  <Download size={15} />
                </button>
                <button
                  className="row-action-btn"
                  title="Open report"
                  onClick={e => { e.stopPropagation(); navigate(`/reports/${report.id}`); }}
                >
                  <ExternalLink size={15} />
                </button>
                <button
                  className="row-action-btn danger"
                  title="Delete report"
                  onClick={e => handleDelete(e, report.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
