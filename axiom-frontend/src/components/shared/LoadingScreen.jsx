export default function LoadingScreen() {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: 'var(--surface)',
      }}
    >
      <div style={{ textAlign: 'center' }}>
        <div
          style={{
            width: '48px',
            height: '48px',
            margin: '0 auto 24px',
            color: 'var(--accent)',
            animation: 'pulse-scale 2s ease-in-out infinite',
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M12 2L2 7V17L12 22L22 17V7L12 2Z" />
          </svg>
        </div>

        <div
          style={{
            fontFamily: 'var(--font-brand)',
            fontSize: '28px',
            fontWeight: 600,
            color: 'white',
            letterSpacing: '1px',
            marginBottom: '4px',
          }}
        >
          LORENTH
        </div>

        <div
          style={{
            fontSize: '12px',
            textTransform: 'uppercase',
            color: 'var(--text-muted-2)',
            letterSpacing: '0.5px',
          }}
        >
          Loading...
        </div>
      </div>

      <style>{`
        @keyframes pulse-scale {
          0% {
            opacity: 0.6;
            transform: scale(0.95);
          }
          50% {
            opacity: 1;
            transform: scale(1);
          }
          100% {
            opacity: 0.6;
            transform: scale(0.95);
          }
        }
      `}</style>
    </div>
  );
}
