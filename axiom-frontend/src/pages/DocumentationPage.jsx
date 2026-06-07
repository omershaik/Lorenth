import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronRight, ChevronDown, Search, BookOpen, Zap, Settings, Code2,
  FileText, Shield, BarChart2, ExternalLink, Copy, Check, Menu, X
} from 'lucide-react';
import './DocumentationPage.css';

// ─── Navigation tree ────────────────────────────────────────────────
const NAV_SECTIONS = [
  {
    id: 'getting-started',
    label: 'Getting Started',
    icon: Zap,
    items: [
      { id: 'introduction',      label: 'Introduction' },
      { id: 'quick-start',       label: 'Quick Start' },
      { id: 'core-concepts',     label: 'Core Concepts' },
      { id: 'first-report',      label: 'Your First Report' },
    ],
  },
  {
    id: 'reports',
    label: 'Reports',
    icon: FileText,
    items: [
      { id: 'report-types',      label: 'Report Types' },
      { id: 'research-briefs',   label: 'Research Briefs' },
      { id: 'generation-pipeline', label: 'Generation Pipeline' },
      { id: 'quality-scoring',   label: 'Quality Scoring' },
      { id: 'refine-options',    label: 'Refine Options' },
    ],
  },
  {
    id: 'exports',
    label: 'Exports & Formats',
    icon: BarChart2,
    items: [
      { id: 'export-pdf',        label: 'PDF Export' },
      { id: 'export-docx',       label: 'Word Export' },
      { id: 'export-pptx',       label: 'PowerPoint Export' },
      { id: 'custom-templates',  label: 'Custom Templates' },
    ],
  },
  {
    id: 'api',
    label: 'API Reference',
    icon: Code2,
    items: [
      { id: 'api-auth',          label: 'Authentication' },
      { id: 'api-reports',       label: 'Reports Endpoints' },
      { id: 'api-streaming',     label: 'Streaming (SSE)' },
      { id: 'api-exports',       label: 'Export Endpoints' },
    ],
  },
  {
    id: 'admin',
    label: 'Administration',
    icon: Settings,
    items: [
      { id: 'admin-workspace',   label: 'Workspace Settings' },
      { id: 'admin-team',        label: 'Team Management' },
      { id: 'admin-billing',     label: 'Plans & Billing' },
      { id: 'admin-security',    label: 'Security & SSO' },
    ],
  },
  {
    id: 'security',
    label: 'Security',
    icon: Shield,
    items: [
      { id: 'data-privacy',      label: 'Data Privacy' },
      { id: 'soc2',              label: 'SOC 2 Compliance' },
      { id: 'encryption',        label: 'Encryption' },
    ],
  },
];

