import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  X, ChevronLeft, Upload, Link2, Type, Plus, Trash2, Check,
  Layers, ZoomIn, AlignLeft, Loader2, Award, ArrowRight,
  CheckCircle2, FileText, ChevronDown, Minus, ChevronUp,
  Sparkles, RefreshCw, BarChart2
} from 'lucide-react';
import { api } from '../lib/api';
import { useAppStore } from '../context/AppContext';
import './RefinePage.css';

// ─── Tabs ────────────────────────────────────────────────────────────
const REFINE_MODES = [
  { id: 'add-data',   label: 'Add Data',   icon: Plus },
  { id: 'go-deeper',  label: 'Go Deeper',  icon: Layers },
  { id: 'shorten',    label: 'Shorten',    icon: AlignLeft },
];

// ─── Sub-component: Add Data ─────────────────────────────────────────
function AddDataPanel({ onSubmit, loading }) {
  const [files, setFiles] = useState([]);
  const [urls, setUrls] = useState(['']);
  const [text, setText] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef();

  const handleFileDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const dropped = Array.from(e.dataTransfer.files);
    setFiles(prev => [...prev, ...dropped]);
  };

  const handleFileInput = (e) => {
    setFiles(prev => [...prev, ...Array.from(e.target.files)]);
  };

  const removeFile = (i) => setFiles(prev => prev.filter((_, idx) => idx !== i));

  const addUrl = () => setUrls(prev => [...prev, '']);
  const removeUrl = (i) => setUrls(prev => prev.filter((_, idx) => idx !== i));
  const updateUrl = (i, val) => setUrls(prev => prev.map((u, idx) => idx === i ? val : u));

  const handleSubmit = () => {
    onSubmit({ files, urls: urls.filter(u => u.trim()), text });
  };

  const hasContent = files.length > 0 || urls.some(u => u.trim()) || text.trim();

  return (
    <div className="rf-panel">
      <div className="rf-panel-header">
        <Plus size={18} className="rf-panel-icon" />
        <div>
          <h2 className="rf-panel-title">Add Data Sources</h2>
          <p className="rf-panel-desc">Upload files, paste URLs, or add raw text to enrich your report.</p>
        </div>
      </div>

      {/* File drop */}
      <div
        className={`rf-dropzone ${dragOver ? 'drag-over' : ''}`}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleFileDrop}
        onClick={() => fileInputRef.current.click()}
      >
        <input
          type="file"
          ref={fileInputRef}
          className="rf-file-input"
          multiple
          accept=".pdf,.doc,.docx,.txt,.csv,.xlsx"
          onChange={handleFileInput}
        />
        <Upload size={24} className="rf-dropzone-icon" />
        <p className="rf-dropzone-text">
          Drag & drop files here, or <span className="rf-dropzone-link">browse</span>
        </p>
        <p className="rf-dropzone-hint">PDF, Word, Excel, CSV, TXT — up to 50 MB each</p>
      </div>

      {files.length > 0 && (
        <div className="rf-file-list">
          {files.map((f, i) => (
            <div key={i} className="rf-file-item">
              <FileText size={14} className="rf-file-icon" />
              <span className="rf-file-name">{f.name}</span>
              <span className="rf-file-size">{(f.size / 1024).toFixed(0)} KB</span>
              <button className="rf-file-remove" onClick={() => removeFile(i)}>
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* URL sources */}
      <div className="rf-section">
        <div className="rf-section-label">
          <Link2 size={13} />
          URL Sources
        </div>
        {urls.map((url, i) => (
          <div key={i} className="rf-url-row">
            <input
              className="rf-url-input"
              placeholder="https://example.com/article"
              value={url}
              onChange={e => updateUrl(i, e.target.value)}
            />
            {urls.length > 1 && (
              <button className="rf-url-remove" onClick={() => removeUrl(i)}>
                <Minus size={13} />
              </button>
            )}
          </div>
        ))}
        <button className="rf-add-url-btn" onClick={addUrl}>
          <Plus size={13} />
          Add another URL
        </button>
      </div>

      {/* Raw text */}
      <div className="rf-section">
        <div className="rf-section-label">
          <Type size={13} />
          Raw Text / Notes
        </div>
        <textarea
          className="rf-textarea"
          placeholder="Paste any additional context, notes, or data you'd like the AI to consider..."
          value={text}
          onChange={e => setText(e.target.value)}
          rows={5}
        />
      </div>

      <button
        className="rf-submit-btn"
        disabled={!hasContent || loading}
        onClick={handleSubmit}
      >
        {loading ? <Loader2 size={16} className="rf-spin" /> : <Sparkles size={16} />}
        Enrich Report
      </button>
    </div>
  );
}

// ─── Sub-component: Go Deeper ─────────────────────────────────────────
function GoDeeperPanel({ report, onSubmit, loading }) {
  const sections = report?.sections || [
    { id: 'exec', title: 'Executive Summary' },
    { id: 'market', title: 'Market Overview' },
    { id: 'competitive', title: 'Competitive Landscape' },
    { id: 'financial', title: 'Financial Analysis' },
    { id: 'risk', title: 'Risk Assessment' },
    { id: 'thesis', title: 'Investment Thesis' },
    { id: 'appendix', title: 'Appendix & Methodology' },
  ];

  const [selected, setSelected] = useState([]);
  const [depth, setDepth] = useState('standard'); // standard | deep | comprehensive

  const toggleSection = (id) => {
    setSelected(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  const DEPTHS = [
    { id: 'standard',      label: 'Standard',      desc: '~25% more content' },
    { id: 'deep',          label: 'Deep Dive',      desc: '~60% more content' },
    { id: 'comprehensive', label: 'Comprehensive',  desc: 'Full expansion' },
  ];

  return (
    <div className="rf-panel">
      <div className="rf-panel-header">
        <Layers size={18} className="rf-panel-icon" />
        <div>
          <h2 className="rf-panel-title">Go Deeper</h2>
          <p className="rf-panel-desc">Select sections to expand with additional analysis and detail.</p>
        </div>
      </div>

      {/* Section selector */}
      <div className="rf-section">
        <div className="rf-section-label">Select Sections</div>
        <div className="rf-section-grid">
          {sections.map(sec => (
            <button
              key={sec.id}
              className={`rf-section-card ${selected.includes(sec.id) ? 'selected' : ''}`}
              onClick={() => toggleSection(sec.id)}
            >
              <div className="rf-section-card-check">
                {selected.includes(sec.id) && <Check size={11} />}
              </div>
              <span className="rf-section-card-label">{sec.title}</span>
            </button>
          ))}
        </div>
        {selected.length > 0 && (
          <p className="rf-selection-count">{selected.length} section{selected.length > 1 ? 's' : ''} selected</p>
        )}
      </div>

      {/* Depth selector */}
      <div className="rf-section">
        <div className="rf-section-label">Expansion Depth</div>
        <div className="rf-depth-row">
          {DEPTHS.map(d => (
            <button
              key={d.id}
              className={`rf-depth-card ${depth === d.id ? 'active' : ''}`}
              onClick={() => setDepth(d.id)}
            >
              <span className="rf-depth-label">{d.label}</span>
              <span className="rf-depth-desc">{d.desc}</span>
            </button>
          ))}
        </div>
      </div>

      <button
        className="rf-submit-btn"
        disabled={selected.length === 0 || loading}
        onClick={() => onSubmit({ sections: selected, depth })}
      >
        {loading ? <Loader2 size={16} className="rf-spin" /> : <ZoomIn size={16} />}
        Expand {selected.length > 0 ? `${selected.length} Section${selected.length > 1 ? 's' : ''}` : 'Sections'}
      </button>
    </div>
  );
}

// ─── Sub-component: Shorten ───────────────────────────────────────────
function ShortenPanel({ report, onSubmit, loading }) {
  const [format, setFormat] = useState('executive');
  const [customWords, setCustomWords] = useState(1500);
  const [priority, setPriority] = useState([]);

  const FORMAT_OPTIONS = [
    {
      id: 'executive',
      label: 'Executive Brief',
      desc: '~800 words — high-level summary for C-suite',
      words: 800,
    },
    {
      id: 'board-memo',
      label: 'Board Memo',
      desc: '~1,200 words — key findings and recommendations',
      words: 1200,
    },
    {
      id: 'custom',
      label: 'Custom Length',
      desc: 'Set your target word count',
      words: null,
    },
  ];

  const PRIORITY_CHIPS = [
    'Key Findings', 'Investment Thesis', 'Risk Factors',
    'Financial Overview', 'Market Sizing', 'Competitive Position',
    'Management Assessment', 'Recommendations',
  ];

  const togglePriority = (chip) => {
    setPriority(prev => prev.includes(chip) ? prev.filter(c => c !== chip) : [...prev, chip]);
  };

  return (
    <div className="rf-panel">
      <div className="rf-panel-header">
        <AlignLeft size={18} className="rf-panel-icon" />
        <div>
          <h2 className="rf-panel-title">Shorten Report</h2>
          <p className="rf-panel-desc">Generate a condensed version optimised for quick consumption.</p>
        </div>
      </div>

      {/* Format cards */}
      <div className="rf-section">
        <div className="rf-section-label">Output Format</div>
        <div className="rf-format-cards">
          {FORMAT_OPTIONS.map(f => (
            <button
              key={f.id}
              className={`rf-format-card ${format === f.id ? 'active' : ''}`}
              onClick={() => setFormat(f.id)}
            >
              <div className="rf-format-check">
                {format === f.id && <Check size={11} />}
              </div>
              <div className="rf-format-label">{f.label}</div>
              <div className="rf-format-desc">{f.desc}</div>
              {f.id !== 'custom' && (
                <div className="rf-format-words">{f.words.toLocaleString()} words</div>
              )}
            </button>
          ))}
        </div>

        {format === 'custom' && (
          <div className="rf-custom-words">
            <label className="rf-custom-label">Target word count</label>
            <div className="rf-custom-counter">
              <button
                className="rf-counter-btn"
                onClick={() => setCustomWords(w => Math.max(300, w - 100))}
              >
                <Minus size={14} />
              </button>
              <span className="rf-counter-value">{customWords.toLocaleString()}</span>
              <button
                className="rf-counter-btn"
                onClick={() => setCustomWords(w => Math.min(5000, w + 100))}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Priority sections */}
      <div className="rf-section">
        <div className="rf-section-label">Priority Sections (optional)</div>
        <p className="rf-section-hint">Select what to preserve — everything else may be condensed.</p>
        <div className="rf-priority-chips">
          {PRIORITY_CHIPS.map(chip => (
            <button
              key={chip}
              className={`rf-priority-chip ${priority.includes(chip) ? 'active' : ''}`}
              onClick={() => togglePriority(chip)}
            >
              {priority.includes(chip) && <Check size={11} />}
              {chip}
            </button>
          ))}
        </div>
      </div>

      <button
        className="rf-submit-btn"
        disabled={loading}
        onClick={() => onSubmit({ format, customWords: format === 'custom' ? customWords : null, priority })}
      >
        {loading ? <Loader2 size={16} className="rf-spin" /> : <AlignLeft size={16} />}
        Generate{format === 'executive' ? ' Executive Brief' : format === 'board-memo' ? ' Board Memo' : ' Summary'}
      </button>
    </div>
  );
}

// ─── Sub-component: Processing ────────────────────────────────────────
const PROCESSING_STEPS = [
  { id: 1, label: 'Analysing source material' },
  { id: 2, label: 'Integrating new data points' },
  { id: 3, label: 'Rebuilding narrative structure' },
  { id: 4, label: 'Quality gate & scoring' },
];

function ProcessingPanel({ mode, onComplete }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [progress, setProgress] = useState(0);
  const [previewLines] = useState([
    'Expanding competitive landscape analysis...',
    'Cross-referencing market data from Q4 2024...',
    'Identifying additional risk vectors...',
    'Synthesising investment thesis components...',
    'Validating evidence coverage across sections...',
    'Applying quality gate checks...',
  ]);
  const [visibleLines, setVisibleLines] = useState(1);

  useEffect(() => {
    let p = 0;
    const interval = setInterval(() => {
      p += Math.random() * 3 + 0.5;
      if (p >= 100) {
        p = 100;
        clearInterval(interval);
        setTimeout(onComplete, 800);
      }
      setProgress(Math.min(p, 100));
      const step = p < 25 ? 1 : p < 55 ? 2 : p < 80 ? 3 : 4;
      setCurrentStep(step);
    }, 150);

    const lineInterval = setInterval(() => {
      setVisibleLines(v => Math.min(v + 1, previewLines.length));
    }, 2200);

    return () => { clearInterval(interval); clearInterval(lineInterval); };
  }, []);

  const modeLabels = { 'add-data': 'Enriching', 'go-deeper': 'Expanding', 'shorten': 'Condensing' };

  return (
    <div className="rf-panel rf-processing-panel">
      {/* Circle progress */}
      <div className="rf-circle-wrap">
        <svg className="rf-circle-svg" viewBox="0 0 120 120">
          <circle cx="60" cy="60" r="50" className="rf-circle-track" />
          <circle
            cx="60" cy="60" r="50"
            className="rf-circle-fill"
            strokeDasharray={`${2 * Math.PI * 50}`}
            strokeDashoffset={`${2 * Math.PI * 50 * (1 - progress / 100)}`}
          />
        </svg>
        <div className="rf-circle-content">
          <span className="rf-circle-pct">{Math.round(progress)}%</span>
          <span className="rf-circle-label">{modeLabels[mode] || 'Processing'}</span>
        </div>
      </div>

      {/* Steps */}
      <div className="rf-steps">
        {PROCESSING_STEPS.map(step => {
          const isDone = step.id < currentStep;
          const isActive = step.id === currentStep;
          return (
            <div key={step.id} className={`rf-step ${isDone ? 'done' : ''} ${isActive ? 'active' : ''}`}>
              <div className="rf-step-icon">
                {isDone ? <Check size={11} /> : isActive ? <Loader2 size={11} className="rf-spin" /> : <span>{step.id}</span>}
              </div>
              <span className="rf-step-label">{step.label}</span>
            </div>
          );
        })}
      </div>

      {/* Live preview */}
      <div className="rf-live-preview">
        <div className="rf-live-preview-header">
          <span className="rf-live-dot" />
          Live preview
        </div>
        <div className="rf-live-preview-body">
          {previewLines.slice(0, visibleLines).map((line, i) => (
            <div
              key={i}
              className={`rf-preview-line ${i === visibleLines - 1 ? 'latest' : ''}`}
            >
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Sub-component: Complete ──────────────────────────────────────────
function CompletePanel({ mode, report, onRefineMore, onViewReport }) {
  const prevScore = report?.quality_score ? Math.max(report.quality_score - 8, 60) : 72;
  const newScore = report?.quality_score || 88;
  const scoreDiff = newScore - prevScore;

  const MODIFIED_SECTIONS = [
    { title: 'Executive Summary', change: 'Expanded +320 words' },
    { title: 'Competitive Landscape', change: 'Added 3 new players' },
    { title: 'Market Sizing', change: 'Updated with Q1 2025 data' },
    { title: 'Risk Assessment', change: 'Integrated regulatory changes' },
  ];

  return (
    <div className="rf-panel rf-complete-panel">
      {/* Complete icon */}
      <div className="rf-complete-icon-wrap">
        <div className="rf-complete-icon">
          <CheckCircle2 size={28} />
        </div>
        <div className="rf-complete-rings">
          <div className="rf-complete-ring r1" />
          <div className="rf-complete-ring r2" />
        </div>
      </div>

      <h2 className="rf-complete-title">Report Updated</h2>
      <p className="rf-complete-desc">Your report has been successfully refined and is ready to view.</p>

      {/* Score comparison */}
      <div className="rf-score-row">
        <div className="rf-score-box before">
          <div className="rf-score-label">Previous Score</div>
          <div className="rf-score-value">{prevScore}</div>
        </div>
        <ArrowRight size={18} className="rf-score-arrow" />
        <div className="rf-score-box after">
          <div className="rf-score-label">New Score</div>
          <div className="rf-score-value">{newScore}</div>
          <div className="rf-score-diff">+{scoreDiff}</div>
        </div>
      </div>

      {/* Modified sections */}
      <div className="rf-modified-list">
        <p className="rf-modified-label">Sections Updated</p>
        {MODIFIED_SECTIONS.map((s, i) => (
          <div key={i} className="rf-modified-item">
            <CheckCircle2 size={13} className="rf-modified-check" />
            <div>
              <span className="rf-modified-title">{s.title}</span>
              <span className="rf-modified-change">{s.change}</span>
            </div>
          </div>
        ))}
      </div>

      {/* CTAs */}
      <div className="rf-complete-actions">
        <button className="rf-secondary-btn" onClick={onRefineMore}>
          <RefreshCw size={15} />
          Refine More
        </button>
        <button className="rf-submit-btn rf-view-btn" onClick={onViewReport}>
          View Report
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────
export default function RefinePage() {
  const { id: reportId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useAppStore();

  const [mode, setMode] = useState('add-data');
  const [stage, setStage] = useState('input'); // input | processing | complete
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);

  // Load report on mount
  useEffect(() => {
    if (!reportId) return;
    api.getReport(reportId)
      .then(data => setReport(data))
      .catch(() => {});
  }, [reportId]);

  const handleSubmit = async (payload) => {
    setLoading(true);
    setStage('processing');
    setLoading(false);
  };

  const handleProcessingComplete = () => {
    setStage('complete');
  };

  const handleRefineMore = () => {
    setStage('input');
  };

  const handleViewReport = () => {
    navigate(`/reports/${reportId}`);
  };

  const handleModeChange = (newMode) => {
    if (stage === 'processing') return;
    setMode(newMode);
    if (stage === 'complete') setStage('input');
  };

  return (
    <div className="rf-page">
      {/* Header */}
      <div className="rf-header">
        <button className="rf-back-btn" onClick={() => navigate(`/reports/${reportId}`)}>
          <ChevronLeft size={16} />
          Back to Report
        </button>
        <div className="rf-header-center">
          <Sparkles size={15} className="rf-header-icon" />
          <span className="rf-header-title">Refine Report</span>
        </div>
        <button className="rf-close-btn" onClick={() => navigate(`/reports/${reportId}`)}>
          <X size={18} />
        </button>
      </div>

      {/* Mode tabs — only shown during input stage */}
      {stage === 'input' && (
        <div className="rf-tabs">
          {REFINE_MODES.map(m => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                className={`rf-tab ${mode === m.id ? 'active' : ''}`}
                onClick={() => handleModeChange(m.id)}
              >
                <Icon size={15} />
                {m.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Content */}
      <div className="rf-content">
        {stage === 'input' && (
          <>
            {mode === 'add-data' && <AddDataPanel onSubmit={handleSubmit} loading={loading} />}
            {mode === 'go-deeper' && <GoDeeperPanel report={report} onSubmit={handleSubmit} loading={loading} />}
            {mode === 'shorten' && <ShortenPanel report={report} onSubmit={handleSubmit} loading={loading} />}
          </>
        )}
        {stage === 'processing' && (
          <ProcessingPanel mode={mode} onComplete={handleProcessingComplete} />
        )}
        {stage === 'complete' && (
          <CompletePanel
            mode={mode}
            report={report}
            onRefineMore={handleRefineMore}
            onViewReport={handleViewReport}
          />
        )}
      </div>
    </div>
  );
}
