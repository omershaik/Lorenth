import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, LayoutDashboard, Book, Home, Mail, Search } from 'lucide-react';
import './NotFoundPage.css';

const QUICK_LINKS = [
  { icon: Book, label: 'Documentation', desc: 'Read our guides', path: '/docs' },
  { icon: LayoutDashboard, label: 'Dashboard', desc: 'Go to your workspace', path: '/dashboard' },
  { icon: Mail, label: 'Contact Support', desc: 'Get help from our team', path: '/contact' },
  { icon: Home, label: 'Home', desc: 'Back to lorenth.ai', path: '/' },
];

export default function NotFoundPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  const handleSearch = (e) => {
    e.preventDefault();
    if (query.trim()) navigate(`/?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="not-found-page">
      {/* Nav */}
      <nav className="nf-nav">
        <span className="nf-nav-logo" onClick={() => navigate('/')}>lorenth</span>
        <div className="nf-nav-links">
          <span onClick={() => navigate('/')}>Product</span>
          <span onClick={() => navigate('/pricing')}>Pricing</span>
          <span onClick={() => navigate('/docs')}>Docs</span>
        </div>
        <div className="nf-nav-right">
          <span onClick={() => navigate('/login')}>Sign In</span>
          <button className="nf-nav-cta" onClick={() => navigate('/register')}>Get Started</button>
        </div>
      </nav>

      <div className="nf-content">
        {/* Big 404 */}
        <div className="nf-number">404</div>

        {/* Icon */}
        <div className="nf-icon">
          <Compass size={28} />
        </div>

        <h1 className="nf-title">Page not found</h1>
        <p className="nf-desc">
          The page you're looking for doesn't exist or has been moved.
          Let's get you back on track.
        </p>

        {/* Primary actions */}
        <div className="nf-actions">
          <button className="nf-primary-btn" onClick={() => navigate('/')}>
            Go to Home
          </button>
          <button className="nf-secondary-btn" onClick={() => navigate('/dashboard')}>
            Open Dashboard
          </button>
        </div>

        {/* Search */}
        <form className="nf-search-form" onSubmit={handleSearch}>
          <p className="nf-search-label">Or search for what you need:</p>
          <div className="nf-search-input-wrap">
            <Search size={16} className="nf-search-icon" />
            <input
              type="text"
              placeholder="Search..."
              value={query}
              onChange={e => setQuery(e.target.value)}
            />
          </div>
        </form>

        {/* Quick links */}
        <div className="nf-quick-links">
          {QUICK_LINKS.map((link, i) => {
            const Icon = link.icon;
            return (
              <button key={i} className="nf-quick-link" onClick={() => navigate(link.path)}>
                <div className="nf-link-icon">
                  <Icon size={20} />
                </div>
                <div className="nf-link-text">
                  <div className="nf-link-label">{link.label}</div>
                  <div className="nf-link-desc">{link.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <p className="nf-footer">
          Error Code: 404 · If you believe this is a mistake, please contact
          <a href="mailto:support@lorenth.ai"> support@lorenth.ai</a>
        </p>
      </div>
    </div>
  );
}