// ─── Page content map ────────────────────────────────────────────────
const CONTENT = {
  introduction: {
    title: 'Introduction',
    subtitle: 'What is Lorenth and how does it work?',
    sections: [
      {
        heading: 'Overview',
        body: `Lorenth is an AI-powered research intelligence platform designed to generate consulting-grade reports in minutes. Built on top of Anthropic's Claude, it uses a four-pass generation pipeline to produce structured, cited, investment-ready research documents.`,
      },
      {
        heading: 'Who is it for?',
        body: `Lorenth is built for investment analysts, management consultants, corporate strategy teams, and research professionals who need high-quality market intelligence fast. Whether you're running due diligence on a target, scoping a new market, or building a competitive landscape, Lorenth accelerates the research phase.`,
      },
      {
        heading: 'How generation works',
        body: `When you submit a research prompt, Lorenth runs it through a four-pass AI pipeline: Frame (structure and methodology), Enrich (data and evidence), Synthesize (narrative and insights), and Quality Gate (scoring and revision). This mirrors how a senior analyst would approach research — from hypothesis to polished deliverable.`,
        code: {
          lang: 'text',
          content: `Pass 1 — Frame      Establish scope, structure, methodology
Pass 2 — Enrich     Gather evidence, data points, market signals
Pass 3 — Synthesize Build narrative, insights, investment thesis
Pass 4 — Quality    Score, verify, and refine the output`,
        },
      },
    ],
  },
  'quick-start': {
    title: 'Quick Start',
    subtitle: 'Get your first report in under 5 minutes.',
    sections: [
      {
        heading: '1. Sign up or sign in',
        body: 'Create a free account at lorenth.com or sign in with your existing credentials. Enterprise customers can use SSO via your identity provider.',
      },
      {
        heading: '2. Enter a research prompt',
        body: 'From the main dashboard, type your research question in the prompt field. Be specific — include the target company or sector, geography, and timeframe for best results.',
        code: {
          lang: 'text',
          content: `Example prompt:
"Analyse the commercial real estate market in the
 Sun Belt region, focusing on industrial and
 multi-family assets, Q4 2024 through Q2 2025."`,
        },
      },
      {
        heading: '3. Select a research type',
        body: 'Choose the output type that matches your use case: Market Analysis, Competitive Intelligence, Due Diligence, Policy Brief, Financial Analysis, or Technical Assessment.',
      },
      {
        heading: '4. Generate and review',
        body: 'Click Generate and watch the real-time progress stream. Your report will be ready in 30–90 seconds. Review it in the Report Viewer, then export to PDF, Word, or PowerPoint.',
      },
    ],
  },
  'core-concepts': {
    title: 'Core Concepts',
    subtitle: 'Key terms and ideas behind the platform.',
    sections: [
      {
        heading: 'Research Brief',
        body: 'A Brief is a pre-built research framework for a specific domain — for example, "Private Equity Due Diligence" or "Fintech Competitive Landscape". Briefs act as structured prompt templates, ensuring consistent methodology across reports in the same category.',
      },
      {
        heading: 'Quality Score',
        body: 'Every report receives a Quality Score from 0–100 based on evidence density, structural completeness, citation coverage, and analytical depth. Scores of 85+ are labelled Gold. 70–84 Silver. Below 70 Bronze.',
      },
      {
        heading: 'Report Versions',
        body: 'Lorenth tracks every version of a report. When you refine (Add Data, Go Deeper, Shorten), a new version is created and linked to the original. You can view the diff or restore an earlier version at any time.',
      },
      {
        heading: 'Workspaces',
        body: 'A Workspace is an isolated environment for a team. Reports, templates, and usage are scoped to the workspace. Enterprise accounts can create multiple workspaces for different practice areas or client engagements.',
      },
    ],
  },
  'report-types': {
    title: 'Report Types',
    subtitle: 'Choose the right format for your use case.',
    sections: [
      {
        heading: 'Market Analysis',
        body: 'Covers market sizing, growth drivers, competitive dynamics, and investment considerations for a defined sector or geography. Ideal for market entry assessments and strategic planning.',
      },
      {
        heading: 'Competitive Intelligence',
        body: 'Maps the competitive landscape for a specific company or product category. Includes player profiles, funding history, strategic positioning, and threat vectors.',
      },
      {
        heading: 'Due Diligence',
        body: 'Investment-grade assessment framework covering financials, operations, management, market position, and risk factors. Built to the standard expected by PE and VC firms.',
      },
      {
        heading: 'Policy Brief',
        body: 'Analysis of regulatory environments, legislative changes, and compliance implications for a specific industry or jurisdiction.',
      },
    ],
  },
  'api-auth': {
    title: 'Authentication',
    subtitle: 'Securing your API requests.',
    sections: [
      {
        heading: 'API Keys',
        body: 'All API requests must include a bearer token in the Authorization header. You can generate API keys from your Workspace Settings → API Keys panel.',
        code: {
          lang: 'bash',
          content: `curl -H "Authorization: Bearer lrn_live_xxxxxxxxxxxxxxxx" \\
     https://api.lorenth.com/api/reports`,
        },
      },
      {
        heading: 'JWT Sessions',
        body: 'For browser-based integrations, Lorenth uses short-lived JWT access tokens (15 min) with long-lived refresh tokens (7 days). The frontend SDK handles refresh automatically.',
        code: {
          lang: 'json',
          content: `POST /api/auth/login
{
  "email": "analyst@firm.com",
  "password": "••••••••"
}

Response:
{
  "access_token": "eyJhbGci...",
  "refresh_token": "eyJhbGci...",
  "token_type": "bearer"
}`,
        },
      },
    ],
  },
  'api-reports': {
    title: 'Reports Endpoints',
    subtitle: 'Create, read, list, and delete reports via the API.',
    sections: [
      {
        heading: 'List Reports',
        body: 'Returns a paginated list of reports for the authenticated user.',
        code: {
          lang: 'bash',
          content: `GET /api/reports?limit=20&offset=0

Response 200:
{
  "reports": [...],
  "total": 142,
  "limit": 20,
  "offset": 0
}`,
        },
      },
      {
        heading: 'Generate Report (streaming)',
        body: 'Initiates report generation and streams progress via Server-Sent Events. See the Streaming section for event shape.',
        code: {
          lang: 'bash',
          content: `POST /api/reports/generate
Content-Type: application/json

{
  "prompt": "Analyse the digital health market...",
  "type": "market",
  "brief_id": "digital-health"
}`,
        },
      },
      {
        heading: 'Get Report',
        body: 'Retrieves a single report by ID, including all sections and metadata.',
        code: {
          lang: 'bash',
          content: `GET /api/reports/{report_id}`,
        },
      },
      {
        heading: 'Delete Report',
        body: 'Permanently deletes a report and all associated exports.',
        code: {
          lang: 'bash',
          content: `DELETE /api/reports/{report_id}

Response 200:
{ "message": "Report deleted successfully" }`,
        },
      },
    ],
  },
  'api-streaming': {
    title: 'Streaming (SSE)',
    subtitle: 'Receiving real-time progress during report generation.',
    sections: [
      {
        heading: 'Connecting to the stream',
        body: 'The generation endpoint returns a `text/event-stream` response. Use the native EventSource API or fetch with streaming to consume events.',
        code: {
          lang: 'javascript',
          content: `const source = new EventSource(
  '/api/reports/generate/stream?token=' + accessToken
);

source.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log(data.type, data.content);
};`,
        },
      },
      {
        heading: 'Event types',
        body: 'Each event has a type field. Handle these in your client to show progress, update the UI, and detect completion or errors.',
        code: {
          lang: 'json',
          content: `// Progress update
{ "type": "progress", "pass": 1, "message": "Framing research scope..." }

// Content chunk
{ "type": "content", "section": "executive_summary", "chunk": "..." }

// Completion
{ "type": "complete", "report_id": "rpt_xxxx", "quality_score": 88 }

// Error
{ "type": "error", "message": "Rate limit exceeded" }`,
        },
      },
    ],
  },
};

