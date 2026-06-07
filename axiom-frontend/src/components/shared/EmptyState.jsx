export default function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '60px 20px',
        minHeight: '300px',
        textAlign: 'center',
      }}
    >
      {Icon && (
        <div
          style={{
            width: '64px',
            height: '64px',
            background: 'rgba(200, 169, 110, 0.1)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--text-muted-2)',
            marginBottom: '20px',
          }}
        >
          <Icon size={32} />
        </div>
      )}

      {title && (
        <h3 className="heading-3" style={{ marginBottom: '8px' }}>
          {title}
        </h3>
      )}

      {description && (
        <p className="text-muted" style={{ marginBottom: actionLabel ? '24px' : 0, maxWidth: '360px' }}>
          {description}
        </p>
      )}

      {actionLabel && onAction && (
        <button className="btn btn-primary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
