import React, { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import './GenerationView.css';

const PHASES = ['framing', 'enriching', 'generating', 'quality_check'];

const PHASE_LABELS = {
  framing: 'Frame',
  enriching: 'Enrich',
  generating: 'Synthesise',
  quality_check: 'Quality Check',
};

const GenerationView = ({ state, onComplete }) => {
  const contentRef = useRef(null);
  const [displayedContent, setDisplayedContent] = useState('');
  const [showQuality, setShowQuality] = useState(false);

  // Character-by-character streaming effect
  useEffect(() => {
    if (!state.content) return;

    const targetLength = state.content.length;
    if (displayedContent.length >= targetLength) {
      setDisplayedContent(state.content);
      return;
    }

    const diff = targetLength - displayedContent.length;
    const delay = Math.max(10, 50 - diff / 10); // Faster as more content arrives

    const timer = setTimeout(() => {
      const nextChar = state.content[displayedContent.length];
      setDisplayedContent((prev) => prev + nextChar);
    }, delay);

    return () => clearTimeout(timer);
  }, [state.content, displayedContent]);

  // Auto-scroll to bottom
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight;
    }
  }, [displayedContent]);

  // Show quality badge on completion
  useEffect(() => {
    if (state.isComplete && state.quality) {
      const timer = setTimeout(() => setShowQuality(true), 300);
      return () => clearTimeout(timer);
    }
  }, [state.isComplete, state.quality]);

  const currentPhaseIndex = PHASES.indexOf(state.phase || 'framing');

  return (
    <div className="generation-view">
      <div className="generation-container">
        {/* Phase Indicator */}
        <div className="phase-indicator">
          <div className="phases-row">
            {PHASES.map((phase, idx) => {
              const isCurrentOrPassed = idx <= currentPhaseIndex;
              const isCurrent = idx === currentPhaseIndex;
              const isComplete = idx < currentPhaseIndex;

              return (
                <React.Fragment key={phase}>
                  <div
                    className={`phase-item ${isCurrent ? 'current' : isComplete ? 'complete' : 'pending'}`}
                  >
                    {isComplete ? (
                      <div className="phase-dot">
                        <Check size={12} />
                      </div>
                    ) : (
                      <div className={`phase-dot ${isCurrent ? 'pulse' : ''}`} />
                    )}
                    <span className="phase-label">{PHASE_LABELS[phase]}</span>
                  </div>

                  {idx < PHASES.length - 1 && (
                    <div
                      className={`phase-connector ${isCurrentOrPassed ? 'active' : ''}`}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {state.phaseMessage && (
            <div className="phase-message">{state.phaseMessage}</div>
          )}
        </div>

        {/* Content Area */}
        <div className="generation-content-wrapper">
          <div className="generation-content" ref={contentRef}>
            <div className="report-document">
              <div className="document-content">
                {displayedContent ? (
                  <div className="markdown-content">
                    {renderMarkdown(displayedContent)}
                  </div>
                ) : (
                  <div className="content-placeholder">
                    <div className="loader">
                      <div className="loader-dot" />
                      <div className="loader-dot" />
                      <div className="loader-dot" />
                    </div>
                  </div>
                )}

                {/* Typing cursor */}
                {!state.isComplete && displayedContent && (
                  <span className="typing-cursor" />
                )}
              </div>

              {/* Quality Badge */}
              {state.isComplete && state.quality && showQuality && (
                <div className="quality-badge-container">
                  <div className="quality-badge">
                    <div className="quality-circle">
                      {state.quality.score}
                    </div>
                    <div className="quality-info">
                      <div className="quality-title">Quality Score</div>
                      <div className="quality-checks">
                        {state.quality.non_obvious && (
                          <div className="quality-check">
                            <Check size={12} /> Non-obvious insights
                          </div>
                        )}
                        {state.quality.sourced && (
                          <div className="quality-check">
                            <Check size={12} /> Well-sourced
                          </div>
                        )}
                        {state.quality.so_what && (
                          <div className="quality-check">
                            <Check size={12} /> Clear implications
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* CTA on Completion */}
        {state.isComplete && (
          <div className="generation-complete">
            <button
              onClick={() => onComplete(state.reportId)}
              className="btn btn-primary"
            >
              View Full Report →
            </button>
          </div>
        )}

        {/* Token Usage Info */}
        {state.isComplete && (
          <div className="token-info">
            {state.tokensIn && state.tokensOut && (
              <p>
                <strong>{state.tokensIn}</strong> input tokens · <strong>{state.tokensOut}</strong> output tokens
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// Simple markdown renderer
function renderMarkdown(text) {
  const lines = text.split('\n');
  const elements = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Headings
    if (line.startsWith('# ')) {
      elements.push(
        <h1 key={`h1-${i}`} className="md-h1">
          {line.replace(/^# /, '')}
        </h1>
      );
    } else if (line.startsWith('## ')) {
      elements.push(
        <h2 key={`h2-${i}`} className="md-h2">
          {line.replace(/^## /, '')}
        </h2>
      );
    } else if (line.startsWith('### ')) {
      elements.push(
        <h3 key={`h3-${i}`} className="md-h3">
          {line.replace(/^### /, '')}
        </h3>
      );
    }
    // Bold text
    else if (line.startsWith('**') && line.endsWith('**')) {
      elements.push(
        <p key={`p-${i}`} className="md-p">
          <strong>{line.replace(/\*\*/g, '')}</strong>
        </p>
      );
    }
    // Blockquotes
    else if (line.startsWith('> ')) {
      elements.push(
        <blockquote key={`bq-${i}`} className="md-blockquote">
          {line.replace(/^> /, '')}
        </blockquote>
      );
    }
    // Empty lines (spacing)
    else if (line.trim() === '') {
      elements.push(<div key={`br-${i}`} className="md-spacer" />);
    }
    // Regular paragraphs
    else {
      elements.push(
        <p key={`p-${i}`} className="md-p">
          {line}
        </p>
      );
    }
  }

  return elements;
}

export default GenerationView;
