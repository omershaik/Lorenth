import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAppStore } from '../context/AppContext';
import { api } from '../lib/api';
import {
  FileText, FileType, Presentation, Download, Check,
  X, ChevronLeft, Star, Zap, Edit3, ArrowRight
} from 'lucide-react';
import './ExportPage.css';

const FORMATS = [
  {
    id: 'pdf',
    label: 'PDF',
    sublabel: 'Portable Document',
    icon: FileText,
    iconColor: '#ef4444',
    badge: 'Best Popular',
    badgeColor: '#c9a84c',
    description: 'Consulting-grade PDF with branded dark cover page, professional typography, and print-ready formatting.',
    includes: [
      'Branded cover page',
      'Dynamic table of contents',
      'Inline SVG charts',
      'Page numbering',
      'Quality score badge',
    ],
  },
  {
    id: 'docx',
    label: 'Word',
    sublabel: 'Microsoft Word',
    icon: Edit3,
    iconColor: '#3b82f6',
    badge: 'Editable',
    badgeColor: '#3b82f6',
    description: 'Fully formatted Word document ready for client delivery with heading hierarchy and styled tables.',
    includes: [
      'Heading hierarchy',
      'Styled data tables',
      'Embedded charts',
      'Lorenth branding',
      'Easy to customise',
    ],
  },
  {
    id: 'pptx',
    label: 'PowerPoint',
    sublabel: 'Microsoft PPTX',
    icon: Presentation,
    iconColor: '#f97316',
    badge: 'Presentation',
    badgeColor: '#f97316',
    description: 'AI-curated board presentation. Claude extracts the key insights and builds slides a McKinsey analyst would be proud of — not a dump of your report.',
    includes: [
      'AI insight extraction (Claude)',
      'BLUF executive summary slide',
      'Key stat callout cards',
      'Prioritised recommendations',
      'Native editable charts',
    ],
    loadingNote: 'Claude is curating your slides… this takes ~20 seconds.',
  },
];

const EXPORT_INCLUDES = [
  'Lorenth branding and cover page',
  'Auto-generated charts from data tables',
  'Dynamic table of contents',
  'Professional typography',
  'Quality score badge',
  'Source citations and appendix',
];

