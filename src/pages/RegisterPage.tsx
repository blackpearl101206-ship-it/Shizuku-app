import React, { useState } from 'react';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
} from 'lucide-react';
interface RegisterPageProps {
  totalPageCount: number;
  onRegister: (gmail: string, password: string, fullName: string) => Promise<string | null>;
  onLogin: (gmail: string, password: string) => Promise<string | null>;
}

export const RegisterPage: React.FC<RegisterPageProps> = ({
  totalPageCount,
  onRegister,
  onLogin,
}) => {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [gmail, setGmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const passwordScore = (() => {
    let score = 0;
    if (password.length >= 6) score++;
    if (password.length >= 10) score++;
    if (/[A-Z]/.test(password) && /[0-9]/.test(password)) score++;
    return score;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanGmail = gmail.trim().toLowerCase();

    if (!/^[a-z0-9._%+-]+@gmail\.com$/i.test(cleanGmail)) {
      setError('Please enter a valid Gmail address (must end with @gmail.com).');
      return;
    }

    if (mode === 'register' && password.length < 6) {
      setError('Please create a password with at least 6 characters.');
      return;
    }
    if (mode === 'register' && !fullName.trim()) {
      setError('Please enter your full name.');
      return;
    }

    setError('');
    setNotice('');
    setIsSubmitting(true);
    try {
      const result =
        mode === 'register'
          ? await onRegister(cleanGmail, password, fullName.trim())
          : await onLogin(cleanGmail, password);
      if (result) {
        setError(result);
        return;
      }

      if (mode === 'register') {
        setMode('login');
        setPassword('');
        setNotice('Account created. Please log in with your new account.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      className="auth-screen"
      aria-label={`Page 2 Account ${mode === 'register' ? 'Registration' : 'Login'} Form`}
    >
      <div className="glass-card auth-card">
        <div style={{ textAlign: 'center', marginBottom: '26px' }}>
          <div
            className="logo-core"
            style={{
              width: 64,
              height: 64,
              borderRadius: 20,
              margin: '0 auto 16px',
            }}
          >
            <img src="/app-logo.png" alt="App Logo" className="app-logo-img" />
          </div>

          <div
            className="glass-pill"
            style={{
              display: 'inline-flex',
              padding: '5px 12px',
              fontSize: '0.75rem',
              fontWeight: 700,
              color: 'var(--accent-primary)',
              marginBottom: '12px',
            }}
          >
            PAGE 02 / {totalPageCount} • ACCOUNT {mode === 'register' ? 'REGISTRATION' : 'LOGIN'}
          </div>

          <h1 className="font-display" style={{ margin: '0 0 8px', fontSize: '1.75rem' }}>
            {mode === 'register' ? 'Create Your Learner Account' : 'Log In to Your Account'}
          </h1>
          <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
            {mode === 'register'
              ? <>Register with your <strong>Gmail</strong> and create a password. You will log in after registration.</>
              : <>Enter the <strong>Gmail</strong> and password you used to register.</>}
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {mode === 'register' && (
            <div className="field-group">
              <label className="field-label" htmlFor="register-full-name">
                Full Name
              </label>
              <input
                id="register-full-name"
                type="text"
                className="glass-input no-icon"
                placeholder="Your full name"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  setError('');
                }}
                required
                autoComplete="name"
              />
            </div>
          )}
          <div className="field-group">
            <label className="field-label" htmlFor="register-gmail">
              Gmail Address
            </label>
            <div className="input-wrap">
              <Mail size={18} className="input-icon" />
              <input
                id="register-gmail"
                type="email"
                className="glass-input"
                placeholder="yourname@gmail.com"
                value={gmail}
                onChange={(e) => {
                  setGmail(e.target.value);
                  setError('');
                }}
                required
                autoComplete="email"
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="register-password">
              {mode === 'register' ? 'Create Password' : 'Password'}
            </label>
            <div className="input-wrap">
              <Lock size={18} className="input-icon" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                className="glass-input"
                style={{ paddingRight: '44px' }}
                placeholder={
                  mode === 'register'
                    ? 'Create a strong password (min 6 chars)'
                    : 'Enter your password'
                }
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError('');
                }}
                required
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                style={{
                  position: 'absolute',
                  right: 12,
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                  display: 'inline-flex',
                  padding: 4,
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {mode === 'register' && password.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '4px' }}>
                <div style={{ display: 'flex', gap: '5px', flex: 1 }}>
                  {[0, 1, 2].map((idx) => (
                    <div
                      key={idx}
                      style={{
                        height: 5,
                        flex: 1,
                        borderRadius: 999,
                        background:
                          idx < passwordScore
                            ? passwordScore === 3
                              ? '#10b981'
                              : passwordScore === 2
                              ? '#f59e0b'
                              : '#ef4444'
                            : 'var(--border-subtle)',
                        transition: 'background 0.2s ease',
                      }}
                    />
                  ))}
                </div>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  {passwordScore === 3
                    ? 'Strong'
                    : passwordScore === 2
                    ? 'Good'
                    : 'Keep typing'}
                </span>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              style={{
                padding: '10px 14px',
                borderRadius: '12px',
                background: 'rgba(214, 122, 135, 0.14)',
                color: 'var(--status-danger)',
                fontSize: '0.86rem',
                fontWeight: 600,
                marginBottom: '16px',
              }}
            >
              {error}
            </div>
          )}

          {notice && (
            <p role="status" style={{ color: 'var(--accent-primary)', fontSize: '0.86rem' }}>
              {notice}
            </p>
          )}

          <button
            type="submit"
            className="btn-primary"
            style={{ width: '100%', padding: '14px 20px', fontSize: '1rem' }}
            disabled={isSubmitting}
          >
            <span>
              {isSubmitting
                ? mode === 'register' ? 'Creating Account...' : 'Logging In...'
                : mode === 'register' ? 'Create Account' : 'Log In'}
            </span>
            <ArrowRight size={18} />
          </button>
        </form>

        <button
          type="button"
          className="btn-glass"
          style={{ width: '100%', marginTop: 12, justifyContent: 'center' }}
          onClick={() => {
            setMode((current) => current === 'register' ? 'login' : 'register');
            setError('');
            setNotice('');
            setPassword('');
          }}
        >
          {mode === 'register' ? 'Already registered? Log in' : 'Need an account? Register'}
        </button>

        <div
          style={{
            marginTop: '20px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            fontSize: '0.8rem',
            color: 'var(--text-muted)',
          }}
        >
          <ShieldCheck size={16} style={{ color: 'var(--status-success)' }} />
          <span>Secured with encrypted authentication &amp; session persistence</span>
        </div>
      </div>
    </section>
  );
};