// Fallback content for sections not yet written
function buildFallbackContent(id) {
  const label = NAV_SECTIONS.flatMap(s => s.items).find(i => i.id === id)?.label || id;
  return {
    title: label,
    subtitle: 'Documentation coming soon.',
    sections: [
      {
        heading: 'Overview',
        body: `Detailed documentation for ${label} is being written. Check back shortly or reach out to support@lorenth.com for immediate assistance.`,
      },
    ],
  };
}

// ─── Code block component ─────────────────────────────────────────────
function CodeBlock({ lang, content }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="doc-code-block">
      <div className="doc-code-header">
        <span className="doc-code-lang">{lang}</span>
        <button className="doc-code-copy" onClick={handleCopy}>
          {copied ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
        </button>
      </div>
      <pre className="doc-code-pre"><code>{content}</code></pre>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────
export default function DocumentationPage() {
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState('introduction');
  const [expandedGroups, setExpandedGroups] = useState(() => {
    const init = {};
    NAV_SECTIONS.forEach(s => { init[s.id] = true; });
    return init;
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const contentRef = useRef(null);

  const toggleGroup = (id) => {
    setExpandedGroups(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const handleNavClick = (id) => {
    setActiveSection(id);
    setMobileNavOpen(false);
    if (contentRef.current) contentRef.current.scrollTop = 0;
  };

  const content = CONTENT[activeSection] || buildFallbackContent(activeSection);

  // Filtered nav for search
  const filteredNav = NAV_SECTIONS.map(group => ({
    ...group,
    items: group.items.filter(item =>
      !searchQuery || item.label.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter(group => !searchQuery || group.items.length > 0);

  // Breadcrumb
  const parentGroup = NAV_SECTIONS.find(g => g.items.some(i => i.id === activeSection));
  const activeItem = parentGroup?.items.find(i => i.id === activeSection);

  return (
    <div className="doc-page">
      {/* Top nav */}
      <header className="doc-topnav">
        <div className="doc-nav-left">
          <span className="doc-logo" onClick={() => navigate('/')}>lorenth</span>
          <span className="doc-nav-divider">/</span>
          <span className="doc-nav-section">Docs</span>
        </div>
        <div className="doc-nav-right">
          <button className="doc-nav-link" onClick={() => navigate('/briefs')}>Brief Library</button>
          <button className="doc-signin-btn" onClick={() => navigate('/login')}>Sign in</button>
          <button className="doc-cta-btn" onClick={() => navigate('/register')}>Get started</button>
        </div>
        <button className="doc-mobile-menu-btn" onClick={() => setMobileNavOpen(true)}>
          <Menu size={20} />
        </button>
      </header>

      <div className="doc-body">
        {/* Left sidebar */}
        <aside className={`doc-sidebar ${mobileNavOpen ? 'mobile-open' : ''}`}>
          <div className="doc-sidebar-inner">
            {mobileNavOpen && (
              <button className="doc-sidebar-close" onClick={() => setMobileNavOpen(false)}>
                <X size={18} />
              </button>
            )}
            {/* Search */}
            <div className="doc-sidebar-search">
              <Search size={14} className="doc-sidebar-search-icon" />
              <input
                placeholder="Search docs..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="doc-sidebar-search-input"
              />
            </div>

            {/* Nav groups */}
            <nav className="doc-nav">
              {filteredNav.map(group => {
                const Icon = group.icon;
                const isExpanded = expandedGroups[group.id] !== false;
                return (
                  <div key={group.id} className="doc-nav-group">
                    <button
                      className="doc-nav-group-header"
                      onClick={() => toggleGroup(group.id)}
                    >
                      <Icon size={14} className="doc-nav-group-icon" />
                      <span>{group.label}</span>
                      {isExpanded
                        ? <ChevronDown size={13} className="doc-nav-chevron" />
                        : <ChevronRight size={13} className="doc-nav-chevron" />}
                    </button>
                    {isExpanded && (
                      <ul className="doc-nav-items">
                        {group.items.map(item => (
                          <li key={item.id}>
                            <button
                              className={`doc-nav-item ${activeSection === item.id ? 'active' : ''}`}
                              onClick={() => handleNavClick(item.id)}
                            >
                              {item.label}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </nav>

            {/* Bottom links */}
            <div className="doc-sidebar-footer">
              <a href="mailto:support@lorenth.com" className="doc-sidebar-footer-link">
                <ExternalLink size={13} />
                Contact Support
              </a>
              <a href="#changelog" className="doc-sidebar-footer-link">
                <BookOpen size={13} />
                Changelog
              </a>
            </div>
          </div>
        </aside>

        {/* Sidebar backdrop on mobile */}
        {mobileNavOpen && (
          <div className="doc-sidebar-backdrop" onClick={() => setMobileNavOpen(false)} />
        )}

        {/* Main content */}
        <main className="doc-content" ref={contentRef}>
          <div className="doc-content-inner">
            {/* Breadcrumb */}
            <div className="doc-breadcrumb">
              <span className="doc-breadcrumb-parent">{parentGroup?.label}</span>
              <ChevronRight size={13} className="doc-breadcrumb-sep" />
              <span className="doc-breadcrumb-current">{activeItem?.label}</span>
            </div>

            {/* Page title */}
            <h1 className="doc-page-title">{content.title}</h1>
            {content.subtitle && (
              <p className="doc-page-subtitle">{content.subtitle}</p>
            )}

            <div className="doc-divider" />

            {/* Sections */}
            {content.sections.map((sec, i) => (
              <div key={i} className="doc-section">
                <h2 className="doc-section-heading">{sec.heading}</h2>
                <p className="doc-section-body">{sec.body}</p>
                {sec.code && <CodeBlock lang={sec.code.lang} content={sec.code.content} />}
              </div>
            ))}

            {/* Prev / Next navigation */}
            <div className="doc-pagination">
              {(() => {
                const allItems = NAV_SECTIONS.flatMap(g => g.items);
                const idx = allItems.findIndex(i => i.id === activeSection);
                const prev = allItems[idx - 1];
                const next = allItems[idx + 1];
                return (
                  <>
                    {prev ? (
                      <button className="doc-pag-btn" onClick={() => handleNavClick(prev.id)}>
                        <ChevronRight size={14} style={{ transform: 'rotate(180deg)' }} />
                        <div>
                          <div className="doc-pag-label">Previous</div>
                          <div className="doc-pag-title">{prev.label}</div>
                        </div>
                      </button>
                    ) : <span />}
                    {next ? (
                      <button className="doc-pag-btn right" onClick={() => handleNavClick(next.id)}>
                        <div>
                          <div className="doc-pag-label">Next</div>
                          <div className="doc-pag-title">{next.label}</div>
                        </div>
                        <ChevronRight size={14} />
                      </button>
                    ) : <span />}
                  </>
                );
              })()}
            </div>
          </div>
        </main>

        {/* Right TOC (on-page) */}
        <aside className="doc-toc">
          <div className="doc-toc-inner">
            <p className="doc-toc-label">On this page</p>
            <ul className="doc-toc-list">
              {content.sections.map((sec, i) => (
                <li key={i} className="doc-toc-item">
                  <a href={`#section-${i}`} className="doc-toc-link">
                    {sec.heading}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