export default function ExportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToast } = useAppStore();

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState('pdf');
  const [exporting, setExporting] = useState(false);
  const [downloaded, setDownloaded] = useState(null);

  useEffect(() => {
    if (id) loadReport();
    else setLoading(false);
  }, [id]);

  const loadReport = async () => {
    try {
      const data = await api.getReport(id);
      setReport(data);
    } catch (err) {
      addToast('Could not load report', 'error');
    } finally {
      setLoading(false);
    }
  };

  const triggerDownload = (blob, format) => {
    const slug = report?.file_slug || report?.slug || 'axiom-report';
    const filename = `${slug}.${format}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
    return { format, filename, size: (blob.size / 1024 / 1024).toFixed(1) };
  };

  const handleDownload = async (formatId) => {
    setExporting(true);
    try {
      const format = formatId || selected;
      const blob = await api.exportReport(id, format);
      const meta = triggerDownload(blob, format);
      setDownloaded(meta);
    } catch (err) {
      addToast(`Export failed: ${err?.message || 'Unknown error'}`, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadAll = async () => {
    setExporting(true);
    for (const fmt of FORMATS) {
      try {
        const blob = await api.exportReport(id, fmt.id);
        triggerDownload(blob, fmt.id);
        // Small delay between downloads so browser doesn't block them
        await new Promise(r => setTimeout(r, 800));
      } catch (err) {
        addToast(`${fmt.label} export failed`, 'error');
      }
    }
    setExporting(false);
    addToast('All formats downloaded', 'success');
  };

  const selectedFormat = FORMATS.find(f => f.id === selected);

  if (loading) {
    return (
      <div className="export-page">
        <div className="export-loading">
          <div className="spinner" />
          <p>Loading report...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="export-page">
      {/* Top bar */}
      <div className="export-topbar">
        <div className="export-topbar-left">
          <button className="export-back-btn" onClick={() => navigate(id ? `/reports/${id}` : '/dashboard')}>
            <ChevronLeft size={18} /> Back
          </button>
          <div className="export-breadcrumb">
            <span>Dashboard</span>
            <span className="breadcrumb-sep">›</span>
            <span>{report?.title || 'Report'}</span>
            <span className="breadcrumb-sep">›</span>
            <span>Export Report</span>
          </div>
        </div>
        <button className="export-cancel-btn" onClick={() => navigate(id ? `/reports/${id}` : '/dashboard')}>
          Cancel
        </button>
      </div>

      <div className="export-layout">
        {/* Left sidebar */}
        <aside className="export-sidebar">
          <div className="export-sidebar-label">EXPORTING REPORT</div>
          <h2 className="export-sidebar-title">{report?.title || 'Report'}</h2>
          <div className="export-sidebar-meta">
            <span className="export-meta-tag">{report?.type?.replace(/-/g, ' ') || 'Research'}</span>
            <span className="export-meta-dot">·</span>
            <span>{report?.word_count ? `${(report.word_count / 1000).toFixed(1)}K words` : '—'}</span>
            <span className="export-meta-dot">·</span>
            {report?.quality_score && (
              <span className={`export-quality-badge ${report.quality_score >= 85 ? 'gold' : report.quality_score >= 70 ? 'silver' : 'bronze'}`}>
                {report.quality_score >= 85 ? '★ Gold' : report.quality_score >= 70 ? '● Silver' : '● Bronze'}
              </span>
            )}
          </div>

          <div className="export-divider" />

          <div className="export-includes-label">
            <Star size={14} /> Export Includes
          </div>
          <ul className="export-includes-list">
            {EXPORT_INCLUDES.map((item, i) => (
              <li key={i}>
                <Check size={12} className="export-check" />
                {item}
              </li>
            ))}
          </ul>

          <div className="export-divider" />

          <div className="export-plan-info">
            <div className="export-plan-label">YOUR PLAN · PROFESSIONAL</div>
            <div className="export-plan-desc">All export formats available</div>
            <div className="export-plan-sub">Unlimited exports this month</div>
          </div>
        </aside>

        {/* Main content */}
        <main className="export-main">
          <div className="export-main-header">
            <h1 className="export-main-title">Choose Export Format</h1>
            <p className="export-main-sub">Select how you'd like to download your report. All formats include Lorenth branding.</p>
          </div>

          <div className="export-formats-grid">
            {FORMATS.map(fmt => {
              const Icon = fmt.icon;
              const isSelected = selected === fmt.id;
              return (
                <div
                  key={fmt.id}
                  className={`export-format-card ${isSelected ? 'selected' : ''}`}
                  onClick={() => setSelected(fmt.id)}
                >
                  {fmt.badge && (
                    <div className="format-badge" style={{ background: `${fmt.badgeColor}20`, color: fmt.badgeColor }}>
                      {fmt.badge}
                    </div>
                  )}
                  <div className="format-icon" style={{ color: fmt.iconColor, background: `${fmt.iconColor}18` }}>
                    <Icon size={28} />
                  </div>
                  <h3 className="format-name">{fmt.label}</h3>
                  <p className="format-sublabel">{fmt.sublabel}</p>
                  <p className="format-desc">{fmt.description}</p>
                  <div className="format-divider" />
                  <div className="format-includes-label">INCLUDED</div>
                  <ul className="format-includes">
                    {fmt.includes.map((item, i) => (
                      <li key={i}><Check size={12} /> {item}</li>
                    ))}
                  </ul>
                  <button
                    className={`format-download-btn ${isSelected ? 'active' : ''}`}
                    onClick={e => { e.stopPropagation(); setSelected(fmt.id); handleDownload(fmt.id); }}
                    disabled={exporting}
                  >
                    {exporting && selected === fmt.id ? (
                      <><div className="btn-spinner" /> Generating...</>
                    ) : (
                      <>Download {fmt.label}</>
                    )}
                  </button>
                  {exporting && selected === fmt.id && fmt.loadingNote && (
                    <p className="format-loading-note">{fmt.loadingNote}</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="export-all-row">
            <Download size={15} />
            <button className="export-all-btn" onClick={handleDownloadAll} disabled={exporting}>
              Download all formats
            </button>
          </div>

          <p className="export-footer-note">Files are generated fresh on each download.</p>
        </main>
      </div>

      {/* Download complete overlay */}
      {downloaded && (
        <div className="download-complete-overlay" onClick={() => setDownloaded(null)}>
          <div className="download-complete-modal" onClick={e => e.stopPropagation()}>
            <div className="download-complete-icon">
              <Check size={28} />
            </div>
            <h3>Download Complete</h3>
            <p>Your {downloaded.format.toUpperCase()} has been downloaded. Check your downloads folder.</p>
            <div className="download-file-preview">
              <FileText size={20} />
              <div>
                <div className="download-filename">{downloaded.filename}</div>
                <div className="download-filesize">{downloaded.size} MB</div>
              </div>
              <Check size={18} className="download-file-check" />
            </div>
            <div className="download-complete-actions">
              <button className="download-another-btn" onClick={() => setDownloaded(null)}>
                Download Another Format
              </button>
              <button className="back-to-report-btn" onClick={() => navigate(`/reports/${id}`)}>
                Back to Report
              </button>
            </div>
            <div className="download-also">
              Also export as:{' '}
              {FORMATS.filter(f => f.id !== downloaded.format).map(f => (
                <button key={f.id} className="download-alt-btn" onClick={() => { setDownloaded(null); handleDownload(f.id); }}>
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
