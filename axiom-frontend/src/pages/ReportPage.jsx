import React, { useEffect, useState, useRef, useCallback } from 'react';
import { FileText, Download, RefreshCw, Send, Lock, Share2, ChevronDown, ShieldCheck } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import { api } from '../lib/api';
import { ReportTypeBadge, UsageBadge } from '../components/shared';
import { formatRelativeDate, formatDate, parseUTCDate } from '../lib/utils';
import './ReportPage.css';

const REFINEMENT_SUGGESTIONS = [
  'Go deeper',
  'Expand recommendations',
  'Add more data',
  'Strengthen risks',
  'Shorten to brief',
];

const ReportPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const { addToast, openUpgradeModal } = useAppStore();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [tableOfContents, setTableOfContents] = useState([]);
  const [activeSection, setActiveSection] = useState(null);
  const [isRefining, setIsRefining] = useState(false);
  const [refinementText, setRefinementText] = useState('');
  const [refinementCount, setRefinementCount] = useState(0);

  const contentRef = useRef(null);
  const sectionRefs = useRef({});

  // Fetch report
  const fetchReport = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await api.getReport(id);
      setReport(data);

      // Extract headings for TOC
      const headings = extractHeadings(data.content);
      setTableOfContents(headings);
    } catch (error) {
      console.error('Failed to fetch report:', error);
      const message = error?.detail || error?.message || 'Failed to load report';
      setLoadError(message);
      addToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [id, addToast]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Intersection observer for active section highlighting
  useEffect(() => {
    if (!contentRef.current || tableOfContents.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        });
      },
      { threshold: 0.3 }
    );

    // Observe all heading elements
    document.querySelectorAll('.report-heading[data-id]').forEach((el) => {
      observer.observe(el);
    });

    return () => observer.disconnect();
  }, [tableOfContents]);

  const extractHeadings = (content) => {
    const lines = content.split('\n');
    const headings = [];

    lines.forEach((line, idx) => {
      if (line.startsWith('## ')) {
        const text = line.replace(/^## /, '').trim();
        headings.push({
          id: `heading-${idx}`,
          level: 2,
          text,
          index: idx,
        });
      } else if (line.startsWith('# ') && !line.startsWith('## ')) {
        const text = line.replace(/^# /, '').trim();
        headings.push({
          id: `heading-${idx}`,
          level: 1,
          text,
          index: idx,
        });
      }
    });

    return headings;
  };

  const handleExportPDF = useCallback(async () => {
    // TODO: Re-enable tier checks for production
    // if (!user) {
    //   openUpgradeModal();
    //   addToast('Sign up to export reports', 'info');
    //   return;
    // }
    // if (user?.tier === 'free') {
    //   openUpgradeModal();
    //   addToast('PDF export is available on paid plans', 'info');
    //   return;
    // }

    try {
      const result = await api.exportPDF(id);
      const downloadUrl = result.download_url || api.getExportDownloadUrl(result.export_id);
      const response = await fetch(downloadUrl, {
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report?.file_slug || 'lorenth-report'}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('Report exported as PDF', 'success');
    } catch (error) {
      console.error('Export error:', error);
      addToast('Failed to export PDF', 'error');
    }
  }, [id, user, report?.title, openUpgradeModal, addToast]);

  const handleExportDOCX = useCallback(async () => {
    // TODO: Re-enable tier checks for production
    // if (!user) {
    //   openUpgradeModal();
    //   addToast('Sign up to export reports', 'info');
    //   return;
    // }
    // if (user?.tier !== 'professional') {
    //   openUpgradeModal();
    //   addToast('DOCX export is available on Professional plan', 'info');
    //   return;
    // }

    try {
      const result = await api.exportDOCX(id);
      const downloadUrl = result.download_url || api.getExportDownloadUrl(result.export_id);
      const response = await fetch(downloadUrl, {
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report?.file_slug || 'lorenth-report'}.docx`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('Report exported as DOCX', 'success');
    } catch (error) {
      console.error('Export error:', error);
      addToast('Failed to export DOCX', 'error');
    }
  }, [id, user, report?.title, openUpgradeModal, addToast]);

  const handleExportPPTX = useCallback(async () => {
    // TODO: Re-enable tier checks for production
    // if (!user) {
    //   openUpgradeModal();
    //   addToast('Sign up to export reports', 'info');
    //   return;
    // }
    // if (user?.tier !== 'professional') {
    //   openUpgradeModal();
    //   addToast('PPTX export is available on Professional plan', 'info');
    //   return;
    // }

    try {
      const result = await api.exportPPTX(id);
      const downloadUrl = result.download_url || api.getExportDownloadUrl(result.export_id);
      const response = await fetch(downloadUrl, {
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${report?.file_slug || 'lorenth-report'}.pptx`;
      a.click();
      window.URL.revokeObjectURL(url);
      addToast('Report exported as PPTX', 'success');
    } catch (error) {
      console.error('Export error:', error);
      addToast('Failed to export PPTX', 'error');
    }
  }, [id, user, report?.title, openUpgradeModal, addToast]);

  const handleRefine = useCallback(
    async (instruction) => {
      if (!user) {
        openUpgradeModal();
        addToast('Sign up to refine reports', 'info');
        return;
      }

      if (user?.tier === 'free' && refinementCount >= 2) {
        openUpgradeModal();
        addToast('Free tier is limited to 2 refinements per report', 'info');
        return;
      }

      const refinementInstr = instruction || refinementText;
      if (!refinementInstr.trim()) {
        addToast('Please enter a refinement instruction', 'error');
        return;
      }

      setIsRefining(true);

      try {
        const generator = api.refineReport(id, refinementInstr);

        let refinedContent = '';
        for await (const event of generator) {
          if (event.event === 'delta') {
            refinedContent += event.data.content;
          } else if (event.event === 'complete') {
            const updatedReport = await api.getReport(id);
            setReport(updatedReport);
            const headings = extractHeadings(updatedReport.content);
            setTableOfContents(headings);
            setRefinementCount((prev) => prev + 1);
          }
        }

        setRefinementText('');
        addToast('Report refined successfully', 'success');
      } catch (error) {
        console.error('Refinement error:', error);
        addToast('Failed to refine report', 'error');
      } finally {
        setIsRefining(false);
      }
    },
    [id, user, refinementCount, openUpgradeModal, addToast]
  );

  const scrollToSection = (headingId) => {
    const element = document.getElementById(headingId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (loading) {
    return (
      <div className="report-page">
        {/* Skeleton top bar */}
        <div className="rp-skeleton-topbar">
          <div className="rp-sk rp-sk-logo" />
          <div className="rp-sk rp-sk-breadcrumb" />
          <div className="rp-topbar-right">
            <div className="rp-sk rp-sk-btn" />
            <div className="rp-sk rp-sk-btn" />
            <div className="rp-sk rp-sk-btn-wide" />
          </div>
        </div>

        <div className="rp-skeleton-body">
          {/* Skeleton sidebar TOC */}
          <div className="rp-skeleton-sidebar">
            <div className="rp-sk rp-sk-toc-title" />
            {[100, 75, 85, 60, 90, 70, 80].map((w, i) => (
              <div key={i} className="rp-sk rp-sk-toc-item" style={{ width: `${w}%` }} />
            ))}
          </div>

          {/* Skeleton content area with Loading pill */}
          <div className="rp-skeleton-content">
            <div className="rp-skeleton-paper">
              <div className="rp-loading-pill">
                <div className="rp-loading-ring" />
                Loading...
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="report-page">
        <div className="report-error">
          <RefreshCw size={48} />
          <h2>Failed to load report</h2>
          <p style={{ color: 'var(--on-surface-muted)', maxWidth: '480px', textAlign: 'center' }}>{loadError}</p>
          <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
            <button onClick={fetchReport} className="btn btn-primary">
              Try Again
            </button>
            <button onClick={() => navigate('/')} className="btn btn-secondary">
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="report-page">
        <div className="report-error">
          <FileText size={48} />
          <h2>Report not found</h2>
          <p>The report you're looking for doesn't exist.</p>
          <button onClick={() => navigate('/reports')} className="btn btn-primary">
            Back to Reports
          </button>
        </div>
      </div>
    );
  }

  const isLocked = !user;
  const canExport = user && user.tier !== 'free';
  const canRefine = user;

  return (
    <div className="report-page">
      <div className="report-wrapper">
        {/* Main Content */}
        <div className="report-main" ref={contentRef}>
          {/* Cover Section */}
          <div className="report-cover">
            <div className="cover-content">
              <div className="cover-top">
                <ReportTypeBadge type={report.type} />
                {report.quality_score && (
                  <QualityBadge report={report} />
                )}
              </div>

              <h1 className="cover-title">{report.title}</h1>

              {report.subtitle && typeof report.subtitle === 'string' && !report.subtitle.startsWith('{') && (
                <p className="cover-subtitle">{report.subtitle}</p>
              )}

              <div className="cover-meta">
                <span>{formatDate(parseUTCDate(report.created_at))}</span>
                <span>•</span>
                <span>{report.word_count} words</span>
                {report.model && (
                  <>
                    <span>•</span>
                    <span>{report.model}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Report Body */}
          <div className="report-body">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                h1: ({ node, ...props }) => (
                  <h1 className="report-heading" data-id={`heading-${Math.random()}`} {...props} />
                ),
                h2: ({ node, ...props }) => (
                  <h2 className="report-heading" data-id={`heading-${Math.random()}`} {...props} />
                ),
                h3: ({ node, ...props }) => <h3 className="report-subheading" {...props} />,
                p: ({ node, ...props }) => <p className="report-p" {...props} />,
                blockquote: ({ node, ...props }) => (
                  <blockquote className="report-callout" {...props} />
                ),
                code: ({ node, inline, ...props }) =>
                  inline ? (
                    <code className="report-code-inline" {...props} />
                  ) : (
                    <pre className="report-code-block">
                      <code {...props} />
                    </pre>
                  ),
                ul: ({ node, ...props }) => <ul className="report-list" {...props} />,
                ol: ({ node, ...props }) => <ol className="report-list-ordered" {...props} />,
                li: ({ node, ...props }) => <li className="report-list-item" {...props} />,
                table: ({ node, ...props }) => (
                  <div className="report-table-wrapper">
                    <table className="report-table" {...props} />
                  </div>
                ),
                td: ({ node, ...props }) => <td className="report-td" {...props} />,
                th: ({ node, ...props }) => <th className="report-th" {...props} />,
              }}
            >
              {report.content}
            </ReactMarkdown>
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="report-sidebar">
          {/* Table of Contents */}
          {tableOfContents.length > 0 && (
            <div className="sidebar-section">
              <h3 className="sidebar-title">Contents</h3>
              <nav className="toc-nav">
                {tableOfContents.map((heading) => (
                  <button
                    key={heading.id}
                    onClick={() => scrollToSection(heading.id)}
                    className={`toc-link ${activeSection === heading.id ? 'active' : ''}`}
                    data-level={heading.level}
                  >
                    {heading.text}
                  </button>
                ))}
              </nav>
            </div>
          )}

          {/* Report Info */}
          <div className="sidebar-section">
            <h3 className="sidebar-title">Report Info</h3>
            <div className="info-grid">
              <div className="info-item">
                <span className="info-label">Type</span>
                <span className="info-value">{report.type}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Format</span>
                <span className="info-value">{report.format}</span>
              </div>
              <div className="info-item">
                <span className="info-label">Created</span>
                <span className="info-value">
                  {formatRelativeDate(parseUTCDate(report.created_at))}
                </span>
              </div>
              {report.word_count && (
                <div className="info-item">
                  <span className="info-label">Words</span>
                  <span className="info-value">{report.word_count}</span>
                </div>
              )}
            </div>
          </div>

          {/* Quality Section */}
          {report.quality_score && (
            <QualitySidebarSection report={report} />
          )}

          {/* Export Section */}
          <div className="sidebar-section">
            <h3 className="sidebar-title">Export</h3>
            <div className="export-buttons">
              <button
                onClick={handleExportPDF}
                className={`export-btn ${!canExport ? 'locked' : ''}`}
                title={isLocked ? 'Sign up to export' : user?.tier === 'free' ? 'Upgrade to export PDF' : ''}
              >
                <Download size={16} />
                PDF
                {!canExport && <Lock size={12} />}
              </button>
              <button
                onClick={handleExportDOCX}
                className={`export-btn ${user?.tier !== 'professional' ? 'locked' : ''}`}
                title={isLocked ? 'Sign up to export' : 'Available on Professional plan'}
              >
                <Download size={16} />
                DOCX
                {user?.tier !== 'professional' && <Lock size={12} />}
              </button>
              <button
                onClick={handleExportPPTX}
                className={`export-btn ${user?.tier !== 'professional' ? 'locked' : ''}`}
                title={isLocked ? 'Sign up to export' : 'Available on Professional plan'}
              >
                <Download size={16} />
                PPTX
                {user?.tier !== 'professional' && <Lock size={12} />}
              </button>
            </div>
          </div>

          {/* Advanced Refine */}
          {canRefine && (
            <div className="sidebar-section">
              <h3 className="sidebar-title">Advanced Refine</h3>
              <button
                className="export-btn"
                style={{ width: '100%', justifyContent: 'center' }}
                onClick={() => navigate(`/reports/${id}/refine`)}
              >
                <RefreshCw size={14} />
                Add Data / Go Deeper / Shorten
              </button>
            </div>
          )}

          {/* Quick Refine */}
          <div className="sidebar-section">
            <h3 className="sidebar-title">Quick Refine</h3>
            <div className="refine-suggestions">
              {REFINEMENT_SUGGESTIONS.map((suggestion, idx) => (
                <button
                  key={idx}
                  onClick={() => handleRefine(suggestion)}
                  disabled={
                    isRefining ||
                    !canRefine ||
                    (user?.tier === 'free' && refinementCount >= 2)
                  }
                  className="refine-btn"
                  title={
                    !canRefine
                      ? 'Sign up to refine'
                      : refinementCount >= 2 && user?.tier === 'free'
                        ? 'Refinement limit reached'
                        : ''
                  }
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Refine Bar */}
      <div className={`report-refine-bar ${!canRefine ? 'locked' : ''}`}>
        <div className="refine-bar-content">
          {!canRefine && (
            <div className="refine-gate">
              <p>Sign up to refine and save this report</p>
              <button onClick={() => openUpgradeModal()} className="refine-gate-btn">
                Get Started
              </button>
            </div>
          )}
          {canRefine && (
            <>
              <input
                type="text"
                value={refinementText}
                onChange={(e) => setRefinementText(e.target.value)}
                placeholder="Refine this report..."
                className="refine-input"
                disabled={isRefining}
              />
              <button
                onClick={() => handleRefine()}
                disabled={isRefining || !refinementText.trim()}
                className="refine-send"
                title="Send refinement request"
              >
                <Send size={18} />
              </button>
              {user?.tier === 'free' && (
                <span className="refine-count">{refinementCount} / 2 used</span>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

function getQualityTier(score) {
  if (score >= 85) return 'gold';
  if (score >= 70) return 'silver';
  return 'bronze';
}

function getTierLabel(score) {
  if (score >= 85) return 'Gold';
  if (score >= 70) return 'Silver';
  return 'Bronze';
}

// ── QualityBadge: shown on the report cover ───────────────────────────────
function QualityBadge({ report }) {
  const score = report.quality_score;
  const tier = getQualityTier(score);
  const label = getTierLabel(score);

  // Pull live-grounding stat from quality_flags if available
  const flags = report.quality_flags || {};
  const components = flags.components || {};
  const grounding = components.grounding || {};
  const matched = grounding.details?.claims_matched;
  const extracted = grounding.details?.claims_extracted;
  const liveGrounded = flags.live_grounded;

  return (
    <div className="cover-quality-wrapper">
      <div className={`cover-quality quality-${tier}`}>
        <span className="quality-score-num">{Math.round(score)}</span>
        <span className="quality-score-denom">/100</span>
        <span className="quality-tier-label">{label}</span>
      </div>
      {liveGrounded && matched != null && extracted != null && extracted > 0 && (
        <div className="cover-live-verified">
          <ShieldCheck size={12} />
          {matched}/{extracted} figures live-verified
        </div>
      )}
      {flags.capped_for_no_live_data && (
        <div className="cover-live-warning">
          ⚠ No live data — score capped
        </div>
      )}
    </div>
  );
}

// ── QualitySidebarSection: collapsible detail panel in sidebar ────────────
function QualitySidebarSection({ report }) {
  const [expanded, setExpanded] = useState(false);
  const flags = report.quality_flags || {};
  const components = flags.components || {};
  const grounding = components.grounding?.details || {};
  const structural = components.structural?.details || {};
  const qualitative = components.qualitative?.details || {};
  const score = report.quality_score;
  const tier = getQualityTier(score);

  const matched = grounding.claims_matched;
  const extracted = grounding.claims_extracted;
  const matchRate = grounding.match_rate;
  const wordCount = structural.word_count;
  const tableCount = structural.table_count;
  const citationCount = structural.citation_count;
  const liveGrounded = flags.live_grounded;
  const capped = flags.capped_for_no_live_data;

  return (
    <div className="sidebar-section quality-sidebar-section">
      <button
        className="quality-sidebar-header"
        onClick={() => setExpanded((v) => !v)}
      >
        <h3 className="sidebar-title" style={{ margin: 0 }}>Intelligence Score</h3>
        <div className="quality-sidebar-score-row">
          <span className={`quality-badge-small quality-${tier}`}>
            {Math.round(score)}/100
          </span>
          <ChevronDown
            size={14}
            className={`quality-chevron ${expanded ? 'expanded' : ''}`}
          />
        </div>
      </button>

      {expanded && (
        <div className="quality-detail-panel">
          {/* Primary signal: live verification */}
          {liveGrounded && extracted > 0 && (
            <div className="quality-detail-row highlight">
              <span className="quality-detail-label">
                <ShieldCheck size={11} /> Live Verified
              </span>
              <span className="quality-detail-value">
                {matched}/{extracted} figures ({Math.round((matchRate || 0) * 100)}%)
              </span>
            </div>
          )}
          {capped && (
            <div className="quality-detail-row warning">
              <span className="quality-detail-label">⚠ Live Data</span>
              <span className="quality-detail-value">Not used — score capped at 60</span>
            </div>
          )}
          {/* Secondary stats */}
          {wordCount != null && (
            <div className="quality-detail-row">
              <span className="quality-detail-label">Word Count</span>
              <span className="quality-detail-value">{wordCount.toLocaleString()}</span>
            </div>
          )}
          {tableCount != null && (
            <div className="quality-detail-row">
              <span className="quality-detail-label">Data Tables</span>
              <span className="quality-detail-value">{tableCount}</span>
            </div>
          )}
          {citationCount != null && (
            <div className="quality-detail-row">
              <span className="quality-detail-label">Citations</span>
              <span className="quality-detail-value">{citationCount}</span>
            </div>
          )}
          {/* Qualitative flags */}
          {Object.keys(qualitative).length > 0 && (
            <>
              {qualitative.so_what != null && (
                <div className="quality-detail-row">
                  <span className="quality-detail-label">So-What Depth</span>
                  <span className={`quality-flag ${qualitative.so_what ? 'pass' : 'fail'}`}>
                    {qualitative.so_what ? '✓' : '✗'}
                  </span>
                </div>
              )}
              {qualitative.actionable != null && (
                <div className="quality-detail-row">
                  <span className="quality-detail-label">Actionable Recs</span>
                  <span className={`quality-flag ${qualitative.actionable ? 'pass' : 'fail'}`}>
                    {qualitative.actionable ? '✓' : '✗'}
                  </span>
                </div>
              )}
              {qualitative.writing != null && (
                <div className="quality-detail-row">
                  <span className="quality-detail-label">Writing Quality</span>
                  <span className={`quality-flag ${qualitative.writing ? 'pass' : 'fail'}`}>
                    {qualitative.writing ? '✓' : '✗'}
                  </span>
                </div>
              )}
            </>
          )}
          {/* Primary gap note */}
          {qualitative.primary_gap && (
            <p className="quality-gap-note">
              {qualitative.primary_gap}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default ReportPage;
