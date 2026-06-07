import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Zap, DollarSign, Shield, Headphones, ArrowRight, Check } from 'lucide-react';
import './ContactPage.css';

const TRUST_LOGOS = ['McKinsey', 'Bain', 'BCG', 'Goldman', 'Sequoia'];

const BENEFITS = [
  {
    icon: Zap,
    title: 'Personalized Demo',
    desc: '30-minute walkthrough tailored to your use case and industry',
  },
  {
    icon: DollarSign,
    title: 'Custom Pricing',
    desc: 'Volume discounts and annual plans for teams of any size',
  },
  {
    icon: Headphones,
    title: 'Dedicated Support',
    desc: 'Priority onboarding and a dedicated account manager',
  },
  {
    icon: Shield,
    title: 'Enterprise Security',
    desc: 'SSO, SAML, SOC 2 compliance, and custom data retention',
  },
];

const TEAM_SIZES = ['1–10', '11–50', '51–200', '201–1000', '1000+'];
const INTERESTS = [
  'Enterprise plan for my team',
  'Custom pricing or volume discount',
  'Security and compliance review',
  'API access and integrations',
  'Other',
];

export default function ContactPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    firstName: '', lastName: '', email: '', company: '',
    teamSize: '', interest: '', message: '',
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    await new Promise(r => setTimeout(r, 1200));
    setSubmitting(false);
    setSubmitted(true);
  };

  return (
    <div className="contact-page">
      {/* Nav */}
      <nav className="contact-nav">
        <span className="contact-nav-logo" onClick={() => navigate('/')}>lorenth</span>
        <div className="contact-nav-links">
          <span onClick={() => navigate('/')}>Product</span>
          <span onClick={() => navigate('/library')}>Brief Library</span>
          <span onClick={() => navigate('/pricing')}>Pricing</span>
          <span onClick={() => navigate('/docs')}>Docs</span>
        </div>
        <div className="contact-nav-actions">
          <span onClick={() => navigate('/login')}>Sign in</span>
          <button className="contact-nav-cta" onClick={() => navigate('/register')}>Get started</button>
        </div>
      </nav>

      <div className="contact-layout">
        {/* Left */}
        <div className="contact-left">
          <h1 className="contact-headline">Talk to our team</h1>
          <p className="contact-subhead">
            Get a personalized demo and learn how Lorenth can transform your research workflow.
            Our team typically responds within 4 hours.
          </p>

          <div className="contact-benefits">
            {BENEFITS.map((b, i) => {
              const Icon = b.icon;
              return (
                <div key={i} className="contact-benefit">
                  <div className="benefit-icon">
                    <Icon size={18} />
                  </div>
                  <div>
                    <div className="benefit-title">{b.title}</div>
                    <div className="benefit-desc">{b.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="contact-trust">
            <div className="trust-label">TRUSTED BY LEADING ORGANIZATIONS</div>
            <div className="trust-logos">
              {TRUST_LOGOS.map(logo => (
                <span key={logo} className="trust-logo">{logo}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Right — Form */}
        <div className="contact-right">
          {submitted ? (
            <div className="contact-success">
              <div className="success-icon">
                <Check size={28} />
              </div>
              <h2>We'll be in touch shortly</h2>
              <p>
                Thanks for reaching out, {form.firstName}. Our enterprise team will contact you
                at {form.email} within 4 business hours.
              </p>
              <button className="contact-success-btn" onClick={() => navigate('/')}>
                Back to Lorenth <ArrowRight size={16} />
              </button>
            </div>
          ) : (
            <form className="contact-form" onSubmit={handleSubmit}>
              <h2 className="form-title">Get in touch</h2>

              <div className="form-row">
                <div className="form-field">
                  <label>First name</label>
                  <input
                    type="text"
                    value={form.firstName}
                    onChange={e => handleChange('firstName', e.target.value)}
                    placeholder="John"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Last name</label>
                  <input
                    type="text"
                    value={form.lastName}
                    onChange={e => handleChange('lastName', e.target.value)}
                    placeholder="Smith"
                    required
                  />
                </div>
              </div>

              <div className="form-field">
                <label>Work email</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={e => handleChange('email', e.target.value)}
                  placeholder="john.smith@company.com"
                  required
                />
              </div>

              <div className="form-row">
                <div className="form-field">
                  <label>Company</label>
                  <input
                    type="text"
                    value={form.company}
                    onChange={e => handleChange('company', e.target.value)}
                    placeholder="Acme Corp"
                    required
                  />
                </div>
                <div className="form-field">
                  <label>Team size</label>
                  <select
                    value={form.teamSize}
                    onChange={e => handleChange('teamSize', e.target.value)}
                    required
                  >
                    <option value="">Select...</option>
                    {TEAM_SIZES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-field">
                <label>What are you interested in?</label>
                <select
                  value={form.interest}
                  onChange={e => handleChange('interest', e.target.value)}
                >
                  <option value="">Select topic...</option>
                  {INTERESTS.map(i => <option key={i} value={i}>{i}</option>)}
                </select>
              </div>

              <div className="form-field">
                <label>Tell us about your needs <span className="optional">(optional)</span></label>
                <textarea
                  value={form.message}
                  onChange={e => handleChange('message', e.target.value)}
                  placeholder="Describe your use case, team size, or any specific requirements..."
                  rows={3}
                />
              </div>

              <button className="contact-submit-btn" type="submit" disabled={submitting}>
                {submitting ? (
                  <><div className="btn-spinner" /> Sending...</>
                ) : (
                  'Request a demo'
                )}
              </button>

              <p className="form-disclaimer">
                By submitting, you agree to our Terms of Service and Privacy Policy.
                We will respond within one business day.
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
