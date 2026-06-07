import React, { useState, useCallback } from 'react';
import {
  TrendingUp,
  Layers,
  Search,
  Crosshair,
  Landmark,
  FileText,
  Zap,
  Presentation,
  Sparkles,
} from 'lucide-react';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import { api } from '../lib/api';
import GenerationView from '../components/report/GenerationView';
import './CommissionPage.css';

const REPORT_TYPES = [
  { id: 'market', label: 'Market Analysis', icon: TrendingUp },
  { id: 'sector', label: 'Sector Deep-Dive', icon: Layers },
  { id: 'duediligence', label: 'Due Diligence', icon: Search },
  { id: 'competitive', label: 'Competitive Intel', icon: Crosshair },
  { id: 'policy', label: 'Policy Brief', icon: Landmark },
];

const OUTPUT_FORMATS = [
  {
    id: 'full',
    label: 'Full Report',
    icon: FileText,
    description: 'Complete 8-section report',
  },
  { id: 'brief', label: 'Executive Brief', icon: Zap, description: '1-2 page summary' },
  {
    id: 'memo',
    label: 'Board Memo',
    icon: Presentation,
    description: 'Decision-ready memo',
  },
];

const EXAMPLE_PROMPTS = [
  'Analyse India\'s EV battery supply chain readiness',
  'Due diligence on Southeast Asian fintech market entry',
  'Competitive landscape of India\'s quick commerce sector',
];

const CommissionPage = () => {
  const user = useAuthStore((state) => state.user);
  const { usage, openUpgradeModal, addToast } = useAppStore();

  const [step, setStep] = useState(1);
  const [reportType, setReportType] = useState('market');
  const [outputFormat, setOutputFormat] = useState('full');
  const [question, setQuestion] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationState, setGenerationState] = useState(null);

  const tierLimits = { free: 3, starter: 10, professional: 50, enterprise: 999 };
  const monthlyLimit = tierLimits[user?.tier] || 3;
  const thisMonth = usage?.reports_used || 0;
  const remainingReports = monthlyLimit - thisMonth;
  const canGenerate = remainingReports > 0;

  const handleExamplePrompt = (prompt) => {
    setQuestion(prompt);
  };

  const handleSubmit = useCallback(async () => {
    if (!question.trim()) {
      addToast('error', 'Please enter a research question');
      return;
    }

    if (!canGenerate) {
      openUpgradeModal();
      return;
    }

    setIsGenerating(true);
    setGenerationState({
      phase: 'framing',
      content: '',
      quality: null,
      events: [],
    });

    try {
      const generator = api.generateReport({
        type: reportType,
        format: outputFormat,
        question: question.trim(),
      });

      for await (const event of generator) {
        setGenerationState((prev) => {
          const updated = { ...prev };

          if (event.event === 'status') {
            updated.phase = event.data.phase;
            updated.phaseMessage = event.data.message;
          } else if (event.event === 'delta') {
            updated.content = (prev.content || '') + event.data.content;
          } else if (event.event === 'quality') {
            updated.quality = event.data;
          } else if (event.event === 'complete') {
            updated.reportId = event.data.report_id;
            updated.isComplete = true;
            updated.tokensIn = event.data.tokens_in;
            updated.tokensOut = event.data.tokens_out;
          }

          return updated;
        });
      }
    } catch (error) {
      console.error('Generation error:', error);
      addToast('error', 'Failed to generate report. Please try again.');
      setIsGenerating(false);
    }
  }, [reportType, outputFormat, question, canGenerate, openUpgradeModal, addToast]);

  if (isGenerating && generationState) {
    return (
      <GenerationView
        state={generationState}
        onComplete={(reportId) => {
          window.location.href = `/reports/${reportId}`;
        }}
      />
    );
  }

  return (
    <div className="commission-page">
      <div className="commission-container">
        {/* Header */}
        <div className="commission-header">
          <h1 className="commission-title">Commission a Report</h1>
          <p className="commission-subtitle">
            Lorenth will research, analyse, and deliver boardroom-ready intelligence.
          </p>
        </div>

        {/* Step 1: Report Type */}
        <div className="commission-step">
          <label className="step-label">Report Type</label>
          <div className="step-options">
            {REPORT_TYPES.map((type) => {
              const Icon = type.icon;
              return (
                <button
                  key={type.id}
                  onClick={() => setReportType(type.id)}
                  className={`option-card ${reportType === type.id ? 'selected' : ''}`}
                  aria-pressed={reportType === type.id}
                >
                  <Icon size={24} />
                  <span>{type.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Output Format */}
        <div className="commission-step">
          <label className="step-label">Output Format</label>
          <div className="step-options step-options-3">
            {OUTPUT_FORMATS.map((format) => {
              const Icon = format.icon;
              return (
                <button
                  key={format.id}
                  onClick={() => setOutputFormat(format.id)}
                  className={`option-card ${outputFormat === format.id ? 'selected' : ''}`}
                  aria-pressed={outputFormat === format.id}
                >
                  <Icon size={24} />
                  <span>{format.label}</span>
                  <small>{format.description}</small>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 3: Research Question */}
        <div className="commission-step">
          <label className="step-label">Your Research Question</label>
          <div className="textarea-wrapper">
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., Analyse the structural shift in Indian Tier-2 residential real estate markets and project the 2026-2030 outlook..."
              className="research-textarea"
              maxLength={5000}
            />
            <div className="char-count">
              {question.length} / 5000
            </div>
          </div>

          <div className="example-prompts">
            {EXAMPLE_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleExamplePrompt(prompt)}
                className="example-btn"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        {/* Step 4: Submit */}
        <div className="commission-step commission-submit">
          <button
            onClick={handleSubmit}
            disabled={!canGenerate}
            className="btn btn-primary btn-large"
          >
            <Sparkles size={20} />
            Generate Intelligence Report
          </button>
          <p className="submit-note">
            {canGenerate ? (
              <>This will use 1 of your <strong>{remainingReports}</strong> reports this month</>
            ) : (
              <>Report limit reached — <button className="link-btn" onClick={openUpgradeModal}>Upgrade to continue</button></>
            )}
          </p>
        </div>
      </div>
    </div>
  );
};

export default CommissionPage;
