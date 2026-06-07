import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, ArrowRight, Layers, Award, Download, LayoutGrid } from 'lucide-react';
import './LandingPage.css';

export default function LandingPage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');

  const exampleQueries = [
    'Due diligence on Tesla',
    'AI chip market landscape',
    'EU policy brief for AI',
    'Healthcare M&A trends'
  ];

  const features = [
    {
      icon: Layers,
      title: '4-Pass Pipeline',
      description: 'Frame, Enrich, Synthesize, Quality Gate. Every report follows a rigorous research methodology.'
    },
    {
      icon: Award,
      title: 'Quality Scored',
      description: 'AI-evaluated against consulting standards. Gold, Silver, or Bronze tier with detailed feedback.'
    },
    {
      icon: Download,
      title: 'Export Anywhere',
      description: 'Professional PDF, Word, and PowerPoint exports. Branded, formatted, ready for the boardroom.'
    },
    {
      icon: LayoutGrid,
      title: '8-Section Framework',
      description: 'From Context to Recommendations. The same structure used by top-tier consulting firms.'
    }
  ];

  const handleGenerate = () => {
    if (searchQuery.trim()) {
      navigate(`/generate?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const handleExampleClick = (query) => {
    setSearchQuery(query);
  };

  return (
    <div className="landing-page">
      {/* Navigation Bar */}
      <nav className="navbar">
        <div className="navbar-inner">
          <span className="navbar-logo" onClick={() => navigate('/')}>lorenth</span>
          <div className="navbar-links">
            <span className="nav-link" onClick={() => navigate('/pricing')}>Pricing</span>
            <span className="nav-link" onClick={() => navigate('/enterprise')}>Enterprise</span>
            <span className="nav-link">Docs</span>
          </div>
          <div className="navbar-right">
            <span className="nav-link" onClick={() => navigate('/login')}>Sign in</span>
            <button className="btn-get-started" onClick={() => navigate('/register')}>
              Get started
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </nav>

      {/* Hero — full viewport, two-zone layout */}
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-main">
            <span className="hero-eyebrow">CONSULTING-GRADE RESEARCH IN MINUTES</span>
            <h1 className="hero-headline">
              Intelligence,<br />not summary.
            </h1>
            <p className="hero-subtitle">
              Type a question. Get a McKinsey-quality report.<br />
              Framed, sourced, analyzed, and quality-scored.
            </p>

            {/* Search Bar */}
            <div className="hero-search">
              <div className="search-field">
                <Search size={20} className="search-icon" />
                <input
                  type="text"
                  placeholder="What market should we enter next in Southeast Asia?"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
                />
              </div>
              <button className="btn-generate" onClick={handleGenerate}>Generate</button>
            </div>

            {/* Example Pills */}
            <div className="hero-examples">
              <span className="examples-label">TRY AN EXAMPLE:</span>
              <div className="examples-pills">
                {exampleQueries.map((query, idx) => (
                  <button key={idx} className="pill" onClick={() => handleExampleClick(query)}>
                    {query}
                  </button>
                ))}
              </div>
            </div>

            <p className="hero-footnote">No signup required. Your first report is free.</p>
          </div>

          {/* Right side — feature cards stacked */}
          <div className="hero-features">
            {features.map((feature, idx) => {
              const Icon = feature.icon;
              return (
                <div key={idx} className="feature-card">
                  <div className="feature-card-header">
                    <Icon size={20} className="feature-icon" />
                    <h3 className="feature-title">{feature.title}</h3>
                  </div>
                  <p className="feature-desc">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Social proof bar pinned to bottom of hero */}
        <div className="social-proof">
          <span>Bain Capital</span>
          <span>Sequoia</span>
          <span>Goldman Sachs</span>
          <span>Andreessen Horowitz</span>
          <span>TPG</span>
          <span>KKR</span>
        </div>
      </section>
    </div>
  );
}
