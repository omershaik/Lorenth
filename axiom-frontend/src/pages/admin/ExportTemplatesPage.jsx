import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Upload, X, Check, AlertCircle, FileType, Edit3, Presentation,
  History, Plus, Loader, RefreshCw, Settings, Eye
} from 'lucide-react';
import './Admin.css';
import './ExportTemplates.css';

const TABS = [
  { id: 'pptx', label: 'PowerPoint', icon: Presentation },
  { id: 'word', label: 'Word',        icon: Edit3 },
  { id: 'pdf',  label: 'PDF',         icon: FileType },
];

const VALIDATION_CHECKS = [
  { id: 'cover',        label: 'Cover slide detected',        detail: 'Slide 1 will be used as the cover page' },
  { id: 'placeholders', label: 'Content placeholders found',  detail: 'Title and body placeholders detected on 18 slides' },
  { id: 'table',        label: 'Table layout available',      detail: 'Data tables can be inserted on slide 8' },
  { id: 'chart',        label: 'Chart placeholder found',     detail: 'Charts can be inserted on slides 10, 12, 16' },
  { id: 'closing',      label: 'Closing slide detected',      detail: 'Slide 24 will be used as the closing page' },
];

const PROCESSING_STEPS = [
  'Uploading file',
  'Validating structure',
  'Mapping placeholders',
  'Optimising layout',
  'Finalising template',
];

// PDF SETTINGS STATE
const DEFAULT_PDF = {
  bgColor: '#1a1a1a',
  accentColor: '#c9a84c',
  logoPosition: 'top-left',
  pageSize: 'A4',
  orientation: 'Portrait',
  margins: { top: 20, bottom: 20, left: 25, right: 25 },
  showHeader: true,
  showFooter: true,
  includeToc: true,
  watermark: false,
  headingFont: 'Inter',
  bodyFont: 'Inter',
  baseFontSize: '11',
  lineSpacing: '1.5',
};

const BG_COLORS  = ['#1a1a1a', '#0a0a0a', '#2a2a2a', '#f0ece4', '#ffffff'];
const ACC_COLORS = ['#c9a84c', '#3b82f6', '#4ade80', '#ef4444', '#ec4899'];

