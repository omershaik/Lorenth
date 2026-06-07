import React, { useState, useMemo } from 'react';
import { Search, BookOpen, Lock, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import { EmptyState, ReportTypeBadge } from '../components/shared';
import './BriefsPage.css';

const UpgradeCard = ({ onUpgrade }) => (
  <div className="upgrade-card">
    <div className="upgrade-icon">
      <Lock size={32} />
    </div>
    <h3>Brief Library is available on Starter and above</h3>
    <p>Save and reuse research configurations to speed up future reports.</p>
    <button className="upgrade-button" onClick={onUpgrade}>
      Upgrade <ArrowRight size={16} />
    </button>
  </div>
);

export const BriefsPage = () => {
  const { user } = useAuthStore();
  const { briefs, fetchBriefs, openUpgradeModal } = useAppStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [practiceAreaFilter, setPracticeAreaFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');

  React.useEffect(() => {
    if (user?.tier !== 'free') {
      fetchBriefs();
    }
  }, [user?.tier, fetchBriefs]);

  const practiceAreas = [
    { value: 'all', label: 'All' },
    { value: 'real_estate', label: 'Real Estate' },
    { value: 'infrastructure', label: 'Infrastructure' },
    { value: 'financial_services', label: 'Financial Services' },
    { value: 'technology', label: 'Technology' },
    { value: 'healthcare', label: 'Healthcare' },
    { value: 'energy', label: 'Energy' },
    { value: 'custom', label: 'Custom' },
  ];

  const filteredAndSortedBriefs = useMemo(() => {
    let filtered = briefs.filter((brief) => {
      const matchesSearch =
        brief.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        brief.centralQuestion.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesPracticeArea =
        practiceAreaFilter === 'all' ||
        brief.practiceArea === practiceAreaFilter;
      return matchesSearch && matchesPracticeArea;
    });

    if (sortBy === 'newest') {
      filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    } else if (sortBy === 'most_forked') {
      filtered.sort((a, b) => b.forkCount - a.forkCount);
    } else if (sortBy === 'alphabetical') {
      filtered.sort((a, b) => a.title.localeCompare(b.title));
    }

    return filtered;
  }, [briefs, searchTerm, practiceAreaFilter, sortBy]);

  const handleForkClick = (brief) => {
    if (user?.tier === 'free' || user?.tier === 'starter') {
      openUpgradeModal();
      return;
    }
    // Handle fork logic
  };

  if (user?.tier === 'free') {
    return (
      <div className="briefs-page">
        <div className="briefs-header">
          <h1>Brief Library</h1>
          <p className="subtitle">Reusable research configurations from your past reports.</p>
        </div>
        <UpgradeCard onUpgrade={() => openUpgradeModal()} />
      </div>
    );
  }

  return (
    <div className="briefs-page">
      <div className="briefs-header">
        <h1>Brief Library</h1>
        <p className="subtitle">Reusable research configurations from your past reports.</p>
      </div>

      <div className="filter-bar">
        <div className="search-input-wrapper">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Search briefs..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <select
          value={practiceAreaFilter}
          onChange={(e) => setPracticeAreaFilter(e.target.value)}
          className="filter-select"
        >
          {practiceAreas.map((area) => (
            <option key={area.value} value={area.value}>
              {area.label}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="filter-select"
        >
          <option value="newest">Newest</option>
          <option value="most_forked">Most Forked</option>
          <option value="alphabetical">Alphabetical</option>
        </select>
      </div>

      {filteredAndSortedBriefs.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No briefs yet"
          description="Briefs are automatically created when you generate reports."
        />
      ) : (
        <div className="briefs-grid">
          {filteredAndSortedBriefs.map((brief) => (
            <div key={brief.id} className="brief-card">
              <div className="brief-card-content">
                <h3 className="brief-title">{brief.title}</h3>
                <ReportTypeBadge type={brief.practiceArea} />
                <p className="brief-question">{brief.centralQuestion}</p>
                <div className="brief-framework">
                  <span className="framework-badge">{brief.framework}</span>
                </div>
                <div className="brief-tags">
                  {brief.tags?.map((tag) => (
                    <span key={tag} className="tag-pill">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="brief-footer">
                <div className="brief-meta">
                  <span className="fork-count">Forked {brief.forkCount} times</span>
                  <span className="created-date">
                    {new Date(brief.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <button
                  className="fork-button"
                  onClick={() => handleForkClick(brief)}
                >
                  {user?.tier === 'free' || user?.tier === 'starter' ? (
                    <>
                      <Lock size={14} />
                      Fork
                    </>
                  ) : (
                    <>
                      Fork <ArrowRight size={14} />
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default BriefsPage;
