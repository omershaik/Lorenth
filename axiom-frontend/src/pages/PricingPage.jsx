import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import './PricingPage.css';

const PLANS = [
  {
    name: 'Free',
    price: '$0',
    period: '/ month',
    description: 'Experience Lorenth quality',
    cta: 'Start free',
    ctaStyle: 'outline',
    features: [
      { text: '3 reports per month', included: true },
      { text: 'Basic market data', included: true },
      { text: 'PDF export (watermarked)', included: true },
      { text: '2 refinements per report', included: true },
      { text: 'DOCX / PPTX export', included: false },
      { text: 'Brief library access', included: false },
    ],
  },
  {
    name: 'Starter',
    price: '$29',
    period: '/ month',
    description: 'For individual professionals',
    cta: 'Start trial',
    ctaStyle: 'outline',
    features: [
      { text: '15 reports per month', included: true },
      { text: 'Premium data sources', included: true },
      { text: 'Clean PDF and DOCX export', included: true },
      { text: 'Unlimited refinements', included: true },
      { text: 'Brief library access', included: true },
      { text: 'PPTX export', included: false },
    ],
  },
  {
    name: 'Professional',
    price: '$79',
    period: '/ month',
    description: 'For power users and teams',
    cta: 'Start Pro trial',
    ctaStyle: 'primary',
    highlighted: true,
    badge: 'Most popular',
    features: [
      { text: 'Unlimited reports', included: true },
      { text: 'All export formats', included: true },
      { text: 'Full brief library with fork', included: true },
      { text: '20GB file uploads', included: true },
      { text: 'Priority support', included: true },
      { text: 'Version history', included: true },
    ],
  },
  {
    name: 'Enterprise',
    price: 'Custom',
    period: '',
    description: 'For organizations at scale',
    cta: 'Contact sales',
    ctaStyle: 'outline',
    features: [
      { text: 'Everything in Professional', included: true },
      { text: 'Multiple workspaces', included: true },
      { text: 'SSO and SAML', included: true },
      { text: 'Team seats (5+)', included: true },
      { text: 'Custom integrations', included: true },
      { text: 'Dedicated account manager', included: true },
    ],
  },
];

export default function PricingPage() {
  const navigate = useNavigate();

  return (
    <div className="pricing-page">
      <nav className="pricing-nav">
        <div className="pricing-nav-inner">
          <span className="nav-logo" onClick={() => navigate('/')}>lorenth</span>
          <div className="nav-links">
            <span className="nav-link" onClick={() => navigate('/pricing')}>Pricing</span>
            <span className="nav-link" onClick={() => navigate('/enterprise')}>Enterprise</span>
            <span className="nav-link">Docs</span>
          </div>
          <div className="nav-actions">
            <span className="nav-link" onClick={() => navigate('/login')}>Sign in</span>
            <button className="nav-cta" onClick={() => navigate('/register')}>Get started</button>
          </div>
        </div>
      </nav>

      <div className="pricing-hero">
        <h1 className="pricing-headline">Simple, transparent pricing</h1>
        <p className="pricing-subtitle">Start free. Upgrade when you need more.</p>
      </div>

      <div className="plans-grid">
        {PLANS.map((plan) => (
          <div key={plan.name} className={`plan-card ${plan.highlighted ? 'highlighted' : ''}`}>
            {plan.badge && <div className="plan-badge">{plan.badge}</div>}
            <div className="plan-header">
              <h3 className="plan-name">{plan.name}</h3>
              <div className="plan-price">
                <span className="price">{plan.price}</span>
                {plan.period && <span className="period">{plan.period}</span>}
              </div>
              <p className="plan-desc">{plan.description}</p>
            </div>
            <ul className="plan-features">
              {plan.features.map((f, i) => (
                <li key={i} className={f.included ? 'included' : 'excluded'}>
                  {f.included ? <Check size={16} /> : <X size={16} />}
                  <span>{f.text}</span>
                </li>
              ))}
            </ul>
            <button
              className={`plan-cta ${plan.ctaStyle}`}
              onClick={() => plan.name === 'Enterprise' ? navigate('/enterprise') : navigate('/register')}
            >
              {plan.cta}
            </button>
          </div>
        ))}
      </div>

      <div className="pricing-footer">
        <span>14-day free trial on all paid plans</span>
        <span>Cancel anytime</span>
        <span>No credit card for free tier</span>
      </div>
    </div>
  );
}
