import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../context/AuthContext';
import { useAppStore } from '../context/AppContext';
import './AuthPage.css';

const LoranthLogo = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M12 2L21.5 7.5V16.5L12 22L2.5 16.5V7.5L12 2Z" stroke="var(--primary)" strokeWidth="1.5" fill="none"/>
    <path d="M12 8L16.5 10.75V15.25L12 18L7.5 15.25V10.75L12 8Z" fill="var(--primary)" opacity="0.6"/>
  </svg>
);

const GoogleIcon = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M17.6 9.2l-.1-1.1H9v2.1h4.9c-.2 1.1-1.1 2-2.4 2.6v2.9h3.9c2.3-2.1 3.6-5.2 3.6-8.5z" fill="#4285F4"/>
    <path d="M9 18c3.1 0 5.7-1 7.6-2.8l-3.9-2.9c-1 .7-2.3 1.1-3.7 1.1-2.8 0-5.2-1.9-6.1-4.5H.6v3c1.9 3.7 5.7 6.1 8.4 6.1z" fill="#34A853"/>
    <path d="M2.9 10.9C2.6 10 2.4 9 2.4 8s.2-2 .5-2.9V2.1H.6C-.4 3.9-1 6.3-1 8s.6 4.1 1.6 5.9l2.3-1.9z" fill="#FBBC05"/>
    <path d="M9 3.6c1.6 0 3 .5 4.1 1.6l3.1-3.1C14.7 1 12.1 0 9 0 5.3 0 2 2.1 0 5.1l2.4 1.9c1-2.6 3.3-4.4 6.6-4.4z" fill="#EA4335"/>
  </svg>
);

const AuthPage = ({ mode = 'login' }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((s) => s.login);
  const register = useAuthStore((s) => s.register);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);
  const addToast = useAppStore((s) => s.addToast);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authMode, setAuthMode] = useState(mode);
  const [passwordError, setPasswordError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const validatePassword = (value) => {
    if (authMode === 'register') {
      if (value.length > 0 && value.length < 8) {
        setPasswordError('Password must be at least 8 characters');
      } else {
        setPasswordError('');
      }
    }
  };

  const handlePasswordChange = (e) => {
    const value = e.target.value;
    setPassword(value);
    validatePassword(value);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (authMode === 'login') {
        await login(email, password);
      } else {
        if (password.length < 8) {
          setPasswordError('Password must be at least 8 characters');
          setIsLoading(false);
          return;
        }
        await register(email, password, name);
      }
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(err.detail || err.message || 'Authentication failed');
      addToast(err.detail || 'Authentication failed', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    // In production this would redirect to Google OAuth flow
    addToast('Google OAuth is not configured yet', 'info');
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="lorenth-logo-container">
            <LoranthLogo />
          </div>
          <h1 className="lorenth-title">LORENTH</h1>
        </div>

        <div className="mode-toggle">
          <button
            className={`toggle-btn ${authMode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setAuthMode('login');
              setPasswordError('');
              setError(null);
            }}
          >
            Sign in
          </button>
          <button
            className={`toggle-btn ${authMode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setAuthMode('register');
              setPasswordError('');
              setError(null);
            }}
          >
            Create account
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {authMode === 'register' && (
            <div className="form-group">
              <label htmlFor="name">Full Name</label>
              <input
                id="name"
                type="text"
                placeholder="Jane Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={handlePasswordChange}
              required
              minLength="8"
            />
            {passwordError && <span className="input-error">{passwordError}</span>}
          </div>

          <button
            type="submit"
            className="auth-button"
            disabled={isLoading || (authMode === 'register' && password.length < 8)}
          >
            {isLoading ? 'Loading...' : authMode === 'login' ? 'Sign in' : 'Create account'}
          </button>
        </form>

        <div className="divider">or</div>

        <button className="google-button" onClick={handleGoogleAuth} disabled={isLoading}>
          <GoogleIcon />
          <span>Continue with Google</span>
        </button>

        {authMode === 'register' && (
          <div className="benefits-badge">
            <span className="badge-icon">&#9733;</span>
            <span className="badge-text">3 free reports every month</span>
          </div>
        )}

        <div className="auth-footer">
          By continuing, you agree to our Terms of Service
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
