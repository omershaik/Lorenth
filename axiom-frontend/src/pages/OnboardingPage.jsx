import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, ArrowRight, ArrowLeft } from 'lucide-react';
import './OnboardingPage.css';

const STEPS = [
  {
    id: 1,
    title: 'Frame defines your research',
    subtitle: 'PASS 1 OF 4',
    description: 'Your question is analyzed by a Senior Research Director AI. It defines the central question, sub-questions, analytical framework, audience, and scope — the same way a top consulting firm would scope an engagement.',
    features: [
      { label: 'Research architecture', desc: 'Framework, scope, and methodology defined upfront' },
      { label: 'Smart title generation', desc: 'Professional report titles, not your raw question' },
      { label: 'Audience calibration', desc: 'Output tailored to C-suite, board, or analyst level' },
    ],
  },
  {
    id: 2,
    title: 'Enrich gathers evidence',
    subtitle: 'PASS 2 OF 4',
    description: 'The system enriches your research frame with data from 50+ sources — market data, competitive intelligence, regulatory filings, industry reports, and economic indicators.',
    features: [
      { label: '50+ data sources', desc: 'Market data, filings, reports, and economic indicators' },
      { label: 'Source triangulation', desc: 'Multiple independent sources for every claim' },
      { label: 'Data freshness', desc: 'Timestamps and refresh cycles clearly labeled' },
    ],
  },
  {
    id: 3,
    title: 'Synthesize writes the analysis',
    subtitle: 'PASS 3 OF 4',
    description: 'Using the research frame and enriched context, the AI writes your full report in real-time. You watch it stream live — section by section, following an 8-section consulting framework.',
    features: [
      { label: '8-section framework', desc: 'From Context to Recommendations — full structure' },
      { label: 'Real-time streaming', desc: 'Watch your report being written live' },
      { label: '"So what?" analysis', desc: 'Every statement connects facts to implications' },
    ],
  },
  {
    id: 4,
    title: 'Quality Gate ensures rigor',
    subtitle: 'PASS 4 OF 4',
    description: 'A separate AI pass evaluates every report against consulting-quality standards. Factual grounding, analytical depth, and actionability — scored and tiered transparently.',
    features: [
      { label: '0-100 quality score', desc: 'Measures rigor, not just completion' },
      { label: 'Gold, Silver, Bronze tiers', desc: 'Know exactly what quality you\'re getting' },
      { label: 'Issue flagging', desc: 'Highlights gaps so you can refine' },
    ],
    qualityScore: 89,
  },
];

export default function OnboardingPage() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const step = STEPS[currentStep];

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleStart = () => {
    navigate('/');
  };

  const handleSkip = () => {
    navigate('/dashboard');
  };

  return (
    <div className="onboarding-page">
      <div className="onboarding-header">
        <span className="ob-logo">lorenth</span>
        <button className="ob-skip" onClick={handleSkip}>Skip intro</button>
      </div>

      {/* Progress Indicators */}
      <div className="ob-progress">
        {STEPS.map((_, idx) => (
          <div
            key={idx}
            className={`progress-dash ${idx <= currentStep ? 'active' : ''}`}
          />
        ))}
      </div>

      <div className="ob-content">
        <div className="ob-left">
          <div className="ob-step-label">{step.subtitle}</div>
          <h1 className="ob-title">{step.title}</h1>
          <p className="ob-description">{step.description}</p>

          <div className="ob-features">
            {step.features.map((f, i) => (
              <div key={i} className="ob-feature">
                <div className="ob-feature-icon">
                  <Check size={16} />
                </div>
                <div>
                  <div className="ob-feature-label">{f.label}</div>
                  <div className="ob-feature-desc">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="ob-right">
          {step.qualityScore ? (
            <div className="ob-quality-card">
              <div className="quality-header">QUALITY SCORE</div>
              <div className="quality-scores">
                <div className="quality-row"><span>Factual grounding</span><span className="qs">93/100</span></div>
                <div className="quality-row"><span>Analytical depth</span><span className="qs">87/100</span></div>
                <div className="quality-row"><span>Actionability</span><span className="qs">86/100</span></div>
              </div>
              <div className="quality-big-score">{step.qualityScore}<span className="quality-max">/100</span></div>
              <div className="quality-tiers">
                <span className="tier-dot gold" /> Gold 85+
                <span className="tier-dot silver" /> Silver 70-84
                <span className="tier-dot bronze" /> Bronze &lt; 70
              </div>
            </div>
          ) : (
            <div className="ob-visual">
              <div className="ob-visual-card">
                <div className="visual-step-num">{step.id}</div>
                <div className="visual-step-name">{STEPS[currentStep].title.split(' ')[0]}</div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="ob-footer">
        {currentStep > 0 ? (
          <button className="ob-back-btn" onClick={handleBack}>
            <ArrowLeft size={16} /> Back
          </button>
        ) : <div />}

        {currentStep < STEPS.length - 1 ? (
          <button className="ob-next-btn" onClick={handleNext}>
            Next <ArrowRight size={16} />
          </button>
        ) : (
          <button className="ob-start-btn" onClick={handleStart}>
            Start your first report
          </button>
        )}
      </div>
    </div>
  );
}