export default function ExportTemplatesPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('pptx');
  const fileInputRef = useRef(null);

  // Upload flow state
  const [uploadState, setUploadState] = useState('idle'); // idle | selected | processing | complete
  const [selectedFile, setSelectedFile] = useState(null);
  const [validationChecks, setValidationChecks] = useState([]);
  const [processingStep, setProcessingStep] = useState(0);
  const [processingPct, setProcessingPct] = useState(0);

  // PDF settings state
  const [pdfSettings, setPdfSettings] = useState(DEFAULT_PDF);

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0] || e.target?.files?.[0];
    if (!file) return;
    selectFile(file);
  };

  const selectFile = (file) => {
    setSelectedFile(file);
    setUploadState('selected');
    // Simulate validation checks appearing
    setValidationChecks([]);
    let i = 0;
    const interval = setInterval(() => {
      if (i < VALIDATION_CHECKS.length) {
        setValidationChecks(prev => [...prev, VALIDATION_CHECKS[i]]);
        i++;
      } else {
        clearInterval(interval);
      }
    }, 300);
  };

  const handleUpload = () => {
    setUploadState('processing');
    setProcessingStep(0);
    setProcessingPct(0);
    let step = 0;
    let pct = 0;
    const interval = setInterval(() => {
      pct += 3;
      setProcessingPct(pct);
      if (pct % 20 === 0 && step < PROCESSING_STEPS.length - 1) {
        step++;
        setProcessingStep(step);
      }
      if (pct >= 100) {
        clearInterval(interval);
        setProcessingStep(PROCESSING_STEPS.length - 1);
        setTimeout(() => setUploadState('complete'), 400);
      }
    }, 60);
  };

  const resetUpload = () => {
    setUploadState('idle');
    setSelectedFile(null);
    setValidationChecks([]);
    setProcessingStep(0);
    setProcessingPct(0);
  };

  const updatePdf = (key, value) => setPdfSettings(prev => ({ ...prev, [key]: value }));
  const updateMargin = (side, value) => setPdfSettings(prev => ({
    ...prev,
    margins: { ...prev.margins, [side]: value }
  }));

  const ext = { pptx: '.pptx', word: '.docx', pdf: '.pdf' };
  const accept = { pptx: '.pptx', word: '.docx', pdf: '.pdf' };

  return (
    <div className="admin-content">
      <div className="admin-header-row">
        <div>
          <div className="admin-breadcrumb">
            <span>Export Templates</span>
          </div>
          <h1 className="admin-title">Export Templates</h1>
          <p className="admin-subtitle" style={{ marginBottom: 0 }}>Upload custom branded templates for PowerPoint, Word, and PDF exports</p>
        </div>
        <button className="admin-ghost-btn" onClick={() => navigate('/admin/export-templates/history')}>
          <History size={15} /> Version History
        </button>
      </div>

      {/* Tabs */}
      <div className="et-tabs">
        {TABS.map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              className={`et-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => { setActiveTab(tab.id); resetUpload(); }}
            >
              <Icon size={15} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ==================== PPTX / WORD UPLOAD TAB ==================== */}
      {(activeTab === 'pptx' || activeTab === 'word') && (
        <div className="et-content">
          {/* Idle: drop zone */}
          {uploadState === 'idle' && (
            <div className="et-upload-card">
              <h3 className="et-section-title">Upload New Template</h3>
              <div
                className="et-dropzone"
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => e.preventDefault()}
                onDrop={handleDrop}
              >
                <div className="et-drop-icon">
                  <Upload size={28} />
                </div>
                <p className="et-drop-title">Drag and drop your template here</p>
                <p className="et-drop-sub">or click to browse · {activeTab === 'pptx' ? '.pptx files only' : '.docx files only'} · Max 50MB</p>
                <button className="admin-secondary-btn" style={{ marginTop: '1rem' }}>Browse Files</button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={accept[activeTab]}
                  style={{ display: 'none' }}
                  onChange={e => selectFile(e.target.files?.[0])}
                />
              </div>
            </div>
          )}

          {/* Selected: show file + validation */}
          {uploadState === 'selected' && selectedFile && (
            <div className="et-upload-card">
              <h3 className="et-section-title">Upload New Template</h3>

              {/* File card */}
              <div className="et-file-card selected">
                <div className="et-file-icon">
                  {activeTab === 'pptx' ? <Presentation size={20} /> : <Edit3 size={20} />}
                </div>
                <div className="et-file-info">
                  <div className="et-file-name">{selectedFile.name}</div>
                  <div className="et-file-meta">
                    <span>{(selectedFile.size / 1024 / 1024).toFixed(1)} MB</span>
                    <span>·</span>
                    <span className="et-ready-tag">Ready to upload</span>
                    <span>·</span>
                    <span>Selected just now</span>
                  </div>
                </div>
                <button className="et-remove-btn" onClick={resetUpload}>Remove</button>
              </div>

              {/* Validation + Preview */}
              <div className="et-validation-row">
                <div className="et-validation">
                  <h4 className="et-sub-title">Template Validation</h4>
                  <p className="et-sub-desc">We'll check your template for required elements before uploading</p>
                  <div className="et-checks">
                    {VALIDATION_CHECKS.map((check, i) => (
                      <div key={check.id} className={`et-check ${validationChecks.find(c => c.id === check.id) ? 'passed' : 'pending'}`}>
                        <div className="et-check-dot">
                          {validationChecks.find(c => c.id === check.id)
                            ? <Check size={12} />
                            : <div className="et-check-loading" />
                          }
                        </div>
                        <div>
                          <div className="et-check-label">{check.label}</div>
                          <div className="et-check-detail">{check.detail}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="et-preview">
                  <h4 className="et-sub-title">Preview</h4>
                  <div className="et-slide-grid">
                    {[...Array(9)].map((_, i) => (
                      <div key={i} className={`et-slide-thumb ${i === 0 ? 'selected' : ''}`}>
                        <div className="et-slide-inner" />
                        {i === 8 && <div className="et-slide-more">+12 more</div>}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="et-upload-actions">
                <button className="admin-secondary-btn" onClick={resetUpload}>Cancel</button>
                <button
                  className="admin-primary-btn"
                  onClick={handleUpload}
                  disabled={validationChecks.length < VALIDATION_CHECKS.length}
                >
                  <Upload size={15} /> Upload Template
                </button>
              </div>
            </div>
          )}

          {/* Processing */}
          {uploadState === 'processing' && (
            <div className="et-upload-card">
              <h3 className="et-section-title">Uploading Template</h3>
              <div className="et-processing">
                <div className="et-processing-circle">
                  <svg viewBox="0 0 100 100" className="et-circle-svg">
                    <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
                    <circle
                      cx="50" cy="50" r="44"
                      fill="none"
                      stroke="var(--primary)"
                      strokeWidth="8"
                      strokeDasharray={`${(processingPct / 100) * 276.5} 276.5`}
                      strokeDashoffset="0"
                      transform="rotate(-90, 50, 50)"
                      style={{ transition: 'stroke-dasharray 0.3s ease' }}
                    />
                    <text x="50" y="46" textAnchor="middle" fill="var(--on-surface)" fontSize="16" fontWeight="700">{processingPct}%</text>
                  </svg>
                </div>
                <div className="et-processing-step-label">
                  {PROCESSING_STEPS[processingStep]}...
                </div>
                <div className="et-processing-steps">
                  {PROCESSING_STEPS.map((step, i) => (
                    <div key={i} className={`et-proc-step ${i < processingStep ? 'done' : i === processingStep ? 'active' : ''}`}>
                      <div className="et-proc-dot">
                        {i < processingStep ? <Check size={10} /> : i === processingStep ? <div className="et-spin" /> : null}
                      </div>
                      <span>{step}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Complete */}
          {uploadState === 'complete' && (
            <div className="et-upload-card">
              <div className="et-complete">
                <div className="et-complete-icon">
                  <Check size={28} />
                </div>
                <h3>Template Uploaded Successfully</h3>
                <p>Your template is now active and will be used for all {activeTab === 'pptx' ? 'PowerPoint' : 'Word'} exports.</p>
                <div className="et-complete-file">
                  {activeTab === 'pptx' ? <Presentation size={18} /> : <Edit3 size={18} />}
                  <span>{selectedFile?.name}</span>
                  <Check size={16} className="et-file-check" />
                </div>
                <div className="et-complete-actions">
                  <button className="admin-secondary-btn" onClick={resetUpload}>
                    <Plus size={14} /> Upload Another
                  </button>
                  <button className="admin-ghost-btn" onClick={() => navigate('/admin/export-templates/history')}>
                    <History size={14} /> View Version History
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== PDF SETTINGS TAB ==================== */}
      {activeTab === 'pdf' && (
        <div className="et-content et-pdf-content">
          {/* Cover Page Design */}
          <div className="et-pdf-section">
            <h3 className="et-section-title">Cover Page Design <span className="et-active-tag">Active</span></h3>
            <div className="et-pdf-cover-row">
              {/* Preview */}
              <div className="et-cover-preview">
                <div
                  className="et-cover-card"
                  style={{ background: pdfSettings.bgColor }}
                >
                  <div className="et-cover-logo" style={{ color: pdfSettings.accentColor }}>
                    {pdfSettings.logoPosition === 'top-left'    && <div className="et-logo-box tl">LOGO</div>}
                    {pdfSettings.logoPosition === 'center'      && <div className="et-logo-box center">LOGO</div>}
                    {pdfSettings.logoPosition === 'top-right'   && <div className="et-logo-box tr">LOGO</div>}
                  </div>
                  <div className="et-cover-title">Market Analysis Report</div>
                  <div className="et-cover-subtitle" style={{ color: pdfSettings.accentColor }}>
                    Q1 2026 Competitive Landscape
                  </div>
                  <div className="et-cover-footer">
                    <div className="et-cover-line" style={{ background: pdfSettings.accentColor }} />
                    <div className="et-cover-meta">lorenth.ai · Confidential</div>
                  </div>
                </div>
              </div>

              {/* Controls */}
              <div className="et-cover-controls">
                <div className="et-control-group">
                  <label className="et-control-label">Background Color</label>
                  <div className="et-color-swatches">
                    {BG_COLORS.map(c => (
                      <button
                        key={c}
                        className={`et-swatch ${pdfSettings.bgColor === c ? 'selected' : ''}`}
                        style={{ background: c, border: '2px solid ' + (pdfSettings.bgColor === c ? 'var(--primary)' : 'rgba(255,255,255,0.1)') }}
                        onClick={() => updatePdf('bgColor', c)}
                      />
                    ))}
                  </div>
                </div>

                <div className="et-control-group">
                  <label className="et-control-label">Accent Color</label>
                  <div className="et-color-swatches">
                    {ACC_COLORS.map(c => (
                      <button
                        key={c}
                        className={`et-swatch ${pdfSettings.accentColor === c ? 'selected' : ''}`}
                        style={{ background: c, border: '2px solid ' + (pdfSettings.accentColor === c ? 'var(--primary)' : 'rgba(255,255,255,0.1)') }}
                        onClick={() => updatePdf('accentColor', c)}
                      />
                    ))}
                  </div>
                </div>

                <div className="et-control-group">
                  <label className="et-control-label">Logo Position</label>
                  <div className="et-logo-positions">
                    {['top-left', 'center', 'top-right'].map(pos => (
                      <button
                        key={pos}
                        className={`et-pos-btn ${pdfSettings.logoPosition === pos ? 'active' : ''}`}
                        onClick={() => updatePdf('logoPosition', pos)}
                      >
                        {pos === 'top-left' ? 'Top Left' : pos === 'center' ? 'Center' : 'Top Right'}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="et-control-group">
                  <label className="et-control-label">Upload Logo</label>
                  <button className="admin-ghost-btn" onClick={() => fileInputRef.current?.click()}>
                    <Upload size={14} /> Upload Logo
                  </button>
                  <p className="et-hint">PNG, SVG · Max 2MB</p>
                  <input ref={fileInputRef} type="file" accept="image/png,image/svg+xml" style={{ display: 'none' }} onChange={() => {}} />
                </div>
              </div>
            </div>
          </div>

          <div className="et-pdf-two-col">
            {/* Page Settings */}
            <div className="et-pdf-section">
              <h3 className="et-section-title">Page Settings</h3>
              <div className="et-page-settings">
                <div className="et-control-group">
                  <label className="et-control-label">Page Size</label>
                  <div className="et-seg-control">
                    {['A4 (210 x 297 mm)', 'Letter (8.5" x 11")'].map(s => (
                      <button
                        key={s}
                        className={`et-seg-btn ${pdfSettings.pageSize === s.split(' ')[0] ? 'active' : ''}`}
                        onClick={() => updatePdf('pageSize', s.split(' ')[0])}
                      >
                        {s.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="et-control-group">
                  <label className="et-control-label">Orientation</label>
                  <div className="et-seg-control">
                    {['Portrait', 'Landscape'].map(o => (
                      <button
                        key={o}
                        className={`et-seg-btn ${pdfSettings.orientation === o ? 'active' : ''}`}
                        onClick={() => updatePdf('orientation', o)}
                      >
                        {o}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="et-control-group">
                  <label className="et-control-label">Margins (mm)</label>
                  <div className="et-margins-grid">
                    {['top', 'bottom', 'left', 'right'].map(side => (
                      <div key={side} className="et-margin-field">
                        <label>{side.charAt(0).toUpperCase() + side.slice(1)}</label>
                        <input
                          type="number"
                          value={pdfSettings.margins[side]}
                          onChange={e => updateMargin(side, Number(e.target.value))}
                          min="0" max="60"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Header/Footer + Typography */}
            <div>
              <div className="et-pdf-section">
                <h3 className="et-section-title">Header and Footer</h3>
                <div className="et-toggle-row">
                  <div>
                    <div className="et-toggle-label">Show page header</div>
                    <div className="et-toggle-desc">Company logo and report title on each page</div>
                  </div>
                  <button
                    className={`et-toggle ${pdfSettings.showHeader ? 'on' : 'off'}`}
                    onClick={() => updatePdf('showHeader', !pdfSettings.showHeader)}
                  >
                    <div className="et-toggle-knob" />
                  </button>
                </div>
                <div className="et-toggle-row">
                  <div>
                    <div className="et-toggle-label">Show page footer</div>
                    <div className="et-toggle-desc">Page numbers and confidentiality notice</div>
                  </div>
                  <button
                    className={`et-toggle ${pdfSettings.showFooter ? 'on' : 'off'}`}
                    onClick={() => updatePdf('showFooter', !pdfSettings.showFooter)}
                  >
                    <div className="et-toggle-knob" />
                  </button>
                </div>
              </div>

              <div className="et-pdf-section" style={{ marginTop: '1.5rem' }}>
                <h3 className="et-section-title">Typography</h3>
                <div className="et-typo-grid">
                  <div className="et-control-group">
                    <label className="et-control-label">Heading Font</label>
                    <input type="text" className="et-typo-input" value={pdfSettings.headingFont} onChange={e => updatePdf('headingFont', e.target.value)} />
                  </div>
                  <div className="et-control-group">
                    <label className="et-control-label">Body Font</label>
                    <input type="text" className="et-typo-input" value={pdfSettings.bodyFont} onChange={e => updatePdf('bodyFont', e.target.value)} />
                  </div>
                  <div className="et-control-group">
                    <label className="et-control-label">Base Font Size</label>
                    <input type="text" className="et-typo-input" value={pdfSettings.baseFontSize} onChange={e => updatePdf('baseFontSize', e.target.value)} />
                  </div>
                  <div className="et-control-group">
                    <label className="et-control-label">Line Spacing</label>
                    <input type="text" className="et-typo-input" value={pdfSettings.lineSpacing} onChange={e => updatePdf('lineSpacing', e.target.value)} />
                  </div>
                </div>
              </div>

              <div className="et-pdf-section" style={{ marginTop: '1.5rem' }}>
                <h3 className="et-section-title">PDF Options</h3>
                <div className="et-toggle-row">
                  <div>
                    <div className="et-toggle-label">Include table of contents</div>
                    <div className="et-toggle-desc">Auto-generated with clickable links</div>
                  </div>
                  <button className={`et-toggle ${pdfSettings.includeToc ? 'on' : 'off'}`} onClick={() => updatePdf('includeToc', !pdfSettings.includeToc)}>
                    <div className="et-toggle-knob" />
                  </button>
                </div>
                <div className="et-toggle-row">
                  <div>
                    <div className="et-toggle-label">Add confidential watermark</div>
                    <div className="et-toggle-desc">Diagonal watermark on each page</div>
                  </div>
                  <button className={`et-toggle ${pdfSettings.watermark ? 'on' : 'off'}`} onClick={() => updatePdf('watermark', !pdfSettings.watermark)}>
                    <div className="et-toggle-knob" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="et-pdf-actions">
            <button className="admin-ghost-btn" onClick={() => setPdfSettings(DEFAULT_PDF)}>Reset to Default</button>
            <button className="admin-primary-btn">Save Settings</button>
          </div>
        </div>
      )}
    </div>
  );
}
