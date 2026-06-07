const typeConfig = {
  market_analysis: {
    label: 'Market Analysis',
    color: 'blue',
    bgColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: 'rgba(59, 130, 246, 0.3)',
    textColor: '#60a5fa',
  },
  sector_deep_dive: {
    label: 'Sector Deep Dive',
    color: 'purple',
    bgColor: 'rgba(168, 85, 247, 0.15)',
    borderColor: 'rgba(168, 85, 247, 0.3)',
    textColor: '#d8b4fe',
  },
  due_diligence: {
    label: 'Due Diligence',
    color: 'orange',
    bgColor: 'rgba(251, 146, 60, 0.15)',
    borderColor: 'rgba(251, 146, 60, 0.3)',
    textColor: '#fed7aa',
  },
  competitive_intel: {
    label: 'Competitive Intel',
    color: 'green',
    bgColor: 'rgba(34, 197, 94, 0.15)',
    borderColor: 'rgba(34, 197, 94, 0.3)',
    textColor: '#86efac',
  },
  policy_brief: {
    label: 'Policy Brief',
    color: 'red',
    bgColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
    textColor: '#fca5a5',
  },
  custom: {
    label: 'Custom',
    color: 'gray',
    bgColor: 'rgba(107, 114, 128, 0.15)',
    borderColor: 'rgba(107, 114, 128, 0.3)',
    textColor: '#d1d5db',
  },
};

export default function ReportTypeBadge({ type }) {
  const config = typeConfig[type] || typeConfig.custom;

  return (
    <span
      className="badge"
      style={{
        background: config.bgColor,
        border: `1px solid ${config.borderColor}`,
        color: config.textColor,
        fontSize: '11px',
        fontWeight: 600,
        textTransform: 'capitalize',
        padding: '4px 8px',
        display: 'inline-block',
      }}
    >
      {config.label}
    </span>
  );
}
