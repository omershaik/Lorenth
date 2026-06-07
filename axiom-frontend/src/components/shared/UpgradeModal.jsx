import { useAppStore } from '../../context/AppContext';
import { X, Check, Loader } from 'lucide-react';
import { useState } from 'react';

export default function UpgradeModal() {
  const { showUpgradeModal, closeUpgradeModal, upgradeReason } = useAppStore();
  const [isLoading, setIsLoading] = useState(false);

  if (!showUpgradeModal) return null;

  const handleUpgrade = async () => {
    setIsLoading(true);
    try {
      const { api } = await import('../../lib/api');
      const response = await api.createCheckout({ tier: 'starter', interval: 'monthly' });
      if (response.url) {
        window.location.href = response.url;
      }
    } catch (err) {
      console.error('Upgrade failed:', err);
      setIsLoading(false);
    }
  };

  const features = [
    'Unlimited monthly reports',
    'Advanced data integrations',
    'Priority support',
  ];

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.5)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 5000,
        padding: '20px',
      }}
      onClick={closeUpgradeModal}
    >
      <div
        className="card"
        style={{
          maxWidth: '420px',
          width: '100%',
          position: 'relative',
          animation: 'slideUp 0.3s ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={closeUpgradeModal}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'none',
            border: 'none',
            color: 'var(--text-muted-2)',
            cursor: 'pointer',
            padding: '4px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'color 0.2s ease',
            zIndex: 10,
          }}
          onMouseEnter={(e) => (e.target.style.color = 'white')}
          onMouseLeave={(e) => (e.target.style.color = 'var(--text-muted-2)')}
        >
          <X size={20} />
        </button>

        {/* Icon */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            marginBottom: '24px',
            marginTop: '12px',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              background: 'rgba(200, 169, 110, 0.1)',
              borderRadius: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent)',
            }}
          >
            <svg
              viewBox="0 0 24 24"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M12 2L2 7V17L12 22L22 17V7L12 2Z" />
            </svg>
          </div>
        </div>

        {/* Heading */}
        <h3 className="heading-3" style={{ textAlign: 'center', marginBottom: '8px' }}>
          Unlock more with Starter
        </h3>

        {/* Reason Text */}
        <p
          className="text-muted"
          style={{
            textAlign: 'center',
            fontSize: '13px',
            marginBottom: '24px',
          }}
        >
          {upgradeReason || "You've reached your limit on the free plan."}
        </p>

        {/* Features */}
        <div style={{ marginBottom: '24px' }}>
          {features.map((feature, idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
                marginBottom: idx < features.length - 1 ? '12px' : 0,
                fontSize: '13px',
              }}
            >
              <Check
                size={16}
                style={{
                  color: 'var(--success)',
                  flexShrink: 0,
                  marginTop: '2px',
                }}
              />
              <span style={{ color: 'var(--text-muted-1)' }}>{feature}</span>
            </div>
          ))}
        </div>

        {/* Buttons */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <button
            onClick={handleUpgrade}
            disabled={isLoading}
            className="btn btn-primary"
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
            }}
          >
            {isLoading && <Loader size={16} style={{ animation: 'spin 1s linear infinite' }} />}
            {isLoading ? 'Processing...' : 'Upgrade to Starter — $19/mo'}
          </button>

          <button
            onClick={closeUpgradeModal}
            disabled={isLoading}
            className="btn btn-ghost"
            style={{
              width: '100%',
            }}
          >
            Maybe later
          </button>
        </div>
      </div>

      <style>{`
        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes spin {
          to {
            transform: rotate(360deg);
          }
        }
      `}</style>
    </div>
  );
}
