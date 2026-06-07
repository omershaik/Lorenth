import { useEffect, useState } from 'react';
import { useAppStore } from '../../context/AppContext';
import { X, CheckCircle, AlertCircle, Info } from 'lucide-react';

export default function ToastContainer() {
  const { toasts, addToast } = useAppStore();
  const [displayedToasts, setDisplayedToasts] = useState([]);

  useEffect(() => {
    setDisplayedToasts(toasts);
  }, [toasts]);

  const removeToast = (id) => {
    setDisplayedToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const getIconAndColor = (type) => {
    switch (type) {
      case 'success':
        return {
          icon: CheckCircle,
          borderColor: '#10b981',
          bgColor: 'rgba(16, 185, 129, 0.1)',
        };
      case 'error':
        return {
          icon: AlertCircle,
          borderColor: '#ef4444',
          bgColor: 'rgba(239, 68, 68, 0.1)',
        };
      case 'info':
        return {
          icon: Info,
          borderColor: 'var(--accent)',
          bgColor: 'rgba(200, 169, 110, 0.1)',
        };
      default:
        return {
          icon: Info,
          borderColor: 'var(--ink-2)',
          bgColor: 'rgba(255, 255, 255, 0.05)',
        };
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        bottom: '20px',
        right: '20px',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        maxWidth: '400px',
      }}
    >
      {displayedToasts.map((toast) => {
        const { icon: Icon, borderColor, bgColor } = getIconAndColor(toast.type);

        return (
          <div
            key={toast.id}
            style={{
              display: 'flex',
              gap: '12px',
              padding: '12px 14px',
              background: 'var(--ink)',
              border: `1px solid ${borderColor}`,
              borderLeft: `3px solid ${borderColor}`,
              borderRadius: '6px',
              color: 'white',
              fontSize: '13px',
              fontFamily: 'var(--font-body)',
              animation: 'slideUp 0.3s ease-out',
              boxShadow: '0 10px 30px rgba(0, 0, 0, 0.3)',
            }}
          >
            <Icon
              size={18}
              style={{
                flexShrink: 0,
                marginTop: '2px',
              }}
            />
            <div style={{ flex: 1 }}>{toast.message}</div>
            <button
              onClick={() => removeToast(toast.id)}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--text-muted-2)',
                cursor: 'pointer',
                padding: '2px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.2s ease',
              }}
              onMouseEnter={(e) => (e.target.style.color = 'white')}
              onMouseLeave={(e) => (e.target.style.color = 'var(--text-muted-2)')}
            >
              <X size={16} />
            </button>
          </div>
        );
      })}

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
      `}</style>
    </div>
  );
}
