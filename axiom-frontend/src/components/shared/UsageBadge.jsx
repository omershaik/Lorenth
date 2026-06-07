import { useAppStore } from '../../context/AppContext';

export default function UsageBadge() {
  const { usage, openUpgradeModal } = useAppStore();

  const usagePercent = usage ? (usage.used / usage.limit) * 100 : 0;
  const isNearLimit = usagePercent >= 80;

  const handleClick = () => {
    if (isNearLimit) {
      openUpgradeModal(`You've used ${usage.used} of ${usage.limit} reports this month`);
    }
  };

  return (
    <div
      onClick={handleClick}
      style={{
        cursor: isNearLimit ? 'pointer' : 'default',
        transition: 'opacity 0.2s ease',
      }}
      onMouseEnter={(e) => isNearLimit && (e.currentTarget.style.opacity = '0.8')}
      onMouseLeave={(e) => (e.currentTarget.style.opacity = '1')}
    >
      <div style={{ fontSize: '12px', color: 'var(--text-muted-1)', marginBottom: '6px' }}>
        {usage ? `${usage.used} of ${usage.limit} reports` : 'Loading...'}
      </div>

      <div
        style={{
          width: '100%',
          height: '4px',
          background: 'var(--ink-2)',
          borderRadius: '2px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${Math.min(usagePercent, 100)}%`,
            background: isNearLimit
              ? 'linear-gradient(90deg, var(--accent), #dab876)'
              : 'var(--accent)',
            borderRadius: '2px',
            transition: 'width 0.3s ease, background 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}
