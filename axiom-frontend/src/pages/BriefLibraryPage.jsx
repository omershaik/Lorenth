import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Star, Plus, Building2, Landmark, BarChart2, Cpu, Heart, Leaf } from 'lucide-react';
import './BriefLibraryPage.css';

const CATEGORIES = [
  { id: 'all',               label: 'All' },
  { id: 'real-estate',       label: 'Real Estate',       Icon: Building2 },
  { id: 'infrastructure',    label: 'Infrastructure',    Icon: Landmark },
  { id: 'financial',         label: 'Financial Services', Icon: BarChart2 },
  { id: 'technology',        label: 'Technology',        Icon: Cpu },
  { id: 'healthcare',        label: 'Healthcare',        Icon: Heart },
  { id: 'energy',            label: 'Energy',            Icon: Leaf },
];

const BRIEFS = [
  {
    id: 'cre-market',
    category: 'real-estate',
    categoryLabel: 'Real Estate',
    title: 'Commercial Real Estate Market Analysis',
    desc: 'Comprehensive analysis of CRE market dynamics, cap rates, vacancy trends, and investment thesis.',
    uses: '1,247',
    rating: 4.8,
  },
  {
    id: 'pe-dd',
    category: 'financial',
    categoryLabel: 'Due Diligence',
    title: 'Private Equity Due Diligence',
    desc: 'Investment-grade assessment framework for PE deals including financials, operations, and market position.',
    uses: '2,891',
    rating: 4.9,
  },
  {
    id: 'renewable-energy',
    category: 'energy',
    categoryLabel: 'Energy',
    title: 'Renewable Energy Market Entry',
    desc: 'Strategic assessment of renewable energy opportunities, regulatory landscape, and competitive dynamics.',
    uses: '906',
    rating: 4.7,
  },
  {
    id: 'fintech',
    category: 'financial',
    categoryLabel: 'Financial Services',
    title: 'Fintech Competitive Landscape',
    desc: 'Mapping the fintech ecosystem: key players, funding trends, and regulatory considerations.',
    uses: '3,122',
    rating: 4.8,
  },
  {
    id: 'digital-health',
    category: 'healthcare',
    categoryLabel: 'Healthcare',
    title: 'Digital Health Market Analysis',
    desc: 'In-depth analysis of digital health trends, telemedicine, and investment opportunities.',
    uses: '834',
    rating: 4.6,
  },
  {
    id: 'ai-ml',
    category: 'technology',
    categoryLabel: 'Technology',
    title: 'AI and ML Sector Deep-Dive',
    desc: 'Analysis of artificial intelligence market segments, key players, and technology trends.',
    uses: '5,303',
    rating: 4.9,
  },
  {
    id: 'infrastructure-inv',
    category: 'infrastructure',
    categoryLabel: 'Infrastructure',
    title: 'Infrastructure Investment Thesis',
    desc: 'Framework for evaluating infrastructure assets including transportation, utilities, and digital infrastructure.',
    uses: '1,080',
    rating: 4.7,
  },
  {
    id: 'regulatory-impact',
    category: 'financial',
    categoryLabel: 'Policy Brief',
    title: 'Regulatory Impact Assessment',
    desc: 'Analyse regulatory environments, policy changes, and compliance implications for market entry.',
    uses: '670',
    rating: 4.5,
  },
];

const CATEGORY_COLORS = {
  'real-estate':    { bg: 'rgba(96,165,250,0.1)',  color: '#60a5fa' },
  'infrastructure': { bg: 'rgba(192,132,252,0.1)', color: '#c084fc' },
  'financial':      { bg: 'rgba(74,222,128,0.1)',  color: '#4ade80' },
  'technology':     { bg: 'rgba(34,211,238,0.1)',  color: '#22d3ee' },
  'healthcare':     { bg: 'rgba(249,115,22,0.1)',  color: '#f97316' },
  'energy':         { bg: 'rgba(201,168,76,0.1)',  color: '#c9a84c' },
};

function StarRating({ rating }) {
  const full = Math.floor(rating);
  const half = rating % 1 >= 0.5;
  return (
    <span className="bl-stars">
      {rating.toFixed(1)}
      <Star size={11} fill="currentColor" />
    </span>
  );
}

export default function BriefLibraryPage() {
  const navigate = useNavigate();
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = BRIEFS.filter(b => {
    const matchCat = activeCategory === 'all' || b.category === activeCategory;
    const matchSearch = !searchQuery
      || b.title.toLowerCase().includes(searchQuery.toLowerCase())
      || b.desc.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleUseBrief = (brief) => {
    navigate(`/?brief=${brief.id}`);
  };

  return (
    <div className="bl-page">
      {/* Minimal top nav */}
      <header className="bl-topnav">
        <div className="bl-nav-left">
          <span className="bl-logo" onClick={() => navigate('/')}>lorenth</span>
          <nav className="bl-nav-links">
            <span className="bl-nav-link active">Brief Library</span>
            <span className="bl-nav-link" onClick={() => navigate('/pricing')}>Pricing</span>
            <span className="bl-nav-link" onClick={() => navigate('/docs')}>Docs</span>
          </nav>
        </div>
        <div className="bl-nav-right">
          <button className="bl-signin-btn" onClick={() => navigate('/login')}>Sign in</button>
          <button className="bl-cta-btn" onClick={() => navigate('/register')}>Get started</button>
        </div>
      </header>

      <main className="bl-main">
        {/* Page header */}
        <div className="bl-page-header">
          <h1 className="bl-page-title">Brief Library</h1>
          <p className="bl-page-desc">Curated research frameworks organised by practice area</p>

          {/* Search */}
          <div className="bl-search-wrap">
            <Search size={16} className="bl-search-icon" />
            <input
              className="bl-search-input"
              placeholder="Search briefs..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        {/* Category tabs */}
        <div className="bl-categories">
          {CATEGORIES.map(cat => (
            <button
              key={cat.id}
              className={`bl-cat-pill ${activeCategory === cat.id ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat.id)}
            >
              {cat.Icon && <cat.Icon size={14} />}
              {cat.label}
            </button>
          ))}
        </div>

        {/* Grid */}
        <div className="bl-grid">
          {filtered.map(brief => {
            const cat = CATEGORY_COLORS[brief.category] || { bg: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.5)' };
            return (
              <div key={brief.id} className="bl-card" onClick={() => handleUseBrief(brief)}>
                <div className="bl-card-top">
                  <span
                    className="bl-card-badge"
                    style={{ background: cat.bg, color: cat.color }}
                  >
                    {brief.categoryLabel}
                  </span>
                </div>
                <h3 className="bl-card-title">{brief.title}</h3>
                <p className="bl-card-desc">{brief.desc}</p>
                <div className="bl-card-footer">
                  <span className="bl-card-uses">Used {brief.uses} times</span>
                  <StarRating rating={brief.rating} />
                </div>
              </div>
            );
          })}

          {/* Create custom brief card */}
          {(activeCategory === 'all' || filtered.length > 0) && (
            <div className="bl-card bl-create-card" onClick={() => navigate('/')}>
              <div className="bl-create-icon">
                <Plus size={28} />
              </div>
              <h3 className="bl-create-title">Create Custom Brief</h3>
              <p className="bl-create-desc">Build your own research framework</p>
            </div>
          )}
        </div>

        {filtered.length === 0 && (
          <div className="bl-empty">
            <Search size={36} strokeWidth={1} />
            <p>No briefs match your search.</p>
            <button className="bl-clear-btn" onClick={() => { setSearchQuery(''); setActiveCategory('all'); }}>
              Clear filters
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
