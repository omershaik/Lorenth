import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { api } from '../lib/api';
import './GeneratingPage.css';

const PHASES = [
  {
    id: 1,
    name: 'Frame',
    description: 'Research architecture defined',
  },
  {
    id: 2,
    name: 'Enrich',
    description: '53 sources analyzed',
  },
  {
    id: 3,
    name: 'Synthesize',
    description: 'Synthesizing content',
  },
  {
    id: 4,
    name: 'Quality Gate',
    description: 'Pending evaluation',
  },
];

const PHASE_MAP = {
  framing: 1,
  frame: 1,
  enriching: 2,
  enrich: 2,
  generating: 3,
  synthesizing: 3,
  synthesise: 3,
  synthesize: 3,
  quality: 4,
  quality_check: 4,
  quality_gate: 4,
  complete: 4,
};

const GeneratingPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const question = searchParams.get('q') || '';

  const [phases, setPhases] = useState(
    PHASES.map((phase, idx) => ({
      ...phase,
      status: idx < 2 ? 'complete' : idx === 2 ? 'in-progress' : 'pending',
      percentage: idx === 2 ? 0 : null,
    }))
  );

  const [content, setContent] = useState('');
  const [wordCount, setWordCount] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [reportId, setReportId] = useState(null);

  const contentRef = useRef(null);
  const abortRef = useRef(false);
  const generatingRef = useRef(false);

  // Auto-scroll to bottom of content
  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = contentRef.current.scrollHeight;
    }
  }, [content]);

  const startGeneration = useCallback(async () => {
    if (!question.trim() || generatingRef.current) return;

    generatingRef.current = true;
    setIsStreaming(true);
    setHasError(false);
    setErrorMessage('');
    setContent('');
    setWordCount(0);
    abortRef.current = false;

    // Reset phases to initial state
    setPhases(
      PHASES.map((phase, idx) => ({
        ...phase,
        status: idx < 1 ? 'complete' : idx === 1 ? 'in-progress' : 'pending',
        percentage: idx === 1 ? 0 : null,
      }))
    );

    try {
      const token = api.getToken();
      const headers = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      // Step 1: POST to start generation
      const res = await fetch(`${api.base}/reports`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          question: question.trim(),
          type: 'market',
          format: 'full',
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Server returned HTML instead of JSON. If running in dev mode, make sure the backend is running on port 8000.'
        );
      }

      if (!res.ok) {
        const err = await res.json().catch(() => ({ detail: 'Failed to start report' }));
        throw new Error(err.detail || `Server error (${res.status})`);
      }

      const body = await res.json();
      const report_id = body.report_id;
      if (!report_id) {
        throw new Error('Server did not return a report_id');
      }

      setReportId(report_id);

      // Step 2: Poll for progress every 2 seconds
      let consecutiveErrors = 0;
      const MAX_ERRORS = 15;

      const poll = async () => {
        while (!abortRef.current) {
          try {
            const pollRes = await fetch(`${api.base}/reports/${report_id}/progress`);

            const ct = pollRes.headers.get('content-type') || '';
            if (!ct.includes('application/json')) {
              consecutiveErrors++;
              if (consecutiveErrors >= MAX_ERRORS) {
                throw new Error('Cannot reach the API server. Please check that the backend is running.');
              }
              await new Promise((r) => setTimeout(r, 2000));
              continue;
            }

            if (!pollRes.ok) {
              consecutiveErrors++;
              if (consecutiveErrors >= MAX_ERRORS) {
                throw new Error(`Polling failed: server returned ${pollRes.status}`);
              }
              await new Promise((r) => setTimeout(r, 2000));
              continue;
            }

            consecutiveErrors = 0;
            const data = await pollRes.json();

            // Update phase
            if (data.phase) {
              const phaseId = PHASE_MAP[data.phase.toLowerCase()] || 1;
              setPhases((prev) =>
                prev.map((phase) => {
                  if (phase.id < phaseId) {
                    return { ...phase, status: 'complete', percentage: null };
                  } else if (phase.id === phaseId) {
                    return {
                      ...phase,
                      status: 'in-progress',
                      percentage: data.percentage || 0,
                      description: data.message || phase.description,
                    };
                  }
                  return { ...phase, status: 'pending', percentage: null };
                })
              );
            }

            // Update streamed content
            if (data.content) {
              setContent(data.content);
              const words = data.content.split(/\s+/).filter(Boolean).length;
              setWordCount(words);
            }

            // Check terminal states
            if (data.status === 'completed') {
              setIsStreaming(false);
              setPhases((prev) =>
                prev.map((phase) => ({ ...phase, status: 'complete', percentage: null }))
              );
              await new Promise((r) => setTimeout(r, 1000));
              navigate(`/reports/${report_id}`, { replace: true });
              return;
            }
            if (data.status === 'failed') {
              setHasError(true);
              setErrorMessage(data.error || 'Generation failed');
              setIsStreaming(false);
              return;
            }
          } catch (err) {
            if (err.message && !err.message.includes('fetch')) {
              throw err;
            }
            consecutiveErrors++;
            if (consecutiveErrors >= MAX_ERRORS) {
              throw new Error('Lost connection to server. Please check that the backend is running.');
            }
          }
          await new Promise((r) => setTimeout(r, 2000));
        }
      };

      await poll();
    } catch (err) {
      if (!abortRef.current) {
        setHasError(true);
        setErrorMessage(err.message || 'An unexpected error occurred');
        setIsStreaming(false);
      }
    } finally {
      generatingRef.current = false;
    }
  }, [question, navigate]);

  // Start generation on mount
  useEffect(() => {
    if (question.trim()) {
      startGeneration();
    } else {
      navigate('/', { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancel = () => {
    abortRef.current = true;
    navigate('/');
  };

  const handleRetry = () => {
    generatingRef.current = false;
    startGeneration();
  };

  return (
    <div className="generating-page">
      {/* Top Bar */}
      <div className="top-bar">
        <div className="top-bar-left">
          <div className="logo">lorenth</div>
          <div className="breadcrumb">
            <span>Generating Report</span>
          </div>
        </div>
        <button className="cancel-btn" onClick={handleCancel} title="Cancel generation">
          <X size={20} />
        </button>
      </div>

      <div className="generating-container">
        {/* Left Panel */}
        <div className="left-panel">
          <div className="query-section">
            <label className="query-label">YOUR QUERY</label>
            <p className="query-text">{question}</p>
          </div>

          {/* Stepper */}
          <div className="stepper">
            {phases.map((phase) => (
              <div key={phase.id} className="step-wrapper">
                <div className={`step-circle ${phase.status}`} data-status={phase.status}>
                  {phase.id}
                </div>
                <div className="step-content">
                  <div className="step-name">{phase.name}</div>
                  <div className="step-description">
                    {phase.status === 'complete' && (
                      <>
                        <span className="status-badge">Complete</span>
                        <span className="description-text">{phase.description}</span>
                      </>
                    )}
                    {phase.status === 'in-progress' && (
                      <>
                        <div className="progress-bar">
                          <div
                            className="progress-fill"
                            style={{ width: `${phase.percentage || 0}%` }}
                          />
                        </div>
                        <span className="percentage">{phase.percentage || 0}%</span>
                      </>
                    )}
                    {phase.status === 'pending' && (
                      <span className="status-dimmed">Pending evaluation</span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Word Count */}
          <div className="word-count">
            <span>{wordCount.toLocaleString()} words</span>
          </div>
        </div>

        {/* Right Panel */}
        <div className="right-panel">
          {hasError ? (
            <div className="error-state">
              <h2>Generation Failed</h2>
              <p>{errorMessage}</p>
              <div className="error-actions">
                <button onClick={handleRetry} className="btn-retry">
                  Try Again
                </button>
                <button onClick={handleCancel} className="btn-cancel">
                  Go Back
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="preview-header">
                <span className="preview-label">LIVE PREVIEW</span>
                {isStreaming && (
                  <div className="streaming-indicator">
                    <span className="pulse-dot" />
                    <span>Streaming</span>
                  </div>
                )}
              </div>

              <div className="preview-content" ref={contentRef}>
                <ReactMarkdown remarkPlugins={[remarkGfm]} className="markdown-content">
                  {content}
                </ReactMarkdown>
                {isStreaming && <span className="typing-cursor" />}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default GeneratingPage;
