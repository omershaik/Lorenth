import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Check, ArrowRight, Zap, Award, RefreshCw, Download } from 'lucide-react';
import './ViewDemoPage.css';

const CHAPTERS = [
  { id: 1, title: 'Introduction to Lorenth', duration: '1:30', done: true },
  { id: 2, title: 'The 4-Pass Pipeline', duration: '2:45', active: true },
  { id: 3, title: 'Report Structure', duration: '1:45' },
  { id: 4, title: 'Refinement Options', duration: '1:00' },
  { id: 5, title: 'Exports and Delivery', duration: '1:30' },
];

const FEATURE_HIGHLIGHTS = [
  {
    icon: Zap,
    label: 'REAL-TIME',
    title: 'Live Generation',
    desc: 'Watch your report being written in real-time, section by section',
  },
  {
    icon: Award,
    label: 'QUALITY',
    title: 'AI Quality Gate',
    desc: 'Every report access evaluated against consulting-quality standards',
  },
  {
    icon: RefreshCw,
    label: 'FLEXIBLE',
    title: 'Natural Refinement',
    desc: 'Refine reports with plain-language instructions',
  },
  {
    icon: Download,
    label: 'PROFESSIONAL',
    title: 'Export Anywhere',
    desc: 'PDF, Word, and PowerPoint with branded formatting',
  },
];

export default function ViewDemoPage() {
  const navigate = useNavigate();
  const [activeChapter, setActiveChapter] = useState(2);
  const [playing, setPlaying] = useState(false);

  const currentChapter = CHAPTERS.find(c => c.id === activeChapter);

  return (
    <div className="demo-page">
      {/* Nav */}
      <nav className="demo-nav">
        <span className="demo-nav-logo" onClick={() => navigate('/')}>lorenth</span>
        <div className="demo-nav-links">
          <span onClick={() => navigate('/')}>Product</span>
          <span onClick={() => navigate('/library')}>Brief Library</span>
          <span onClick={() => navigate('/pricing')}>Pricing</span>
          <span onClick={() => navigate('/docs')}>Docs</span>
        </div>
        <div className="demo-nav-actions">
          <span onClick={() => navigate('/login')}>Sign in</span>
          <button className="demo-nav-cta" onClick={() => navigate('/register')}>Get started</button>
        </div>
      </nav>

      <div className="demo-content">
        <div className="demo-header">
          <h1 className="demo-headline">See Lorenth in action</h1>
          <p className="demo-subhead">
            Watch how professionals generate consulting-grade research in minutes
          </p>
        </div>

        <div className="demo-layout">
          {/* Video player */}
          <div className="demo-player-wrap">
            <div className="demo-chapter-label">Chapter {activeChapter}: {currentChapter?.title}</div>
            <div className="demo-player" onClick={() => setPlaying(!playing)}>
              {/* Video placeholder */}
              <div className="demo-video-bg" />
              {!playing && (
                <button className="demo-play-btn">
                  <Play size={28} fill="currentColor" />
                </button>
              )}
              <div className="demo-progress-bar">
                <div className="demo-progress-fill" style={{ width: '34%' }} />
              </div>
              <div className="demo-time-label">0:24 / 6:48</div>
            </div>
          </div>

          {/* Chapters */}
          <div className="demo-chapters">
            <div className="demo-chapters-label">CHAPTERS</div>
            {CHAPTERS.map(ch => (
              <button
                key={ch.id}
                className={`demo-chapter-item ${ch.id === activeChapter ? 'active' : ''} ${ch.done ? 'done' : ''}`}
                onClick={() => setActiveChapter(ch.id)}
              >
                <div className="chapter-icon">
                  {ch.done ? (
                    <Check size={14} />
                  ) : (
                    <Play size={10} fill="currentColor" />
                  )}
                </div>
                <div className="chapter-info">
                  <div className="chapter-title">{ch.title}</div>
                  <div className="chapter-dur">{ch.duration}</div>
                </div>
              </button>
            ))}

            <button className="demo-try-btn" onClick={() => navigate('/register')}>
              Try Lorenth Free
            </button>
          </div>
        </div>

        {/* Feature highlights */}
        <div className="demo-features">
          {FEATURE_HIGHLIGHTS.map((feat, i) => {
            const Icon = feat.icon;
            return (
              <div key={i} className="demo-feat">
                <div className="demo-feat-label">{feat.label}</div>
                <h3 className="demo-feat-title">{feat.title}</h3>
                <p className="demo-feat-desc">{feat.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
